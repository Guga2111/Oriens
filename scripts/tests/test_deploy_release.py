"""Validate the release manifest and dispatch with synthetic metadata only."""

import copy
import hashlib
from io import BytesIO, StringIO
import json
from pathlib import Path
import subprocess
import sys
import tarfile
import tempfile
import unittest
from unittest.mock import patch


sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from deploy_release import IMAGE_REPOSITORY, main, validate_dispatch, validate_release, verify_attestation, verify_spa


TAG = "v1.0.0"
ARCHIVE = f"oriens-spa-{TAG}.tar.gz"
PROOF = f"oriens-release-proof-{TAG}.json"
REVISION = "c" * 40
SPA_SHA = "a" * 64
IMAGE = IMAGE_REPOSITORY + "@sha256:" + "b" * 64
MANIFEST = {"tag": TAG, "revision": REVISION, "image": IMAGE, "spa_sha256": SPA_SHA}
VERIFIED_BYTES = json.dumps(MANIFEST).encode()
DISPATCH = {
    "GITHUB_REPOSITORY": "Guga2111/Oriens",
    "GITHUB_EVENT_NAME": "workflow_dispatch",
    "GITHUB_REF": "refs/heads/main",
    "GITHUB_ACTOR": "Guga2111",
    "GITHUB_TRIGGERING_ACTOR": "Guga2111",
}
RELEASE = {
    "tag_name": TAG,
    "draft": False,
    "prerelease": False,
    "assets": [
        {"name": ARCHIVE, "digest": "sha256:" + SPA_SHA},
        {"name": ARCHIVE + ".sha256",
         "digest": "sha256:" + hashlib.sha256(f"{SPA_SHA}  {ARCHIVE}\n".encode()).hexdigest()},
        {"name": PROOF, "digest": "sha256:" + hashlib.sha256(VERIFIED_BYTES).hexdigest()},
    ],
}


class DeployReleaseTest(unittest.TestCase):
    def test_dispatch_validates_main_and_both_actors(self):
        validate_dispatch(TAG, DISPATCH)
        for field, value in (
            ("GITHUB_REPOSITORY", "Example/Oriens"),
            ("GITHUB_EVENT_NAME", "push"),
            ("GITHUB_REF", "refs/tags/v1.0.0"),
            ("GITHUB_ACTOR", "Example"),
            ("GITHUB_TRIGGERING_ACTOR", "Example"),
        ):
            with self.subTest(field=field), self.assertRaises(ValueError):
                validate_dispatch(TAG, dict(DISPATCH, **{field: value}))

    def test_dispatch_rejects_branch_sha_and_unstable_version(self):
        for tag in ("main", "a" * 40, "v1.0.0-rc.1"):
            with self.subTest(tag=tag), self.assertRaises(ValueError):
                validate_dispatch(tag, DISPATCH)

    def test_release_reads_digests_from_attested_manifest_regardless_of_notes(self):
        release = dict(RELEASE, body="Notas editadas com um digest diferente.")
        self.assertEqual(validate_release(TAG, REVISION, release, VERIFIED_BYTES), (IMAGE, SPA_SHA))

    def test_release_rejects_incomplete_or_mismatched_metadata(self):
        for field, value in (
            ("draft", True),
            ("prerelease", True),
            ("tag_name", "v1.0.1"),
            ("assets", RELEASE["assets"][:1]),
            ("assets", RELEASE["assets"][:2]),
            ("assets", RELEASE["assets"] + RELEASE["assets"][:1]),
        ):
            with self.subTest(field=field), self.assertRaises(ValueError):
                validate_release(TAG, REVISION, dict(RELEASE, **{field: value}), VERIFIED_BYTES)
        release = copy.deepcopy(RELEASE)
        release["assets"][0]["digest"] = "sha256:" + "0" * 64
        with self.assertRaises(ValueError):
            validate_release(TAG, REVISION, release, VERIFIED_BYTES)

    def test_release_rejects_wrong_revision_or_changed_manifest_bytes(self):
        with self.assertRaisesRegex(ValueError, "SHA do manifesto"):
            validate_release(TAG, "d" * 40, RELEASE, VERIFIED_BYTES)
        edited = json.dumps(dict(MANIFEST, image=IMAGE_REPOSITORY + "@sha256:" + "d" * 64)).encode()
        with self.assertRaisesRegex(ValueError, "divergem do manifesto"):
            validate_release(TAG, REVISION, RELEASE, edited)

    def test_verification_pins_both_source_and_signer_to_the_tag_commit(self):
        proof = Path(PROOF)
        with patch("deploy_release.subprocess.run", return_value=subprocess.CompletedProcess([], 0)) as run:
            verify_attestation(proof, REVISION)
        self.assertEqual(run.call_args.args[0], [
            "gh", "attestation", "verify", str(proof), "--repo", "Guga2111/Oriens",
            "--signer-workflow", "Guga2111/Oriens/.github/workflows/release-artifacts.yml",
            "--source-ref", "refs/heads/main", "--source-digest", REVISION,
            "--signer-digest", REVISION, "--deny-self-hosted-runners",
        ])

    def test_resolution_uses_manifest_bytes_only_after_successful_verification(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            manifest = root / PROOF
            manifest.write_bytes(VERIFIED_BYTES)
            release = root / "release.json"
            release.write_text(json.dumps(RELEASE))
            argv = ["deploy_release.py", "resolve", TAG, REVISION, str(release), str(manifest)]
            with (patch.object(sys, "argv", argv), patch.object(sys, "stdout", new_callable=StringIO) as out,
                  patch("deploy_release.subprocess.run", return_value=subprocess.CompletedProcess([], 0))):
                main()
                self.assertEqual(out.getvalue(), f"image={IMAGE}\nspa_sha256={SPA_SHA}\n")
            with (patch.object(sys, "argv", argv), patch.object(sys, "stdout", new_callable=StringIO) as out,
                  patch.object(sys, "stderr", new_callable=StringIO),
                  patch("deploy_release.validate_release") as validate,
                  patch("deploy_release.subprocess.run", return_value=subprocess.CompletedProcess([], 1))):
                with self.assertRaises(SystemExit):
                    main()
                validate.assert_not_called()
                self.assertEqual(out.getvalue(), "")

    def test_verify_spa_checks_file_checksum_asset_and_index(self):
        with tempfile.TemporaryDirectory() as tmp:
            archive = Path(tmp) / ARCHIVE
            checksum = archive.with_name(archive.name + ".sha256")

            def create_archive(filename):
                with tarfile.open(archive, "w:gz") as contents:
                    item = tarfile.TarInfo(filename)
                    item.size = 2
                    contents.addfile(item, BytesIO(b"ok"))
                digest = hashlib.sha256(archive.read_bytes()).hexdigest()
                checksum.write_text(f"{digest}  {ARCHIVE}\n")
                return digest

            digest = create_archive("./index.html")
            verify_spa(archive, digest)
            archive.write_bytes(archive.read_bytes() + b"changed")
            with self.assertRaises(ValueError):
                verify_spa(archive, digest)
            digest = create_archive("./index.html")
            checksum.write_text(f"{digest}  wrong.tar.gz\n")
            with self.assertRaises(ValueError):
                verify_spa(archive, digest)
            digest = create_archive("./only-asset.css")
            with self.assertRaises(ValueError):
                verify_spa(archive, digest)


if __name__ == "__main__":
    unittest.main()
