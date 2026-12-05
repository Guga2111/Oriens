"""Validate the release manifest and dispatch with synthetic metadata only."""

import copy
import hashlib
from io import BytesIO
from pathlib import Path
import sys
import tarfile
import tempfile
import unittest


sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from deploy_release import IMAGE_REPOSITORY, validate_dispatch, validate_release, verify_spa


TAG = "v1.0.0"
ARCHIVE = f"oriens-spa-{TAG}.tar.gz"
SPA_SHA = "a" * 64
IMAGE = IMAGE_REPOSITORY + "@sha256:" + "b" * 64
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
    "body": f"## Artefatos verificados\n\n<!-- oriens-release-artifacts -->\n"
            f"- API (OCI): {IMAGE}\n- SPA: {ARCHIVE} (SHA-256: {SPA_SHA})\n",
    "assets": [
        {"name": ARCHIVE, "digest": "sha256:" + SPA_SHA},
        {"name": ARCHIVE + ".sha256",
         "digest": "sha256:" + hashlib.sha256(f"{SPA_SHA}  {ARCHIVE}\n".encode()).hexdigest()},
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

    def test_release_resolves_r2_metadata(self):
        self.assertEqual(validate_release(TAG, RELEASE), (IMAGE, SPA_SHA))

    def test_release_rejects_incomplete_or_mismatched_metadata(self):
        for field, value in (
            ("draft", True),
            ("prerelease", True),
            ("tag_name", "v1.0.1"),
            ("body", "Release ainda sem artefatos."),
            ("body", RELEASE["body"] + RELEASE["body"]),
            ("assets", RELEASE["assets"][:1]),
            ("assets", RELEASE["assets"] + RELEASE["assets"][:1]),
        ):
            with self.subTest(field=field), self.assertRaises(ValueError):
                validate_release(TAG, dict(RELEASE, **{field: value}))
        release = copy.deepcopy(RELEASE)
        release["assets"][0]["digest"] = "sha256:" + "0" * 64
        with self.assertRaises(ValueError):
            validate_release(TAG, release)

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
