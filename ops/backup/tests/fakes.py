#!/usr/bin/env python3
"""Fake docker/age for unit tests, selected by argv[0]. Never contacts a network service."""
import os
import sys
from pathlib import Path


def option(args, name):
    return args[args.index(name) + 1]


def docker(args):
    if "psql" in args:
        print(os.environ.get("FAKE_PG_META", "170006|16|36"))
    elif "pg_dump" in args:
        if os.environ.get("FAKE_DUMP_FAIL"):
            sys.exit(1)
        sys.stdout.buffer.write(b"PGDMP synthetic dump")
    return 0


def age(args):
    if "--encrypt" in args:
        Path(option(args, "--output")).write_bytes(b"AGE:" + sys.stdin.buffer.read())
    else:
        sys.stdout.buffer.write(Path(args[-1]).read_bytes().removeprefix(b"AGE:"))
    return 0


if __name__ == "__main__":
    tool = Path(sys.argv[0]).name
    sys.exit({"docker": docker, "age": age}[tool](sys.argv[1:]))
