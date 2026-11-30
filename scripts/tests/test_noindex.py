"""Guard the vhost headers: noindex everywhere, frame protection on the SPA only."""

import re
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
NOINDEX = 'X-Robots-Tag "noindex" always'
FRAMES = ("Content-Security-Policy \"frame-ancestors 'none'\" always", 'X-Frame-Options "DENY" always')


def https_locations():
    """Map each location of the HTTPS server to its own add_header values."""
    vhost = (ROOT / "ops/nginx/oriens.conf").read_text(encoding="utf-8")
    server = vhost.split("server {")[1]
    stack, headers = [], {}
    for line in server.splitlines():
        line = line.split("#")[0].strip()
        if line.startswith("location") and line.endswith("{"):
            stack.append(line.removesuffix("{").strip())
            headers[stack[-1]] = []
        elif line.startswith("add_header") and stack:
            headers[stack[-1]].append(re.sub(r"^add_header\s+|;$", "", line))
        if line.endswith("}") and stack:
            stack.pop()
    return headers


class NoIndexTest(unittest.TestCase):
    def test_robots_allows_crawling_so_noindex_is_read(self):
        lines = (ROOT / "apps/client/public/robots.txt").read_text(encoding="utf-8").splitlines()
        directives = [line.strip() for line in lines if line.strip() and not line.startswith("#")]
        self.assertEqual(directives, ["User-agent: *", "Allow: /"])

    def test_vhost_sends_noindex_header(self):
        vhost = (ROOT / "ops/nginx/oriens.conf").read_text(encoding="utf-8")
        self.assertRegex(vhost, r'\n    add_header\s+X-Robots-Tag\s+"noindex"\s+always;')

    def test_locations_with_headers_repeat_noindex(self):
        # A location with its own add_header stops inheriting the server's X-Robots-Tag.
        for location, values in https_locations().items():
            if values:
                self.assertIn(NOINDEX, values, location)

    def test_spa_refuses_framing(self):
        self.assertEqual(https_locations()["location /"], [NOINDEX, *FRAMES])

    def test_proxied_routes_leave_frame_headers_to_the_api(self):
        for location, values in https_locations().items():
            if location != "location /":
                self.assertEqual(values, [], location)


if __name__ == "__main__":
    unittest.main()
