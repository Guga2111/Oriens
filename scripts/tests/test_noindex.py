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
    server = re.sub(r"#[^\n]*", "", vhost.split("server {")[1])
    # Split on braces and semicolons so one-line blocks parse like multi-line ones.
    stack, headers = [], {}
    for token in re.findall(r"[^{};]+[{;]|}", server):
        statement = " ".join(token.split())
        if statement == "}":
            if not stack:
                break
            stack.pop()
        elif statement.startswith("location") and statement.endswith("{"):
            stack.append(statement.removesuffix("{").strip())
            headers[stack[-1]] = []
        elif statement.endswith("{"):
            # Other blocks (if, limit_except) count toward the enclosing location.
            stack.append(stack[-1] if stack else None)
        elif statement.startswith("add_header") and stack and stack[-1]:
            headers[stack[-1]].append(statement.removeprefix("add_header ").removesuffix(";"))
        elif statement.startswith("include") and stack and stack[-1]:
            # An included file may hold add_header; the guard cannot see it, so it fails.
            headers[stack[-1]].append(statement)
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
