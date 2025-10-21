export async function convertBlobToWavFile(
  blob: Blob,
  baseName = "recording",
  targetSampleRate = 25000
): Promise<File> {
  const arrayBuffer = await blob.arrayBuffer();
  const decodeCtx = new (window.AudioContext ||
    (window as any).webkitAudioContext)();
  const audioBuffer = await decodeCtx.decodeAudioData(arrayBuffer.slice(0));

  const numChannels = audioBuffer.numberOfChannels;
  const length = Math.ceil(audioBuffer.duration * targetSampleRate);
  const OfflineCtx =
    (window as any).OfflineAudioContext ||
    (window as any).webkitOfflineAudioContext;
  const offlineCtx = new OfflineCtx(1, length, targetSampleRate);

  const mix = offlineCtx.createBuffer(
    1,
    audioBuffer.length,
    audioBuffer.sampleRate
  );
  const out = mix.getChannelData(0);
  for (let c = 0; c < numChannels; c++) {
    const ch = audioBuffer.getChannelData(c);
    for (let i = 0; i < ch.length; i++) {
      out[i] = (out[i] || 0) + ch[i] / numChannels;
    }
  }

  const src = offlineCtx.createBufferSource();
  src.buffer = mix;
  src.connect(offlineCtx.destination);
  src.start(0);

  const rendered = await offlineCtx.startRendering();

  const wavBuffer = audioBufferToWav(rendered, targetSampleRate);
  const wavBlob = new Blob([wavBuffer], { type: "audio/wav" });
  const file = new File([wavBlob], `${baseName}.wav`, { type: "audio/wav" });
  try {
    decodeCtx.close();
  } catch {}
  return file;
}

export function audioBufferToWav(buffer: AudioBuffer, sampleRate: number) {
  const numChannels = buffer.numberOfChannels;
  const bitDepth = 16;

  const samples = buffer.length * numChannels;
  const blockAlign = numChannels * (bitDepth / 8);
  const byteRate = sampleRate * blockAlign;

  const bufferLength = 44 + samples * (bitDepth / 8);
  const view = new DataView(new ArrayBuffer(bufferLength));
  let offset = 0;

  writeString(view, offset, "RIFF");
  offset += 4;
  view.setUint32(offset, 36 + samples * (bitDepth / 8), true);
  offset += 4;
  writeString(view, offset, "WAVE");
  offset += 4;
  writeString(view, offset, "fmt ");
  offset += 4;
  view.setUint32(offset, 16, true);
  offset += 4;
  view.setUint16(offset, 1, true);
  offset += 2;
  view.setUint16(offset, numChannels, true);
  offset += 2;
  view.setUint32(offset, sampleRate, true);
  offset += 4;
  view.setUint32(offset, byteRate, true);
  offset += 4;
  view.setUint16(offset, blockAlign, true);
  offset += 2;
  view.setUint16(offset, bitDepth, true);
  offset += 2;
  writeString(view, offset, "data");
  offset += 4;
  view.setUint32(offset, samples * (bitDepth / 8), true);
  offset += 4;

  let pos = offset;
  for (let i = 0; i < buffer.length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      let sample = buffer.getChannelData(ch)[i];
      sample = Math.max(-1, Math.min(1, sample));
      const intSample = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
      view.setInt16(pos, intSample, true);
      pos += 2;
    }
  }

  return view.buffer;
}

export function writeString(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}
