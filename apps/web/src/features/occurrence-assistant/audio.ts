export interface Capture {
  stop(): Promise<Blob>;
  dispose(): void;
}
export async function captureMicrophone(): Promise<Capture> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
  });
  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(stream);
  } catch (error) {
    for (const track of stream.getTracks()) track.stop();
    throw error;
  }
  const chunks: Blob[] = [];
  let size = 0,
    discarded = false;
  const release = () => {
    for (const track of stream.getTracks()) track.stop();
  };
  const result = new Promise<Blob>((resolve, reject) => {
    recorder.ondataavailable = (event) => {
      if (discarded || !event.data.size) return;
      size += event.data.size;
      if (size > 5 * 1024 * 1024) {
        discarded = true;
        chunks.length = 0;
        recorder.stop();
      } else chunks.push(event.data);
    };
    recorder.onerror = () => {
      release();
      chunks.length = 0;
      reject(new Error("MICROPHONE_FAILED"));
    };
    recorder.onstop = () => {
      release();
      if (discarded) resolve(new Blob());
      else resolve(new Blob(chunks, { type: recorder.mimeType }));
      chunks.length = 0;
    };
  });
  // A recording may fail before the user stops. Keep the rejection handled until stop() observes it.
  void result.catch(() => {});
  try {
    recorder.start(1000);
  } catch (error) {
    release();
    throw error;
  }
  return {
    async stop() {
      if (recorder.state !== "inactive") recorder.stop();
      release();
      return result;
    },
    dispose() {
      discarded = true;
      chunks.length = 0;
      if (recorder.state !== "inactive") recorder.stop();
      release();
    },
  };
}
export function encodeWav(samples: Float32Array) {
  if (samples.length < 16000 || samples.length > 60 * 16000 || !samples.every(Number.isFinite))
    throw new Error("AI_INVALID_AUDIO");
  const bytes = new Uint8Array(44 + samples.length * 2);
  const view = new DataView(bytes.buffer);
  function text(offset: number, value: string) {
    for (let i = 0; i < value.length; i++) bytes[offset + i] = value.charCodeAt(i);
  }
  text(0, "RIFF");
  view.setUint32(4, bytes.length - 8, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 16000, true);
  view.setUint32(28, 32000, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, bytes.length - 44, true);
  for (let i = 0; i < samples.length; i++) {
    const sample = Math.max(-1, Math.min(1, samples[i] ?? 0));
    view.setInt16(44 + i * 2, sample < 0 ? sample * 32768 : sample * 32767, true);
  }
  return bytes;
}
export async function recordingBase64(blob: Blob) {
  if (!blob.size || blob.size > 5 * 1024 * 1024) throw new Error("AI_INVALID_AUDIO");
  const context = new AudioContext();
  let samples: Float32Array | undefined;
  try {
    const decoded = await context.decodeAudioData(await blob.arrayBuffer());
    if (decoded.duration < 1 || decoded.duration > 60.5) throw new Error("AI_INVALID_AUDIO");
    // MediaRecorder can deliver a small trailing fragment after the sixty-second stop.
    const frames = Math.min(60 * 16000, Math.round(decoded.duration * 16000));
    const offline = new OfflineAudioContext(1, frames, 16000);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start();
    samples = (await offline.startRendering()).getChannelData(0);
    const bytes = encodeWav(samples);
    try {
      let binary = "";
      for (let start = 0; start < bytes.length; start += 8192)
        binary += String.fromCharCode(...bytes.subarray(start, start + 8192));
      return btoa(binary);
    } finally {
      bytes.fill(0);
    }
  } finally {
    samples?.fill(0);
    await context.close();
  }
}
