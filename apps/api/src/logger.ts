export const loggerOptions = {
  level: "info",
  redact: {
    paths: [
      "email",
      "password",
      "passwordHash",
      "temporaryPassword",
      "token",
      "csrfToken",
      "name",
      "*.email",
      "*.password",
      "*.passwordHash",
      "*.temporaryPassword",
      "*.token",
      "*.name",
      "req.body",
      "req.headers",
      "res.headers",
    ],
    censor: "[REDACTED]",
  },
  serializers: {
    req: (request: { method: string }) => ({ method: request.method }),
    res: (reply: { statusCode: number }) => ({ statusCode: reply.statusCode }),
    err: () => ({ type: "Error", message: "Request failed", stack: "" }),
  },
};
