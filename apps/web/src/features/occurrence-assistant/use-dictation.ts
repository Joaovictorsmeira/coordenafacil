import { assistantTextSchema } from "@coordenafacil/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { codeOf, http } from "../../lib/http.ts";
import { type Capture, captureMicrophone, recordingBase64 } from "./audio.ts";

export function microphoneSupported() {
  return (
    typeof window !== "undefined" &&
    window.isSecureContext &&
    typeof navigator.mediaDevices?.getUserMedia === "function" &&
    typeof MediaRecorder !== "undefined" &&
    typeof AudioContext !== "undefined" &&
    typeof OfflineAudioContext !== "undefined"
  );
}
export function microphoneError(error: unknown) {
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError" || error.name === "SecurityError")
      return "MICROPHONE_DENIED";
    if (error.name === "NotFoundError" || error.name === "NotReadableError")
      return "MICROPHONE_MISSING";
  }
  if (error instanceof Error && error.message === "AI_INVALID_AUDIO") return "AI_INVALID_AUDIO";
  return codeOf(error) === "INTERNAL_ERROR" ? "MICROPHONE_FAILED" : codeOf(error);
}
export function useDictation(onText: (text: string) => void, disabled: boolean) {
  const [state, setState] = useState<"idle" | "asking" | "recording" | "transcribing">("idle");
  const [error, setError] = useState(""),
    [seconds, setSeconds] = useState(0);
  const resources = useRef<{
    generation: number;
    capture?: Capture;
    controller?: AbortController;
    timer?: number;
    started?: number;
  }>({ generation: 0 });
  const latest = useRef(onText);
  latest.current = onText;
  const release = useCallback(() => {
    resources.current.capture?.dispose();
    delete resources.current.capture;
    resources.current.controller?.abort();
    delete resources.current.controller;
    window.clearInterval(resources.current.timer);
    delete resources.current.timer;
  }, []);
  const cancel = useCallback(() => {
    resources.current.generation++;
    release();
    setState("idle");
  }, [release]);
  useEffect(() => {
    if (disabled) cancel();
    const hidden = () => {
      if (document.hidden) cancel();
    };
    document.addEventListener("visibilitychange", hidden);
    return () => {
      resources.current.generation++;
      release();
      document.removeEventListener("visibilitychange", hidden);
    };
  }, [disabled, cancel, release]);
  async function stop() {
    const current = resources.current;
    if (!current.capture) return;
    const capture = current.capture;
    delete current.capture;
    const generation = current.generation;
    window.clearInterval(current.timer);
    delete current.timer;
    setState("transcribing");
    try {
      const blob = await capture.stop();
      if (generation !== resources.current.generation) return;
      const audioBase64 = await recordingBase64(blob);
      if (generation !== resources.current.generation) return;
      const controller = new AbortController();
      current.controller = controller;
      const result = await http(
        "/api/occurrence-assistant/transcribe",
        assistantTextSchema,
        { audioBase64, externalProcessing: true },
        AbortSignal.any([controller.signal, AbortSignal.timeout(50000)]),
      );
      if (generation === resources.current.generation) latest.current(result.text);
    } catch (reason) {
      if (generation === resources.current.generation) setError(microphoneError(reason));
    } finally {
      capture.dispose();
      if (generation === resources.current.generation) {
        release();
        setState("idle");
      }
    }
  }
  async function start() {
    if (disabled || state !== "idle") return;
    const generation = ++resources.current.generation;
    setError("");
    setSeconds(0);
    setState("asking");
    try {
      const capture = await captureMicrophone();
      if (generation !== resources.current.generation) {
        capture.dispose();
        return;
      }
      resources.current.capture = capture;
      resources.current.started = Date.now();
      setState("recording");
      resources.current.timer = window.setInterval(() => {
        const elapsed = Math.floor((Date.now() - (resources.current.started ?? Date.now())) / 1000);
        setSeconds(elapsed);
        if (elapsed >= 60) void stop();
      }, 250);
    } catch (reason) {
      if (generation === resources.current.generation) {
        release();
        setState("idle");
        setError(microphoneError(reason));
      }
    }
  }
  return { state, error, seconds, start, stop, cancel };
}
