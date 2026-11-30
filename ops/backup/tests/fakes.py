#!/usr/bin/env python3
"""Fake docker/age/aws for unit tests, selected by argv[0]. Never contacts a network service."""
import base64
import hashlib
import json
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


def aws(args):
    # The backup gives the AWS CLI a clean environment, so the fake reads its settings beside bin/.
    root = Path(sys.argv[0]).parent.parent
    store = root / "s3"
    fail = (root / "aws-fail").read_text() if (root / "aws-fail").exists() else ""
    key = option(args, "--key")
    target = store / key
    if "put-object" in args:
        if fail == "put":
            print("An error occurred (InternalError)", file=sys.stderr)
            return 255
        body = Path(option(args, "--body")).read_bytes()
        if base64.b64encode(hashlib.md5(body).digest()).decode() != option(args, "--content-md5"):
            print("An error occurred (BadDigest)", file=sys.stderr)
            return 255
        if target.exists():  # bucket lock: no overwrite
            print("An error occurred (ObjectLockedByBucketPolicy)", file=sys.stderr)
            return 255
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(body)
        if fail == "landed":  # the write succeeded but the response was lost
            print("An error occurred (RequestTimeout)", file=sys.stderr)
            return 255
        print(json.dumps({"ETag": "x"}))
    elif "head-object" in args:
        if not target.exists():
            print("An error occurred (404) when calling the HeadObject operation", file=sys.stderr)
            return 255
        size = target.stat().st_size + (1 if fail == "size" else 0)
        print(json.dumps({"ContentLength": size}))
    elif "get-object" in args:
        Path(args[-1]).write_bytes(target.read_bytes())
        print(json.dumps({"ContentLength": target.stat().st_size}))
    return 0


if __name__ == "__main__":
    tool = Path(sys.argv[0]).name
    sys.exit({"docker": docker, "age": age, "aws": aws}[tool](sys.argv[1:]))
