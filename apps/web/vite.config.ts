import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv } from "vite";
import { readConfig } from "../api/src/config.ts";
import { ptBR } from "./src/strings/pt-BR.ts";

const projectRoot = fileURLToPath(new URL("../../", import.meta.url));
export default defineConfig(({ mode }) => {
  const env = { APP_ENV: "development", ...loadEnv(mode, projectRoot, ""), ...process.env };
  const config = readConfig(env);
  const api = `http://127.0.0.1:${config.PORT}`;
  return {
    plugins: [
      {
        name: "page-metadata",
        transformIndexHtml(html, context) {
          const page = html.replace("<title></title>", `<title>${ptBR.appName}</title>`);
          return context.server
            ? page.replace('data-app-env="development"', `data-app-env="${config.APP_ENV}"`)
            : page;
        },
      },
    ],
    server: {
      host: "127.0.0.1",
      port: 5173,
      strictPort: true,
      proxy: { "/api": api, "/health": api },
    },
  };
});
