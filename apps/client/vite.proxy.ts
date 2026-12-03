import type { ProxyOptions } from "vite";

/**
 * /oauth2/authorize sets the MCP consent cookie with Path=/integrations/mcp/authorization-requests/<id>,
 * which the SPA reads under /api. Like nginx's proxy_cookie_path, this rewrites the prefix;
 * http-proxy's cookiePathRewrite only matches whole paths.
 */
export const apiCookiePath = (cookie: string) =>
  cookie.replace(/(;\s*path=)\/integrations\/mcp\//i, "$1/api/integrations/mcp/");

/** Dev proxy to the API with the cookie paths of production (ops/nginx/oriens.conf). */
export function apiProxy(target: string, options: ProxyOptions = {}): ProxyOptions {
  return {
    target,
    ...options,
    configure: (proxy) => {
      proxy.on("proxyRes", (response) => {
        const cookies = response.headers["set-cookie"];
        if (cookies) response.headers["set-cookie"] = cookies.map(apiCookiePath);
      });
    },
  };
}
