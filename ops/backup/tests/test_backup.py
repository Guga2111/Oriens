"""Backup and restore-drill tests. Unit tests use fake tools; ORIENS_BACKUP_DOCKER_TESTS=1 adds the
end-to-end test with real PostgreSQL 17, age and the repository migrations (CI only; synthetic data)."""
import contextlib
import io
import json
import os
import shutil
import stat
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import oriens_backup as backup  # noqa: E402
import restore_drill  # noqa: E402

RECIPIENT = "age1" + "q" * 58
IMAGE = "postgres:17-alpine@sha256:" + "a" * 64


class Host:
    """Private directories and files laid out like /etc/oriens-backup and /var/lib/oriens-backup."""

    def __init__(self, root, fake_tools=True, **overrides):
        self.root = Path(root)
        for name in ("etc", "etc/postgres", "state", "metrics", "uploads/oriens-uploads/task-attachments",
                     "s3", "bin"):
            (self.root / name).mkdir(parents=True, mode=0o700, exist_ok=True)
        config = {"endpoint_url": "https://" + "0" * 32 + ".r2.cloudflarestorage.com",
                  "bucket": "oriens-backups", "age_recipient": RECIPIENT, "postgres_image": IMAGE,
                  "max_object_bytes": 1 << 20,
                  "max_projected_storage_bytes": 1 << 30, "retention_days": {"database": 30, "uploads": 14}}
        config.update(overrides)
        self.write("etc/config.json", json.dumps(config))
        self.write("etc/r2.credentials", "[default]\n")
        self.write("etc/postgres/pg_service.conf",
                   "[oriens]\nhost=localhost\nport=5432\ndbname=postgres\nuser=reader\nsslmode=verify-full\n")
        self.write("etc/postgres/pgpass", "localhost:5432:postgres:reader:secret\n")
        self.write("etc/postgres/root.crt", "synthetic\n")
        self.write("uploads/oriens-uploads/task-attachments/a1", "x" * 10)
        self.write("uploads/oriens-uploads/task-attachments/a2.part", "partial")
        if fake_tools:
            for tool in ("docker", "age", "aws"):
                link = self.root / "bin" / tool
                link.symlink_to(HERE / "fakes.py")
            os.chmod(HERE / "fakes.py", 0o755)

    def write(self, relative, content):
        path = self.root / relative
        path.write_text(content)
        path.chmod(0o600)

    def args(self, command="daily"):
        return [command, "--config", str(self.root / "etc/config.json"),
                "--credentials", str(self.root / "etc/r2.credentials"),
                "--pg-dir", str(self.root / "etc/postgres"), "--state-dir", str(self.root / "state"),
                "--metrics-dir", str(self.root / "metrics"),
                "--uploads-dir", str(self.root / "uploads/oriens-uploads")]

    def env(self, aws_fail="", **extra):
        if aws_fail:
            (self.root / "aws-fail").write_text(aws_fail)
        path = f"{self.root / 'bin'}:{os.environ['PATH']}"
        return mock.patch.dict(os.environ, {"PATH": path, **extra})

    def metrics(self):
        return (self.root / "metrics/oriens_backup.prom").read_text()

    def objects(self):
        return sorted(p.relative_to(self.root / "s3").as_posix() for p in (self.root / "s3").rglob("*")
                      if p.is_file())


def quiet(function, *args):
    with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()) as err:
        return function(*args), err.getvalue()


class BackupTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.tmp)
        sleep = mock.patch("time.sleep")
        sleep.start()
        self.addCleanup(sleep.stop)

    def test_daily_uploads_both_kinds_and_reports_success(self):
        host = Host(self.tmp)
        with host.env():
            code, _ = quiet(backup.main, host.args())
        self.assertEqual(code, 0)
        objects = host.objects()
        self.assertEqual(len(objects), 4)
        self.assertTrue(any(o.startswith("database/daily/") and o.endswith("oriens.dump.age") for o in objects))
        self.assertTrue(any(o.startswith("uploads/daily/") and o.endswith("uploads.tar.age") for o in objects))
        self.assertIn('oriens_backup_success{kind="database"} 1', host.metrics())
        self.assertIn('oriens_backup_success{kind="uploads"} 1', host.metrics())
        manifest = json.loads(next((host.root / "s3").rglob("manifest.json")).read_text())
        self.assertEqual(manifest["encryption"], "age-x25519")
        self.assertNotIn("staging-", " ".join(os.listdir(host.root / "state")))
        archive = next((host.root / "s3").rglob("uploads.tar.age")).read_bytes()
        self.assertNotIn(b"a2.part", archive)

    def test_archives_are_encrypted_before_reaching_disk_or_bucket(self):
        host = Host(self.tmp)
        with host.env():
            quiet(backup.main, host.args())
        dump = next((host.root / "s3").rglob("oriens.dump.age")).read_bytes()
        self.assertTrue(dump.startswith(b"AGE:"))

    def test_dump_failure_alerts_without_blocking_uploads(self):
        host = Host(self.tmp)
        with host.env(FAKE_DUMP_FAIL="1"):
            code, err = quiet(backup.main, host.args())
        self.assertEqual(code, 1)
        self.assertIn("database: falhou", err)
        self.assertIn('oriens_backup_success{kind="database"} 0', host.metrics())
        self.assertIn('oriens_backup_success{kind="uploads"} 1', host.metrics())
        self.assertFalse(any(o.startswith("database/") for o in host.objects()))

    def test_upload_failure_retries_once_then_fails(self):
        host = Host(self.tmp)
        with host.env(aws_fail="put"), mock.patch("subprocess.run", wraps=subprocess.run) as spy:
            code, err = quiet(backup.main, host.args())
        puts = [c for c in spy.call_args_list if "put-object" in c.args[0]]
        self.assertEqual(code, 1)
        self.assertEqual(len(puts), 4)  # two attempts per kind
        self.assertIn("InternalError", err)
        self.assertNotIn("oriens_backup_last_success_timestamp_seconds", host.metrics())

    def test_remote_size_mismatch_is_a_failure(self):
        host = Host(self.tmp)
        with host.env(aws_fail="size"):
            code, err = quiet(backup.main, host.args())
        self.assertEqual(code, 1)
        self.assertIn("tamanho remoto difere", err)

    def test_projected_storage_cap_blocks_before_upload(self):
        host = Host(self.tmp, max_projected_storage_bytes=100)
        with host.env():
            code, err = quiet(backup.main, host.args())
        self.assertEqual(code, 1)
        self.assertIn("nada foi enviado", err)
        self.assertEqual(host.objects(), [])

    def test_oversized_uploads_are_refused(self):
        host = Host(self.tmp, max_object_bytes=5)
        with host.env():
            code, err = quiet(backup.main, host.args())
        self.assertEqual(code, 1)
        self.assertIn("max_object_bytes", err)

    def test_refuses_non_17_server(self):
        host = Host(self.tmp)
        with host.env(FAKE_PG_META="180001|16|36"):
            code, err = quiet(backup.main, host.args())
        self.assertEqual(code, 1)
        self.assertIn("exige a major 17", err)

    def test_refuses_insecure_tls_and_password_in_service_file(self):
        for service in ("[oriens]\nport=5432\nsslmode=require\n",
                        "[oriens]\nport=6543\nsslmode=verify-full\n",
                        "[oriens]\nport=5432\nsslmode=verify-full\npassword=x\n"):
            host = Host(tempfile.mkdtemp(dir=self.tmp))
            host.write("etc/postgres/pg_service.conf", service)
            with host.env():
                code, err = quiet(backup.main, host.args())
            self.assertEqual(code, 1)
            self.assertIn('oriens_backup_success{kind="database"} 0', host.metrics())

    def test_refuses_readable_secrets(self):
        host = Host(self.tmp)
        os.chmod(host.root / "etc/r2.credentials", 0o644)
        with host.env():
            code, err = quiet(backup.main, host.args())
        self.assertEqual(code, 1)
        self.assertIn("0600", err)
        self.assertEqual(host.objects(), [])

    def test_refuses_unpinned_image_and_plain_recipient(self):
        for override in ({"postgres_image": "postgres:17-alpine"}, {"age_recipient": "ssh-ed25519 AAAA"}):
            host = Host(tempfile.mkdtemp(dir=self.tmp), **override)
            with host.env():
                code, _ = quiet(backup.main, host.args())
            self.assertEqual(code, 1)

    def test_check_validates_without_network(self):
        host = Host(self.tmp)
        with host.env():
            code, _ = quiet(backup.main, host.args("check"))
            self.assertEqual(code, 0)
            os.chmod(host.root / "etc/postgres/pgpass", 0o640)
            code, err = quiet(backup.main, host.args("check"))
        self.assertEqual(code, 1)
        self.assertEqual(host.objects(), [])

    def test_drill_takes_key_without_following_links(self):
        host = Host(self.tmp)
        key, link, work = host.root / "etc/identity", host.root / "etc/link", host.root / "state"
        host.write("etc/identity", "AGE-SECRET-KEY-SYNTHETIC")
        link.symlink_to(key)
        with self.assertRaises(backup.BackupError):
            restore_drill.take_identity(link, work)
        self.assertTrue(key.exists() and link.is_symlink())  # the link target is never touched
        os.chmod(key, 0o644)
        with self.assertRaises(backup.BackupError):
            restore_drill.take_identity(key, work)
        os.chmod(key, 0o600)
        taken = restore_drill.take_identity(key, work)
        self.assertFalse(key.exists())
        self.assertEqual(taken.read_text(), "AGE-SECRET-KEY-SYNTHETIC")

    def test_concurrent_run_is_refused(self):
        host = Host(self.tmp)
        import fcntl
        with open(host.root / "state/run.lock", "a") as held:
            fcntl.flock(held, fcntl.LOCK_EX)
            with host.env():
                code, err = quiet(backup.main, host.args())
        self.assertEqual(code, 1)
        self.assertIn("outro backup", err)

    def test_metrics_are_world_readable_numbers_only(self):
        host = Host(self.tmp)
        with host.env():
            quiet(backup.main, host.args())
        path = host.root / "metrics/oriens_backup.prom"
        self.assertEqual(stat.S_IMODE(path.stat().st_mode), 0o644)
        for line in host.metrics().splitlines():
            if not line.startswith("#"):
                float(line.rsplit(" ", 1)[1])

    def test_drill_rejects_tampered_archive(self):
        host = Host(self.tmp)
        with host.env():
            quiet(backup.main, host.args())
            local = host.root / "local"
            local.mkdir()
            for kind, name in restore_drill.ARCHIVES.items():
                manifest = next(p for p in (host.root / "s3" / kind).rglob("manifest.json"))
                shutil.copy(manifest, local / f"{kind}.manifest.json")
                shutil.copy(manifest.parent / name, local / name)
            (local / "oriens.dump.age").write_bytes(b"AGE:tampered dump!!")
            host.write("etc/identity", "AGE-SECRET-KEY-SYNTHETIC")
            code, err = quiet(restore_drill.main, ["--identity", str(host.root / "etc/identity"),
                                                   "--config", str(host.root / "etc/config.json"),
                                                   "--local", str(local), "--work-parent", self.tmp])
        self.assertEqual(code, 1)
        self.assertIn("SHA-256 difere", err)


@unittest.skipUnless(os.environ.get("ORIENS_BACKUP_DOCKER_TESTS") == "1", "needs Docker, age and TLS (CI)")
class EndToEndTest(unittest.TestCase):
    """Real pg_dump over verify-full TLS, real age, fake S3, then an isolated restore of the result."""

    def test_backup_then_isolated_restore(self):
        image = os.environ["ORIENS_BACKUP_IMAGE"]
        tmp = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, tmp, True)
        host = Host(tmp, fake_tools=False, postgres_image=image)
        (host.root / "bin/aws").symlink_to(HERE / "fakes.py")
        pg = Path(os.environ["ORIENS_BACKUP_PG_DIR"])
        for name in ("pg_service.conf", "pgpass", "root.crt"):
            shutil.copy(pg / name, host.root / "etc/postgres" / name)
            os.chmod(host.root / "etc/postgres" / name, 0o600)
        attachment = os.environ["ORIENS_BACKUP_ATTACHMENT_ID"]
        host.write(f"uploads/oriens-uploads/task-attachments/{attachment}", "y" * 1234)
        identity = host.root / "etc/identity"
        subprocess.run(["age-keygen", "-o", str(identity)], check=True, capture_output=True)
        recipient = subprocess.run(["age-keygen", "-y", str(identity)], check=True, capture_output=True,
                                   text=True).stdout.strip()
        config = json.loads((host.root / "etc/config.json").read_text())
        config["age_recipient"] = recipient
        host.write("etc/config.json", json.dumps(config))
        with host.env():
            self.assertEqual(backup.main(host.args()), 0)
            local = host.root / "local"
            local.mkdir()
            for kind, name in restore_drill.ARCHIVES.items():
                manifest = next((host.root / "s3" / kind).rglob("manifest.json"))
                shutil.copy(manifest, local / f"{kind}.manifest.json")
                shutil.copy(manifest.parent / name, local / name)
            dump = (local / "oriens.dump.age").read_bytes()
            self.assertTrue(dump.startswith(b"age-encryption.org/v1"))
            self.assertNotIn(b"synthetic@example.test", dump)
            code = restore_drill.main(["--identity", str(identity), "--config", str(host.root / "etc/config.json"),
                                       "--local", str(local), "--work-parent", str(tmp),
                                       "--metrics-dir", str(host.root / "metrics")])
        self.assertEqual(code, 0)
        self.assertIn("oriens_backup_restore_timestamp_seconds",
                      (host.root / "metrics/oriens_backup_restore.prom").read_text())
        self.assertEqual([p.name for p in tmp.iterdir() if p.name.startswith("oriens-drill-")], [])


if __name__ == "__main__":
    unittest.main()
