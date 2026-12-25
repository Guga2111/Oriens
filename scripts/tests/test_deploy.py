"""Run the real deploy shell, including its remote body, with local substitutes."""

import hashlib
import json
import os
from pathlib import Path
import shutil
import stat
import subprocess
import tarfile
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[2]
IMAGE_TAG = "a" * 40
PREVIOUS_TAG = "b" * 40
RELEASE_TAG = "v1.0.0"
NEXT_TAG = "v1.0.1"
IMAGE_REF = "ghcr.io/guga2111/oriens-api@sha256:" + "c" * 64
SIGNING_SECRET = "d" * 64
GITHUB_JWT_SECRET = "e" * 64
LEGACY_JWT_LINE = "      JWT_SECRET: ${JWT_SECRET:?Configure JWT_SECRET no ambiente}\n"
STUB = r"""#!/usr/bin/env bash
set -euo pipefail
command=${0##*/}
printf '%s\n' "$command $*" >> "$TEST_LOG"
case "$command:$*" in
    "docker:--config "*" pull ghcr.io/guga2111/oriens-api@sha256:"*)
        [[ "$4" == "$IMAGE_REF" && "$(cat "$2/config.json")" == '{"auths":{"ghcr.io":{}}}' ]]
        [[ "${FAIL_PULL:-0}" != 1 ]]
        ;;
    "docker:image inspect --format {{range .RepoDigests}}"*)
        [[ "$5" == "$IMAGE_REF" ]]
        printf '%s\n' "${PULLED_REF:-$IMAGE_REF}"
        ;;
    "docker:image inspect --format {{.Id}} oriens-api:"*)
        cat "$TEST_REMOTE/${5#oriens-api:}"
        ;;
    "docker:image inspect --format {{index .Config.Labels "*)
        if [[ "$5" == 'candidate image' ]]; then
            printf '%s' "$IMAGE_TAG"
        elif [[ "$5" == 'original image' ]]; then
            if [[ "${MISSING_REVISION:-0}" == 1 ]]; then
                exit 0
            fi
            printf '%s' "${PREVIOUS_REVISION:-$PREVIOUS_TAG}"
        else
            exit 1
        fi
        ;;
    "docker:image inspect --format {{if .Config.Healthcheck}}"*)
        if [[ "$5" == 'candidate image' ]]; then
            printf '%s' "${CANDIDATE_PROBE:-CMD}"
        else
            [[ "$5" == 'original image' ]]
            printf '%s' "${PREVIOUS_PROBE:-CMD}"
        fi
        ;;
    "docker:tag ghcr.io/guga2111/oriens-api@sha256:"*)
        [[ "$2" == "$IMAGE_REF" ]]
        printf 'candidate image' > "$TEST_REMOTE/${3#oriens-api:}"
        ;;
    "docker:tag "*)
        printf '%s' "$2" > "$TEST_REMOTE/${3#oriens-api:}"
        ;;
    "docker:container inspect "*)
        cat "$TEST_REMOTE/running"
        ;;
    "docker:container stop oriens-api")
        rm "$TEST_REMOTE/running"
        ;;
    "docker:logs --tail 100 oriens-api")
        if [[ -n "${TEST_CONTAINER_LOG:-}" ]]; then printf '%s\n' "$TEST_CONTAINER_LOG" >&2; fi
        ;;
    "docker:run --rm --network none "*)
        [[ "${FAIL_PERMISSIONS:-0}" != 1 ]]
        ;;
    "docker:compose "*)
        [[ "$PWD" == "$TEST_REMOTE/projects/oriens" && -f "$3" && -f "$5" ]]
        [[ -z "${ORIENS_ATTACHMENT_SIGNING_SECRET+x}" && -z "${JWT_SECRET+x}" ]]
        case "$6" in
            config)
                ;;
            logs)
                if [[ -n "${TEST_CONTAINER_LOG:-}" ]]; then printf '%s\n' "$TEST_CONTAINER_LOG" >&2; fi
                ;;
            up)
                [[ "$*" == *' --wait --wait-timeout 360 '* ]]
                if [[ "$5" == docker-compose-prod.next.yml ]]; then
                    [[ "$ORIENS_API_TAG" == "$IMAGE_TAG" ]]
                    printf 'candidate image' > "$TEST_REMOTE/running"
                    if [[ -n "${TEST_CONTAINER_LOG:-}" ]]; then printf '%s\n' "$TEST_CONTAINER_LOG" >&2; fi
                    [[ "${FAIL_READINESS:-0}" != 1 ]]
                elif [[ "${SAME_RELEASE:-0}" == 1 ]]; then
                    [[ "$ORIENS_API_TAG" == "$IMAGE_TAG" ]]
                    printf 'candidate image' > "$TEST_REMOTE/running"
                else
                    [[ "$ORIENS_API_TAG" == "$PREVIOUS_TAG" ]]
                    printf 'original image' > "$TEST_REMOTE/running"
                fi
                ;;
            *) exit 70 ;;
        esac
        ;;
    "docker:network inspect observability")
        ;;
    "ssh:"*)
        [[ "$#" == 2 && "$1" == vps ]]
        export HOME="$TEST_REMOTE"
        remote=${2//\/var\/www\/oriens/$TEST_REMOTE\/web}
        exec bash -e -o pipefail -c "${remote//\/opt\/oriens-uploads/$TEST_REMOTE\/uploads}"
        ;;
    "scp:"*)
        [[ "$#" == 2 && "$2" == vps:* ]]
        cp "$1" "$TEST_REMOTE/${2#vps:}"
        if [[ "$2" == *'/.spa.next.tar.gz' && "${DAMAGE_TRANSFER:-0}" == 1 ]]; then
            printf 'corruption' >> "$TEST_REMOTE/${2#vps:}"
        fi
        ;;
    "cp:"*)
        if [[ "${@: -1}" == "$TEST_REMOTE/web/"*'/.asset.'* && "${FAIL_SPA_COPY:-0}" == 1 ]]; then
            printf 'partial copy' > "${@: -1}"
            exit 1
        fi
        exec /bin/cp "$@"
        ;;
    "mv:"*)
        if [[ "${@: -1}" == "$TEST_REMOTE/web/index.html" && "${FAIL_SPA_ACTIVATION:-0}" == 1 ]]; then exit 1; fi
        if [[ "${@: -2:1}" == docker-compose-prod.next.yml && "${FAIL_CONFIG_PROMOTION:-0}" == 1 ]]; then exit 1; fi
        exec /bin/mv "$@"
        ;;
    "sudo:-n /usr/local/sbin/oriens-install-nginx")
        candidate="$TEST_REMOTE/proxy.next"
        cat > "$candidate"
        cmp -s "$candidate" "$TEST_REPO/ops/nginx/oriens.conf"
        exec bash "$TEST_REPO/scripts/install-nginx.sh" "$candidate" "$TEST_REMOTE/oriens.conf"
        ;;
    "flock:-n 9")
        ;;
    "nginx:-t")
        if [[ "${FAIL_NGINX_VALIDATION:-0}" == 1 ]]; then
            [[ "$(cat "$TEST_REMOTE/oriens.conf")" == "original vhost" ]]
        fi
        ;;
    "nginx:-s reload")
        ;;
    *)
        printf 'Unexpected command: %s %s\n' "$command" "$*" >&2
        exit 70
        ;;
esac
"""


class DeployTest(unittest.TestCase):
    def setUp(self):
        fixture = tempfile.TemporaryDirectory()
        self.addCleanup(fixture.cleanup)
        self.root = Path(fixture.name)
        self.repo = self.root / "checkout"
        self.remote = self.root / "remote"
        self.web = self.remote / "web"
        self.log = self.root / "commands"
        self.log.touch()
        (self.repo / "scripts").mkdir(parents=True)
        self.script = shutil.copy2(ROOT / "scripts/deploy.sh", self.repo / "scripts")
        shutil.copy2(ROOT / "scripts/deploy_release.py", self.repo / "scripts")
        shutil.copy2(ROOT / "scripts/install-nginx.sh", self.repo / "scripts")
        (self.repo / "apps/client/dist").mkdir(parents=True)
        (self.repo / "apps/client/dist/index.html").write_text("build output", encoding="utf-8")
        (self.repo / "ops/compose").mkdir(parents=True)
        self.compose = Path(shutil.copy2(ROOT / "ops/compose/docker-compose-prod.yml", self.repo / "ops/compose"))
        (self.repo / "ops/nginx").mkdir(parents=True)
        self.vhost = Path(shutil.copy2(ROOT / "ops/nginx/oriens.conf", self.repo / "ops/nginx"))
        self.remote.mkdir()
        self.active_vhost = self.remote / "oriens.conf"
        self.active_vhost.write_text("original vhost\n", encoding="utf-8")
        (self.remote / "latest").write_text("original image", encoding="utf-8")
        (self.remote / PREVIOUS_TAG).write_text("original image", encoding="utf-8")
        dependencies = self.root / "bin"
        dependencies.mkdir()
        stub = dependencies / "stub"
        stub.write_text(STUB, encoding="utf-8")
        stub.chmod(0o755)
        # Client and image builds are unreachable: only published tags deploy (Oriens #177, R4).
        for name in ("docker", "ssh", "scp", "sudo", "flock", "nginx", "cp", "mv"):
            (dependencies / name).symlink_to(stub)
        self.env = {
            "PATH": f"{dependencies}:{os.defpath}",
            "IMAGE_TAG": IMAGE_TAG,
            "PREVIOUS_TAG": PREVIOUS_TAG,
            "TEST_REPO": str(self.repo),
            "TEST_REMOTE": str(self.remote),
            "TEST_LOG": str(self.log),
        }
        self.publish_env = {
            "REMOTE_DIR": "projects/oriens", "WEB_ROOT": str(self.web),
            "DB_URL": "jdbc:postgresql://test.invalid/oriens", "DB_USER": "synthetic",
            "DB_PASSWORD": "synthetic", "API_PORT": "8080",
            "ORIENS_MCP_ENABLED": "false",
        }

    def deploy(self, phase="publish-tag", **overrides):
        env = dict(self.env)
        env.update(self.publish_env)
        env.update(overrides)
        result = subprocess.run(["bash", self.script, phase], cwd=self.root, env=env,
                                capture_output=True, text=True, timeout=20, check=False)
        return result, self.log.read_text(encoding="utf-8").splitlines()

    def release_inputs(self, *, signing_secret=SIGNING_SECRET, legacy_jwt_compose=False, tag=RELEASE_TAG):
        prior = self.seed_previous_config()
        if signing_secret is not None:
            secret = prior / ".attachment-signing-secret"
            secret.write_text(signing_secret + "\n", encoding="utf-8")
            secret.chmod(0o600)
        archive = self.root / f"oriens-spa-{tag}.tar.gz"
        assets = self.repo / "apps/client/dist/assets"
        assets.mkdir()
        (assets / "candidate.js").write_text("new asset", encoding="utf-8")
        with tarfile.open(archive, "w:gz") as contents:
            contents.add(self.repo / "apps/client/dist", arcname=".")
        spa_sha = hashlib.sha256(archive.read_bytes()).hexdigest()
        archive.with_name(archive.name + ".sha256").write_text(
            f"{spa_sha}  {archive.name}\n", encoding="utf-8"
        )
        config = self.root / "release-config"
        config.mkdir()
        compose = Path(shutil.copy2(self.compose, config))
        if legacy_jwt_compose:
            # The Compose of v1.0.0 and older tags still requires JWT_SECRET.
            text = compose.read_text(encoding="utf-8")
            compose.write_text(text.replace("    environment:\n", "    environment:\n" + LEGACY_JWT_LINE, 1),
                               encoding="utf-8")
        shutil.copy2(self.vhost, config)
        (self.remote / "running").write_text("original image", encoding="utf-8")
        self.web.mkdir()
        (self.web / "index.html").write_text("old SPA", encoding="utf-8")
        return {
            "RELEASE_TAG": tag, "IMAGE_REF": IMAGE_REF, "SPA_DIR": str(self.root),
            "SPA_SHA256": spa_sha, "DEPLOY_CONFIG_DIR": str(config),
        }

    def test_publish_tag_pulls_verified_digest_and_keeps_host_signing_secret(self):
        inputs = self.release_inputs()
        result, commands = self.deploy("publish-tag", ORIENS_ATTACHMENT_SIGNING_SECRET="inherited", **inputs)
        self.assertEqual(result.returncode, 0, result.stderr)
        remote = self.remote / "projects/oriens"
        self.assertEqual((self.web / "index.html").read_text(), "build output")
        self.assertIn(f"ORIENS_ATTACHMENT_SIGNING_SECRET='{SIGNING_SECRET}'\n", (remote / ".env").read_text())
        self.assertEqual(stat.S_IMODE((remote / ".env").stat().st_mode), 0o600)
        self.assertEqual((remote / ".attachment-signing-secret").read_text(), SIGNING_SECRET + "\n")
        self.assertFalse((remote / ".spa.next.tar.gz").exists())
        self.assertFalse(any(command.startswith(("docker save", "docker login", "npm ", "bun ")) for command in commands))
        pull = next(i for i, command in enumerate(commands) if f" pull {IMAGE_REF}" in command)
        readiness = next(i for i, command in enumerate(commands) if "--force-recreate api" in command)
        activation = next(i for i, command in enumerate(commands) if command.endswith(f" {self.web}/index.html"))
        self.assertLess(pull, readiness)
        self.assertLess(readiness, activation)
        self.assertNotIn(SIGNING_SECRET, result.stdout + result.stderr + "\n".join(commands))

    def test_publish_tag_with_corrupted_transfer_leaves_active_release_intact(self):
        result, commands = self.deploy("publish-tag", DAMAGE_TRANSFER="1", **self.release_inputs())
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual((self.web / "index.html").read_text(), "old SPA")
        self.assertFalse(any(command.startswith("docker ") for command in commands))

    def test_publish_tag_without_signing_secret_stops_before_pull(self):
        result, commands = self.deploy("publish-tag", **self.release_inputs(signing_secret=None))
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("Provisione .attachment-signing-secret", result.stdout)
        self.assertEqual((self.web / "index.html").read_text(), "old SPA")
        self.assertFalse(any(command.startswith("docker ") for command in commands))

    def jwt_entries(self):
        env_file = self.remote / "projects/oriens/.env"
        return [line for line in env_file.read_text(encoding="utf-8").splitlines() if line.startswith("JWT_SECRET=")]

    def test_tag_without_jwt_in_compose_gets_no_jwt_secret_even_if_github_still_has_one(self):
        result, commands = self.deploy(JWT_SECRET=GITHUB_JWT_SECRET, **self.release_inputs(tag=NEXT_TAG))
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(self.jwt_entries(), [])
        self.assertNotIn(GITHUB_JWT_SECRET, (self.remote / "projects/oriens/.env").read_text(encoding="utf-8"))

    def test_unlisted_tag_whose_compose_requires_jwt_fails_before_touching_the_host(self):
        result, commands = self.deploy(JWT_SECRET=GITHUB_JWT_SECRET,
                                       **self.release_inputs(legacy_jwt_compose=True, tag=NEXT_TAG))
        self.assertNotEqual(result.returncode, 0)
        self.assertIn(f"O Compose de {NEXT_TAG} exige JWT_SECRET", result.stdout)
        self.assertFalse(any(command.startswith("docker ") for command in commands))
        prior = self.remote / "projects/oriens"
        self.assertEqual((prior / ".env").read_text(encoding="utf-8"), "original environment")
        self.assertFalse((prior / ".env.next").exists())
        self.assertEqual((self.web / "index.html").read_text(encoding="utf-8"), "old SPA")

    def test_failed_next_tag_restores_the_listed_tag_with_its_own_environment(self):
        inputs = self.release_inputs(tag=NEXT_TAG)
        prior = self.remote / "projects/oriens"
        legacy_environment = "DB_URL='synthetic'\nJWT_SECRET='" + "f" * 128 + "'\n"
        (prior / ".env").write_text(legacy_environment, encoding="utf-8")
        result, commands = self.deploy(FAIL_READINESS="1", ROLLBACK_COMPATIBLE_PAIR=f"{IMAGE_TAG}:{PREVIOUS_TAG}",
                                       **inputs)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn(f"Versão anterior {PREVIOUS_TAG} restaurada e pronta", result.stdout)
        self.assertIn("docker compose --env-file .env -f docker-compose-prod.yml up -d --wait "
                      "--wait-timeout 360 api", commands)
        self.assertEqual((self.remote / "running").read_text(encoding="utf-8"), "original image")
        self.assertEqual((prior / ".env").read_text(encoding="utf-8"), legacy_environment)
        self.assertFalse((prior / ".env.next").exists())
        self.assertNotIn("f" * 128, result.stdout + result.stderr)

    def redeploy_inputs(self, **options):
        """Prepare a new release on top of the previous run's remote state."""
        shutil.rmtree(self.root / "release-config")
        shutil.rmtree(self.repo / "apps/client/dist/assets")
        shutil.rmtree(self.web)
        (self.remote / "latest").write_text("original image", encoding="utf-8")
        return self.release_inputs(**options)

    def test_tag_requiring_jwt_gets_a_private_throwaway_value_generated_on_the_host(self):
        values = []
        for inputs in (lambda: self.release_inputs(legacy_jwt_compose=True),
                       lambda: self.redeploy_inputs(legacy_jwt_compose=True)):
            # No JWT_SECRET from GitHub: the listed tag still starts.
            result, commands = self.deploy(**inputs())
            self.assertEqual(result.returncode, 0, result.stderr)
            entries = self.jwt_entries()
            self.assertEqual(len(entries), 1)
            value = entries[0].removeprefix("JWT_SECRET='").removesuffix("'")
            self.assertRegex(value, r"^[0-9a-f]{128}$")
            self.assertNotIn(value, (GITHUB_JWT_SECRET, SIGNING_SECRET))
            self.assertEqual(stat.S_IMODE((self.remote / "projects/oriens/.env").stat().st_mode), 0o600)
            self.assertNotIn(value, result.stdout + result.stderr + "\n".join(commands))
            values.append(value)
        self.assertNotEqual(values[0], values[1])
        # Moving to a tag whose Compose no longer declares it discards the value.
        result, _ = self.deploy(JWT_SECRET=GITHUB_JWT_SECRET, **self.redeploy_inputs(tag=NEXT_TAG))
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(self.jwt_entries(), [])

    def test_publish_tag_rejects_unexpected_remote_digest(self):
        result, commands = self.deploy("publish-tag", PULLED_REF="unexpected", **self.release_inputs())
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("digest da imagem baixada", result.stdout)
        self.assertEqual((self.web / "index.html").read_text(), "old SPA")
        self.assertFalse(any(command.startswith("docker compose ") for command in commands))

    def test_publish_tag_does_not_activate_spa_when_api_is_not_ready(self):
        private_log = (json.dumps({"log": {"level": "INFO"}, "message": "x" * 65_536}) + "\n"
                       + json.dumps({"log": {"level": "ERROR"}, "message": "Application run failed", "error": {
                           "stack_trace": f"java.lang.IllegalStateException: assinatura {SIGNING_SECRET}\n\tat a.B.c"}}))
        result, commands = self.deploy("publish-tag", FAIL_READINESS="1", TEST_CONTAINER_LOG=private_log,
                                       **self.release_inputs())
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual((self.web / "index.html").read_text(), "old SPA")
        self.assertEqual((self.remote / "projects/oriens/.env").read_text(), "original environment")
        self.assertNotIn(SIGNING_SECRET, result.stdout + result.stderr)
        self.assertIn("Consulte os logs no host por um canal restrito", result.stdout)
        sample = self.remote / "projects/oriens/.deploy-last-readiness.log"
        self.assertEqual(sample.read_bytes(), f"{private_log}\n".encode()[-65_536:])
        self.assertEqual(json.loads(sample.read_text().splitlines()[-1])["message"], "Application run failed")
        self.assertEqual(stat.S_IMODE(sample.stat().st_mode), 0o600)
        self.assertLess(commands.index("docker logs --tail 100 oriens-api"), commands.index("docker container stop oriens-api"))

    def test_publish_tag_with_asset_copy_failure_keeps_previous_api_and_index(self):
        inputs = self.release_inputs()
        active = self.web / "assets/candidate.js"
        active.parent.mkdir()
        old_content = b"old asset" * 1024
        active.write_bytes(old_content)
        result, commands = self.deploy("publish-tag", FAIL_SPA_COPY="1", **inputs)
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual((self.remote / "running").read_text(), "original image")
        self.assertEqual((self.web / "index.html").read_text(), "old SPA")
        self.assertEqual(active.read_bytes(), old_content)
        self.assertEqual(list(active.parent.iterdir()), [active])
        self.assertFalse(any("--force-recreate api" in command for command in commands))

    def test_publish_tag_skips_a_verified_identical_asset(self):
        inputs = self.release_inputs()
        active = self.web / "assets/candidate.js"
        active.parent.mkdir()
        active.write_text("new asset", encoding="utf-8")
        result, commands = self.deploy("publish-tag", FAIL_SPA_COPY="1", **inputs)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertFalse(any(command.startswith("cp ") and "/.asset." in command for command in commands))

    def assert_previous_release_restored(self, **failure):
        result, commands = self.deploy("publish-tag", **self.release_inputs(), **failure,
                                       ROLLBACK_COMPATIBLE_PAIR=f"{IMAGE_TAG}:{PREVIOUS_TAG}")
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("Não foi possível ativar o par", result.stdout)
        self.assertIn("restaurada e pronta", result.stdout)
        self.assertIn("docker container stop oriens-api", commands)
        self.assertEqual((self.remote / "running").read_text(), "original image")
        self.assertEqual((self.remote / "latest").read_text(), "original image")
        self.assertEqual((self.web / "index.html").read_text(), "old SPA")
        prior = self.remote / "projects/oriens"
        self.assertEqual((prior / ".env").read_text(), "original environment")
        self.assertEqual((prior / "docker-compose-prod.yml").read_text(), "original compose")

    def test_publish_tag_recovers_previous_release_when_index_activation_fails(self):
        self.assert_previous_release_restored(FAIL_SPA_ACTIVATION="1")

    def test_publish_tag_recovers_previous_release_when_config_promotion_fails(self):
        self.assert_previous_release_restored(FAIL_CONFIG_PROMOTION="1")

    def test_republishing_active_tag_recovers_same_image_without_cross_version_approval(self):
        inputs = self.release_inputs()
        for name in ("latest", "running"):
            (self.remote / name).write_text("candidate image", encoding="utf-8")
        result, _ = self.deploy("publish-tag", SAME_RELEASE="1", FAIL_SPA_ACTIVATION="1", **inputs)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("restaurada e pronta", result.stdout)
        self.assertEqual((self.remote / "running").read_text(), "candidate image")
        self.assertEqual((self.web / "index.html").read_text(), "old SPA")
        self.assertEqual((self.remote / "projects/oriens/.env").read_text(), "original environment")

    def test_publish_tag_transfers_release_compose_and_mcp_environment(self):
        result, commands = self.deploy(ORIENS_MCP_ENABLED="true",
                                       ORIENS_MCP_OPENBOT_ENABLED="true",
                                       ORIENS_MCP_ISSUER="https://test.invalid",
                                       ORIENS_MCP_FRONTEND="https://test.invalid",
                                       ORIENS_MCP_ENCRYPTION_PASSWORD="synthetic",
                                       ORIENS_MCP_ENCRYPTION_SALT="synthetic", **self.release_inputs())
        self.assertEqual(result.returncode, 0, result.stderr)
        remote_dir = self.remote / "projects/oriens"
        self.assertEqual((remote_dir / self.compose.name).read_bytes(), self.compose.read_bytes())
        env_file = remote_dir / ".env"
        self.assertIn("ORIENS_MCP_ENABLED='true'\n", env_file.read_text(encoding="utf-8"))
        self.assertIn("ORIENS_MCP_OPENBOT_ENABLED='true'\n", env_file.read_text(encoding="utf-8"))
        self.assertIn("ORIENS_MCP_ISSUER='https://test.invalid'\n", env_file.read_text(encoding="utf-8"))
        self.assertEqual(stat.S_IMODE(env_file.stat().st_mode), 0o600)
        readiness = commands.index("docker compose --env-file .env.next -f docker-compose-prod.next.yml "
                                   "up -d --wait --wait-timeout 360 --force-recreate api")
        self.assertLess(readiness, commands.index("docker tag candidate image oriens-api:latest"))
        self.assertEqual((self.remote / "previous").read_text(encoding="utf-8"), "original image")
        self.assertFalse(any(command.startswith(("sudo ", "nginx ")) for command in commands))

    def test_publish_tag_transfers_optional_catalog_secrets_without_logging_them(self):
        credentials = {
            "TMDB_API_READ_TOKEN": "synthetic-tmdb-token",
            "IGDB_CLIENT_ID": "synthetic-igdb-id",
            "IGDB_CLIENT_SECRET": "synthetic-igdb-secret",
            "GOOGLE_BOOKS_API_KEY": "synthetic-books-key",
        }
        result, commands = self.deploy(**self.release_inputs(), **credentials)
        self.assertEqual(result.returncode, 0, result.stderr)
        env_file = self.remote / "projects/oriens/.env"
        self.assertEqual(stat.S_IMODE(env_file.stat().st_mode), 0o600)
        for name, value in credentials.items():
            with self.subTest(name=name):
                self.assertIn(f"{name}='{value}'\n", env_file.read_text(encoding="utf-8"))
                self.assertNotIn(value, result.stdout + result.stderr + "\n".join(commands))

    def test_only_publish_tag_is_accepted(self):
        inputs = self.release_inputs()
        for phase in ("build", "publish"):
            with self.subTest(phase=phase):
                result, commands = self.deploy(phase, **inputs)
                self.assertNotEqual(result.returncode, 0)
                self.assertIn("Uso: scripts/deploy.sh publish-tag", result.stderr)
                self.assertEqual(commands, [])

    def test_proxy_is_installed_and_validated_before_api_replacement_and_spa(self):
        inputs = self.release_inputs()
        result, commands = self.deploy(ORIENS_NGINX_APPLY="true", WEB_ROOT="/var/www/oriens", **inputs)
        self.assertEqual(result.returncode, 0, result.stderr)
        stage = commands.index(f"scp {inputs['DEPLOY_CONFIG_DIR']}/oriens.conf "
                               "vps:projects/oriens/oriens-nginx.next.conf")
        reload = commands.index("nginx -s reload")
        start = next(index for index, command in enumerate(commands) if "--force-recreate api" in command)
        self.assertLess(stage, reload)
        self.assertEqual([command for command in commands[stage:reload] if command.startswith("nginx ")],
                         ["nginx -t", "nginx -t"])
        self.assertLess(reload, start)
        activation = next(index for index, command in enumerate(commands)
                          if command.endswith(f" {self.web}/index.html"))
        self.assertLess(start, activation)
        self.assertEqual(self.active_vhost.read_bytes(), self.vhost.read_bytes())
        self.assertFalse((self.remote / "projects/oriens/oriens-nginx.next.conf").exists())
        self.assertEqual((self.web / "index.html").read_text(encoding="utf-8"), "build output")

    def test_invalid_proxy_restores_vhost_and_aborts_before_starting_api(self):
        inputs = self.release_inputs()
        prior = self.remote / "projects/oriens"
        result, commands = self.deploy(ORIENS_NGINX_APPLY="true", WEB_ROOT="/var/www/oriens",
                                       FAIL_NGINX_VALIDATION="1", **inputs)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("A API atual foi preservada", result.stdout)
        self.assertNotIn("nginx -s reload", commands)
        self.assertFalse(any("--force-recreate api" in command for command in commands))
        self.assertEqual(self.active_vhost.read_text(encoding="utf-8"), "original vhost\n")
        self.assertEqual((prior / ".env").read_text(encoding="utf-8"), "original environment")
        self.assertFalse((prior / "oriens-nginx.next.conf").exists())
        self.assertEqual((self.web / "index.html").read_text(encoding="utf-8"), "old SPA")

    def test_proxy_rejects_unrecognized_flag_or_mismatched_web_settings(self):
        inputs = self.release_inputs()
        for settings in ({"ORIENS_NGINX_APPLY": "yes"}, {"ORIENS_NGINX_APPLY": "true"},
                         {"ORIENS_NGINX_APPLY": "true", "WEB_ROOT": "/var/www/oriens", "API_PORT": "8082"}):
            with self.subTest(settings=settings):
                result, commands = self.deploy(**settings, **inputs)
                self.assertNotEqual(result.returncode, 0)
                self.assertEqual(commands, [])

    def test_invalid_secret_preserves_remote_environment_and_skips_restart(self):
        result, commands = self.deploy(DB_PASSWORD="invalid'quote", **self.release_inputs())
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("DB_PASSWORD não pode conter aspas simples", result.stderr)
        self.assertNotIn("invalid'quote", result.stderr)
        prior = self.remote / "projects/oriens/.env"
        self.assertEqual(prior.read_text(encoding="utf-8"), "original environment")
        self.assertFalse(any(command.startswith("docker compose") for command in commands))

    def seed_previous_config(self):
        prior = self.remote / "projects/oriens"
        prior.mkdir(parents=True, exist_ok=True)
        (prior / ".env").write_text("original environment", encoding="utf-8")
        (prior / "docker-compose-prod.yml").write_text("original compose", encoding="utf-8")
        return prior

    def test_failed_readiness_preserves_previous_state_and_stops_unapproved_candidate(self):
        inputs = self.release_inputs()
        prior = self.remote / "projects/oriens"
        result, commands = self.deploy(FAIL_READINESS="1", **inputs)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("Rollback automático indisponível", result.stdout)
        self.assertIn("docker container stop oriens-api", commands)
        self.assertEqual((self.remote / "latest").read_text(encoding="utf-8"), "original image")
        self.assertFalse((self.remote / "running").exists())
        self.assertEqual((self.web / "index.html").read_text(encoding="utf-8"), "old SPA")
        self.assertEqual((prior / ".env").read_text(encoding="utf-8"), "original environment")
        self.assertEqual((prior / "docker-compose-prod.yml").read_text(encoding="utf-8"), "original compose")
        self.assertFalse((prior / ".env.next").exists())

    def test_failed_readiness_restores_only_exact_approved_previous_image(self):
        inputs = self.release_inputs()
        prior = self.remote / "projects/oriens"
        result, commands = self.deploy(FAIL_READINESS="1", TEST_CONTAINER_LOG="falha privada de prontidão",
                                       ROLLBACK_COMPATIBLE_PAIR=f"{IMAGE_TAG}:{PREVIOUS_TAG}", **inputs)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn(f"Versão anterior {PREVIOUS_TAG} restaurada e pronta", result.stdout)
        self.assertEqual((prior / ".deploy-last-readiness.log").read_text(), "falha privada de prontidão\n")
        self.assertNotIn("falha privada de prontidão", result.stdout + result.stderr)
        self.assertIn("docker compose --env-file .env -f docker-compose-prod.yml up -d --wait "
                      "--wait-timeout 360 api", commands)
        self.assertEqual((self.remote / "running").read_text(encoding="utf-8"), "original image")
        self.assertEqual((self.web / "index.html").read_text(encoding="utf-8"), "old SPA")

    def test_previous_image_with_wrong_revision_cannot_be_restored(self):
        result, commands = self.deploy(FAIL_READINESS="1", PREVIOUS_REVISION="c" * 40,
                                       ROLLBACK_COMPATIBLE_PAIR=f"{IMAGE_TAG}:{PREVIOUS_TAG}",
                                       **self.release_inputs())
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("Rollback automático indisponível", result.stdout)
        self.assertFalse(any(command.startswith("docker compose --env-file .env ") for command in commands))

    def test_upload_permissions_failure_leaves_running_image_untouched(self):
        inputs = self.release_inputs()
        running = self.remote / "running"
        result, commands = self.deploy(FAIL_PERMISSIONS="1", **inputs)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("Prepare as permissões", result.stdout)
        self.assertFalse(any(" up -d" in command for command in commands))
        self.assertEqual(running.read_text(encoding="utf-8"), "original image")

    def test_candidate_without_healthcheck_cannot_replace_the_running_image(self):
        inputs = self.release_inputs()
        prior = self.remote / "projects/oriens"
        result, commands = self.deploy(CANDIDATE_PROBE="NONE", **inputs)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("ter healthcheck", result.stdout)
        self.assertFalse(any(" up -d" in command for command in commands))
        self.assertEqual((prior / ".env").read_text(encoding="utf-8"), "original environment")

    def test_image_without_revision_label_reports_unknown(self):
        inputs = self.release_inputs()
        running = self.remote / "running"
        running.write_text("different image", encoding="utf-8")
        result, commands = self.deploy(MISSING_REVISION="1", **inputs)
        self.assertNotEqual(result.returncode, 0)
        # `index` on a missing label is empty with exit 0, never a blank revision.
        self.assertIn("tag latest: original image (revisão <sem imagem ou sem rótulo>)",
                      result.stdout)
        self.assertNotIn("(revisão )", result.stdout)
        self.assertFalse(any(" up -d" in command for command in commands))

    def test_running_image_must_match_latest_to_start_replacement(self):
        inputs = self.release_inputs()
        running = self.remote / "running"
        running.write_text("different image", encoding="utf-8")
        result, commands = self.deploy(**inputs)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("imagem em execução diverge da tag latest", result.stdout)
        self.assertIn(f"candidata:  candidate image (revisão {IMAGE_TAG})", result.stdout)
        self.assertIn(f"tag latest: original image (revisão {PREVIOUS_TAG})", result.stdout)
        self.assertIn("executando: different image (revisão <sem imagem ou sem rótulo>)",
                      result.stdout)
        self.assertFalse(any(" up -d" in command for command in commands))
        self.assertEqual(running.read_text(encoding="utf-8"), "different image")

    def test_unsafe_destination_fails_before_contacting_remote(self):
        result, commands = self.deploy(REMOTE_DIR="projects/oriens; exit 0", **self.release_inputs())
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("REMOTE_DIR", result.stderr)
        self.assertEqual(commands, [])

    def test_dynamic_or_invalid_port_fails_before_contacting_remote(self):
        inputs = self.release_inputs()
        for port in ("0", "65536", "08080", "127.0.0.1"):
            with self.subTest(port=port):
                result, commands = self.deploy(API_PORT=port, **inputs)
                self.assertNotEqual(result.returncode, 0)
                self.assertIn("API_PORT", result.stderr)
                self.assertEqual(commands, [])


if __name__ == "__main__":
    unittest.main()
