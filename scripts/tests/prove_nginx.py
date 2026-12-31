"""Exercise the versioned vhost on disposable Docker services or a local Nginx binary."""

import base64
from email.parser import BytesHeaderParser
import hashlib
import http.client
import json
from pathlib import Path
import socket
import ssl
import subprocess
import sys
import tempfile
import time
from urllib.parse import parse_qs, urlencode, urlsplit
import uuid


ROOT = Path(__file__).resolve().parents[2]
HOST = "oriens.luisgosampaio.com"
ORIGIN = f"https://{HOST}"
ACTIVE = "/etc/nginx/sites-available/oriens"
TLS = f"/etc/letsencrypt/live/{HOST}"
INSTALLER = "/proof/install-nginx.sh"
VHOST = "/proof/oriens.conf"
ORIGINAL = f'server {{ listen 80; server_name {HOST}; return 200 "original"; }}'
VIDEO_LIMIT = 20 * 1024 * 1024
SPOOF_HEADERS = {
    "X-Forwarded-Proto": "http",
    "X-Forwarded-Host": "evil.invalid",
    "X-Forwarded-Port": "9999",
    "Forwarded": "for=203.0.113.9;host=evil.invalid;proto=http",
    "Upgrade": "websocket",
    "Connection": "upgrade",
}
# The only API prefix (ADR 023). It reaches the API as is.
V1 = "/api/v1"
API_PATHS = (
    ("GET", "/ping"),
    ("POST", "/auth/login"),
    ("POST", "/user/register"),
    ("POST", "/task/42/attachments"),
    ("GET", "/task/attachments/content/1/file"),
    ("PUT", "/project/42/picture"),
    ("PUT", "/user/42/avatar"),
    ("PUT", "/health/exercises/custom/42/photos/START"),
    ("GET", "/health/exercises/custom/photos/content/00000000-0000-0000-0000-000000000000"),
    ("PUT", "/health/meals/42/photo"),
    ("GET", "/health/meals/photos/content/00000000-0000-0000-0000-000000000000"),
    ("GET", "/integrations/mcp/ping"),
)
PROXIED_PATHS = (
    *((method, V1 + path, V1 + path, "api") for method, path in API_PATHS),
    ("GET", "/api/profile-pictures/7_a.png", "/profile-pictures/7_a.png", "api"),
    ("GET", "/api/projects-pictures/9_b.webp", "/projects-pictures/9_b.webp", "api"),
    ("GET", "/oauth2/authorize", "/oauth2/authorize", "oauth"),
    ("GET", "/.well-known/oauth-authorization-server", "/.well-known/oauth-authorization-server", "oauth"),
    ("POST", "/mcp", "/mcp", "mcp"),
    ("GET", "/mcp/sse", "/mcp/sse", "mcp"),
)


def echo_upstream_server(port):
    return f"""
server {{
    listen 127.0.0.1:{port};
    access_log off;
    default_type application/json;
    return 200 '{{"uri":"$request_uri","host":"$http_host","xfp":"$http_x_forwarded_proto","xfh":"$http_x_forwarded_host","xfport":"$http_x_forwarded_port","fwd":"$http_forwarded","upgrade":"$http_upgrade","conn":"$http_connection","xrip":"$http_x_real_ip","xff":"$http_x_forwarded_for"}}';
}}
"""


# Paths from before /api/v1, plain and disguised. None may reach the API: the echo upstream would answer 200.
OLD_PATHS = (
    *("/api" + path for _, path in API_PATHS),
    "/api/", "/api/v1x/ping", "/api/v2/ping", "/api/actuator/prometheus", "/api/v3/api-docs", "/api/mcp", "/api/oauth2/token",
    "/api/api/v1/auth/login", "/api//api/v1/auth/login", "/api/%61pi/v1/user/register", "/api/api/api/v1/auth/login",
    "//api/auth/login", "/api//auth/login", "/%61pi/auth/login", "/api/%61uth/login", "/api%2Fauth/login", "/api/./auth/login",
    "/api/v1/../auth/login", "/api/v1/%2e%2e/auth/login", "/api/v1/..%2Fauth/login", "/api/%2576%31/auth/login",
    "/api/profile-pictures/../auth/login", "/api/profile-pictures/%2e%2e/auth/login", "/api/profile-pictures-x/1.png",
    "/api/auth/login;x=1",
)


def docker(*args, data=None, check=True):
    return subprocess.run(["docker", *args], input=data, capture_output=True, check=check, timeout=85)


def wait_until(predicate):
    for _ in range(100):
        if predicate():
            return
        time.sleep(0.6)
    raise RuntimeError("Tempo esgotado aguardando o ambiente descartável.")


def app_headers(headers):
    # Exactly one copy each: Nginx sends them on the SPA, the API on proxied routes (#155).
    return (headers.get_all("X-Robots-Tag") == ["noindex"]
            and headers.get_all("Content-Security-Policy") == ["frame-ancestors 'none'"]
            and headers.get_all("X-Frame-Options") == ["DENY"])


def mount(path, destination):
    return f"type=bind,src={ROOT / path},dst={destination},readonly"


def verify_proxy_security(request_fn):
    """Prove anti-spoofing headers across every proxy_pass block and 429 burst limits."""
    for method, public_path, expected_uri, kind in PROXIED_PATHS:
        data = b"{}" if method in ("POST", "PUT") else None
        status, headers, body = request_fn(public_path, method=method, data=data, headers=SPOOF_HEADERS)
        assert status == 200, (public_path, status, body)
        assert headers.get_all("X-Robots-Tag") == ["noindex"], (public_path, headers.get_all("X-Robots-Tag"))
        seen = json.loads(body.decode("utf-8"))
        assert seen["uri"] == expected_uri, (public_path, seen)
        assert seen["host"] == HOST, (public_path, seen)
        assert seen["xfp"] == "https", (public_path, seen)
        assert seen["xfh"] == "", (public_path, seen)
        assert seen["xfport"] == "", (public_path, seen)
        assert seen["fwd"] == "", (public_path, seen)
        assert seen["upgrade"] == "", (public_path, seen)
        assert seen["xrip"] == "127.0.0.1", (public_path, seen)
        assert seen["xff"].endswith("127.0.0.1"), (public_path, seen)
        if kind == "mcp":
            assert seen["conn"] == "", (public_path, seen)
        else:
            assert seen["conn"].lower() != "upgrade", (public_path, seen)

    # Picture URLs stored before the /api prefix reach the API instead of the SPA fallback (#185).
    for picture in ("/profile-pictures/7_a.png", "/projects-pictures/9_b.webp"):
        status, headers, _ = request_fn(picture)
        assert status == 308 and urlsplit(headers["Location"]).path == "/api" + picture, (picture, status)
        assert headers.get_all("X-Robots-Tag") == ["noindex"], picture
    for path, size, expected in (("/project/42/picture", 2 * 1024 * 1024 + 512, 200),
                                 ("/user/42/avatar", 2 * 1024 * 1024 + 512, 200),
                                 ("/user/42/avatar", 3 * 1024 * 1024 + 1, 413),
                                 ("/health/exercises/custom/42/photos/END", 2 * 1024 * 1024 + 512, 200),
                                 ("/health/exercises/custom/42/photos/END", 3 * 1024 * 1024 + 1, 413),
                                 ("/health/meals/42/photo", 2 * 1024 * 1024 + 512, 200),
                                 ("/health/meals/42/photo", 3 * 1024 * 1024 + 1, 413),
                                 ("/task/42/attachments", VIDEO_LIMIT, 200),
                                 ("/task/42/attachments", VIDEO_LIMIT + 1, 413),
                                 ("/ping", 1024 * 1024 + 1, 413)):
        status, _, _ = request_fn(V1 + path, method="PUT", data=b"x" * size)
        assert status == expected, (path, size, status)

    for path in OLD_PATHS:
        for method in ("GET", "POST"):
            status, headers, body = request_fn(path, method=method, data=b"{}" if method == "POST" else None)
            assert status == 404 and b'"uri"' not in body, (method, path, status)
            assert headers.get_all("X-Robots-Tag") == ["noindex"], path

    # One budget per client: burst + 1 requests, counting the ones above. The refused old paths spend none of it.
    # oriens_auth: rate=10r/m burst=5; oriens_register: rate=5r/m burst=3, both nodelay.
    for path, budget in (("/auth/login", 6), ("/user/register", 4)):
        statuses = [request_fn(V1 + path, method="POST", data=b"{}")[0] for _ in range(budget + 2)]
        assert set(statuses) == {200, 429} and statuses.count(200) <= budget, (path, statuses)
        for disguise in (V1 + path, V1 + path.replace("/", "//"), V1 + path.replace("r", "%72").replace("l", "%6c")):
            status, headers, _ = request_fn(disguise, method="POST", data=b"{}")
            if status == 200:  # One slot may drain meanwhile, and the next is at least 6 s away.
                status, headers, _ = request_fn(disguise, method="POST", data=b"{}")
            assert status == 429, (disguise, status)
            assert headers.get_all("X-Robots-Tag") == ["noindex"], disguise

    # Unrelated API routes stay available while auth/register buckets are saturated.
    api_status, _, _ = request_fn(V1 + "/ping")
    assert api_status == 200, api_status


class ProxyProof:
    def __init__(self, api_image, nginx_image):
        self.network = f"oriens-vhost-proof-{uuid.uuid4().hex[:10]}"
        self.db = f"{self.network}-db"
        self.api = f"{self.network}-api"
        self.nginx = f"{self.network}-nginx"
        self.uploads = f"{self.network}-uploads"
        self.api_image = api_image
        self.nginx_image = nginx_image
        self.protocol = "2"

    def start(self):
        docker("network", "create", "--internal", self.network)
        docker("run", "-d", "--name", self.db, "--network", self.network, "--memory", "256m",
               "--tmpfs", "/var/lib/postgresql/data", "-e", "POSTGRES_PASSWORD=synthetic",
               "-e", "POSTGRES_DB=oriens_proxy_proof", "postgres:15-alpine")
        wait_until(lambda: docker("exec", self.db, "pg_isready", "-h", "127.0.0.1", "-U", "postgres",
                                  check=False).returncode == 0)
        self.serve(self.api_image)
        assert b"nginx/1.24.0 (Ubuntu)" in docker("exec", self.nginx, "nginx", "-v").stderr

    def serve(self, api_image):
        """Start this API, and Nginx in its network, over the current database. Replaces the pair already running."""
        for name in (self.nginx, self.api):
            docker("rm", "-f", name, check=False)
        docker("run", "-d", "--name", self.api, "--network", self.network, "--cpus", "1", "--memory", "512m",
               "-e", "SPRING_PROFILES_ACTIVE=prod", "-e", "ORIENS_AUTH_REGISTRATION_ENABLED=true",
               "-v", f"{self.uploads}:/opt/oriens-uploads", "-e", f"ORIENS_ATTACHMENT_SIGNING_SECRET={'x' * 64}",
               "-e", f"DB_URL=jdbc:postgresql://{self.db}:5432/oriens_proxy_proof",
               "-e", "DB_USER=postgres", "-e", "DB_PASSWORD=synthetic",
               "-e", "ORIENS_MCP_ENABLED=true", "-e", f"ORIENS_MCP_ISSUER={ORIGIN}",
               "-e", f"ORIENS_MCP_FRONTEND={ORIGIN}", "-e", f"ORIENS_MCP_ENCRYPTIONPASSWORD={'y' * 40}",
               "-e", "ORIENS_MCP_CODEXREDIRECTS=http://127.0.0.1/callback",
               "-e", "ORIENS_MCP_CLAUDEREDIRECTS=http://localhost:8765/callback",
               "-e", f"ORIENS_MCP_ENCRYPTIONSALT={'ab' * 16}", api_image)
        wait_until(self.api_ready)
        setup = '''
            mkdir -p /var/www/oriens/assets "$1"
            printf '<html>SPA sintética</html>' > /var/www/oriens/index.html
            cp /proof/robots.txt /var/www/oriens/robots.txt
            printf 'ssl_protocols TLSv1.2 TLSv1.3;\n' > /etc/letsencrypt/options-ssl-nginx.conf
            openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj "/CN=$2" \
                -addext "subjectAltName=DNS:$2" -keyout "$1/privkey.pem" -out "$1/fullchain.pem"
            openssl dhparam -dsaparam -out /etc/letsencrypt/ssl-dhparams.pem 2048
            rm /etc/nginx/sites-enabled/default
            printf '%s\n' "$4" > "$3"
            ln -s "$3" /etc/nginx/sites-enabled/oriens
            exec nginx -g 'daemon off;'
        '''
        docker("run", "-d", "--name", self.nginx, "--network", f"container:{self.api}", "--memory", "160m",
               "--mount", mount("scripts/install-nginx.sh", INSTALLER),
               "--mount", mount("ops/nginx/oriens.conf", VHOST),
               "--mount", mount("apps/client/public/robots.txt", "/proof/robots.txt"), self.nginx_image,
               "bash", "-ec", setup, "_", TLS, HOST, ACTIVE, ORIGINAL)
        wait_until(lambda: self.request("/", tls=False)[0] == 200)

    def api_ready(self):
        if docker("exec", self.api, "bash", "/app/healthcheck.sh", check=False).returncode == 0:
            return True
        if docker("inspect", "--format", "{{.State.Status}}", self.api).stdout.strip() == b"exited":
            logs = docker("logs", "--tail", "25", self.api)
            raise RuntimeError((logs.stdout + logs.stderr).decode())
        return False

    def stop(self):
        for name in (self.nginx, self.api, self.db):
            docker("rm", "-f", name, check=False)
        docker("volume", "rm", self.uploads, check=False)
        docker("network", "rm", self.network, check=False)

    def request(self, path, method="GET", data=None, headers=None, tls=True):
        headers = {"Expect": "", **(headers or {})}
        if isinstance(data, dict):
            data = json.dumps(data).encode()
            headers["Content-Type"] = "application/json"
        scheme, port = ("https", 443) if tls else ("http", 80)
        version = self.protocol if tls else "1.1"
        args = ["exec", "-i", self.nginx, "curl", "-sS", "-i", f"--http{version}", "--noproxy", "*", "--max-time", "15",
                "--resolve", f"{HOST}:{port}:127.0.0.1", "--cacert", f"{TLS}/fullchain.pem", "-X", method]
        for name, value in headers.items():
            args.extend(("-H", f"{name}: {value}"))
        if data is not None:
            args.extend(("--data-binary", "@-"))
        response = docker(*args, f"{scheme}://{HOST}{path}", data=data, check=False)
        if response.returncode:
            return 0, {}, b""
        head, _, body = response.stdout.partition(b"\r\n\r\n")
        status_line, _, fields = head.partition(b"\r\n")
        # ALPN must give what the client asked for: a silent fallback would prove the wrong protocol.
        assert not tls or status_line.startswith(f"HTTP/{version} ".encode()), (path.split("?")[0], status_line)
        return int(status_line.split()[1]), BytesHeaderParser().parsebytes(fields), body

    def expect(self, expected, path, **kwargs):
        status, headers, body = self.request(path, **kwargs)
        assert status == expected, (path.split("?")[0], status, expected)
        return headers, body

    def install(self, config, check=True):
        return docker("exec", "-i", self.nginx, "bash", INSTALLER, data=config, check=check)

    def routes(self):
        vhost = (ROOT / "ops/nginx/oriens.conf").read_bytes()
        first = self.install(vhost).stdout.decode().split()[-1].removesuffix(".")
        wait_until(lambda: self.request("/", tls=False)[0] == 301)
        redirect, _ = self.expect(301, "/config?mcpFlow=synthetic-http-query", tls=False)
        assert redirect["Location"] == ORIGIN + "/config?mcpFlow=synthetic-http-query"
        headers, body = self.expect(200, "/deep/link")
        assert b"SPA sint" in body and app_headers(headers)
        assert app_headers(self.expect(403, "/assets/")[0])
        assert self.expect(200, "/robots.txt")[1].strip() == b"User-agent: *\nAllow: /"
        docker("exec", self.nginx, "mv", "/var/www/oriens/index.html", "/tmp/proof-index.html")
        assert app_headers(self.expect(500, "/config?mcpFlow=synthetic-spa-error")[0])
        docker("exec", self.nginx, "mv", "/tmp/proof-index.html", "/var/www/oriens/index.html")
        api, body = self.expect(401, V1 + "/user/me")
        assert api["Content-Type"].startswith("application/problem+json") and app_headers(api)
        assert api["X-Request-Id"] == json.loads(body)["traceId"]
        assert b"jvm_memory_used_bytes" not in self.expect(401, V1 + "/actuator/prometheus")[1]
        assert b"jvm_memory_used_bytes" in docker("exec", self.nginx, "curl", "-fsS", "--noproxy", "*",
                                                 "http://127.0.0.1:8081/actuator/prometheus").stdout
        assert b"synthetic-http-query" not in self.logs() and b"synthetic-spa-error" not in self.logs()
        return vhost, first

    def login(self):
        credentials = {"email": f"{uuid.uuid4()}@example.invalid", "password": "synthetic-password"}
        cookies = {}

        def keep(headers):
            cookies.update(cookie.split(";", 1)[0].split("=", 1) for cookie in headers.get_all("Set-Cookie"))
            return {"Cookie": "; ".join(f"{name}={value}" for name, value in cookies.items()),
                    "X-XSRF-TOKEN": cookies["__Host-XSRF-TOKEN"]}

        csrf = keep(self.expect(200, V1 + "/auth/csrf")[0])
        self.expect(403, V1 + "/auth/login", method="POST", data=credentials)
        self.expect(201, V1 + "/user/register", method="POST", data={**credentials, "name": "Proxy Proof"}, headers=csrf)
        headers, user = self.expect(200, V1 + "/auth/login", method="POST", data=credentials, headers=csrf)
        return keep(headers), json.loads(user)["id"]

    def oauth(self, session):
        issuer_headers, issuer = self.expect(200, "/.well-known/oauth-authorization-server")
        resource_headers, resource = self.expect(200, "/.well-known/oauth-protected-resource/mcp")
        assert app_headers(issuer_headers) and app_headers(resource_headers)
        assert json.loads(issuer)["issuer"] == ORIGIN
        assert json.loads(resource)["resource"] == ORIGIN + "/mcp"
        for path in ("/mcp", "/mcp/"):
            headers, _ = self.expect(401, path)
            assert "oauth-protected-resource/mcp" in headers["WWW-Authenticate"] and app_headers(headers)
        callback = "http://127.0.0.1:54321/callback"
        verifier = "a" * 64
        challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).decode().rstrip("=")
        query = urlencode(dict(response_type="code", client_id="oriens-codex", redirect_uri=callback,
                               scope="mcp:context", state="synthetic-oauth-state", resource=ORIGIN + "/mcp",
                               code_challenge=challenge, code_challenge_method="S256"))
        headers, _ = self.expect(302, "/oauth2/authorize?" + query)
        assert app_headers(headers)
        flow = urlsplit(headers["Location"])
        assert flow.path == "/config"
        self.expect(200, flow.path + "?" + flow.query)
        flow_id = parse_qs(flow.query)["mcpFlow"][0]
        path = f"{V1}/integrations/mcp/authorization-requests/{flow_id}"
        # What a browser would send: only the consent cookie whose path is the one it calls. The previous API sets
        # a second one, for the old path.
        consent, = [cookie for cookie in headers.get_all("Set-Cookie") if f"; Path={path};" in cookie]
        auth = {**session, "Cookie": session["Cookie"] + "; " + consent.split(";", 1)[0], "Origin": ORIGIN}
        self.expect(200, path, headers=auth)
        _, decision = self.expect(200, path + "/decision", method="POST", headers=auth,
                                  data=dict(version=0, approve=True, name="Proxy proof", scopes=["mcp:context"],
                                            allowedProjectIds=[], allowStandaloneTasks=False))
        code = parse_qs(urlsplit(json.loads(decision)["redirectUrl"]).query)["code"][0]
        form = urlencode(dict(client_id="oriens-codex", grant_type="authorization_code", redirect_uri=callback,
                              resource=ORIGIN + "/mcp", code_verifier=verifier, code=code))
        token_headers, token = self.expect(200, "/oauth2/token", method="POST", data=form.encode(),
                                           headers={"Content-Type": "application/x-www-form-urlencoded"})
        assert app_headers(token_headers)
        headers, body = self.expect(200, "/mcp", method="POST",
                                    headers={"Accept": "application/json, text/event-stream",
                                             "Authorization": "Bearer " + json.loads(token)["access_token"]},
                                    data=dict(jsonrpc="2.0", id=1, method="initialize",
                                              params=dict(protocolVersion="2025-03-26", capabilities={},
                                                          clientInfo=dict(name="proxy-proof", version="1"))))
        assert headers["Content-Type"].startswith(("application/json", "text/event-stream")) and app_headers(headers)
        assert b"protocolVersion" in body and b"serverInfo" in body
        assert b"synthetic-oauth-state" not in self.logs() and challenge.encode() not in self.logs()

    def attachments(self, session, owner):
        headers = {**session, "Idempotency-Key": str(uuid.uuid4())}
        _, task = self.expect(201, f"{V1}/task/user/{owner}", method="POST", data={"title": "Proxy proof"}, headers=headers)
        task_id = json.loads(task)["task"]["id"]
        path = f"{V1}/task/{task_id}/attachments"
        video = (ROOT / "apps/api/src/test/resources/fixtures/task-description-video.webm").read_bytes().ljust(VIDEO_LIMIT, b"\0")
        headers = {**session, "Content-Type": "application/octet-stream"}
        _, uploaded = self.expect(201, path + "?kind=video", method="POST", data=video, headers=headers)
        self.expect(413, path + "?kind=video", method="POST", data=video + b"\0", headers=headers)
        self.expect(413, V1 + "/project/user/1", method="POST", data=video[:1024 * 1024 + 1], headers=headers)
        _, link = self.expect(200, path + "/" + json.loads(uploaded)["id"], headers=session)
        url = V1 + json.loads(link)["url"]
        headers, body = self.expect(206, url, headers={"Range": "bytes=0-15"})
        assert body == video[:16], (len(body), body[:24].hex())
        assert headers["Content-Range"] == f"bytes 0-15/{VIDEO_LIMIT}", headers["Content-Range"]
        assert headers["Content-Type"] == "video/webm" and headers["Cache-Control"] == "no-store"
        assert app_headers(self.expect(404, urlsplit(url).path)[0])
        logs = self.logs()
        for field in (b"signature=", b"expires=", b"owner="):
            assert field not in logs
        assert urlsplit(url).path.encode() in logs
        return url

    def picture(self, session, owner):
        """Upload an avatar and read it at the URL the API stored, which has /api and not /api/v1."""
        image = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==")
        body = (b'--proof\r\nContent-Disposition: form-data; name="profileImage"; filename="a.png"\r\nContent-Type: image/png\r\n\r\n'
                + image + b"\r\n--proof--\r\n")
        self.expect(200, f"{V1}/user/{owner}/avatar", method="PUT", data=body,
                    headers={**session, "Content-Type": "multipart/form-data; boundary=proof"})
        user = json.loads(self.expect(200, V1 + "/auth/me", headers=session)[1])
        url = user["profileImageUrl"]
        assert url.startswith(ORIGIN + "/api/profile-pictures/"), url
        self.read_picture(url, image)
        return url, image

    def read_picture(self, url, image):
        headers, body = self.expect(200, urlsplit(url).path)
        assert body == image and headers["Content-Type"] == "image/png"

    def old_paths_answer_404(self, session, signed_url):
        """Even with a session, and for a link signed before the deploy."""
        for path in ("/user/me", "/auth/me", "/auth/csrf", "/integrations/mcp/connections"):
            headers, body = self.expect(404, "/api" + path, headers=session)
            assert "X-Request-Id" not in headers and b"traceId" not in body, path  # Nginx answered, not the API
        self.expect(404, signed_url.replace(V1, "/api", 1))

    def deploy_and_rollback(self, previous_image):
        """The steps of scripts/deploy.sh over one database: new vhost, then new API, and back to the previous API."""
        candidate_image, self.api_image = self.api_image, previous_image
        vhost = (ROOT / "ops/nginx/oriens.conf").read_bytes()

        def step(name):
            self.install(vhost)
            wait_until(lambda: self.request("/", tls=False)[0] == 301)
            wait_until(lambda: self.request(V1 + "/user/me")[0] == 401)
            print(name, flush=True)

        def everything(session, owner):
            self.oauth(session)
            signed_url = self.attachments(session, owner)
            self.old_paths_answer_404(session, signed_url)
            return signed_url, *self.picture(session, owner)

        self.start()
        step("vhost novo, API anterior: /api/v1 e as imagens funcionam, e o caminho antigo responde 404")
        session, owner = self.login()
        signed_url, *stored = everything(session, owner)

        self.serve(candidate_image)
        step("vhost novo, API nova: a sessão, o link assinado e a imagem de antes continuam valendo")
        assert json.loads(self.expect(200, V1 + "/auth/me", headers=session)[1])["id"] == owner
        self.expect(206, signed_url, headers={"Range": "bytes=0-15"})
        self.read_picture(*stored)
        everything(session, owner)
        session, owner = self.login()
        signed_url, *stored = everything(session, owner)

        self.serve(previous_image)
        step("rollback para a API anterior, com o vhost novo: a sessão e o link emitidos pela API nova funcionam")
        assert json.loads(self.expect(200, V1 + "/auth/me", headers=session)[1])["id"] == owner
        self.expect(206, signed_url, headers={"Range": "bytes=0-15"})
        self.read_picture(*stored)
        everything(session, owner)

    def proxy_security(self, vhost):
        # Zones of its own: each protocol starts with the whole budget, whatever the previous steps spent.
        zones = f"oriens_{self.protocol.replace('.', '_')}_".encode()
        echo_vhost = (vhost.replace(b"127.0.0.1:8080", b"127.0.0.1:18081")
                      .replace(b"zone=oriens_", b"zone=" + zones)
                      + echo_upstream_server(18081).encode("utf-8"))
        backup = self.install(echo_vhost).stdout.decode().split()[-1].removesuffix(".")
        wait_until(lambda: self.request("/api/v1/ping")[0] == 200)
        try:
            verify_proxy_security(self.request)
        finally:
            docker("exec", self.nginx, "bash", INSTALLER, backup, ACTIVE)
            wait_until(lambda: self.request("/api/v1/user/me")[0] == 401)

    def logs(self):
        return docker("exec", self.nginx, "cat", "/var/log/nginx/access.log", "/var/log/nginx/error.log").stdout

    def rollback(self, vhost, original, signed_url):
        invalid = self.install(b"server { invalid_directive; }\n", check=False)
        assert invalid.returncode != 0 and "restaurada" in invalid.stderr.decode()
        assert docker("exec", self.nginx, "cat", ACTIVE).stdout == vhost
        self.expect(200, "/")
        unavailable = vhost.replace(b"127.0.0.1:8080", b"127.0.0.1:18080")
        backup = self.install(unavailable).stdout.decode().split()[-1].removesuffix(".")
        wait_until(lambda: self.request("/api/v1/user/me")[0] == 502)
        self.expect(502, signed_url)
        self.expect(502, "/oauth2/authorize?state=synthetic-error-state")
        logs = self.logs()
        assert b"connect() failed" in logs
        assert b"signature=" not in logs and b"synthetic-error-state" not in logs
        docker("exec", self.nginx, "bash", INSTALLER, backup, ACTIVE)
        wait_until(lambda: self.request(signed_url, headers={"Range": "bytes=0-15"})[0] == 206)
        docker("exec", self.nginx, "bash", INSTALLER, original, ACTIVE)
        wait_until(lambda: self.request("/", tls=False)[0] == 200)


def free_port():
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


class LocalNginxProof:
    """Validate nginx -t, anti-spoofing headers and 429 limits against a local Nginx binary."""

    def __init__(self, nginx_binary):
        self.nginx_binary = nginx_binary
        self.https_port = free_port()
        self.http_port = free_port()
        self.upstream_port = free_port()
        self.process = None
        self.ssl_context = None

    def request(self, path, method="GET", data=None, headers=None, tls=True):
        req_headers = {"Host": HOST, **(headers or {})}
        if isinstance(data, dict):
            data = json.dumps(data).encode()
            req_headers["Content-Type"] = "application/json"
        if tls:
            conn = http.client.HTTPSConnection("127.0.0.1", self.https_port, context=self.ssl_context, timeout=10)
        else:
            conn = http.client.HTTPConnection("127.0.0.1", self.http_port, timeout=10)
        try:
            conn.request(method, path, body=data, headers=req_headers)
            resp = conn.getresponse()
            body = resp.read()
            return resp.status, resp.headers, body
        finally:
            conn.close()

    def run(self):
        vhost = (ROOT / "ops/nginx/oriens.conf").read_text(encoding="utf-8")
        with tempfile.TemporaryDirectory(prefix="oriens-nginx-local-") as tmp:
            root = Path(tmp)
            for name in ("logs", "body", "proxy", "fastcgi", "uwsgi", "scgi", "tls", "www"):
                (root / name).mkdir()
            (root / "www/index.html").write_text("<html>SPA sintética</html>", encoding="utf-8")
            (root / "tls/options-ssl-nginx.conf").write_text("ssl_protocols TLSv1.2 TLSv1.3;\n", encoding="utf-8")
            subprocess.run(
                ["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1",
                 "-subj", f"/CN={HOST}", "-addext", f"subjectAltName=DNS:{HOST}",
                 "-keyout", str(root / "tls/privkey.pem"), "-out", str(root / "tls/fullchain.pem")],
                check=True, capture_output=True,
            )
            subprocess.run(
                ["openssl", "dhparam", "-dsaparam", "-out", str(root / "tls/ssl-dhparams.pem"), "2048"],
                check=True, capture_output=True,
            )

            adapted = (
                vhost
                .replace("/var/log/nginx/access.log", str(root / "logs/access.log"))
                .replace("/var/www/oriens", str(root / "www"))
                .replace(f"{TLS}/fullchain.pem", str(root / "tls/fullchain.pem"))
                .replace(f"{TLS}/privkey.pem", str(root / "tls/privkey.pem"))
                .replace("/etc/letsencrypt/options-ssl-nginx.conf", str(root / "tls/options-ssl-nginx.conf"))
                .replace("/etc/letsencrypt/ssl-dhparams.pem", str(root / "tls/ssl-dhparams.pem"))
                .replace("listen 443 ssl http2;", f"listen 127.0.0.1:{self.https_port} ssl http2;")
                .replace("listen 80;", f"listen 127.0.0.1:{self.http_port};")
                .replace("127.0.0.1:8080", f"127.0.0.1:{self.upstream_port}")
            )
            (root / "oriens.conf").write_text(adapted + echo_upstream_server(self.upstream_port), encoding="utf-8")
            (root / "nginx.conf").write_text(
                f"pid {root}/nginx.pid;\n"
                f"error_log {root}/logs/error.log warn;\n"
                f"events {{ worker_connections 128; }}\n"
                f"http {{\n"
                f"    client_body_temp_path {root}/body;\n"
                f"    proxy_temp_path {root}/proxy;\n"
                f"    fastcgi_temp_path {root}/fastcgi;\n"
                f"    uwsgi_temp_path {root}/uwsgi;\n"
                f"    scgi_temp_path {root}/scgi;\n"
                f"    include {root}/oriens.conf;\n"
                f"}}\n",
                encoding="utf-8",
            )

            test = subprocess.run([self.nginx_binary, "-t", "-c", str(root / "nginx.conf"), "-p", str(root)],
                                  capture_output=True, text=True)
            assert test.returncode == 0, test.stderr

            self.ssl_context = ssl.create_default_context(cafile=str(root / "tls/fullchain.pem"))
            self.ssl_context.check_hostname = False
            self.process = subprocess.Popen(
                [self.nginx_binary, "-g", "daemon off;", "-c", str(root / "nginx.conf"), "-p", str(root)],
                stdout=subprocess.PIPE, stderr=subprocess.PIPE,
            )
            try:
                wait_until(lambda: self._ready())
                status, headers, _ = self.request("/config?mcpFlow=synthetic", tls=False)
                assert status == 301 and headers["Location"] == ORIGIN + "/config?mcpFlow=synthetic"
                spa_status, spa_headers, spa_body = self.request("/deep/link")
                assert spa_status == 200 and b"SPA sint" in spa_body and app_headers(spa_headers)
                verify_proxy_security(self.request)
            finally:
                self.process.terminate()
                try:
                    self.process.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    self.process.kill()

    def _ready(self):
        try:
            return self.request("/", tls=False)[0] == 301
        except OSError:
            return False


if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "--local-nginx":
        LocalNginxProof(sys.argv[2]).run()
        print("Nginx local validado: nginx -t, SPA, anti-spoofing em todos os proxy_pass e 429 do limit_req.")
        sys.exit(0)
    if len(sys.argv) not in (3, 4):
        sys.exit("Uso: python3 -B scripts/tests/prove_nginx.py IMAGEM_API IMAGEM_NGINX_UBUNTU [IMAGEM_API_ANTERIOR] | --local-nginx BINARIO")
    proof = ProxyProof(*sys.argv[1:3])
    try:
        if len(sys.argv) == 4:
            proof.deploy_and_rollback(sys.argv[3])
            print("Deploy e rollback validados: vhost novo com a API anterior, API nova e volta à API anterior.")
            sys.exit(0)
        proof.start()
        vhost, original = proof.routes()
        for proof.protocol in ("1.1", "2"):
            session, owner = proof.login()
            proof.oauth(session)
            signed_url = proof.attachments(session, owner)
            proof.picture(session, owner)
            proof.old_paths_answer_404(session, signed_url)
        for proof.protocol in ("1.1", "2"):
            proof.proxy_security(vhost)
        proof.rollback(vhost, original, signed_url)
        print("Nginx Ubuntu 1.24 validado em HTTP/1.1 e HTTP/2, com HTTPS, SPA, MCP/OAuth, imagens, caminho antigo em 404, anti-spoofing, 429, vídeo 20 MiB, Range, logs e rollback.")
    finally:
        proof.stop()
