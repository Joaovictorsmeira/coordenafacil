import { afterEach, describe, expect, it, vi } from "vitest";
import { captureMicrophone, encodeWav } from "./audio.ts";
import { microphoneError, microphoneSupported } from "./use-dictation.ts";

afterEach(() => vi.unstubAllGlobals());
describe("microphone and transient recording resources", () => {
  it("releases a microphone if the recorder cannot be constructed", async () => {
    const stop = vi.fn();
    vi.stubGlobal("navigator", {
      mediaDevices: { getUserMedia: async () => ({ getTracks: () => [{ stop }] }) },
    });
    vi.stubGlobal(
      "MediaRecorder",
      class {
        constructor() {
          throw new Error("unsupported recorder");
        }
      },
    );
    await expect(captureMicrophone()).rejects.toThrow("unsupported recorder");
    expect(stop).toHaveBeenCalledOnce();
  });
  it("stops tracks immediately and discards chunks on cancellation", async () => {
    const stop = vi.fn();
    vi.stubGlobal("navigator", {
      mediaDevices: { getUserMedia: async () => ({ getTracks: () => [{ stop }] }) },
    });
    class Recorder {
      static current: Recorder;
      state = "inactive";
      mimeType = "audio/wav";
      ondataavailable: ((e: { data: Blob }) => void) | undefined;
      onstop: (() => void) | undefined;
      constructor() {
        Recorder.current = this;
      }
      start() {
        this.state = "recording";
      }
      stop() {
        this.state = "inactive";
        queueMicrotask(() => {
          this.ondataavailable?.({ data: new Blob(["fictitious"]) });
          this.onstop?.();
        });
      }
    }
    vi.stubGlobal("MediaRecorder", Recorder);
    const capture = await captureMicrophone();
    capture.dispose();
    expect(stop).toHaveBeenCalled();
    expect((await capture.stop()).size).toBe(0);
    expect(Recorder.current.state).toBe("inactive");
  });
  it.each([
    ["NotAllowedError", "MICROPHONE_DENIED"],
    ["NotFoundError", "MICROPHONE_MISSING"],
    ["NotReadableError", "MICROPHONE_MISSING"],
  ])("translates microphone error %s", (name, code) => {
    expect(microphoneError(new DOMException("", name))).toBe(code);
  });
  it("detects missing browser capture support without requesting permission", () => {
    expect(microphoneSupported()).toBe(false);
    expect(microphoneError(new Error("AI_INVALID_AUDIO"))).toBe("AI_INVALID_AUDIO");
  });
});
describe("bounded mono PCM WAV encoding", () => {
  it("writes a valid one-second 16 kHz header and clamps samples", () => {
    const samples = new Float32Array(16000);
    samples[0] = -2;
    samples[1] = 2;
    const bytes = encodeWav(samples),
      view = new DataView(bytes.buffer);
    expect(new TextDecoder().decode(bytes.subarray(0, 4))).toBe("RIFF");
    expect(bytes.length).toBe(32044);
    expect(view.getUint32(4, true)).toBe(32036);
    expect(view.getUint32(24, true)).toBe(16000);
    expect(view.getUint16(22, true)).toBe(1);
    expect(view.getInt16(44, true)).toBe(-32768);
    expect(view.getInt16(46, true)).toBe(32767);
  });
  it.each([0, 15999, 960001])("rejects an invalid sample count %s", (length) => {
    expect(() => encodeWav(new Float32Array(length))).toThrow("AI_INVALID_AUDIO");
  });
  it("rejects nonfinite samples", () => {
    const samples = new Float32Array(16000);
    samples[0] = Number.NaN;
    expect(() => encodeWav(samples)).toThrow("AI_INVALID_AUDIO");
  });
});
