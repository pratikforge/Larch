/**
 * Cross-browser microphone capture and 16 kHz mono 16-bit PCM WAV encoder.
 * Produces RIFF/WAVE audio universally accepted by Sarvam Saaras v4 and Dictate v2,
 * avoiding browser MediaRecorder container/MIME mismatches (e.g. audio/webm;codecs=opus).
 */

export interface DetectedAudioFormat {
  mimeType: string;
  ext: string;
}

export interface VoiceCaptureResult {
  blob: Blob;
  durationMs: number;
  peakRms: number;
  hasAudio: boolean;
  isSilent?: boolean;
  mimeType: string;
}

export interface VoiceCaptureOptions {
  maxDurationMs?: number;
  targetSampleRate?: number;
  onLevel?: (level: number) => void;
  onTick?: (elapsedSeconds: number) => void;
  onAutoStop?: (result: VoiceCaptureResult) => void;
}

export interface VoiceCaptureSession {
  stop: () => Promise<VoiceCaptureResult>;
  cancel: () => void;
}

const DEFAULT_TARGET_SAMPLE_RATE = 16_000;
const MIN_PEAK_RMS_FOR_SPEECH = 0.003;
const MIN_DURATION_MS = 250;

/**
 * Strips MIME parameters such as `;codecs=opus` so upstream APIs receive a clean base type.
 */
export function stripMimeParams(mime: string | null | undefined): string {
  if (!mime) return '';
  return mime.split(';')[0].trim().toLowerCase();
}

function matchesAscii(bytes: Uint8Array, offset: number, text: string): boolean {
  if (bytes.length < offset + text.length) return false;
  for (let i = 0; i < text.length; i += 1) {
    if (bytes[offset + i] !== text.charCodeAt(i)) return false;
  }
  return true;
}

/**
 * Derives authoritative canonical MIME type and file extension from verified audio magic bytes.
 */
export function detectAudioFormatFromBytes(bytes: Uint8Array): DetectedAudioFormat | null {
  if (!(bytes instanceof Uint8Array) || bytes.length < 3) {
    return null;
  }
  // WAV: RIFF....WAVE
  if (matchesAscii(bytes, 0, 'RIFF') && matchesAscii(bytes, 8, 'WAVE')) {
    return { mimeType: 'audio/wav', ext: 'wav' };
  }
  // WebM / Matroska: 1A 45 DF A3
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x1a &&
    bytes[1] === 0x45 &&
    bytes[2] === 0xdf &&
    bytes[3] === 0xa3
  ) {
    return { mimeType: 'audio/webm', ext: 'webm' };
  }
  // OGG: OggS
  if (matchesAscii(bytes, 0, 'OggS')) {
    return { mimeType: 'audio/ogg', ext: 'ogg' };
  }
  // MP4 / M4A: ....ftyp
  if (matchesAscii(bytes, 4, 'ftyp')) {
    return { mimeType: 'audio/mp4', ext: 'm4a' };
  }
  // MP3: ID3 or frame sync
  if (
    matchesAscii(bytes, 0, 'ID3') ||
    (bytes[0] === 0xff && (bytes[1] === 0xfb || bytes[1] === 0xf3 || bytes[1] === 0xf2))
  ) {
    return { mimeType: 'audio/mpeg', ext: 'mp3' };
  }
  return null;
}

/**
 * Picks a matching filename extension for a Blob so FormData uploads stay aligned with its MIME.
 */
export function inferAudioFilename(blob: Blob, baseName = 'voice-log'): string {
  const cleanMime = stripMimeParams(blob.type);
  if (cleanMime.includes('wav')) return `${baseName}.wav`;
  if (cleanMime.includes('ogg')) return `${baseName}.ogg`;
  if (cleanMime.includes('mp4') || cleanMime.includes('m4a')) return `${baseName}.m4a`;
  if (cleanMime.includes('mpeg') || cleanMime.includes('mp3')) return `${baseName}.mp3`;
  return `${baseName}.webm`;
}

/**
 * Gently boosts quiet gym speech using active-speech RMS (capped at 6x gain) with
 * soft-knee peak limiting so a single mic-button tap click cannot defeat normalization
 * and loud consonants never hard-clip.
 */
export function normalizeFloat32Audio(samples: Float32Array): Float32Array {
  if (samples.length === 0) return samples;
  let activeSumSq = 0;
  let activeCount = 0;
  let peakAbs = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const val = samples[i];
    if (!Number.isFinite(val)) continue;
    const abs = Math.abs(val);
    if (abs > peakAbs) peakAbs = abs;
    if (abs > 0.004) {
      activeSumSq += val * val;
      activeCount += 1;
    }
  }
  if (peakAbs <= 0.005 || activeCount === 0) {
    return samples;
  }
  const activeRms = Math.sqrt(activeSumSq / activeCount);
  if (activeRms >= 0.09) {
    return samples;
  }
  const gain = Math.min(6, 0.14 / activeRms);
  if (gain <= 1.05) {
    return samples;
  }
  const out = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i += 1) {
    const val = samples[i];
    if (!Number.isFinite(val)) {
      out[i] = 0;
      continue;
    }
    const boosted = val * gain;
    if (Math.abs(boosted) <= 0.85) {
      out[i] = boosted;
    } else {
      // Soft-knee saturation into [-0.98, 0.98] prevents hard digital clipping on transient clicks
      const sign = boosted < 0 ? -1 : 1;
      const excess = Math.abs(boosted) - 0.85;
      out[i] = sign * (0.85 + 0.13 * Math.tanh(excess / 0.13));
    }
  }
  return out;
}

function padPcm16Silence(
  pcm: Int16Array,
  sampleRate: number,
  leadMs = 80,
  trailMs = 140,
): Int16Array {
  if (pcm.length === 0) return pcm;
  const leadSamples = Math.max(0, Math.round((sampleRate * leadMs) / 1000));
  const trailSamples = Math.max(0, Math.round((sampleRate * trailMs) / 1000));
  const padded = new Int16Array(leadSamples + pcm.length + trailSamples);
  padded.set(pcm, leadSamples);
  return padded;
}

/**
 * Resamples mono Float32 PCM [-1, 1] from inputRate to outputRate (default 16 kHz)
 * with anti-aliased bin averaging when downsampling (avoiding 48kHz -> 16kHz consonant aliasing)
 * and linear interpolation when upsampling, then quantizes to signed 16-bit PCM.
 */
export function resampleToPcm16(
  input: Float32Array,
  inputRate: number,
  outputRate = DEFAULT_TARGET_SAMPLE_RATE,
): Int16Array {
  if (input.length === 0 || inputRate <= 0 || outputRate <= 0) {
    return new Int16Array(0);
  }
  const ratio = inputRate / outputRate;
  const outputLength = Math.max(1, Math.floor(input.length / ratio));
  const pcm = new Int16Array(outputLength);
  for (let i = 0; i < outputLength; i += 1) {
    let sampleVal: number;
    if (ratio > 1) {
      const start = Math.floor(i * ratio);
      const end = Math.min(input.length, Math.max(start + 1, Math.floor((i + 1) * ratio)));
      let sum = 0;
      for (let j = start; j < end; j += 1) {
        sum += input[j];
      }
      sampleVal = sum / (end - start);
    } else {
      const index = i * ratio;
      const before = Math.floor(index);
      const after = Math.min(before + 1, input.length - 1);
      const weight = index - before;
      sampleVal = input[before] * (1 - weight) + input[after] * weight;
    }
    const clamped = Math.max(-1, Math.min(1, sampleVal));
    pcm[i] = clamped < 0 ? Math.round(clamped * 0x8000) : Math.round(clamped * 0x7fff);
  }
  return pcm;
}

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i += 1) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}

/**
 * Wraps signed 16-bit mono PCM samples into a standards-compliant RIFF/WAVE Blob.
 */
export function encodePcm16Wav(
  samples: Int16Array,
  sampleRate = DEFAULT_TARGET_SAMPLE_RATE,
): Blob {
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataByteLength = samples.length * 2;

  const buffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM fmt chunk size
  view.setUint16(20, 1, true); // AudioFormat = 1 (PCM)
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataByteLength, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i += 1) {
    view.setInt16(offset, samples[i], true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

function mergeFloat32Chunks(chunks: Float32Array[]): Float32Array {
  let total = 0;
  for (const chunk of chunks) {
    total += chunk.length;
  }
  const merged = new Float32Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }
  return merged;
}

function getAudioContextCtor(): (typeof AudioContext) | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

/**
 * Attempts to decode an arbitrary audio Blob (WebM, MP4, OGG) into a clean 16 kHz mono WAV.
 * Falls back cleanly to a parameter-stripped Blob if Web Audio decoding is unavailable.
 */
export async function decodeBlobToWav16k(
  blob: Blob,
  targetSampleRate = DEFAULT_TARGET_SAMPLE_RATE,
): Promise<Blob> {
  const cleanMime = stripMimeParams(blob.type);
  if (cleanMime === 'audio/wav') {
    return blob.type !== cleanMime ? new Blob([blob], { type: cleanMime }) : blob;
  }
  const AudioCtx = getAudioContextCtor();
  if (!AudioCtx || typeof blob.arrayBuffer !== 'function') {
    return cleanMime && cleanMime !== blob.type ? new Blob([blob], { type: cleanMime }) : blob;
  }

  let ctx: AudioContext | null = null;
  try {
    ctx = new AudioCtx();
    const rawBuffer = await blob.arrayBuffer();
    const decoded = await ctx.decodeAudioData(rawBuffer.slice(0));
    const channelCount = decoded.numberOfChannels;
    const frameCount = decoded.length;
    const mono = new Float32Array(frameCount);

    for (let ch = 0; ch < channelCount; ch += 1) {
      const data = decoded.getChannelData(ch);
      for (let i = 0; i < frameCount; i += 1) {
        mono[i] += data[i] / channelCount;
      }
    }

    const normalized = normalizeFloat32Audio(mono);
    const pcm16 = resampleToPcm16(normalized, decoded.sampleRate, targetSampleRate);
    const paddedPcm16 = padPcm16Silence(pcm16, targetSampleRate);
    return encodePcm16Wav(paddedPcm16, targetSampleRate);
  } catch {
    return cleanMime && cleanMime !== blob.type ? new Blob([blob], { type: cleanMime }) : blob;
  } finally {
    if (ctx) {
      void ctx.close().catch(() => {});
    }
  }
}

function pickSupportedRecorderMime(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined;
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return undefined;
}

/**
 * Starts a cross-browser voice capture session that outputs a clean 16 kHz mono WAV Blob
 * and emits real-time RMS audio levels for responsive equalizer bars.
 */
export async function createVoiceCaptureSession(
  options: VoiceCaptureOptions = {},
): Promise<VoiceCaptureSession> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    const err = new Error('Microphone unavailable in this browser.');
    err.name = 'NotSupportedError';
    throw err;
  }

  const maxDurationMs = options.maxDurationMs ?? 30_000;
  const targetSampleRate = options.targetSampleRate ?? DEFAULT_TARGET_SAMPLE_RATE;

  // Disable echoCancellation so Android Chrome stays on crisp wideband mic capture
  // instead of narrowband VoIP telephony routing and avoids SpeechRecognition focus contention.
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: false,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
  } catch (err) {
    const errName = err instanceof Error ? err.name : '';
    if (errName === 'OverconstrainedError' || errName === 'TypeError') {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } else {
      throw err;
    }
  }

  const startedAt = Date.now();
  let finished = false;
  let peakRms = 0;

  let maxTimer: number | null = null;
  let tickTimer: number | null = null;

  const stopTracks = () => {
    stream.getTracks().forEach((track) => track.stop());
  };

  const clearTimers = () => {
    if (maxTimer !== null) {
      window.clearTimeout(maxTimer);
      maxTimer = null;
    }
    if (tickTimer !== null) {
      window.clearInterval(tickTimer);
      tickTimer = null;
    }
  };

  if (options.onTick && typeof window !== 'undefined') {
    options.onTick(0);
    tickTimer = window.setInterval(() => {
      options.onTick?.(Math.floor((Date.now() - startedAt) / 1000));
    }, 500);
  }

  // Primary path: Web Audio API direct PCM16 -> 16 kHz mono WAV capture (universal across browsers)
  const AudioCtx = getAudioContextCtor();
  if (AudioCtx) {
    let audioCtx: AudioContext | null = null;
    try {
      audioCtx = new AudioCtx();
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 512;

      const processor = audioCtx.createScriptProcessor(2048, 1, 1);
      const silentGain = audioCtx.createGain();
      silentGain.gain.value = 0;

      const pcmChunks: Float32Array[] = [];
      const timeDomain = new Float32Array(analyser.fftSize);

      processor.onaudioprocess = (event: AudioProcessingEvent) => {
        if (finished) return;
        const inputData = event.inputBuffer.getChannelData(0);
        const copy = new Float32Array(inputData.length);
        copy.set(inputData);
        pcmChunks.push(copy);

        // Compute RMS loudness for real-time meter and silence detection
        let sumSq = 0;
        for (let i = 0; i < copy.length; i += 1) {
          sumSq += copy[i] * copy[i];
        }
        const rms = Math.sqrt(sumSq / Math.max(1, copy.length));
        if (rms > peakRms) peakRms = rms;

        if (options.onLevel) {
          analyser.getFloatTimeDomainData(timeDomain);
          let meterSum = 0;
          for (let i = 0; i < timeDomain.length; i += 1) {
            meterSum += timeDomain[i] * timeDomain[i];
          }
          const meterRms = Math.sqrt(meterSum / Math.max(1, timeDomain.length));
          const normalized = Math.min(1, Math.max(rms, meterRms) * 6.5);
          options.onLevel(normalized);
        }
      };

      source.connect(analyser);
      source.connect(processor);
      processor.connect(silentGain);
      silentGain.connect(audioCtx.destination);

      const activeCtx = audioCtx;
      const teardownAudio = () => {
        clearTimers();
        try {
          processor.onaudioprocess = null;
          processor.disconnect();
          analyser.disconnect();
          source.disconnect();
          silentGain.disconnect();
        } catch {
          // Safe teardown
        }
        stopTracks();
        void activeCtx.close().catch(() => {});
        options.onLevel?.(0);
      };

      const stop = async (): Promise<VoiceCaptureResult> => {
        if (finished) {
          return {
            blob: encodePcm16Wav(new Int16Array(0), targetSampleRate),
            durationMs: 0,
            peakRms: 0,
            hasAudio: false,
            isSilent: true,
            mimeType: 'audio/wav',
          };
        }
        finished = true;
        const durationMs = Math.max(0, Date.now() - startedAt);
        const inputSampleRate = activeCtx.sampleRate || 48_000;
        teardownAudio();

        const merged = mergeFloat32Chunks(pcmChunks);
        const normalized = normalizeFloat32Audio(merged);
        const pcm16 = resampleToPcm16(normalized, inputSampleRate, targetSampleRate);
        const paddedPcm16 = padPcm16Silence(pcm16, targetSampleRate);
        const wavBlob = encodePcm16Wav(paddedPcm16, targetSampleRate);
        const hasAudio =
          pcm16.length > 0 && durationMs >= MIN_DURATION_MS && peakRms >= MIN_PEAK_RMS_FOR_SPEECH;

        return {
          blob: wavBlob,
          durationMs,
          peakRms,
          hasAudio,
          isSilent: !hasAudio,
          mimeType: 'audio/wav',
        };
      };

      const cancel = () => {
        if (finished) return;
        finished = true;
        pcmChunks.length = 0;
        teardownAudio();
      };

      if (typeof window !== 'undefined' && maxDurationMs > 0) {
        maxTimer = window.setTimeout(() => {
          if (!finished) {
            void stop().then((res) => options.onAutoStop?.(res));
          }
        }, maxDurationMs);
      }

      return { stop, cancel };
    } catch {
      // Close leaked AudioContext before falling back cleanly to MediaRecorder
      if (audioCtx) {
        void audioCtx.close().catch(() => {});
      }
    }
  }

  // Fallback path: MediaRecorder (with proper timeslice + clean MIME / WAV decoding)
  if (typeof MediaRecorder === 'undefined') {
    clearTimers();
    stopTracks();
    const err = new Error('Audio recording is not supported in this browser.');
    err.name = 'NotSupportedError';
    throw err;
  }

  const preferredMime = pickSupportedRecorderMime();
  let recorder: MediaRecorder;
  try {
    recorder = preferredMime
      ? new MediaRecorder(stream, { mimeType: preferredMime })
      : new MediaRecorder(stream);
  } catch (err) {
    clearTimers();
    stopTracks();
    throw err;
  }
  const chunks: BlobPart[] = [];

  recorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) {
      chunks.push(event.data);
    }
  };

  let stopPromise: Promise<VoiceCaptureResult> | null = null;

  const stop = (): Promise<VoiceCaptureResult> => {
    if (stopPromise) return stopPromise;
    finished = true;
    clearTimers();

    stopPromise = new Promise<VoiceCaptureResult>((resolve) => {
      recorder.onstop = async () => {
        try {
          stopTracks();
          const durationMs = Math.max(0, Date.now() - startedAt);
          const rawMime = stripMimeParams(recorder.mimeType || preferredMime || 'audio/webm') || 'audio/webm';
          const rawBlob = new Blob(chunks, { type: rawMime });
          const wavOrCleanBlob = rawBlob.size > 0 ? await decodeBlobToWav16k(rawBlob, targetSampleRate) : rawBlob;
          const finalMime = stripMimeParams(wavOrCleanBlob.type) || rawMime;
          const hasAudio = wavOrCleanBlob.size > 44 && durationMs >= MIN_DURATION_MS;
          resolve({
            blob: wavOrCleanBlob,
            durationMs,
            peakRms: rawBlob.size > 0 ? 0.1 : 0,
            hasAudio,
            isSilent: !hasAudio,
            mimeType: finalMime,
          });
        } catch {
          stopTracks();
          const durationMs = Math.max(0, Date.now() - startedAt);
          const rawMime = stripMimeParams(recorder.mimeType || preferredMime || 'audio/webm') || 'audio/webm';
          const rawBlob = new Blob(chunks, { type: rawMime });
          const hasAudio = rawBlob.size > 44 && durationMs >= MIN_DURATION_MS;
          resolve({
            blob: rawBlob,
            durationMs,
            peakRms: rawBlob.size > 0 ? 0.1 : 0,
            hasAudio,
            isSilent: !hasAudio,
            mimeType: rawMime,
          });
        }
      };

      if (recorder.state === 'recording') {
        try {
          recorder.requestData?.();
        } catch {
          // Ignore if not supported
        }
        try {
          recorder.stop();
        } catch {
          stopTracks();
          const durationMs = Math.max(0, Date.now() - startedAt);
          const rawMime = stripMimeParams(recorder.mimeType || preferredMime || 'audio/webm') || 'audio/webm';
          const rawBlob = new Blob(chunks, { type: rawMime });
          const hasAudio = rawBlob.size > 44 && durationMs >= MIN_DURATION_MS;
          resolve({
            blob: rawBlob,
            durationMs,
            peakRms: rawBlob.size > 0 ? 0.1 : 0,
            hasAudio,
            isSilent: !hasAudio,
            mimeType: rawMime,
          });
        }
      } else {
        stopTracks();
        const rawMime = stripMimeParams(recorder.mimeType || preferredMime || 'audio/webm') || 'audio/webm';
        const rawBlob = new Blob(chunks, { type: rawMime });
        const hasAudio = rawBlob.size > 44;
        resolve({
          blob: rawBlob,
          durationMs: Math.max(0, Date.now() - startedAt),
          peakRms: rawBlob.size > 0 ? 0.1 : 0,
          hasAudio,
          isSilent: !hasAudio,
          mimeType: rawMime,
        });
      }
    });

    return stopPromise;
  };

  const cancel = () => {
    if (finished) return;
    finished = true;
    clearTimers();
    recorder.onstop = null;
    if (recorder.state === 'recording') {
      try {
        recorder.stop();
      } catch {
        // Safe cancel
      }
    }
    stopTracks();
  };

  try {
    recorder.start(250);
  } catch (err) {
    clearTimers();
    stopTracks();
    throw err;
  }

  if (typeof window !== 'undefined' && maxDurationMs > 0) {
    maxTimer = window.setTimeout(() => {
      if (!finished) {
        void stop().then((res) => options.onAutoStop?.(res));
      }
    }, maxDurationMs);
  }

  return { stop, cancel };
}
