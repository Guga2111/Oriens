"""Guard proxy anti-spoofing headers, rate limits and compose env defaults (#196)."""

import re
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]


def parse_https_locations():
    """Return each HTTPS location with its own and inherited proxy_set_header / proxy_pass / limit_req."""
    vhost = (ROOT / "ops/nginx/oriens.conf").read_text(encoding="utf-8")
    server = re.sub(r"#[^\n]*", "", vhost.split("server {")[1])
    stack = []
    locations = {}
    for token in re.findall(r"[^{};]+[{;]|}", server):
        stmt = " ".join(token.split())
        if stmt == "}":
            if not stack:
                break
            stack.pop()
        elif stmt.startswith("location") and stmt.endswith("{"):
            name = stmt.removesuffix("{").strip()
            parent = stack[-1] if stack else None
            locations[name] = {
                "parent": parent,
                "proxy_pass": False,
                "headers": [],
                "limit_req": [],
                "rules": [],
            }
            stack.append(name)
        elif stmt.endswith("{"):
            stack.append(stack[-1] if stack else None)
        elif stack and stack[-1]:
            entry = locations[stack[-1]]
            if not stmt.startswith(("proxy_pass ", "proxy_set_header ", "rewrite ")):
                entry["rules"].append(stmt)
            if stmt.startswith("proxy_pass "):
                entry["proxy_pass"] = True
            elif stmt.startswith("proxy_set_header "):
                entry["headers"].append(stmt.removeprefix("proxy_set_header ").removesuffix(";"))
            elif stmt.startswith("limit_req "):
                entry["limit_req"].append(stmt.removeprefix("limit_req ").removesuffix(";"))
    return locations


def effective_headers(locations, name):
    # Nginx inherits proxy_set_header from the parent only when the child declares none.
    current = name
    while current:
        if locations[current]["headers"]:
            return locations[current]["headers"]
        current = locations[current]["parent"]
    return []


class NginxVhostSecurityTest(unittest.TestCase):
    def test_every_proxy_pass_sets_forwarded_proto_and_clears_spoofable_headers(self):
        locations = parse_https_locations()
        proxied = [name for name, info in locations.items() if info["proxy_pass"]]
        self.assertGreaterEqual(len(proxied), 10)
        for name in proxied:
            headers = effective_headers(locations, name)
            self.assertIn("Host $host", headers, name)
            self.assertIn("X-Forwarded-Proto $scheme", headers, name)
            self.assertIn('X-Forwarded-Host ""', headers, name)
            self.assertIn('X-Forwarded-Port ""', headers, name)
            self.assertIn('Forwarded ""', headers, name)
            self.assertIn('Upgrade ""', headers, name)
            self.assertNotIn("Upgrade $http_upgrade", headers, name)
            self.assertNotIn("Connection 'upgrade'", headers, name)

    def test_only_mcp_clears_connection_header(self):
        locations = parse_https_locations()
        for name, info in locations.items():
            if not info["proxy_pass"]:
                continue
            headers = effective_headers(locations, name)
            if name in ("location = /mcp", "location /mcp/"):
                self.assertIn("Connection ''", headers, name)
            else:
                self.assertFalse(any(h.startswith("Connection ") for h in headers), (name, headers))

    def test_auth_and_register_routes_enforce_limit_req_with_429(self):
        vhost = (ROOT / "ops/nginx/oriens.conf").read_text(encoding="utf-8")
        self.assertRegex(vhost, r"limit_req_zone\s+\$binary_remote_addr\s+zone=oriens_auth:")
        self.assertRegex(vhost, r"limit_req_zone\s+\$binary_remote_addr\s+zone=oriens_register:")
        self.assertIn("limit_req_status 429;", vhost)
        locations = parse_https_locations()
        for route, zone in (
            ("location = /api/auth/login", "zone=oriens_auth"),
            ("location = /api/user/register", "zone=oriens_register"),
            ("location = /api/v1/auth/login", "zone=oriens_auth"),
            ("location = /api/v1/user/register", "zone=oriens_register"),
        ):
            self.assertIn(route, locations)
            self.assertTrue(locations[route]["proxy_pass"], route)
            self.assertTrue(any(zone in directive for directive in locations[route]["limit_req"]), route)

    def test_both_api_prefixes_have_the_same_locations_and_rules(self):
        # Oriens #178: a limit, body size or log rule on one prefix only would be skipped by calling the other.
        api = {name: info["rules"] for name, info in parse_https_locations().items() if "/api/" in name}
        self.assertEqual(api.pop("location ^~ /api/api/"), ["return 404;"])
        # Holds the shared proxy settings, which every location below inherits, /api/v1 included.
        self.assertEqual(api.pop("location /api/"), ["proxy_http_version 1.1;"])
        current = {name.replace("/api/v1/", "/api/"): api.pop(name) for name in list(api) if "/api/v1/" in name}
        self.assertEqual(current.pop("location /api/"), [])
        self.assertGreaterEqual(len(current), 6)
        self.assertEqual(current, api)

    def test_picture_urls_stored_without_the_api_prefix_redirect_to_the_api(self):
        # Oriens #185: rows saved before the fix point at /projects-pictures/, which the SPA fallback answered.
        vhost = (ROOT / "ops/nginx/oriens.conf").read_text(encoding="utf-8")
        self.assertRegex(vhost, r"location ~ \^/\(profile\|projects\)-pictures/ \{\s+return 308 /api\$request_uri;\s+\}")

    def test_picture_uploads_accept_the_size_the_api_accepts(self):
        # Nginx refuses bodies over 1 MB unless the location says otherwise; the API takes 2 MB images.
        vhost = (ROOT / "ops/nginx/oriens.conf").read_text(encoding="utf-8")
        for prefix in ("/api", "/api/v1"):
            route = f"location ~ ^{prefix}/(project/[0-9]+/picture|user/[0-9]+/avatar)$ {{"
            self.assertIn(route, vhost)
            self.assertIn("client_max_body_size 3m;", vhost.split(route)[1].split("}")[0])

    def test_compose_files_drop_jwt_secret_and_keep_safe_auth_defaults(self):
        for rel in ("ops/compose/docker-compose-prod.yml", "ops/compose/docker-compose.dev.yml"):
            text = (ROOT / rel).read_text(encoding="utf-8")
            # Oriens #196 PR6: attachments sign only with their own key, so JWT_SECRET is gone.
            self.assertNotIn("JWT_SECRET", text, rel)
            self.assertIn("ORIENS_ATTACHMENT_SIGNING_SECRET: ${ORIENS_ATTACHMENT_SIGNING_SECRET:-}", text, rel)
            self.assertIn("ORIENS_AUTH_REGISTRATION_ENABLED: ${ORIENS_AUTH_REGISTRATION_ENABLED:-false}", text, rel)
            # Oriens #196 PR5: the cookie session is the only login, so the flag is gone.
            self.assertNotIn("ORIENS_AUTH_SESSION_ENABLED", text, rel)
            self.assertNotIn("oriens_app", text, rel)


if __name__ == "__main__":
    unittest.main()
