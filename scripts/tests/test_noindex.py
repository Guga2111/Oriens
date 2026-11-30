"""Guard the app's noindex policy: robots.txt and the versioned vhost."""

import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]


class NoIndexTest(unittest.TestCase):
    def test_robots_allows_crawling_so_noindex_is_read(self):
        lines = (ROOT / "apps/client/public/robots.txt").read_text(encoding="utf-8").splitlines()
        directives = [line.strip() for line in lines if line.strip() and not line.startswith("#")]
        self.assertEqual(directives, ["User-agent: *", "Allow: /"])

    def test_vhost_sends_noindex_header(self):
        vhost = (ROOT / "ops/nginx/oriens.conf").read_text(encoding="utf-8")
        self.assertRegex(vhost, r'add_header\s+X-Robots-Tag\s+"noindex"\s+always;')

    def test_no_location_overrides_server_headers(self):
        # A location with its own add_header stops inheriting the server's X-Robots-Tag.
        vhost = (ROOT / "ops/nginx/oriens.conf").read_text(encoding="utf-8").splitlines()
        nested = [line for line in vhost if line.strip().startswith("add_header") and not line.startswith("    add_header")]
        self.assertEqual(nested, [])


if __name__ == "__main__":
    unittest.main()
