import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { ptBR } from "../../src/strings/pt-BR.ts";

export default defineConfig({
  root: fileURLToPath(new URL("./", import.meta.url)),
  envDir: false,
  optimizeDeps: { include: ["@huggingface/transformers"] },
  plugins: [
    {
      name: "spike-title",
      transformIndexHtml: (html) =>
        html.replace("<title></title>", `<title>${ptBR.dictationSpike.title}</title>`),
    },
  ],
  server: {
    host: "127.0.0.1",
    port: 5175,
    strictPort: true,
    hmr: false,
    headers: {
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy":
        "default-src 'self'; script-src 'self' blob: 'wasm-unsafe-eval' https://cdn.jsdelivr.net; connect-src 'self' https://huggingface.co https://*.huggingface.co https://*.hf.co https://cdn.jsdelivr.net; worker-src 'self' blob:; style-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'",
    },
  },
});
