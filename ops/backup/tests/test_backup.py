"""Backup and restore-drill tests. Unit tests use fake tools; ORIENS_BACKUP_DOCKER_TESTS=1 adds the
end-to-end test with real PostgreSQL 17, age and the repository migrations (CI only; synthetic data)."""
import contextlib
import datetime as dt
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
SERVICE = ("[oriens]\nhost=localhost\nport=5432\ndbname=postgres\nuser=oriens_backup_reader\n"
           "sslmode=verify-full\nsslrootcert=/pg/root.crt\n")


class Host:
    """Private directories laid out like /etc/oriens-backup, /var/lib/oriens-backup and /var/backups/oriens."""

    def __init__(self, root, fake_tools=True, **overrides):
        self.root = Path(root)
        for name in ("etc", "etc/postgres", "state", "metrics", "backups",
                     "uploads/oriens-uploads/task-attachments", "bin"):
            (self.root / name).mkdir(parents=True, mode=0o700, exist_ok=True)
        config = {"age_recipients": [RECIPIENT], "postgres_image": IMAGE,
                  "retention_days": {"database": 30, "uploads": 14}, "max_object_bytes": 1 << 20,
                  "max_total_bytes": 1 << 30, "min_free_bytes": 1}
        config.update(overrides)
        self.write("etc/config.json", json.dumps(config))
        self.write("etc/postgres/pg_service.conf", SERVICE)
        self.write("etc/postgres/pgpass", "localhost:5432:postgres:oriens_backup_reader:secret\n")
        self.write("etc/postgres/root.crt", "synthetic\n")
        self.write("uploads/oriens-uploads/task-attachments/a1", "x" * 10)
        self.write("uploads/oriens-uploads/task-attachments/a2.part", "partial")
        if fake_tools:
            for tool in ("docker", "age"):
                (self.root / "bin" / tool).symlink_to(HERE / "fakes.py")
            os.chmod(HERE / "fakes.py", 0o755)

    def write(self, relative, content):
        path = self.root / relative
        path.write_text(content)
        path.chmod(0o600)

    def args(self, command="daily"):
        return [command, "--config", str(self.root / "etc/config.json"),
                "--pg-dir", str(self.root / "etc/postgres"), "--state-dir", str(self.root / "state"),
                "--metrics-dir", str(self.root / "metrics"), "--backup-dir", str(self.root / "backups"),
                "--uploads-dir", str(self.root / "uploads/oriens-uploads")]

    def env(self, **extra):
        return mock.patch.dict(os.environ, {"PATH": f"{self.root / 'bin'}:{os.environ['PATH']}", **extra})

    def metrics(self):
        return (self.root / "metrics/oriens_backup.prom").read_text()

    def files(self):
        return sorted(p.relative_to(self.root / "backups").as_posix()
                      for p in (self.root / "backups").rglob("*") if p.is_file())

    def point(self, kind, age_days):
        """A completed point created age_days ago, as the backup job would leave it."""
        created = dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=age_days)
        entry = self.root / "backups" / kind / f"{created:%Y%m%dT%H%M%SZ}-{os.urandom(4).hex()}"
        entry.mkdir(parents=True, mode=0o700)
        (entry / backup.ARCHIVES[kind]).write_bytes(b"AGE:old")
        (entry / "manifest.json").write_text("{}")
        return entry


def quiet(function, *args):
    with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()) as err:
        return function(*args), err.getvalue()


class BackupTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.tmp)

    def test_daily_writes_both_kinds_locally_and_reports_success(self):
        host = Host(self.tmp)
        with host.env():
            code, err = quiet(backup.main, host.args())
        self.assertEqual(code, 0, err)
        files = host.files()
        self.assertEqual(len(files), 4)
        self.assertTrue(any(f.startswith("database/") and f.endswith("/oriens.dump.age") for f in files))
        self.assertTrue(any(f.startswith("uploads/") and f.endswith("/uploads.tar.age") for f in files))
        self.assertIn('oriens_backup_success{kind="database"} 1', host.metrics())
        self.assertIn('oriens_backup_success{kind="uploads"} 1', host.metrics())
        manifest = json.loads(next((host.root / "backups").rglob("manifest.json")).read_text())
        self.assertEqual(manifest["encryption"], "age-x25519")
        self.assertEqual(list((host.root / "backups").rglob(".staging-*")), [])
        archive = next((host.root / "backups").rglob("uploads.tar.age")).read_bytes()
        self.assertNotIn(b"a2.part", archive)
        for entry in (host.root / "backups").rglob("*"):
            self.assertEqual(stat.S_IMODE(entry.stat().st_mode) & 0o077, 0, entry)

    def test_archives_are_encrypted_before_reaching_disk(self):
        host = Host(self.tmp)
        with host.env():
            quiet(backup.main, host.args())
        dump = next((host.root / "backups").rglob("oriens.dump.age")).read_bytes()
        self.assertTrue(dump.startswith(b"AGE:"))

    def test_dump_failure_alerts_without_blocking_uploads(self):
        host = Host(self.tmp)
        with host.env(FAKE_DUMP_FAIL="1"):
            code, err = quiet(backup.main, host.args())
        self.assertEqual(code, 1)
        self.assertIn("database: falhou", err)
        self.assertIn('oriens_backup_success{kind="database"} 0', host.metrics())
        self.assertIn('oriens_backup_success{kind="uploads"} 1', host.metrics())
        self.assertFalse(any(f.startswith("database/") for f in host.files()))
        self.assertEqual(list((host.root / "backups").rglob(".staging-*")), [])

    def test_retention_removes_expired_points_only(self):
        host = Host(self.tmp)
        old, recent = host.point("database", 31), host.point("database", 29)
        old_uploads = host.point("uploads", 15)
        with host.env():
            code, _ = quiet(backup.main, host.args())
        self.assertEqual(code, 0)
        self.assertFalse(old.exists())
        self.assertTrue(recent.exists())
        self.assertFalse(old_uploads.exists())

    def test_retention_never_removes_the_newest_point(self):
        host = Host(self.tmp)
        only = host.point("database", 60)
        with host.env(FAKE_DUMP_FAIL="1"):
            quiet(backup.main, host.args())
        self.assertTrue(only.exists())  # backups keep failing: the last good copy survives

    def test_low_free_space_blocks_before_writing(self):
        host = Host(self.tmp, min_free_bytes=1 << 62)
        with host.env():
            code, err = quiet(backup.main, host.args())
        self.assertEqual(code, 1)
        self.assertIn("recusado por espaço", err)
        self.assertIn('oriens_backup_space_blocked{kind="database"} 1', host.metrics())
        self.assertIn("oriens_backup_min_free_bytes", host.metrics())
        self.assertEqual(host.files(), [])

    def test_total_budget_blocks_and_discards(self):
        host = Host(self.tmp, max_total_bytes=40)
        with host.env():
            code, err = quiet(backup.main, host.args())
        self.assertEqual(code, 1)
        self.assertIn('oriens_backup_space_blocked{kind="uploads"} 1', host.metrics())
        self.assertLessEqual(sum((host.root / "backups" / f).stat().st_size for f in host.files()), 40)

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

    def test_refuses_insecure_or_foreign_service_file(self):
        valid = "host=localhost\nport=5432\ndbname=postgres\nuser=oriens_backup_reader\nsslrootcert=/pg/root.crt\n"
        for service in (f"[oriens]\n{valid}sslmode=require\n",
                        f"[oriens]\n{valid.replace('5432', '6543')}sslmode=verify-full\n",
                        f"[oriens]\n{valid}sslmode=verify-full\npassword=x\n",
                        f"[oriens]\n{valid.replace('oriens_backup_reader', 'postgres')}sslmode=verify-full\n",
                        f"[oriens]\n{valid}sslmode=require\n[other]\nsslmode=verify-full\n"):
            host = Host(tempfile.mkdtemp(dir=self.tmp))
            host.write("etc/postgres/pg_service.conf", service)
            with host.env():
                code, _ = quiet(backup.main, host.args())
            self.assertEqual(code, 1)
            self.assertIn('oriens_backup_success{kind="database"} 0', host.metrics())

    def test_refuses_readable_config_or_backup_dir(self):
        for relative, mode in (("etc/config.json", 0o644), ("backups", 0o755)):
            host = Host(tempfile.mkdtemp(dir=self.tmp))
            os.chmod(host.root / relative, mode)
            with host.env():
                code, err = quiet(backup.main, host.args())
            self.assertEqual(code, 1)
            self.assertIn("0600", err)
            self.assertEqual(host.files(), [])

    def test_refuses_bad_config_values(self):
        for override in ({"postgres_image": "postgres:17-alpine"}, {"age_recipients": ["ssh-ed25519 AAAA"]},
                         {"age_recipients": RECIPIENT}, {"retention_days": {"database": 0, "uploads": 14}},
                         {"min_free_bytes": -1}):
            host = Host(tempfile.mkdtemp(dir=self.tmp), **override)
            with host.env():
                code, _ = quiet(backup.main, host.args())
            self.assertEqual(code, 1, override)

    def test_concurrent_run_is_refused(self):
        host = Host(self.tmp)
        import fcntl
        with open(host.root / "state/run.lock", "a") as held:
            fcntl.flock(held, fcntl.LOCK_EX)
            with host.env():
                code, err = quiet(backup.main, host.args())
        self.assertEqual(code, 1)
        self.assertIn("outro backup", err)

    def test_check_validates_without_network(self):
        host = Host(self.tmp)
        with host.env():
            code, _ = quiet(backup.main, host.args("check"))
            self.assertEqual(code, 0)
            os.chmod(host.root / "etc/postgres/pgpass", 0o640)
            code, _ = quiet(backup.main, host.args("check"))
        self.assertEqual(code, 1)

    def test_unexpected_error_in_one_kind_keeps_the_other_and_the_metrics(self):
        host = Host(self.tmp)
        with host.env(), mock.patch.object(backup, "archive_uploads", side_effect=RuntimeError("boom")):
            code, err = quiet(backup.main, host.args())
        self.assertEqual(code, 1)
        self.assertIn("erro inesperado RuntimeError", err)
        self.assertIn('oriens_backup_success{kind="database"} 1', host.metrics())
        self.assertIn('oriens_backup_success{kind="uploads"} 0', host.metrics())

    def test_dump_excludes_token_rows_and_state_keeps_hashes(self):
        host = Host(self.tmp)
        with host.env(), mock.patch("subprocess.Popen", wraps=subprocess.Popen) as spy:
            quiet(backup.main, host.args())
        dump = next(c.args[0] for c in spy.call_args_list if "pg_dump" in c.args[0])
        for required in ("spring_session", "spring_session_attributes"):
            self.assertIn(required, backup.TOKEN_TABLES)
        # V18 dropped password_reset_token; pg_dump would fail on an --exclude-table-data with no match.
        self.assertNotIn("password_reset_token", backup.TOKEN_TABLES)
        for table in backup.TOKEN_TABLES:
            self.assertIn(f"--exclude-table-data=public.{table}", dump)
        state = json.loads((host.root / "state/last.json").read_text())
        manifest = json.loads((host.root / "backups" / state["database"]["path"] / "manifest.json").read_text())
        self.assertEqual(state["database"]["sha256"], manifest["sha256"])
        self.assertIn("spring_session", manifest["excluded_table_data"])
        self.assertIn("spring_session_attributes", manifest["excluded_table_data"])

    def test_two_recipients_are_both_used(self):
        host = Host(self.tmp, age_recipients=[RECIPIENT, "age1" + "p" * 58])
        with host.env(), mock.patch("subprocess.run", wraps=subprocess.run) as spy:
            quiet(backup.main, host.args())
        encrypt = next(c.args[0] for c in spy.call_args_list if c.args[0][:2] == ["age", "--encrypt"])
        self.assertEqual(encrypt.count("--recipient"), 2)

    def test_metrics_are_world_readable_numbers_only(self):
        host = Host(self.tmp)
        with host.env():
            quiet(backup.main, host.args())
        path = host.root / "metrics/oriens_backup.prom"
        self.assertEqual(stat.S_IMODE(path.stat().st_mode), 0o644)
        for line in host.metrics().splitlines():
            if not line.startswith("#"):
                float(line.rsplit(" ", 1)[1])

    def drill_args(self, host):
        return ["--identity", str(host.root / "etc/identity"), "--config", str(host.root / "etc/config.json"),
                "--state", str(host.root / "state/last.json"), "--backup-dir", str(host.root / "backups"),
                "--work-parent", self.tmp]

    def test_drill_rejects_tampered_archive(self):
        host = Host(self.tmp)
        with host.env():
            quiet(backup.main, host.args())
            next((host.root / "backups").rglob("oriens.dump.age")).write_bytes(b"AGE:tampered dump!!")
            host.write("etc/identity", "AGE-SECRET-KEY-1SYNTHETIC")
            code, err = quiet(restore_drill.main, self.drill_args(host))
        self.assertEqual(code, 1)
        self.assertIn("SHA-256 difere", err)

    def test_drill_rejects_point_outside_backup_dir(self):
        host = Host(self.tmp)
        with host.env():
            quiet(backup.main, host.args())
            state = json.loads((host.root / "state/last.json").read_text())
            state["database"]["path"] = "../etc"
            host.write("state/last.json", json.dumps(state))
            host.write("etc/identity", "AGE-SECRET-KEY-1SYNTHETIC")
            code, err = quiet(restore_drill.main, self.drill_args(host))
        self.assertEqual(code, 1)
        self.assertIn("ponto fora", err)

    def test_drill_takes_key_without_following_links(self):
        host = Host(self.tmp)
        key, link, work = host.root / "etc/identity", host.root / "etc/link", host.root / "state"
        host.write("etc/identity", "AGE-SECRET-KEY-1SYNTHETIC")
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
        self.assertEqual(taken.read_text(), "AGE-SECRET-KEY-1SYNTHETIC")
        host.write("etc/identity", "AGE-PLUGIN-YUBIKEY-1XYZ")
        with self.assertRaises(backup.BackupError):
            restore_drill.take_identity(key, work)


def unit_properties(unit, writable):
    """Hardening of a real unit file for systemd-run, with ReadWritePaths pointed at the test root."""
    keep = ("PrivateTmp", "NoNewPrivileges", "ProtectSystem", "ProtectHome", "UMask", "KillMode",
            "RuntimeDirectory", "RuntimeDirectoryMode")
    props = [f"--property={line.strip()}" for line in (HERE.parent / "systemd" / unit).read_text().splitlines()
             if line.split("=", 1)[0] in keep]
    return props + [f"--property=ReadWritePaths={' '.join(map(str, writable))}"]


@unittest.skipUnless(os.environ.get("ORIENS_BACKUP_DOCKER_TESTS") == "1", "needs root, systemd, Docker and age (CI)")
class EndToEndTest(unittest.TestCase):
    """Real pg_dump over verify-full TLS and real age into the local backup directory, then the isolated
    drill. Both run through systemd-run with the hardening of their units, as on the VPS."""

    def run_as_unit(self, unit, writable, script, *args):
        command = ["systemd-run", "--wait", "--pipe", "--collect", "--quiet",
                   "--setenv=PATH=/usr/local/bin:/usr/bin:/bin",
                   *unit_properties(unit, writable), "/usr/bin/python3", "-B", str(HERE.parent / script), *args]
        return subprocess.run(command, capture_output=True, text=True, timeout=600)

    def test_backup_then_isolated_restore(self):
        image = os.environ["ORIENS_BACKUP_IMAGE"]
        # Not /tmp (hidden by PrivateTmp) and not /home (read-only): like /var/backups/oriens.
        tmp = Path(tempfile.mkdtemp(dir=os.environ["ORIENS_BACKUP_E2E_ROOT"]))
        self.addCleanup(shutil.rmtree, tmp, True)
        host = Host(tmp, fake_tools=False, postgres_image=image)
        pg = Path(os.environ["ORIENS_BACKUP_PG_DIR"])
        for name in ("pg_service.conf", "pgpass", "root.crt"):
            shutil.copy(pg / name, host.root / "etc/postgres" / name)
            os.chmod(host.root / "etc/postgres" / name, 0o600)
        attachment = os.environ["ORIENS_BACKUP_ATTACHMENT_ID"]
        host.write(f"uploads/oriens-uploads/task-attachments/{attachment}", "y" * 1234)
        (host.root / "key").mkdir(mode=0o700)
        identity = host.root / "key/oriens-backup.key"
        subprocess.run(["age-keygen", "-o", str(identity)], check=True, capture_output=True)
        recipient = subprocess.run(["age-keygen", "-y", str(identity)], check=True, capture_output=True,
                                   text=True).stdout.strip()
        config = json.loads((host.root / "etc/config.json").read_text())
        config["age_recipients"] = [recipient]
        host.write("etc/config.json", json.dumps(config))

        backup_run = self.run_as_unit("oriens-backup.service", [host.root / "state", host.root / "metrics",
                                                                host.root / "backups"],
                                      "oriens_backup.py", *host.args())
        self.assertEqual(backup_run.returncode, 0, backup_run.stderr)
        self.assertIn('oriens_backup_success{kind="database"} 1', host.metrics())
        dump = next((host.root / "backups/database").rglob("oriens.dump.age")).read_bytes()
        self.assertTrue(dump.startswith(b"age-encryption.org/v1"))
        self.assertNotIn(b"synthetic@example.test", dump)

        # The drill reads the backup directory in place (read-only under ProtectSystem=strict).
        drill = self.run_as_unit("oriens-backup-drill.service", [host.root / "key", host.root / "metrics"],
                                 "restore_drill.py", "--identity", str(identity),
                                 "--config", str(host.root / "etc/config.json"),
                                 "--state", str(host.root / "state/last.json"),
                                 "--backup-dir", str(host.root / "backups"),
                                 "--work-parent", "/run/oriens-backup-drill",
                                 "--metrics-dir", str(host.root / "metrics"))
        self.assertEqual(drill.returncode, 0, drill.stderr)
        report = json.loads(drill.stdout)
        print(json.dumps(report, indent=2))
        self.assertEqual(report["uploads"]["attachments_checked"], 1)
        self.assertFalse(identity.exists())  # taken and deleted
        self.assertIn("oriens_backup_restore_timestamp_seconds",
                      (host.root / "metrics/oriens_backup_restore.prom").read_text())


if __name__ == "__main__":
    unittest.main()
