import path from "path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";

const clientSrc = path.resolve(__dirname, "../../../../apps/client/src");
const protoEntry = path.resolve(__dirname, "./src/main.tsx");

/**
 * Permite importar componentes reais de apps/client/src sem duplicá-los
 * nem exigir node_modules em apps/client: bare specifiers resolvidos a partir do protótipo.
 */
function resolveClientBareImports(): Plugin {
  return {
    name: "resolve-client-bare-imports",
    async resolveId(source, importer, options) {
      if (
        importer &&
        importer.startsWith(clientSrc) &&
        !source.startsWith(".") &&
        !source.startsWith("/") &&
        !source.startsWith("@/")
      ) {
        return this.resolve(source, protoEntry, { ...options, skipSelf: true });
      }
      return null;
    },
  };
}

export default defineConfig({
  plugins: [resolveClientBareImports(), react()],
  resolve: {
    alias: {
      "@": clientSrc,
    },
    dedupe: ["react", "react-dom"],
  },
  server: {
    host: "127.0.0.1",
    port: 4173,
    fs: {
      allow: [__dirname, path.resolve(__dirname, "../../../../apps/client")],
    },
  },
});
