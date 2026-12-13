// Test process preload only. No real Groq requests or credentials are used by Playwright.
const originalFetch = globalThis.fetch;
globalThis.fetch = async (input, options) => {
  const url = new URL(input instanceof Request ? input.url : input);
  if (url.origin !== "https://api.groq.com") return originalFetch(input, options);
  if (new Headers(options?.headers).get("authorization") !== "Bearer gsk_e2e_fictitious_only")
    return Response.json({}, { status: 401 });
  if (url.pathname.endsWith("/audio/transcriptions"))
    return Response.json({ text: "O aluno fictício chegou atrasado à aula." });
  if (url.pathname.endsWith("/chat/completions")) {
    const request = JSON.parse(String(options?.body));
    const source = JSON.parse(request.messages[1].content).relato as string;
    return Response.json({
      choices: [
        {
          finish_reason: "stop",
          message: {
            content: JSON.stringify({
              text: source.replace(
                "o aluno ficticio nao saiu da sala",
                "O aluno fictício não saiu da sala.",
              ),
            }),
          },
        },
      ],
    });
  }
  return Response.json({}, { status: 404 });
};

export {};
