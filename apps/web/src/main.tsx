import { registerSW } from "virtual:pwa-register";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "@fontsource/atkinson-hyperlegible-next/latin-400.css";
import "@fontsource/atkinson-hyperlegible-next/latin-600.css";
import { App } from "./app.tsx";
import { AppUpdateNotice } from "./components/app-update-notice.tsx";
import { ErrorBoundary } from "./components/error-boundary.tsx";
import { appUpdates } from "./lib/app-update.ts";
import "./style.css";

const root = document.getElementById("root");
if (!root) throw new Error("Missing application root");
const client = new QueryClient({
  defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
});
createRoot(root).render(
  <ErrorBoundary>
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <AppUpdateNotice />
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </ErrorBoundary>,
);
const updateSW = registerSW({
  onNeedRefresh() {
    appUpdates.offer(() => updateSW(true));
  },
});
