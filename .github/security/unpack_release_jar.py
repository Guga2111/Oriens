"""Expose the files of a release JAR and its nested archives to Trivy."""

import shutil
import stat
import sys
from dataclasses import dataclass
from pathlib import Path, PurePosixPath
from tempfile import mkdtemp
from zipfile import BadZipFile, ZipFile, is_zipfile

MAX_DEPTH = 8
MAX_FILES = 200_000
MAX_BYTES = 1024**3
ARCHIVE_SUFFIXES = {".jar", ".zip", ".war", ".ear"}


@dataclass
class ExtractionBudget:
    files: int = 0
    size: int = 0

    def reserve(self, size):
        self.files += 1
        self.size += size
        if self.files > MAX_FILES or self.size > MAX_BYTES:
            raise ValueError("Archive extraction budget exceeded")


def unpack(archive, destination, budget, depth=0):
    if depth > MAX_DEPTH:
        raise ValueError("Archive nesting limit exceeded")

    # Separate archive roots prevent an entry from colliding with another archive's files.
    output = Path(mkdtemp(prefix="archive-", dir=destination))
    with ZipFile(archive) as jar:
        for entry in jar.infolist():
            budget.reserve(entry.file_size)
            path = PurePosixPath(entry.filename)
            kind = stat.S_IFMT(entry.external_attr >> 16)
            if (
                not path.parts
                or path.is_absolute()
                or ".." in path.parts
                or "\\" in entry.filename
                or kind == stat.S_IFLNK
            ):
                raise ValueError("Unsafe archive entry")
            # Some Maven archives use nonstandard mode bits on directory entries.
            if entry.is_dir():
                if entry.file_size:
                    raise ValueError("Non-empty directory entry")
                continue
            if kind not in (0, stat.S_IFREG):
                raise ValueError("Non-regular archive file")
            target = output.joinpath(*path.parts)
            target.parent.mkdir(parents=True, exist_ok=True)
            with jar.open(entry) as data, target.open("xb") as file:
                shutil.copyfileobj(data, file)
            # A valid ZIP is scanned even if it has an unconventional extension.
            if target.suffix.lower() in ARCHIVE_SUFFIXES or is_zipfile(target):
                unpack(target, destination, budget, depth + 1)


def main():
    archive = Path(sys.argv[1])
    destination = Path(sys.argv[2])
    try:
        destination.mkdir()
        budget = ExtractionBudget()
        unpack(archive, destination, budget)
        if not budget.size:
            raise ValueError("Empty application archive")
    except (OSError, BadZipFile, RuntimeError, ValueError) as error:
        # Do not echo paths or values from the archive into public CI logs.
        raise SystemExit(f"Falha ao preparar o JAR para o Trivy ({type(error).__name__}).")


if __name__ == "__main__":
    main()
