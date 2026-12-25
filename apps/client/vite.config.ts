import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { apiProxy } from "./vite.proxy";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // The dev server proxies the API like nginx in production: one origin, so the session cookie is first-party.
  const api = loadEnv(mode, process.cwd(), "").ORIENS_API_PROXY_TARGET || "http://localhost:8080";
  return {
    server: {
      host: "::",
      port: 5173,
      proxy: {
        "/api/v1": api,
        // Pictures and the path of older clients, without the prefix.
        "/api": apiProxy(api, { rewrite: (url: string) => url.replace(/^\/api/, "") }),
        // Picture URLs without /api: the dev API's own and old production ones (nginx redirects these).
        "/profile-pictures": api,
        "/projects-pictures": api,
        "/oauth2": apiProxy(api),
        "/.well-known": api,
        "^/mcp(/|$)": api,
      },
    },
    plugins: [react()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
  };
});
