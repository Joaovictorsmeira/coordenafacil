export function allowedDownload(input: string | URL | Request, init?: RequestInit) {
  const url = new URL(
    typeof input === "string" ? input : input instanceof URL ? input.href : input.url,
  );
  const method = init?.method ?? (input instanceof Request ? input.method : "GET");
  return (
    method === "GET" &&
    !init?.body &&
    !(input instanceof Request && input.body) &&
    url.username === "" &&
    url.password === "" &&
    url.search === "" &&
    url.protocol === "https:" &&
    (url.hostname === "huggingface.co" ||
      url.hostname.endsWith(".huggingface.co") ||
      url.hostname.endsWith(".hf.co") ||
      url.hostname === "cdn.jsdelivr.net")
  );
}
