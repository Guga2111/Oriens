"""Exercise the actual publisher recovery script with synthetic Git and REST data."""

import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest


SCRIPT = Path(__file__).resolve().parents[1] / "resolve_release_publish.sh"
REVISION = "a" * 40
APP = "oriens-release-please"


@unittest.skipUnless(shutil.which("jq"), "jq is required for the workflow script")
class ReleasePublishTest(unittest.TestCase):
    def setUp(self):
        fixture = tempfile.TemporaryDirectory()
        self.addCleanup(fixture.cleanup)
        self.root = Path(fixture.name)
        self.output = self.root / "github-output"
        self.calls = self.root / "calls"
        (self.root / ".release-please-manifest.json").write_text('{"." : "1.0.0"}\n')
        self.release = {
            "tag_name": "v1.0.0", "draft": False, "prerelease": False,
            "author": {"login": APP + "[bot]"}, "assets": [],
        }
        commands = {
            "git": """#!/bin/bash
set -eu
case "$1" in
    rev-parse) printf '%s\\n' "$TEST_CHECKOUT" ;;
    show) printf '{"." : "%s"}\\n' "$TEST_PARENT_VERSION" ;;
    ls-remote)
        [[ "$3" == origin && "$4" == refs/tags/v1.0.0 ]]
        printf '%s\\trefs/tags/v1.0.0\\n' "$TEST_TAG_OBJECT"
        if [[ -n "$TEST_TAG_PEELED" ]]; then printf '%s\\trefs/tags/v1.0.0^{}\\n' "$TEST_TAG_PEELED"; fi
        ;;
    *) exit 2 ;;
esac
""",
            "gh": """#!/bin/bash
set -eu
printf '%s\\n' "$*" >> calls
[[ "$*" == "api repos/Guga2111/Oriens/releases/tags/v1.0.0" && "${TEST_ABSENT:-0}" == 0 ]]
cat release.json
""",
        }
        for name, source in commands.items():
            command = self.root / name
            command.write_text(source)
            command.chmod(0o700)
        self.env = {
            "PATH": f"{self.root}:{os.environ.get('PATH', os.defpath)}",
            "GITHUB_REPOSITORY": "Guga2111/Oriens",
            "GITHUB_EVENT_NAME": "push",
            "GITHUB_REF": "refs/heads/main",
            "GITHUB_WORKFLOW_REF": "Guga2111/Oriens/.github/workflows/release.yml@refs/heads/main",
            "GITHUB_SHA": REVISION,
            "GITHUB_OUTPUT": str(self.output),
            "RELEASE_APP_SLUG": APP,
            "TEST_CHECKOUT": REVISION,
            "TEST_PARENT_VERSION": "0.9.0",
            "TEST_TAG_OBJECT": REVISION,
            "TEST_TAG_PEELED": "",
        }

    def run_resolver(self, **overrides):
        (self.root / "release.json").write_text(json.dumps(self.release))
        self.output.write_text("")
        self.calls.write_text("")
        return subprocess.run(
            ["bash", str(SCRIPT)], cwd=self.root, env=dict(self.env, **overrides),
            capture_output=True, text=True, timeout=10, check=False,
        )

    def test_recovers_an_existing_app_release_without_a_proof_or_created_signal(self):
        result = self.run_resolver()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(self.output.read_text(), f"ready=true\ntag=v1.0.0\nrevision={REVISION}\n")

    def test_accepts_an_annotated_tag_peeled_to_the_event(self):
        self.assertEqual(self.run_resolver(TEST_TAG_OBJECT="b" * 40, TEST_TAG_PEELED=REVISION).returncode, 0)
        self.assertIn(f"revision={REVISION}", self.output.read_text())

    def test_refuses_a_different_tag_sha_before_looking_up_release(self):
        result = self.run_resolver(TEST_TAG_OBJECT="b" * 40)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("SHA exato da tag", result.stderr)
        self.assertEqual(self.calls.read_text(), "")
        self.assertEqual(self.output.read_text(), "")

    def test_skips_an_event_without_a_version_bump(self):
        self.assertEqual(self.run_resolver(TEST_PARENT_VERSION="1.0.0").returncode, 0)
        self.assertEqual(self.calls.read_text(), "")
        self.assertEqual(self.output.read_text(), "")

    def test_refuses_an_absent_or_unapproved_release(self):
        self.assertNotEqual(self.run_resolver(TEST_ABSENT="1").returncode, 0)
        for field, value in (("author", {"login": "other[bot]"}), ("draft", True), ("prerelease", True)):
            with self.subTest(field=field):
                original = self.release[field]
                self.release[field] = value
                self.assertNotEqual(self.run_resolver().returncode, 0)
                self.assertEqual(self.output.read_text(), "")
                self.release[field] = original

    def test_refuses_a_wrong_workflow_or_checkout(self):
        for overrides in (
            {"GITHUB_WORKFLOW_REF": "Guga2111/Oriens/.github/workflows/other.yml@refs/heads/main"},
            {"TEST_CHECKOUT": "b" * 40},
            {"GITHUB_EVENT_NAME": "workflow_dispatch"},
        ):
            with self.subTest(overrides=overrides):
                self.assertNotEqual(self.run_resolver(**overrides).returncode, 0)
                self.assertEqual(self.calls.read_text(), "")
                self.assertEqual(self.output.read_text(), "")


if __name__ == "__main__":
    unittest.main()
