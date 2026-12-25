package com.oriens.oriens_api.support;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.stream.Collectors;

/** A real sign-in over HTTP, as the SPA does it: GET /auth/csrf, then POST /auth/login with X-XSRF-TOKEN. */
public final class HttpLogin {
    private final Map<String, String> cookies = new LinkedHashMap<>();

    private HttpLogin() {}

    /** Only the CSRF cookie, as the SPA holds it before signing in. */
    public static HttpLogin anonymous(HttpClient http, String base) throws Exception {
        HttpLogin login = new HttpLogin();
        login.keep(http.send(HttpRequest.newBuilder(URI.create(base + "/api/v1/auth/csrf")).GET().build(), HttpResponse.BodyHandlers.ofString()));
        return login;
    }

    public static HttpLogin signIn(HttpClient http, String base, String email, String password) throws Exception {
        HttpLogin login = anonymous(http, base);
        var response = http.send(login.apply(HttpRequest.newBuilder(URI.create(base + "/api/v1/auth/login")))
            .header("Content-Type", "application/json")
            .POST(HttpRequest.BodyPublishers.ofString("{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}")).build(),
            HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() != 200) throw new IllegalStateException("Login failed: " + response.statusCode());
        login.keep(response);
        return login;
    }

    /** The Cookie header value, for a client outside this JVM. */
    public String cookieHeader() {
        return cookies.entrySet().stream().map(c -> c.getKey() + "=" + c.getValue()).collect(Collectors.joining("; "));
    }

    /** The CSRF token the client echoes in X-XSRF-TOKEN. */
    public String xsrf() {
        return cookies.entrySet().stream().filter(c -> c.getKey().endsWith("XSRF-TOKEN")).map(Map.Entry::getValue).findFirst().orElseThrow();
    }

    /** Adds the session and CSRF cookies plus the X-XSRF-TOKEN header a mutation needs. */
    public HttpRequest.Builder apply(HttpRequest.Builder request) {
        return request.header("Cookie", cookieHeader()).header("X-XSRF-TOKEN", xsrf());
    }

    private void keep(HttpResponse<?> response) {
        for (String cookie : response.headers().allValues("Set-Cookie")) {
            String[] pair = cookie.split(";", 2)[0].split("=", 2);
            if (cookie.contains("Max-Age=0")) cookies.remove(pair[0]);
            else cookies.put(pair[0], pair[1]);
        }
    }
}
