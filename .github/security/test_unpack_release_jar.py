from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase, mock
from zipfile import BadZipFile, ZipFile, ZipInfo

import stat
import unpack_release_jar as extractor


def archive_bytes(files):
    output = BytesIO()
    with ZipFile(output, "w") as archive:
        for name, content in files:
            archive.writestr(name, content)
    return output.getvalue()


class UnpackReleaseJarTest(TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.output = self.root / "output"
        self.output.mkdir()
        self.jar = self.root / "app.jar"

    def extract(self, entries):
        self.jar.write_bytes(archive_bytes(entries))
        extractor.unpack(self.jar, self.output, extractor.ExtractionBudget())

    def test_exposes_application_and_nested_library_resources(self):
        leaf = archive_bytes([("library.properties", b"nested")])
        library = archive_bytes([("nested/data.bin", leaf)])
        self.extract([("BOOT-INF/classes/application.properties", b"app"),
                      ("BOOT-INF/lib/library.jar", library)])
        self.assertEqual(b"app", next(self.output.rglob("application.properties")).read_bytes())
        self.assertEqual(b"nested", next(self.output.rglob("library.properties")).read_bytes())

    def test_accepts_maven_directory_entries_with_nonstandard_mode_bits(self):
        directory = ZipInfo("META-INF/maven/")
        directory.create_system = 3
        directory.external_attr = 0o177755 << 16
        self.extract([(directory, b""), ("META-INF/maven/pom.xml", b"pom")])
        self.assertEqual(b"pom", next(self.output.rglob("pom.xml")).read_bytes())

    def test_rejects_non_empty_directory_entries(self):
        with self.assertRaises(ValueError):
            self.extract([("META-INF/hidden/", b"secret")])

    def test_rejects_path_traversal(self):
        with self.assertRaises(ValueError):
            self.extract([("../escaped.txt", b"unsafe")])
        self.assertEqual([], list(self.root.rglob("escaped.txt")))

    def test_rejects_symbolic_links(self):
        link = ZipInfo("link")
        link.create_system = 3
        link.external_attr = (stat.S_IFLNK | 0o777) << 16
        with self.assertRaises(ValueError):
            self.extract([(link, b"/outside")])

    def test_rejects_invalid_nested_archive(self):
        with self.assertRaises(BadZipFile):
            self.extract([("BOOT-INF/lib/broken.jar", b"not a JAR")])

    def test_rejects_archive_over_the_extraction_budget(self):
        with mock.patch.object(extractor, "MAX_BYTES", 4):
            with self.assertRaises(ValueError):
                self.extract([("data.txt", b"12345")])
        self.assertEqual([], list(self.output.rglob("data.txt")))

    def test_rejects_archive_beyond_the_nesting_limit(self):
        with mock.patch.object(extractor, "MAX_DEPTH", 0):
            with self.assertRaises(ValueError):
                self.extract([("nested.jar", archive_bytes([("data.txt", b"nested")]))])
