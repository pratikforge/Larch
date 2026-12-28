import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  detectAudioFormatFromBytes,
  encodePcm16Wav,
  inferAudioFilename,
  resampleToPcm16,
  stripMimeParams,
} from '../lib/audioEncoder';
import { validateMagicBytes } from '../lib/sanitizer';
import { createDemoProfile, SEED_DEMO_CHECKPOINTS } from '../lib/seedData';
import { LogTab } from '../components/log/LogTab';
import { POST as transcribePost } from '../../api/sarvam/transcribe';
import { POST as dictatePost } from '../../api/sarvam/dictate';
import { POST as parseWorkoutPost } from '../../api/sarvam/parse-workout';

function createSineWavBlob(seconds = 0.5, sampleRate = 16_000): Blob {
  const count = Math.floor(seconds * sampleRate);
  const floats = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    floats[i] = Math.sin((2 * Math.PI * 440 * i) / sampleRate) * 0.4;
  }
  const pcm16 = resampleToPcm16(floats, sampleRate, sampleRate);
  return encodePcm16Wav(pcm16, sampleRate);
}

function makeMultipartRequest(url: string, ip: string, formFields: Record<string, Blob | string>): Request {
  const fakeFormData = {
    get: (key: string) => formFields[key] ?? null,
  } as unknown as FormData;
  const req = new Request(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'multipart/form-data; boundary=----LarchVoiceTest',
      'x-real-ip': ip,
    },
  });
  Object.defineProperty(req, 'formData', {
    value: async () => fakeFormData,
  });
  return req;
}

describe('Voice Logging: 16kHz WAV Encoder, Sarvam STT/Dictate/Parse Routes & LogTab UI', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('encodes valid 16kHz mono PCM16 RIFF/WAVE passing magic-byte verification and resamples cleanly', async () => {
    const input48k = new Float32Array(4800);
    for (let i = 0; i < input48k.length; i += 1) {
      input48k[i] = i % 2 === 0 ? 1.5 : -1.5; // verify clamping to [-1, 1]
    }
    const pcm16 = resampleToPcm16(input48k, 48_000, 16_000);
    expect(pcm16.length).toBe(1600);
    expect(pcm16[0]).toBeLessThanOrEqual(32767);
    expect(pcm16[0]).toBeGreaterThanOrEqual(-32768);

    const wavBlob = encodePcm16Wav(pcm16, 16_000);
    expect(wavBlob.type).toBe('audio/wav');
    expect(wavBlob.size).toBe(44 + pcm16.length * 2);

    const bytes = new Uint8Array(await wavBlob.arrayBuffer());
    expect(validateMagicBytes(bytes, 'audio')).toBe(true);
    expect(detectAudioFormatFromBytes(bytes)).toEqual({ mimeType: 'audio/wav', ext: 'wav' });

    const view = new DataView(bytes.buffer);
    expect(view.getUint16(20, true)).toBe(1); // PCM
    expect(view.getUint16(22, true)).toBe(1); // Mono
    expect(view.getUint32(24, true)).toBe(16_000); // 16 kHz
    expect(view.getUint16(34, true)).toBe(16); // 16-bit

    expect(stripMimeParams('audio/webm;codecs=opus')).toBe('audio/webm');
    expect(stripMimeParams('AUDIO/MP4; codecs=mp4a.40.2')).toBe('audio/mp4');
    expect(inferAudioFilename(wavBlob, 'voice-log')).toBe('voice-log.wav');
    expect(inferAudioFilename(new Blob([], { type: 'audio/mp4;codecs=mp4a.40.2' }), 'note')).toBe(
      'note.m4a',
    );
  });

  it('derives canonical MIME from magic bytes (never forwarding ;codecs=opus) and falls back cleanly from saaras:v4 to saaras:v3', async () => {
    const wavBlob = createSineWavBlob(0.4);
    const wavBytes = new Uint8Array(await wavBlob.arrayBuffer());
    // Simulate browser mislabeling WAV or attaching `;codecs=opus`
    const mislabeledBlob = new Blob([wavBytes], { type: 'audio/webm;codecs=opus' });

    const originalVitest = process.env.VITEST;
    const originalNodeEnv = process.env.NODE_ENV;
    const originalApiKey = process.env.SARVAM_API_KEY;
    delete process.env.VITEST;
    process.env.NODE_ENV = 'production';
    process.env.SARVAM_API_KEY = 'test-key-redacted';

    const capturedForms: Array<{ model: string; hasKeyterms: boolean; fileType: string; fileName: string }> = [];
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
      const form = init?.body as FormData;
      const file = form.get('file') as File;
      capturedForms.push({
        model: String(form.get('model') ?? ''),
        hasKeyterms: form.get('keyterms') !== null,
        fileType: file.type,
        fileName: file.name,
      });
      if (capturedForms.length === 1) {
        return new Response(JSON.stringify({ error: 'temporary v4 hiccup' }), { status: 503 });
      }
      return new Response(
        JSON.stringify({
          transcript: 'Bench press 60 kg 3 sets of 8',
          language_code: 'en-IN',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });

    try {
      const req = makeMultipartRequest('http://localhost:5173/api/sarvam/transcribe', '198.51.100.21', {
        file: mislabeledBlob,
        languageCode: 'en-IN',
      });
      const res = await transcribePost(req);
      expect(res.status).toBe(200);
      const body = (await res.json()) as { transcript: string; fallbackUsed: boolean };
      expect(body.transcript).toBe('Bench press 60 kg 3 sets of 8');
      expect(body.fallbackUsed).toBe(false);

      expect(fetchSpy).toHaveBeenCalledTimes(2);
      expect(capturedForms[0]).toEqual({
        model: 'saaras:v4',
        hasKeyterms: true,
        fileType: 'audio/wav',
        fileName: 'workout.wav',
      });
      expect(capturedForms[1]).toEqual({
        model: 'saaras:v3',
        hasKeyterms: false,
        fileType: 'audio/wav',
        fileName: 'workout.wav',
      });
    } finally {
      if (originalVitest !== undefined) process.env.VITEST = originalVitest;
      else delete process.env.VITEST;
      if (originalNodeEnv !== undefined) process.env.NODE_ENV = originalNodeEnv;
      else delete process.env.NODE_ENV;
      if (originalApiKey !== undefined) process.env.SARVAM_API_KEY = originalApiKey;
      else delete process.env.SARVAM_API_KEY;
    }
  });

  it('returns HTTP 422 NO_SPEECH on silent live clips in transcribe and dictate instead of injecting fake sample exercises', async () => {
    const wavBlob = createSineWavBlob(0.35);
    const originalVitest = process.env.VITEST;
    const originalNodeEnv = process.env.NODE_ENV;
    const originalApiKey = process.env.SARVAM_API_KEY;
    delete process.env.VITEST;
    process.env.NODE_ENV = 'production';
    process.env.SARVAM_API_KEY = 'test-key-redacted';

    vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      new Response(JSON.stringify({ transcript: '', language_code: 'en-IN' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    try {
      const sttRes = await transcribePost(
        makeMultipartRequest('http://localhost:5173/api/sarvam/transcribe', '198.51.100.22', {
          audio: wavBlob,
          languageCode: 'en-IN',
        }),
      );
      expect(sttRes.status).toBe(422);
      const sttBody = (await sttRes.json()) as { code?: string };
      expect(sttBody.code).toBe('NO_SPEECH');

      const dictateRes = await dictatePost(
        makeMultipartRequest('http://localhost:5173/api/sarvam/dictate', '198.51.100.23', {
          audio: wavBlob,
          languageCode: 'en-IN',
        }),
      );
      expect(dictateRes.status).toBe(422);
      const dictateBody = (await dictateRes.json()) as { code?: string };
      expect(dictateBody.code).toBe('NO_SPEECH');
    } finally {
      if (originalVitest !== undefined) process.env.VITEST = originalVitest;
      else delete process.env.VITEST;
      if (originalNodeEnv !== undefined) process.env.NODE_ENV = originalNodeEnv;
      else delete process.env.NODE_ENV;
      if (originalApiKey !== undefined) process.env.SARVAM_API_KEY = originalApiKey;
      else delete process.env.SARVAM_API_KEY;
    }
  });

  it('normalizes variant LLM muscle labels and strips em dashes in parse-workout', async () => {
    const originalVitest = process.env.VITEST;
    const originalNodeEnv = process.env.NODE_ENV;
    const originalApiKey = process.env.SARVAM_API_KEY;
    delete process.env.VITEST;
    process.env.NODE_ENV = 'production';
    process.env.SARVAM_API_KEY = 'test-key-redacted';

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  exercises: [
                    {
                      name: 'Barbell Bench Press',
                      muscleGroups: ['Pecs', 'Delts', 'Tricep'],
                      sets: [
                        { kg: '60', reps: '8' },
                        { kg: 60, reps: 8 },
                      ],
                    },
                  ],
                  relativeMilestoneHint: 'Great rhythm on bench\u2014keep going!',
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    try {
      const res = await parseWorkoutPost(
        new Request('http://localhost:5173/api/sarvam/parse-workout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-real-ip': '198.51.100.24' },
          body: JSON.stringify({
            transcript: 'Barbell bench press 60 kilo two sets of eight',
            languageHint: 'en-IN',
          }),
        }),
      );
      expect(res.status).toBe(200);
      const data = (await res.json()) as {
        exercises: Array<{ name: string; muscleGroups: string[]; sets: Array<{ kg: number; reps: number }> }>;
        relativeMilestoneHint: string;
        fallbackUsed: boolean;
      };
      expect(data.fallbackUsed).toBe(false);
      expect(data.exercises[0].muscleGroups).toEqual(['chest', 'shoulders', 'triceps']);
      expect(data.exercises[0].sets).toHaveLength(2);
      expect(data.relativeMilestoneHint).not.toContain('\u2014');
    } finally {
      if (originalVitest !== undefined) process.env.VITEST = originalVitest;
      else delete process.env.VITEST;
      if (originalNodeEnv !== undefined) process.env.NODE_ENV = originalNodeEnv;
      else delete process.env.NODE_ENV;
      if (originalApiKey !== undefined) process.env.SARVAM_API_KEY = originalApiKey;
      else delete process.env.SARVAM_API_KEY;
    }
  });

  it('logs exercises visibly (expanded, not collapsed) into LogTab via Voice sheet with Undo and handles blocked mic gracefully', async () => {
    const profile = createDemoProfile('Aarav', 4);
    const onFinish = vi.fn().mockResolvedValue(undefined);

    // Mock denied mic permission to verify clean actionable error + recovery UI
    const deniedErr = new Error('Permission denied');
    deniedErr.name = 'NotAllowedError';
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockRejectedValue(deniedErr),
      },
    });

    // Mock parse-workout response cleanly
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (String(url).includes('/api/sarvam/parse-workout')) {
        return new Response(
          JSON.stringify({
            exercises: [
              {
                name: 'Barbell Bench Press',
                muscleGroups: ['chest', 'triceps'],
                sets: [
                  { kg: 65, reps: 8 },
                  { kg: 65, reps: 8 },
                  { kg: 65, reps: 8 },
                ],
              },
            ],
            relativeMilestoneHint: 'Solid pressing rhythm today.',
            latencyMs: 145,
            cached: false,
            fallbackUsed: false,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('{}', { status: 404 });
    });

    render(
      <LogTab
        profile={profile}
        checkpoints={SEED_DEMO_CHECKPOINTS}
        onFinishCheckpoint={onFinish}
      />,
    );

    // 1. Open Voice sheet
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Speak your sets/i }));
    });
    expect(screen.getByRole('dialog', { name: /Speak to Log Assistant/i })).toBeInTheDocument();

    // 2. Tap red mic -> mic permission denied -> shows clear error + recovery chips
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Start voice logging/i }));
    });
    expect(await screen.findByText(/Microphone permission blocked/i)).toBeInTheDocument();

    // 3. Use built-in quick type fallback inside Voice sheet
    const input = screen.getByRole('textbox', { name: /Type sets to log/i });
    await act(async () => {
      fireEvent.change(input, { target: { value: 'Barbell bench press 65kg 3 sets of 8' } });
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Parse typed sets/i }));
    });

    // 4. Overlay auto-closes, confirmation banner appears, AND Barbell Bench Press renders EXPANDED with set inputs!
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /Speak to Log Assistant/i })).not.toBeInTheDocument();
    });
    expect(await screen.findByText(/Voice logged/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Barbell Bench Press/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/^Barbell Bench Press set 1 kg$/i)).toHaveValue('65');
    expect(screen.getByLabelText(/^Barbell Bench Press set 3 reps$/i)).toHaveValue('8');

    // 5. Undo removes the voice-logged exercise cleanly
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^Undo$/i }));
    });
    expect(screen.queryByRole('heading', { name: /Barbell Bench Press/i })).not.toBeInTheDocument();
  });
});
