export async function decodeAudio(file: File): Promise<Float32Array<ArrayBuffer>> {
  if (file.size < 1 || file.size > 10 * 1024 * 1024) throw new Error("INVALID_AUDIO");
  const context = new AudioContext();
  try {
    const decoded = await context.decodeAudioData(await file.arrayBuffer());
    if (decoded.duration < 1 || decoded.duration > 30 || decoded.numberOfChannels > 2)
      throw new Error("INVALID_AUDIO");
    const offline = new OfflineAudioContext(1, Math.round(decoded.duration * 16000), 16000);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start();
    const rendered = await offline.startRendering();
    return rendered.getChannelData(0).slice();
  } finally {
    await context.close();
  }
}
