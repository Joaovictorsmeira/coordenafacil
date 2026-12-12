import { type Command, type Response, responseSchema } from "./contracts.ts";

export class BenchmarkClient {
  private readonly worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  private sequence = 0;
  private closedCode: string | undefined;
  private pending:
    | { id: number; resolve: (r: Response) => void; reject: (e: Error) => void; timer: number }
    | undefined;
  constructor(progress: (bytes: number) => void) {
    this.worker.onmessage = (event: MessageEvent<unknown>) => {
      const parsed = responseSchema.safeParse(event.data);
      if (!parsed.success) return this.cancel("INVALID_RESPONSE");
      const response = parsed.data;
      if (response.id !== this.pending?.id) return;
      if (response.kind === "progress") return progress(response.bytes);
      const pending = this.pending;
      clearTimeout(pending.timer);
      this.pending = undefined;
      if (response.kind === "error") pending.reject(new Error(response.code));
      else pending.resolve(response);
    };
    this.worker.onerror = (event) => {
      event.preventDefault();
      this.cancel("ENGINE_FAILED");
    };
  }
  call(
    input:
      | Omit<Extract<Command, { kind: "load" }>, "id">
      | Omit<Extract<Command, { kind: "transcribe" }>, "id">,
  ) {
    if (this.closedCode) throw new Error(this.closedCode);
    if (this.pending) throw new Error("BUSY");
    return new Promise<Response>((resolve, reject) => {
      const id = ++this.sequence;
      this.pending = {
        id,
        resolve,
        reject,
        timer: window.setTimeout(
          () => this.cancel("TIMEOUT"),
          input.kind === "load" ? 180000 : 60000,
        ),
      };
      const request = { ...input, id };
      this.worker.postMessage(request, input.kind === "transcribe" ? [input.audio.buffer] : []);
    });
  }
  cancel(code = "CANCELED") {
    this.closedCode = code;
    this.worker.terminate();
    if (this.pending) {
      clearTimeout(this.pending.timer);
      this.pending.reject(new Error(code));
      this.pending = undefined;
    }
  }
}
