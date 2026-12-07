import { fileURLToPath } from "node:url";
import tailwind from "@tailwindcss/vite";
import { defineConfig, loadEnv } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import { readConfig } from "../api/src/config.ts";
import { ptBR } from "./src/strings/pt-BR.ts";

const projectRoot = fileURLToPath(new URL("../../", import.meta.url));
export default defineConfig(({ mode }) => {
  const env = { APP_ENV: "development", ...loadEnv(mode, projectRoot, ""), ...process.env };
  const config = readConfig(env);
  const api = `http://127.0.0.1:${config.PORT}`;
  return {
    plugins: [
      tailwind(),
      VitePWA({
        registerType: "prompt",
        injectRegister: false,
        manifest: {
          name: ptBR.appName,
          short_name: ptBR.appShortName,
          description: ptBR.appDescription,
          lang: "pt-BR",
          start_url: "/",
          display: "standalone",
          theme_color: "#16493b",
          background_color: "#f7f8f3",
          icons: [{ src: "/app-icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
        },
        workbox: {
          inlineWorkboxRuntime: true,
          globPatterns: ["**/*.{js,css,html,woff2,svg}"],
          navigateFallback: "index.html",
          navigateFallbackDenylist: [/^\/api(?:\/|$)/, /^\/health(?:\/|$)/],
          runtimeCaching: [],
        },
      }),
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
