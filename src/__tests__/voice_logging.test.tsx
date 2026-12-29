import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  createVoiceCaptureSession,
  decodeBlobToWav16k,
  detectAudioFormatFromBytes,
  encodePcm16Wav,
  inferAudioFilename,
  normalizeFloat32Audio,
  resampleToPcm16,
  stripMimeParams,
} from '../lib/audioEncoder';
import { validateMagicBytes } from '../lib/sanitizer';
import { createDemoProfile, SEED_DEMO_CHECKPOINTS } from '../lib/seedData';
import {
  detectTranscriptFieldPresence,
  isInvalidUnitOnlyExerciseName,
  mergeLiveSpeechResults,
  mergeParsedDraftsIntoExercises,
  normalizeWorkoutTranscript,
  parseWorkoutFallback,
} from '../lib/workoutLogic';
import { isMobileVoiceBrowser, LogTab } from '../components/log/LogTab';
import { POST as transcribePost } from '../../api/sarvam/transcribe';
import { POST as dictatePost } from '../../api/sarvam/dictate';
import { POST as parseWorkoutPost } from '../../api/sarvam/parse-workout';
import {
  mediaRateLimiter,
  textRateLimiter,
  transcribeRateLimiter,
} from '../../api/sarvam/_shared';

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

  it('merges voice-logged sets into existing exercises in place (no duplicate cards) and restores previous sets on Undo', async () => {
    const profile = createDemoProfile('Aarav', 4);
    const onFinish = vi.fn().mockResolvedValue(undefined);

    // Pure merge unit checks: single-set fill, overflow append, bodyweight inference
    const mergedUnit = mergeParsedDraftsIntoExercises(
      [
        {
          id: 'ex-1',
          name: 'Lat Pulldown',
          muscleGroups: ['back', 'biceps'],
          trackingMode: 'weighted',
          sets: [
            { id: 's-1', setNumber: 1, kg: 55, reps: 8, completed: false, prevLabel: '52.5 x 8' },
            { id: 's-2', setNumber: 2, kg: 55, reps: 8, completed: false, prevLabel: '52.5 x 8' },
          ],
        },
      ],
      [
        {
          name: 'lat pulldown',
          muscleGroups: ['back'],
          sets: [
            { kg: 50, reps: 12 },
            { kg: 50, reps: 12 },
            { kg: 52.5, reps: 10 },
          ],
        },
        {
          name: 'Push-Ups',
          muscleGroups: ['chest', 'triceps'],
          sets: [
            { kg: 0, reps: 20 },
            { kg: 0, reps: 20 },
          ],
        },
      ],
      1000,
    );
    expect(mergedUnit.nextExercises).toHaveLength(2);
    expect(mergedUnit.updatedCount).toBe(1);
    expect(mergedUnit.addedCount).toBe(1);
    expect(mergedUnit.nextExercises[0].sets).toHaveLength(3);
    expect(mergedUnit.nextExercises[0].sets[0]).toMatchObject({ kg: 50, reps: 12, completed: true, prevLabel: '52.5 x 8' });
    expect(mergedUnit.nextExercises[0].sets[2]).toMatchObject({ setNumber: 3, kg: 52.5, reps: 10, completed: true });
    expect(mergedUnit.nextExercises[1].trackingMode).toBe('bodyweight');

    // Offline fallback single-set & comma-punctuated checks
    const singleFallback = parseWorkoutFallback('Lat pulldown 55 kg 10 reps');
    expect(singleFallback.exercises[0].sets).toEqual([{ kg: 55, reps: 10 }]);
    const commaFallback = parseWorkoutFallback('Chest press, 3 kgs, 10 reps, 5 sets.');
    expect(commaFallback.exercises).toHaveLength(1);
    expect(commaFallback.exercises[0].name).toBe('Chest Press');
    expect(commaFallback.exercises[0].sets).toHaveLength(5);
    expect(commaFallback.exercises[0].sets[0]).toEqual({ kg: 3, reps: 10 });

    // Full LogTab UI check: voice-logging existing Incline Dumbbell Press updates existing card in place + Undo restores original kg
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (String(url).includes('/api/sarvam/parse-workout')) {
        return new Response(
          JSON.stringify({
            exercises: [
              {
                name: 'Incline Dumbbell Press',
                muscleGroups: ['chest', 'shoulders', 'triceps'],
                sets: [
                  { kg: 27.5, reps: 10 },
                  { kg: 27.5, reps: 10 },
                  { kg: 30, reps: 8 },
                ],
              },
            ],
            relativeMilestoneHint: 'Strong incline sets today.',
            latencyMs: 120,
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

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Speak your sets/i }));
    });
    const input = screen.getByRole('textbox', { name: /Type sets to log/i });
    await act(async () => {
      fireEvent.change(input, { target: { value: 'Incline dumbbell press 27.5kg 10, 27.5kg 10, 30kg 8' } });
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Parse typed sets/i }));
    });

    await waitFor(() => {
      expect(screen.getByText(/Voice logged/i)).toBeInTheDocument();
    });
    // Still exactly 1 Incline Dumbbell Press card (no duplicate!)
    expect(screen.getAllByRole('heading', { name: /^Incline Dumbbell Press$/i })).toHaveLength(1);
    expect(screen.getByLabelText(/^Incline Dumbbell Press set 1 kg$/i)).toHaveValue('27.5');
    expect(screen.getByLabelText(/^Incline Dumbbell Press set 3 kg$/i)).toHaveValue('30');

    // Undo restores the original 22.5 / 25 kg sets cleanly
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^Undo$/i }));
    });
    expect(screen.getByLabelText(/^Incline Dumbbell Press set 1 kg$/i)).toHaveValue('22.5');
    expect(screen.getByLabelText(/^Incline Dumbbell Press set 3 kg$/i)).toHaveValue('25');
  });

  it('creates a separate new exercise card when speaking a distinct exercise (e.g. Chest Press alongside Dumbbell Press) and streams live speech preview while recording', async () => {
    const profile = createDemoProfile('Aarav', 4);
    const onFinish = vi.fn().mockResolvedValue(undefined);

    // Pure merge verification: Chest Press must create a NEW card alongside Dumbbell Press (never append into Dumbbell Press)
    const distinctMerge = mergeParsedDraftsIntoExercises(
      [
        {
          id: 'ex-db',
          name: 'Dumbbell Press',
          muscleGroups: ['chest', 'triceps'],
          trackingMode: 'weighted',
          sets: [
            { id: 's-1', setNumber: 1, kg: 55, reps: 10, completed: true, prevLabel: '-' },
            { id: 's-2', setNumber: 2, kg: 55, reps: 10, completed: true, prevLabel: '-' },
          ],
        },
      ],
      [
        {
          name: 'Chest Press',
          muscleGroups: ['chest', 'triceps'],
          sets: [
            { kg: 3, reps: 10 },
            { kg: 3, reps: 10 },
            { kg: 3, reps: 10 },
            { kg: 3, reps: 10 },
            { kg: 3, reps: 10 },
          ],
        },
      ],
      2000,
    );
    expect(distinctMerge.nextExercises).toHaveLength(2);
    expect(distinctMerge.nextExercises[0].name).toBe('Dumbbell Press');
    expect(distinctMerge.nextExercises[0].sets).toHaveLength(2);
    expect(distinctMerge.nextExercises[1].name).toBe('Chest Press');
    expect(distinctMerge.nextExercises[1].sets).toHaveLength(5);

    // Mock browser SpeechRecognition + getUserMedia + MediaRecorder to verify live transcript display while speaking
    const recHolder: { current: MockSpeechRecognition | null } = { current: null };

    class MockSpeechRecognition {
      lang = '';
      continuous = false;
      interimResults = false;
      onresult: ((ev: { results: Array<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null = null;
      onerror: (() => void) | null = null;
      onend: (() => void) | null = null;
      start = vi.fn();
      stop = vi.fn();
      abort = vi.fn();
      constructor() {
        recHolder.current = this;
      }
    }

    Object.defineProperty(window, 'webkitSpeechRecognition', {
      configurable: true,
      value: MockSpeechRecognition,
    });
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue({
          getTracks: () => [{ stop: vi.fn() }],
        }),
      },
    });
    class MockMediaRecorder {
      state: 'inactive' | 'recording' = 'inactive';
      mimeType = 'audio/webm';
      ondataavailable: ((e: { data: Blob }) => void) | null = null;
      onstop: (() => void) | null = null;
      start() {
        this.state = 'recording';
      }
      stop() {
        this.state = 'inactive';
        this.onstop?.();
      }
    }
    vi.stubGlobal('MediaRecorder', MockMediaRecorder);

    render(
      <LogTab
        profile={profile}
        checkpoints={SEED_DEMO_CHECKPOINTS}
        onFinishCheckpoint={onFinish}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Speak your sets/i }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Start voice logging/i }));
    });

    expect(recHolder.current).not.toBeNull();
    await act(async () => {
      recHolder.current?.onresult?.({
        results: [{ 0: { transcript: 'Chest press 3 kgs 10 reps 5 sets' }, isFinal: false }],
      });
    });
    expect(await screen.findByText(/Hearing:/i)).toBeInTheDocument();
    expect(screen.getByText(/Chest press 3 kgs 10 reps 5 sets/i)).toBeInTheDocument();

    // Cleanly dismiss voice sheet
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Dismiss voice sheet/i }));
    });
    expect(recHolder.current?.stop).toHaveBeenCalled();

    delete (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
  });

  it('handles every voice edit combination on both voice-logged and hand-logged exercises: replace (4->2 sets), update single set, append extra sets, remove set/exercise, and distinct new exercise', () => {
    // 1. Hand-logged OR voice-logged Dumbbell Press with 4 completed sets of 10kg x 12
    const handLoggedBase = [
      {
        id: 'ex-manual-db',
        name: 'Dumbbell Press',
        muscleGroups: ['chest', 'triceps'] as ('chest' | 'triceps')[],
        trackingMode: 'weighted' as const,
        sets: [1, 2, 3, 4].map((num) => ({
          id: `s-manual-${num}`,
          setNumber: num,
          kg: 10,
          reps: 12,
          completed: true,
          prevLabel: '10 x 12',
        })),
      },
    ];

    // 1a. Explicit replace ("change dumbbell press to 2 sets of 5 kg 12 reps") -> REPLACES 4 sets with 2 sets (NOT 6!)
    const replaced = mergeParsedDraftsIntoExercises(handLoggedBase, [
      {
        name: 'Dumbbell Press',
        action: 'replace',
        muscleGroups: ['chest', 'triceps'],
        sets: [
          { kg: 5, reps: 12 },
          { kg: 5, reps: 12 },
        ],
      },
    ]);
    expect(replaced.nextExercises).toHaveLength(1);
    expect(replaced.nextExercises[0].sets).toHaveLength(2);
    expect(replaced.nextExercises[0].sets[0]).toMatchObject({ setNumber: 1, kg: 5, reps: 12, completed: true, prevLabel: '10 x 12' });
    expect(replaced.nextExercises[0].sets[1]).toMatchObject({ setNumber: 2, kg: 5, reps: 12, completed: true });

    // 1b. Re-stating a multi-set spec on an already-all-completed card (even with action='log') replaces cleanly instead of appending
    const restated = mergeParsedDraftsIntoExercises(handLoggedBase, [
      {
        name: 'Dumbbell Press',
        muscleGroups: ['chest', 'triceps'],
        sets: [
          { kg: 5, reps: 12 },
          { kg: 5, reps: 12 },
        ],
      },
    ]);
    expect(restated.nextExercises[0].sets).toHaveLength(2);
    expect(restated.nextExercises[0].sets.every((s) => s.kg === 5 && s.reps === 12)).toBe(true);

    // 2. Single-set update ("change set 2 of dumbbell press to 15 kg 10 reps") -> edits ONLY set 2
    const updatedOne = mergeParsedDraftsIntoExercises(handLoggedBase, [
      {
        name: 'Dumbbell Press',
        action: 'update_set',
        targetSetNumber: 2,
        muscleGroups: ['chest', 'triceps'],
        sets: [{ kg: 15, reps: 10 }],
      },
    ]);
    expect(updatedOne.nextExercises[0].sets).toHaveLength(4);
    expect(updatedOne.nextExercises[0].sets[0]).toMatchObject({ kg: 10, reps: 12 });
    expect(updatedOne.nextExercises[0].sets[1]).toMatchObject({ kg: 15, reps: 10, completed: true });
    expect(updatedOne.nextExercises[0].sets[2]).toMatchObject({ kg: 10, reps: 12 });

    // 3. Explicit append ("add 2 more sets of dumbbell press 5 kg 12 reps") -> appends sets 5 & 6
    const appended = mergeParsedDraftsIntoExercises(handLoggedBase, [
      {
        name: 'Dumbbell Press',
        action: 'append',
        muscleGroups: ['chest', 'triceps'],
        sets: [
          { kg: 5, reps: 12 },
          { kg: 5, reps: 12 },
        ],
      },
    ]);
    expect(appended.nextExercises[0].sets).toHaveLength(6);
    expect(appended.nextExercises[0].sets[4]).toMatchObject({ setNumber: 5, kg: 5, reps: 12 });
    expect(appended.nextExercises[0].sets[5]).toMatchObject({ setNumber: 6, kg: 5, reps: 12 });

    // 4. Logging 1 extra set on an all-completed card ("dumbbell press 12 kg 8 reps") -> appends Set 5 naturally
    const singleExtra = mergeParsedDraftsIntoExercises(handLoggedBase, [
      {
        name: 'Dumbbell Press',
        muscleGroups: ['chest', 'triceps'],
        sets: [{ kg: 12, reps: 8 }],
      },
    ]);
    expect(singleExtra.nextExercises[0].sets).toHaveLength(5);
    expect(singleExtra.nextExercises[0].sets[4]).toMatchObject({ setNumber: 5, kg: 12, reps: 8 });

    // 5. Remove specific set, remove last set, and remove entire exercise card
    const removedSet2 = mergeParsedDraftsIntoExercises(handLoggedBase, [
      { name: 'Dumbbell Press', action: 'remove', targetSetNumber: 2, muscleGroups: ['chest'], sets: [] },
    ]);
    expect(removedSet2.nextExercises[0].sets).toHaveLength(3);
    expect(removedSet2.nextExercises[0].sets.map((s) => s.setNumber)).toEqual([1, 2, 3]);

    const removedLast = mergeParsedDraftsIntoExercises(handLoggedBase, [
      { name: 'Dumbbell Press', action: 'remove', removeLastSet: true, muscleGroups: ['chest'], sets: [] },
    ]);
    expect(removedLast.nextExercises[0].sets).toHaveLength(3);

    const removedWhole = mergeParsedDraftsIntoExercises(handLoggedBase, [
      { name: 'Dumbbell Press', action: 'remove', muscleGroups: ['chest'], sets: [] },
    ]);
    expect(removedWhole.nextExercises).toHaveLength(0);
    expect(removedWhole.removedCount).toBe(1);

    // 6. Voice edit of a hand-logged card via unique subset name ("change incline press to 2 sets..." -> Incline Dumbbell Press)
    const handLoggedIncline = [
      {
        id: 'ex-incline',
        name: 'Incline Dumbbell Press',
        muscleGroups: ['chest', 'shoulders'] as ('chest' | 'shoulders')[],
        trackingMode: 'weighted' as const,
        sets: [
          { id: 's-1', setNumber: 1, kg: 22.5, reps: 10, completed: true, prevLabel: '20 x 10' },
          { id: 's-2', setNumber: 2, kg: 22.5, reps: 10, completed: false, prevLabel: '20 x 10' },
          { id: 's-3', setNumber: 3, kg: 25, reps: 8, completed: false, prevLabel: '22.5 x 8' },
        ],
      },
    ];
    const editedSubset = mergeParsedDraftsIntoExercises(handLoggedIncline, [
      {
        name: 'Incline Press',
        action: 'replace',
        muscleGroups: ['chest'],
        sets: [
          { kg: 20, reps: 12 },
          { kg: 20, reps: 12 },
        ],
      },
    ]);
    expect(editedSubset.nextExercises).toHaveLength(1);
    expect(editedSubset.nextExercises[0].name).toBe('Incline Dumbbell Press');
    expect(editedSubset.nextExercises[0].sets).toHaveLength(2);
    expect(editedSubset.nextExercises[0].sets[0]).toMatchObject({ kg: 20, reps: 12, completed: true });

    // 7. Offline fallback parses edit/update_set/append/remove commands cleanly
    expect(parseWorkoutFallback('Change dumbbell press to 2 sets of 5 kg 12 reps').exercises[0]).toMatchObject({
      name: 'Dumbbell Press',
      action: 'replace',
      sets: [
        { kg: 5, reps: 12 },
        { kg: 5, reps: 12 },
      ],
    });
    expect(parseWorkoutFallback('Change set 2 of dumbbell press to 15 kg 10 reps').exercises[0]).toMatchObject({
      name: 'Dumbbell Press',
      action: 'update_set',
      targetSetNumber: 2,
      sets: [{ kg: 15, reps: 10 }],
    });
    expect(parseWorkoutFallback('Add 2 more sets of dumbbell press 5 kg 12 reps').exercises[0]).toMatchObject({
      name: 'Dumbbell Press',
      action: 'append',
      sets: [
        { kg: 5, reps: 12 },
        { kg: 5, reps: 12 },
      ],
    });
    expect(parseWorkoutFallback('Remove last set of dumbbell press').exercises[0]).toMatchObject({
      name: 'Dumbbell Press',
      action: 'remove',
      removeLastSet: true,
      sets: [],
    });
  });

  it('never turns spoken number words, sets, reps, or kg clauses into separate exercises and repairs ASR gym homophones', () => {
    // 1. Exact reported mobile bug: "Incline dumbbell press to one set, ten reps, two kgs"
    // Must produce 1 exercise (1x10 @ 2kg), NEVER "Incline Dumbbell Press One Set", "Ten Reps", "Two Kgs"
    const exactBug = parseWorkoutFallback('Incline dumbbell press to one set, ten reps, two kgs');
    expect(exactBug.exercises).toHaveLength(1);
    expect(exactBug.exercises[0]).toMatchObject({
      name: 'Incline Dumbbell Press',
      sets: [{ kg: 2, reps: 10 }],
    });

    const commaWords = parseWorkoutFallback('Incline dumbbell press, one set, ten reps, two kgs');
    expect(commaWords.exercises).toHaveLength(1);
    expect(commaWords.exercises[0]).toMatchObject({
      name: 'Incline Dumbbell Press',
      sets: [{ kg: 2, reps: 10 }],
    });

    const periodWords = parseWorkoutFallback('Incline dumbbell press. One set. Ten reps. Two kgs.');
    expect(periodWords.exercises).toHaveLength(1);
    expect(periodWords.exercises[0]).toMatchObject({
      name: 'Incline Dumbbell Press',
      sets: [{ kg: 2, reps: 10 }],
    });

    // 2. Leading attribute clauses merge forward cleanly
    const leadingAttrs = parseWorkoutFallback('Five sets, ten reps, three kgs, chest press');
    expect(leadingAttrs.exercises).toHaveLength(1);
    expect(leadingAttrs.exercises[0]).toMatchObject({
      name: 'Chest Press',
      sets: Array.from({ length: 5 }, () => ({ kg: 3, reps: 10 })),
    });

    // 3. Preserves anatomical number modifiers ("one arm") while converting decimal/fraction weights
    const oneArm = parseWorkoutFallback(
      'One arm dumbbell row twenty two point five kg three sets of ten',
    );
    expect(oneArm.exercises).toHaveLength(1);
    expect(oneArm.exercises[0]).toMatchObject({
      name: 'One Arm Dumbbell Row',
      sets: [
        { kg: 22.5, reps: 10 },
        { kg: 22.5, reps: 10 },
        { kg: 22.5, reps: 10 },
      ],
    });

    const halfKg = parseWorkoutFallback('Lateral raise two and a half kg three sets of fifteen');
    expect(halfKg.exercises[0]).toMatchObject({
      name: 'Lateral Raise',
      sets: [
        { kg: 2.5, reps: 15 },
        { kg: 2.5, reps: 15 },
        { kg: 2.5, reps: 15 },
      ],
    });

    // 4. Indian English shorthand ("3 by 10", "3 into 10"), lbs conversion, and noisy ASR homophones
    expect(parseWorkoutFallback('Bench press 60 kg 3 by 10').exercises[0].sets).toEqual([
      { kg: 60, reps: 10 },
      { kg: 60, reps: 10 },
      { kg: 60, reps: 10 },
    ]);
    expect(parseWorkoutFallback('Bench press 60 kg 3 into 10').exercises[0].sets).toEqual([
      { kg: 60, reps: 10 },
      { kg: 60, reps: 10 },
      { kg: 60, reps: 10 },
    ]);
    expect(parseWorkoutFallback('Bench press 135 lbs 3 sets of 8').exercises[0].sets).toEqual([
      { kg: 61, reps: 8 },
      { kg: 61, reps: 8 },
      { kg: 61, reps: 8 },
    ]);

    const homophoneGarble = parseWorkoutFallback(
      'Incline double press for sets ate wraps to kgs',
    );
    expect(homophoneGarble.exercises).toHaveLength(1);
    expect(homophoneGarble.exercises[0]).toMatchObject({
      name: 'Incline Dumbbell Press',
      sets: [
        { kg: 2, reps: 8 },
        { kg: 2, reps: 8 },
        { kg: 2, reps: 8 },
        { kg: 2, reps: 8 },
      ],
    });

    // 5. Hinglish edits, ordinal set edits, "from X to Y" replacements, "make", "add N sets to"
    expect(
      parseWorkoutFallback('Dumbbell press ko do set paanch kilo barah rep kar do').exercises[0],
    ).toMatchObject({
      name: 'Dumbbell Press',
      action: 'replace',
      sets: [
        { kg: 5, reps: 12 },
        { kg: 5, reps: 12 },
      ],
    });

    expect(
      parseWorkoutFallback('Change the second set of dumbbell press to fifteen kg ten reps')
        .exercises[0],
    ).toMatchObject({
      name: 'Dumbbell Press',
      action: 'update_set',
      targetSetNumber: 2,
      sets: [{ kg: 15, reps: 10 }],
    });

    expect(
      parseWorkoutFallback('Change dumbbell press from 4 sets 10 kg to 2 sets 5 kg 12 reps')
        .exercises[0],
    ).toMatchObject({
      name: 'Dumbbell Press',
      action: 'replace',
      sets: [
        { kg: 5, reps: 12 },
        { kg: 5, reps: 12 },
      ],
    });

    expect(
      parseWorkoutFallback('Make dumbbell press 2 sets of 5 kg 12 reps').exercises[0],
    ).toMatchObject({
      name: 'Dumbbell Press',
      action: 'replace',
      sets: [
        { kg: 5, reps: 12 },
        { kg: 5, reps: 12 },
      ],
    });

    expect(
      parseWorkoutFallback('Add 2 sets to dumbbell press 5 kg 12 reps').exercises[0],
    ).toMatchObject({
      name: 'Dumbbell Press',
      action: 'append',
      sets: [
        { kg: 5, reps: 12 },
        { kg: 5, reps: 12 },
      ],
    });

    // 6. Multi-exercise period / "and" splitting without breaking "Clean and Press" or progressive sets
    const multiPeriod = parseWorkoutFallback(
      'Bench press 60 kg 3 sets of 8. Lat pulldown 55 kg 3 sets of 10.',
    );
    expect(multiPeriod.exercises).toHaveLength(2);
    expect(multiPeriod.exercises[0].name).toBe('Bench Press');
    expect(multiPeriod.exercises[1].name).toBe('Lat Pulldown');

    const multiAnd = parseWorkoutFallback(
      'Bench press 60 kg 3 sets of 8 and lat pulldown 55 kg 3 sets of 10',
    );
    expect(multiAnd.exercises).toHaveLength(2);

    const cleanAndPress = parseWorkoutFallback('Clean and press 40 kg 3 sets of 5');
    expect(cleanAndPress.exercises).toHaveLength(1);
    expect(cleanAndPress.exercises[0].name).toBe('Clean And Press');

    const andAttrs = parseWorkoutFallback('Incline dumbbell press one set and ten reps and two kgs');
    expect(andAttrs.exercises).toHaveLength(1);
    expect(andAttrs.exercises[0]).toMatchObject({
      name: 'Incline Dumbbell Press',
      sets: [{ kg: 2, reps: 10 }],
    });

    const progressive = parseWorkoutFallback(
      'Incline dumbbell press 27.5kg 10, 27.5kg 10, 30kg 8',
    );
    expect(progressive.exercises).toHaveLength(1);
    expect(progressive.exercises[0].sets).toEqual([
      { kg: 27.5, reps: 10 },
      { kg: 27.5, reps: 10 },
      { kg: 30, reps: 8 },
    ]);

    // 7. Unit-only guard blocks bogus card names ("Ten Reps", "Two Kgs", "One Set")
    expect(isInvalidUnitOnlyExerciseName('Ten Reps')).toBe(true);
    expect(isInvalidUnitOnlyExerciseName('Two Kgs')).toBe(true);
    expect(isInvalidUnitOnlyExerciseName('One Set')).toBe(true);
    expect(isInvalidUnitOnlyExerciseName('3 Sets')).toBe(true);
    expect(isInvalidUnitOnlyExerciseName('Dumbbell Press')).toBe(false);
    expect(isInvalidUnitOnlyExerciseName('One Arm Dumbbell Row')).toBe(false);
    expect(normalizeWorkoutTranscript('Dumbbell press for ten reps')).toBe(
      'Dumbbell press for 10 reps',
    );

    const unitOnlyNoise = parseWorkoutFallback('Ten reps, two kgs');
    expect(unitOnlyNoise.exercises).toHaveLength(1);
    expect(unitOnlyNoise.exercises[0].name).not.toMatch(/Ten Reps|Two Kgs/i);
  });

  it('uses Saaras transcribe mode for en-IN with dynamic workout keyterms, normalizes unknown detectedLanguage, and hardens parse-workout against malformed LLM shapes', async () => {
    const wavBlob = createSineWavBlob(0.4);
    const originalVitest = process.env.VITEST;
    const originalNodeEnv = process.env.NODE_ENV;
    const originalApiKey = process.env.SARVAM_API_KEY;
    delete process.env.VITEST;
    process.env.NODE_ENV = 'production';
    process.env.SARVAM_API_KEY = 'test-key-redacted';

    let capturedMode = '';
    let capturedKeyterms: string[] = [];

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
      const target = String(url);
      if (target.includes('/speech-to-text')) {
        const form = init?.body as FormData;
        capturedMode = String(form.get('mode') ?? '');
        capturedKeyterms = JSON.parse(String(form.get('keyterms') ?? '[]')) as string[];
        return new Response(
          JSON.stringify({
            transcript: 'Incline dumbbell press 1 set 10 reps 2 kg',
            language_code: 'unknown', // Verify unknown is normalized to valid BCP-47 en-IN
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (target.includes('/v2/chat/completions')) {
        const parsedReq = JSON.parse(String(init?.body ?? '{}')) as {
          response_format?: { type: string };
        };
        // Simulate attempt 1 rejecting response_format with 400 -> retry attempt 2 succeeds
        if (parsedReq.response_format) {
          return new Response(JSON.stringify({ error: 'unsupported param' }), { status: 400 });
        }
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    exercises: [
                      {
                        name: 'Incline Dumbbell Press',
                        action: 'edit', // synonym normalized to 'replace'
                        sets: 2, // flat set count recovered cleanly
                        weight: '5 kg',
                        reps: '12 reps',
                      },
                      {
                        name: 'Ten Reps', // bogus unit-only card filtered out!
                        sets: [{ kg: 20, reps: 10 }],
                      },
                    ],
                    relativeMilestoneHint: 'Solid work today.',
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('{}', { status: 404 });
    });

    try {
      // 1. Transcribe with en-IN + custom active exercise names -> mode=transcribe, focused <=20 keyterms, bogus names filtered, detectedLanguage normalized
      const sttRes = await transcribePost(
        makeMultipartRequest('http://localhost:5173/api/sarvam/transcribe', '198.51.100.31', {
          audio: wavBlob,
          languageCode: 'en-IN',
          existingExercises: JSON.stringify(['Bulgarian Split Squat', 'Ten Reps', 'Dumbbell Press']),
        }),
      );
      expect(sttRes.status).toBe(200);
      const sttBody = (await sttRes.json()) as { detectedLanguage: string };
      expect(capturedMode).toBe('transcribe');
      expect(capturedKeyterms).toContain('Bulgarian Split Squat');
      expect(capturedKeyterms).not.toContain('Ten Reps');
      expect(capturedKeyterms.length).toBeLessThanOrEqual(20);
      expect(sttBody.detectedLanguage).toBe('en-IN');

      // 2. Parse-workout accepts languageHint="unknown", retries on 400 json_object, recovers flat sets, and filters bogus "Ten Reps"
      const parseRes = await parseWorkoutPost(
        new Request('http://localhost:5173/api/sarvam/parse-workout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-real-ip': '198.51.100.32' },
          body: JSON.stringify({
            transcript: 'Change incline dumbbell press to two sets, twelve reps, five kgs',
            languageHint: 'unknown',
          }),
        }),
      );
      expect(parseRes.status).toBe(200);
      const parseBody = (await parseRes.json()) as {
        exercises: Array<{ name: string; action?: string; sets: Array<{ kg: number; reps: number }> }>;
        fallbackUsed: boolean;
      };
      expect(parseBody.fallbackUsed).toBe(false);
      expect(parseBody.exercises).toHaveLength(1);
      expect(parseBody.exercises[0]).toMatchObject({
        name: 'Incline Dumbbell Press',
        action: 'replace',
        sets: [
          { kg: 5, reps: 12 },
          { kg: 5, reps: 12 },
        ],
      });
      expect(fetchSpy).toHaveBeenCalledTimes(3); // 1 STT + 2 LLM attempts
    } finally {
      if (originalVitest !== undefined) process.env.VITEST = originalVitest;
      else delete process.env.VITEST;
      if (originalNodeEnv !== undefined) process.env.NODE_ENV = originalNodeEnv;
      else delete process.env.NODE_ENV;
      if (originalApiKey !== undefined) process.env.SARVAM_API_KEY = originalApiKey;
      else delete process.env.SARVAM_API_KEY;
    }
  });

  it('anti-aliases 48kHz->16kHz downsampling and provides 1-tap Fix recovery in LogTab confirmation banner', async () => {
    // 1. Verify anti-aliased bin averaging suppresses high-frequency Nyquist chatter ([1, -1, 1, -1...])
    const nyquistNoise = new Float32Array(4800);
    for (let i = 0; i < nyquistNoise.length; i += 1) {
      nyquistNoise[i] = i % 2 === 0 ? 1.0 : -1.0;
    }
    const downsampledNoise = resampleToPcm16(nyquistNoise, 48_000, 16_000);
    const maxNoiseAmp = Math.max(...Array.from(downsampledNoise, (v) => Math.abs(v)));
    // Raw decimation would alias to full-scale 32767; 3-sample bin averaging attenuates to ~1/3 (<= 11500)
    expect(maxNoiseAmp).toBeLessThan(12_000);

    // 2. LogTab confirmation banner shows full Heard transcript and Fix button reopens pre-filled voice input
    const profile = createDemoProfile('Aarav', 4);
    const onFinish = vi.fn().mockResolvedValue(undefined);
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (String(url).includes('/api/sarvam/parse-workout')) {
        return new Response(
          JSON.stringify({
            exercises: [
              {
                name: 'Chest Press',
                muscleGroups: ['chest', 'triceps'],
                sets: [{ kg: 2, reps: 10 }],
              },
            ],
            relativeMilestoneHint: 'Nice start.',
            latencyMs: 110,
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

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Speak your sets/i }));
    });
    const input = screen.getByRole('textbox', { name: /Type sets to log/i });
    await act(async () => {
      fireEvent.change(input, { target: { value: 'Chest press one set ten reps two kgs' } });
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Parse typed sets/i }));
    });

    expect(await screen.findByText(/Chest press one set ten reps two kgs/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /^Chest Press$/i })).toBeInTheDocument();

    // Tap Fix -> undoes the misheard log and reopens voice sheet pre-filled with the heard transcript
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^Fix$/i }));
    });
    expect(screen.queryByRole('heading', { name: /^Chest Press$/i })).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: /Speak to Log Assistant/i })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /Type sets to log/i })).toHaveValue(
      'Chest press one set ten reps two kgs',
    );
  });

  it('recovers via live speech transcript when mobile mic capture returns silent audio due to OS audio-focus contention', async () => {
    const profile = createDemoProfile('Aarav', 4);
    const onFinish = vi.fn().mockResolvedValue(undefined);
    const recHolder: { current: MockSpeechRec | null } = { current: null };

    class MockSpeechRec {
      lang = '';
      continuous = false;
      interimResults = false;
      onresult: ((ev: { results: Array<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null = null;
      onerror: (() => void) | null = null;
      onend: (() => void) | null = null;
      start = vi.fn();
      stop = vi.fn();
      abort = vi.fn();
      constructor() {
        recHolder.current = this;
      }
    }

    Object.defineProperty(window, 'webkitSpeechRecognition', {
      configurable: true,
      value: MockSpeechRec,
    });
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue({
          getTracks: () => [{ stop: vi.fn() }],
        }),
      },
    });
    // MediaRecorder emits zero chunks -> silent/empty capture while SpeechRecognition has the user's words
    class SilentMediaRecorder {
      state: 'inactive' | 'recording' = 'inactive';
      mimeType = 'audio/webm';
      ondataavailable: ((e: { data: Blob }) => void) | null = null;
      onstop: (() => void) | null = null;
      start() {
        this.state = 'recording';
      }
      stop() {
        this.state = 'inactive';
        this.onstop?.();
      }
    }
    vi.stubGlobal('MediaRecorder', SilentMediaRecorder);

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (String(url).includes('/api/sarvam/parse-workout')) {
        return new Response(
          JSON.stringify({
            exercises: [
              {
                name: 'Shoulder Press',
                muscleGroups: ['shoulders', 'triceps'],
                sets: [
                  { kg: 15, reps: 10 },
                  { kg: 15, reps: 10 },
                ],
              },
            ],
            relativeMilestoneHint: 'Smooth overhead sets.',
            latencyMs: 95,
            cached: false,
            fallbackUsed: false,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('{}', { status: 404 });
    });

    try {
      render(
        <LogTab
          profile={profile}
          checkpoints={SEED_DEMO_CHECKPOINTS}
          onFinishCheckpoint={onFinish}
        />,
      );

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /Speak your sets/i }));
      });
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /Start voice logging/i }));
      });
      await act(async () => {
        recHolder.current?.onresult?.({
          results: [{ 0: { transcript: 'Shoulder press two sets ten reps fifteen kgs' }, isFinal: true }],
        });
      });
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /Stop listening/i }));
      });

      expect(await screen.findByRole('heading', { name: /^Shoulder Press$/i })).toBeInTheDocument();
      expect(screen.getByLabelText(/^Shoulder Press set 1 kg$/i)).toHaveValue('15');
      expect(screen.getByLabelText(/^Shoulder Press set 2 reps$/i)).toHaveValue('10');
    } finally {
      delete (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
    }
  });

  it('handles gym modifiers, conversational fillers, spoken hundreds, single-set shorthand, Devanagari codemix, homophone guards, and run-on two-exercise transcripts without spawning bogus cards', () => {
    // 1. Gym modifiers & conversational fillers must NEVER spawn fake cards ("Rir2", "Per Dumbbell", "Okay", "Done", "3 Working Sets")
    expect(parseWorkoutFallback('Romanian Deadlift, eighty kilogram, four sets of eight RIR2').exercises).toEqual([
      expect.objectContaining({
        name: 'Romanian Deadlift',
        sets: Array.from({ length: 4 }, () => ({ kg: 80, reps: 8 })),
      }),
    ]);
    expect(parseWorkoutFallback('Bench press, 3 working sets, 8 reps, 60 kg').exercises).toEqual([
      expect.objectContaining({
        name: 'Bench Press',
        sets: Array.from({ length: 3 }, () => ({ kg: 60, reps: 8 })),
      }),
    ]);
    expect(parseWorkoutFallback('Incline dumbbell press, 2 sets, 10 reps, 25 kg per dumbbell').exercises).toEqual([
      expect.objectContaining({
        name: 'Incline Dumbbell Press',
        sets: [
          { kg: 25, reps: 10 },
          { kg: 25, reps: 10 },
        ],
      }),
    ]);
    expect(parseWorkoutFallback('Incline dumbbell press, 2 sets, 10 reps, 20 kg each hand').exercises).toEqual([
      expect.objectContaining({
        name: 'Incline Dumbbell Press',
        sets: [
          { kg: 20, reps: 10 },
          { kg: 20, reps: 10 },
        ],
      }),
    ]);
    expect(parseWorkoutFallback('Incline dumbbell press, 2 sets, 10 reps, 25 kg, 2 minutes rest, done').exercises).toEqual([
      expect.objectContaining({
        name: 'Incline Dumbbell Press',
        sets: [
          { kg: 25, reps: 10 },
          { kg: 25, reps: 10 },
        ],
      }),
    ]);
    expect(parseWorkoutFallback('Okay, incline dumbbell press, 1 set, 10 reps, 20 kg, please').exercises).toEqual([
      expect.objectContaining({
        name: 'Incline Dumbbell Press',
        sets: [{ kg: 20, reps: 10 }],
      }),
    ]);
    expect(parseWorkoutFallback('I did incline dumbbell press, 1 set, 10 reps, 20 kg').exercises[0].name).toBe(
      'Incline Dumbbell Press',
    );
    expect(parseWorkoutFallback('Log incline dumbbell press, 1 set, 10 reps, 20 kg').exercises[0].name).toBe(
      'Incline Dumbbell Press',
    );

    // 2. Spoken hundreds ("one twenty kg", "hundred and twenty kg", "one thirty five lbs") & single-set shorthand ("60 kg 8")
    expect(parseWorkoutFallback('Bench press one twenty kg three sets of eight').exercises[0]).toMatchObject({
      name: 'Bench Press',
      sets: Array.from({ length: 3 }, () => ({ kg: 120, reps: 8 })),
    });
    expect(parseWorkoutFallback('Deadlift one forty five kg three sets of five').exercises[0]).toMatchObject({
      name: 'Deadlift',
      sets: Array.from({ length: 3 }, () => ({ kg: 145, reps: 5 })),
    });
    expect(parseWorkoutFallback('Squat hundred and twenty kg three sets of five').exercises[0]).toMatchObject({
      name: 'Squat',
      sets: Array.from({ length: 3 }, () => ({ kg: 120, reps: 5 })),
    });
    expect(parseWorkoutFallback('Bench press one thirty five lbs three sets of eight').exercises[0]).toMatchObject({
      name: 'Bench Press',
      sets: Array.from({ length: 3 }, () => ({ kg: 61, reps: 8 })),
    });
    expect(parseWorkoutFallback('Bench press 60 kg 8').exercises[0]).toMatchObject({
      name: 'Bench Press',
      sets: [{ kg: 60, reps: 8 }],
    });
    expect(parseWorkoutFallback('Incline dumbbell press 27.5 kg 10').exercises[0]).toMatchObject({
      name: 'Incline Dumbbell Press',
      sets: [{ kg: 27.5, reps: 10 }],
    });

    // 3. Homophone guards never corrupt English prepositions ("for sets of 10", "for reps", "to set 2")
    expect(normalizeWorkoutTranscript('Bench press 20 kg for sets of 10')).toBe(
      'Bench press 20 kg for sets of 10',
    );
    expect(normalizeWorkoutTranscript('Incline dumbbell press for reps 20 kg')).toBe(
      'Incline dumbbell press for reps 20 kg',
    );
    expect(normalizeWorkoutTranscript('Change set 1 to set 2 20 kg')).toBe(
      'Change set 1 to set 2 20 kg',
    );

    // 4. Devanagari code-mixed Hindi (exact live Saaras v4 hi-IN codemix output)
    expect(parseWorkoutFallback('Dumbbell press को 2 set 5 kg 12 reps कर दो।').exercises[0]).toMatchObject({
      name: 'Dumbbell Press',
      action: 'replace',
      sets: [
        { kg: 5, reps: 12 },
        { kg: 5, reps: 12 },
      ],
    });
    expect(parseWorkoutFallback('Dumbbell press का set 2 15 kg 10 reps बदल दो।').exercises[0]).toMatchObject({
      name: 'Dumbbell Press',
      action: 'update_set',
      targetSetNumber: 2,
      sets: [{ kg: 15, reps: 10 }],
    });
    expect(parseWorkoutFallback('Dumbbell press का last set हटा दो।').exercises[0]).toMatchObject({
      name: 'Dumbbell Press',
      action: 'remove',
      removeLastSet: true,
      sets: [],
    });
    expect(parseWorkoutFallback('Dumbbell press में 1 और set 12 kg 8 reps जोड़ दो।').exercises[0]).toMatchObject({
      name: 'Dumbbell Press',
      action: 'append',
      sets: [{ kg: 12, reps: 8 }],
    });
    const hindiMulti = parseWorkoutFallback(
      'Bench press 60 kg 3 set 8 reps और Lat pulldown 55 kg 3 set 10 reps।',
    );
    expect(hindiMulti.exercises).toHaveLength(2);
    expect(hindiMulti.exercises[0].name).toBe('Bench Press');
    expect(hindiMulti.exercises[1].name).toBe('Lat Pulldown');

    // 5. Run-on unpunctuated two-exercise speech splits cleanly
    const runOn = parseWorkoutFallback('Bench press 60 kg 3 sets of 8 lat pulldown 55 kg 3 sets of 10');
    expect(runOn.exercises).toHaveLength(2);
    expect(runOn.exercises[0]).toMatchObject({
      name: 'Bench Press',
      sets: Array.from({ length: 3 }, () => ({ kg: 60, reps: 8 })),
    });
    expect(runOn.exercises[1]).toMatchObject({
      name: 'Lat Pulldown',
      sets: Array.from({ length: 3 }, () => ({ kg: 55, reps: 10 })),
    });
  });

  it('preserves existing weight, reps, and set count on partial voice edits, targets lastTouchedExerciseId in multi-card workouts, deduplicates Android SpeechRecognition chunks, and handles click-spiked quiet audio', async () => {
    const multiCardWorkout = [
      {
        id: 'ex-db',
        name: 'Dumbbell Press',
        muscleGroups: ['chest', 'triceps'] as ('chest' | 'triceps')[],
        trackingMode: 'weighted' as const,
        sets: [1, 2, 3, 4].map((n) => ({
          id: `s-db-${n}`,
          setNumber: n,
          kg: 55,
          reps: 12,
          completed: true,
          prevLabel: '55 x 12',
        })),
      },
      {
        id: 'ex-push',
        name: 'Push-Ups',
        muscleGroups: ['chest', 'triceps'] as ('chest' | 'triceps')[],
        trackingMode: 'bodyweight' as const,
        sets: [
          { id: 's-pu-1', setNumber: 1, kg: 0, reps: 20, completed: true, prevLabel: '-' },
          { id: 's-pu-2', setNumber: 2, kg: 0, reps: 20, completed: true, prevLabel: '-' },
        ],
      },
    ];

    // 1. Omitted weight on replace -> preserves 55 kg (never resets to 20 kg or bodyweight 0 kg!)
    const keepWeight = mergeParsedDraftsIntoExercises(
      multiCardWorkout,
      parseWorkoutFallback('Change dumbbell press to 2 sets of 10 reps').exercises,
    );
    expect(keepWeight.nextExercises[0].sets).toHaveLength(2);
    expect(keepWeight.nextExercises[0].sets.every((s) => s.kg === 55 && s.reps === 10)).toBe(true);
    expect(keepWeight.nextExercises[0].trackingMode).toBe('weighted');
    expect(keepWeight.appliedSummaries[0]).toBe('Replaced Dumbbell Press (2x10 @ 55kg)');

    // 2. Weight-only replace -> keeps all 4 sets and 12 reps while updating kg to 60
    const weightOnly = mergeParsedDraftsIntoExercises(
      multiCardWorkout,
      parseWorkoutFallback('Change dumbbell press to 60 kg').exercises,
    );
    expect(weightOnly.nextExercises[0].sets).toHaveLength(4);
    expect(weightOnly.nextExercises[0].sets.every((s) => s.kg === 60 && s.reps === 12)).toBe(true);

    // 3. Single-set partial updates -> preserve omitted reps OR omitted kg
    const set2KgOnly = mergeParsedDraftsIntoExercises(
      multiCardWorkout,
      parseWorkoutFallback('Change set 2 of dumbbell press to 60 kg').exercises,
    );
    expect(set2KgOnly.nextExercises[0].sets[1]).toMatchObject({ kg: 60, reps: 12 });
    expect(set2KgOnly.nextExercises[0].sets[0]).toMatchObject({ kg: 55, reps: 12 });

    const set2RepsOnly = mergeParsedDraftsIntoExercises(
      multiCardWorkout,
      parseWorkoutFallback('Change set 2 of dumbbell press to 8 reps').exercises,
    );
    expect(set2RepsOnly.nextExercises[0].sets[1]).toMatchObject({ kg: 55, reps: 8 });

    // 4. Append without stating kg/reps -> inherits last set's 55 kg x 12
    const appendInherit = mergeParsedDraftsIntoExercises(
      multiCardWorkout,
      parseWorkoutFallback('Add 1 more set of dumbbell press').exercises,
    );
    expect(appendInherit.nextExercises[0].sets).toHaveLength(5);
    expect(appendInherit.nextExercises[0].sets[4]).toMatchObject({ setNumber: 5, kg: 55, reps: 12 });

    // 5. Generic follow-up on a multi-card workout targets lastTouchedExerciseId (never creates "Strength Movement" card!)
    const genericEdit = mergeParsedDraftsIntoExercises(
      multiCardWorkout,
      parseWorkoutFallback('Change set 2 to 65 kg').exercises,
      5000,
      'ex-db',
    );
    expect(genericEdit.nextExercises).toHaveLength(2);
    expect(genericEdit.nextExercises[0].sets[1]).toMatchObject({ kg: 65, reps: 12 });

    // 6. Compact hyphen/plural exact matching ("Pushups" -> "Push-Ups")
    const compactMatch = mergeParsedDraftsIntoExercises(
      multiCardWorkout,
      parseWorkoutFallback('Change pushups to 3 sets of 15 reps').exercises,
    );
    expect(compactMatch.nextExercises).toHaveLength(2);
    expect(compactMatch.nextExercises[1].sets).toHaveLength(3);
    expect(compactMatch.nextExercises[1].sets.every((s) => s.kg === 0 && s.reps === 15)).toBe(true);

    // 7. Server-side parse-workout protects against live LLM zero-fill ({kg:60, reps:0}), top-level JSON arrays, <think> blocks, and stray "to" false replace
    const originalVitest = process.env.VITEST;
    const originalNodeEnv = process.env.NODE_ENV;
    const originalApiKey = process.env.SARVAM_API_KEY;
    delete process.env.VITEST;
    process.env.NODE_ENV = 'production';
    process.env.SARVAM_API_KEY = 'test-key-redacted';

    let callIdx = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      callIdx += 1;
      if (callIdx === 1) {
        // Simulate live Sarvam-105B partial-edit response with placeholder 0 reps
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content:
                    '<think>User wants set 2 at 60kg</think>' +
                    JSON.stringify([
                      {
                        name: 'Dumbbell Press',
                        action: 'update_set',
                        targetSetNumber: 2,
                        sets: [
                          { kg: 0, reps: 0 },
                          { kg: 60, reps: 0 },
                        ],
                      },
                    ]),
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      // Simulate live Sarvam-105B misclassifying stray "to" as replace
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  exercises: [
                    {
                      name: 'Incline Dumbbell Press',
                      action: 'replace',
                      sets: [{ kg: 2, reps: 10 }],
                    },
                  ],
                  relativeMilestoneHint: 'Strong start.',
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });

    try {
      const partialRes = await parseWorkoutPost(
        new Request('http://localhost:5173/api/sarvam/parse-workout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-real-ip': '198.51.100.39' },
          body: JSON.stringify({
            transcript: 'Change set 2 of dumbbell press to 60 kg',
            languageHint: 'en-IN',
          }),
        }),
      );
      expect(partialRes.status).toBe(200);
      const partialBody = (await partialRes.json()) as {
        exercises: Array<{
          action?: string;
          targetSetNumber?: number;
          repsSpecified?: boolean;
          sets: Array<{ kg: number; reps: number }>;
        }>;
      };
      expect(partialBody.exercises[0]).toMatchObject({
        action: 'update_set',
        targetSetNumber: 2,
        repsSpecified: false,
        sets: [{ kg: 60, reps: 10 }],
      });
      // Merging that live LLM draft preserves existing 12 reps on set 2!
      const mergedLive = mergeParsedDraftsIntoExercises(multiCardWorkout, partialBody.exercises as never);
      expect(mergedLive.nextExercises[0].sets[1]).toMatchObject({ kg: 60, reps: 12 });

      const strayToRes = await parseWorkoutPost(
        new Request('http://localhost:5173/api/sarvam/parse-workout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-real-ip': '198.51.100.40' },
          body: JSON.stringify({
            transcript: 'Incline dumbbell press to one set, ten reps, two kgs',
            languageHint: 'en-IN',
          }),
        }),
      );
      const strayToBody = (await strayToRes.json()) as {
        exercises: Array<{ action?: string }>;
      };
      expect(strayToBody.exercises[0].action).toBe('log');
    } finally {
      if (originalVitest !== undefined) process.env.VITEST = originalVitest;
      else delete process.env.VITEST;
      if (originalNodeEnv !== undefined) process.env.NODE_ENV = originalNodeEnv;
      else delete process.env.NODE_ENV;
      if (originalApiKey !== undefined) process.env.SARVAM_API_KEY = originalApiKey;
      else delete process.env.SARVAM_API_KEY;
    }

    // 8. Android Chrome SpeechRecognition overlapping prefix/duplicate deduplication
    expect(
      mergeLiveSpeechResults([
        { 0: { transcript: 'Incline' }, isFinal: false },
        { 0: { transcript: 'Incline dumbbell press' }, isFinal: false },
        { 0: { transcript: 'Incline dumbbell press' }, isFinal: true },
        { 0: { transcript: '1 set 10 reps 20 kg' }, isFinal: true },
      ]),
    ).toBe('Incline dumbbell press 1 set 10 reps 20 kg');

    // 9. RMS normalization boosts quiet speech even when a loud button-tap click spike (0.95) occurs
    const quietWithClick = new Float32Array(2000);
    for (let i = 0; i < quietWithClick.length; i += 1) {
      quietWithClick[i] = Math.sin(i * 0.1) * 0.03; // quiet ~0.021 RMS speech
    }
    quietWithClick[10] = 0.95; // mic button tap click
    const boosted = normalizeFloat32Audio(quietWithClick);
    expect(Math.abs(boosted[500])).toBeGreaterThan(Math.abs(quietWithClick[500]) * 3);
    expect(Math.abs(boosted[10])).toBeLessThanOrEqual(0.99);
  });

  it('disables concurrent webkitSpeechRecognition on Android Chrome and iPadOS Safari so getUserMedia keeps exclusive wideband mic access', async () => {
    // 1. Mobile browser detection unit checks
    expect(
      isMobileVoiceBrowser(
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36',
        5,
      ),
    ).toBe(true);
    expect(
      isMobileVoiceBrowser(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
        5,
      ),
    ).toBe(true);
    expect(
      isMobileVoiceBrowser(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.5 Safari/605.1.15',
        5,
      ),
    ).toBe(true); // iPadOS touch Mac
    expect(
      isMobileVoiceBrowser(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.5 Safari/605.1.15',
        0,
      ),
    ).toBe(false);
    expect(
      isMobileVoiceBrowser(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36',
        0,
      ),
    ).toBe(false);

    // 2. Android Chrome integration test: webkitSpeechRecognition must NEVER start alongside getUserMedia
    const originalUaDesc = Object.getOwnPropertyDescriptor(navigator, 'userAgent');
    const originalTouchDesc = Object.getOwnPropertyDescriptor(navigator, 'maxTouchPoints');
    const speechRecCtorSpy = vi.fn();
    const getUserMediaSpy = vi.fn().mockResolvedValue({
      getTracks: () => [{ stop: vi.fn() }],
    });

    class MockMediaRecorder {
      state: 'inactive' | 'recording' = 'inactive';
      mimeType = 'audio/webm';
      ondataavailable: ((e: { data: Blob }) => void) | null = null;
      onstop: (() => void) | null = null;
      start() {
        this.state = 'recording';
      }
      stop() {
        this.state = 'inactive';
        this.onstop?.();
      }
    }

    Object.defineProperty(window, 'webkitSpeechRecognition', {
      configurable: true,
      value: speechRecCtorSpy,
    });
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: getUserMediaSpy },
    });
    vi.stubGlobal('MediaRecorder', MockMediaRecorder);

    const runMobileCheck = async (ua: string, touchPoints: number, profileSuffix: string) => {
      Object.defineProperty(navigator, 'userAgent', { configurable: true, value: ua });
      Object.defineProperty(navigator, 'maxTouchPoints', { configurable: true, value: touchPoints });

      const profile = { ...createDemoProfile('Aarav', 4), id: `user-mobile-${profileSuffix}` };
      const { unmount } = render(
        <LogTab
          profile={profile}
          checkpoints={SEED_DEMO_CHECKPOINTS}
          onFinishCheckpoint={vi.fn().mockResolvedValue(undefined)}
        />,
      );

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /Speak your sets/i }));
      });
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /Start voice logging/i }));
      });

      expect(getUserMediaSpy).toHaveBeenCalled();
      expect(speechRecCtorSpy).not.toHaveBeenCalled();
      expect(screen.getByText(/Recording \(/i)).toBeInTheDocument();
      expect(
        screen.getByText(/Capturing wideband audio for Sarvam Saaras\. Transcript appears after you tap Stop\./i),
      ).toBeInTheDocument();
      expect(screen.queryByText(/Hearing:/i)).not.toBeInTheDocument();

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /Dismiss voice sheet/i }));
      });
      unmount();
    };

    try {
      await runMobileCheck(
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36',
        5,
        'android',
      );
      await runMobileCheck(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.5 Safari/605.1.15',
        5,
        'ipados',
      );
    } finally {
      delete (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
      if (originalUaDesc) Object.defineProperty(navigator, 'userAgent', originalUaDesc);
      if (originalTouchDesc) Object.defineProperty(navigator, 'maxTouchPoints', originalTouchDesc);
    }
  });

  it('parses progressive multi-set logs without triggering update_set while preserving single-set edits in both fallback and server route', async () => {
    // 1. Progressive multi-set logs with "set 1 ..., set 2 ..." (no edit verb) must log ALL sets, never drop set 2+
    const multiComma = parseWorkoutFallback('Bench press, set 1 60 kg 10 reps, set 2 70 kg 8 reps');
    expect(multiComma.exercises).toHaveLength(1);
    expect(multiComma.exercises[0]).toMatchObject({
      name: 'Bench Press',
      sets: [
        { kg: 60, reps: 10 },
        { kg: 70, reps: 8 },
      ],
    });
    expect(multiComma.exercises[0].action).toBeUndefined();

    const multiThree = parseWorkoutFallback(
      'Bench press, set 1 60 kg 10 reps, set 2 70 kg 8 reps, set 3 80 kg 6 reps',
    );
    expect(multiThree.exercises[0].sets).toEqual([
      { kg: 60, reps: 10 },
      { kg: 70, reps: 8 },
      { kg: 80, reps: 6 },
    ]);
    expect(multiThree.exercises[0].action).toBeUndefined();

    const multiNoComma = parseWorkoutFallback('Bench press set 1 60 kg 10 reps set 2 70 kg 8 reps');
    expect(multiNoComma.exercises).toHaveLength(1);
    expect(multiNoComma.exercises[0].sets).toEqual([
      { kg: 60, reps: 10 },
      { kg: 70, reps: 8 },
    ]);

    const multiRepsFirst = parseWorkoutFallback('Bench press, set 1 10 reps 60 kg, set 2 8 reps 70 kg');
    expect(multiRepsFirst.exercises[0]).toMatchObject({
      name: 'Bench Press',
      sets: [
        { kg: 60, reps: 10 },
        { kg: 70, reps: 8 },
      ],
    });

    const singleSetLog = parseWorkoutFallback('Bench press, set 1 60 kg 10 reps');
    expect(singleSetLog.exercises[0].action).toBeUndefined();
    expect(singleSetLog.exercises[0].sets).toEqual([{ kg: 60, reps: 10 }]);

    // 2. Single-set edit commands still return update_set cleanly (including imperative verb "set ...")
    expect(parseWorkoutFallback('Change set 2 to 60 kg').exercises[0]).toMatchObject({
      action: 'update_set',
      targetSetNumber: 2,
      repsSpecified: false,
      sets: [{ kg: 60, reps: 10 }],
    });
    expect(parseWorkoutFallback('Set dumbbell press set 2 to 60 kg').exercises[0]).toMatchObject({
      name: 'Dumbbell Press',
      action: 'update_set',
      targetSetNumber: 2,
      repsSpecified: false,
      sets: [{ kg: 60, reps: 10 }],
    });
    expect(
      parseWorkoutFallback('Update set 1 of bench press to 65 kg 8 reps').exercises[0],
    ).toMatchObject({
      name: 'Bench Press',
      action: 'update_set',
      targetSetNumber: 1,
      sets: [{ kg: 65, reps: 8 }],
    });

    // 3. Server route inferActionHintFromTranscript & single-exercise guard preserve progressive multi-sets
    const originalVitest = process.env.VITEST;
    const originalNodeEnv = process.env.NODE_ENV;
    const originalApiKey = process.env.SARVAM_API_KEY;
    delete process.env.VITEST;
    process.env.NODE_ENV = 'production';
    process.env.SARVAM_API_KEY = 'test-key-redacted';

    let callCount = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      callCount += 1;
      if (callCount === 1) {
        // LLM returns log with 2 sets; server must NOT force update_set
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    exercises: [
                      {
                        name: 'Bench Press',
                        action: 'log',
                        sets: [
                          { kg: 60, reps: 10 },
                          { kg: 70, reps: 8 },
                        ],
                      },
                    ],
                    relativeMilestoneHint: 'Smooth progressive pressing.',
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (callCount === 2) {
        // Even if LLM mistakenly emits update_set on progressive "set 1 ..., set 2 ...", server recovers log + all sets
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    exercises: [
                      {
                        name: 'Bench Press',
                        action: 'update_set',
                        targetSetNumber: 1,
                        sets: [
                          { kg: 60, reps: 10 },
                          { kg: 70, reps: 8 },
                        ],
                      },
                    ],
                    relativeMilestoneHint: 'Progressive sets logged.',
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      // Single-set edit phrased with verb "set" ("Set dumbbell press set 2 to 60 kg")
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  exercises: [
                    {
                      name: 'Dumbbell Press',
                      action: 'log',
                      sets: [{ kg: 60, reps: 10 }],
                    },
                  ],
                  relativeMilestoneHint: 'Updated set 2.',
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });

    try {
      const res1 = await parseWorkoutPost(
        new Request('http://localhost:5173/api/sarvam/parse-workout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-real-ip': '198.51.100.51' },
          body: JSON.stringify({
            transcript: 'Bench press, set 1 60 kg 10 reps, set 2 70 kg 8 reps',
            languageHint: 'en-IN',
          }),
        }),
      );
      const body1 = (await res1.json()) as {
        exercises: Array<{ action?: string; sets: Array<{ kg: number; reps: number }> }>;
      };
      expect(body1.exercises[0].action).toBe('log');
      expect(body1.exercises[0].sets).toEqual([
        { kg: 60, reps: 10 },
        { kg: 70, reps: 8 },
      ]);

      const res2 = await parseWorkoutPost(
        new Request('http://localhost:5173/api/sarvam/parse-workout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-real-ip': '198.51.100.52' },
          body: JSON.stringify({
            transcript: 'Bench press, set 1 60 kg 10 reps, set 2 70 kg 8 reps today',
            languageHint: 'en-IN',
          }),
        }),
      );
      const body2 = (await res2.json()) as {
        exercises: Array<{ action?: string; targetSetNumber?: number; sets: Array<{ kg: number; reps: number }> }>;
      };
      expect(body2.exercises[0].action).toBe('log');
      expect(body2.exercises[0].targetSetNumber).toBeUndefined();
      expect(body2.exercises[0].sets).toEqual([
        { kg: 60, reps: 10 },
        { kg: 70, reps: 8 },
      ]);

      const res3 = await parseWorkoutPost(
        new Request('http://localhost:5173/api/sarvam/parse-workout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-real-ip': '198.51.100.53' },
          body: JSON.stringify({
            transcript: 'Set dumbbell press set 2 to 60 kg',
            languageHint: 'en-IN',
          }),
        }),
      );
      const body3 = (await res3.json()) as {
        exercises: Array<{ action?: string; targetSetNumber?: number; repsSpecified?: boolean }>;
      };
      expect(body3.exercises[0]).toMatchObject({
        action: 'update_set',
        targetSetNumber: 2,
        repsSpecified: false,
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

  it('strips old "from <old> to <new>" clauses in detectTranscriptFieldPresence and preserves omitted fields on multi-exercise partial edits in parse-workout', async () => {
    // 1. detectTranscriptFieldPresence ignores old stats inside "from ... to"
    expect(
      detectTranscriptFieldPresence('Change dumbbell press from 55 kg 10 reps to 60 kg'),
    ).toEqual({
      hasWeight: true,
      hasReps: false,
      hasSetCount: false,
    });
    expect(
      detectTranscriptFieldPresence('Change dumbbell press from 55 kg to 2 sets of 12 reps'),
    ).toEqual({
      hasWeight: false,
      hasReps: true,
      hasSetCount: true,
    });
    expect(
      detectTranscriptFieldPresence('Change dumbbell press from 4 sets of 10 at 55 kg to 60 kg'),
    ).toEqual({
      hasWeight: true,
      hasReps: false,
      hasSetCount: false,
    });
    expect(
      detectTranscriptFieldPresence('Change dumbbell press from 3x10 55 kg to 60 kg'),
    ).toEqual({
      hasWeight: true,
      hasReps: false,
      hasSetCount: false,
    });

    // 2. Multi-exercise partial edits in parse-workout track rawHadWeight / rawHadReps in normalizeSetsList
    const originalVitest = process.env.VITEST;
    const originalNodeEnv = process.env.NODE_ENV;
    const originalApiKey = process.env.SARVAM_API_KEY;
    delete process.env.VITEST;
    process.env.NODE_ENV = 'production';
    process.env.SARVAM_API_KEY = 'test-key-redacted';

    let callIdx = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      callIdx += 1;
      if (callIdx === 1) {
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    exercises: [
                      {
                        name: 'Dumbbell Press',
                        action: 'replace',
                        sets: [
                          { kg: 0, reps: 12 },
                          { kg: 0, reps: 12 },
                        ],
                      },
                      {
                        name: 'Lat Pulldown',
                        action: 'update_set',
                        targetSetNumber: 2,
                        sets: [{ kg: 60, reps: 0 }],
                      },
                      {
                        name: 'Cable Row',
                        action: 'append',
                        sets: [{}],
                      },
                    ],
                    relativeMilestoneHint: 'Updated all three lifts.',
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (callIdx === 2) {
        // Explicit bodyweight keyword in transcript must NOT force weightSpecified: false
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    exercises: [
                      {
                        name: 'Pull-Ups',
                        action: 'replace',
                        sets: [
                          { kg: 0, reps: 10 },
                          { kg: 0, reps: 10 },
                        ],
                      },
                      {
                        name: 'Bench Press',
                        action: 'replace',
                        sets: [{ kg: 60 }],
                      },
                    ],
                    relativeMilestoneHint: 'Clean bodyweight switch.',
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      // Single-exercise "from <old> to <new>" where LLM fills in placeholder reps: 10
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  exercises: [
                    {
                      name: 'Dumbbell Press',
                      action: 'replace',
                      sets: [{ kg: 60, reps: 10 }],
                    },
                  ],
                  relativeMilestoneHint: 'Bumped working load.',
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });

    try {
      const multiRes = await parseWorkoutPost(
        new Request('http://localhost:5173/api/sarvam/parse-workout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-real-ip': '198.51.100.54' },
          body: JSON.stringify({
            transcript:
              'Change dumbbell press to 2 sets of 12 reps, change lat pulldown set 2 to 60 kg, and add 1 more set of cable row',
            languageHint: 'en-IN',
          }),
        }),
      );
      expect(multiRes.status).toBe(200);
      const multiBody = (await multiRes.json()) as {
        exercises: Array<{
          name: string;
          action?: string;
          weightSpecified?: boolean;
          repsSpecified?: boolean;
          sets: Array<{ kg: number; reps: number }>;
        }>;
      };
      expect(multiBody.exercises[0]).toMatchObject({
        name: 'Dumbbell Press',
        action: 'replace',
        weightSpecified: false,
      });
      expect(multiBody.exercises[0].repsSpecified).toBeUndefined();
      expect(multiBody.exercises[1]).toMatchObject({
        name: 'Lat Pulldown',
        action: 'update_set',
        repsSpecified: false,
      });
      expect(multiBody.exercises[1].weightSpecified).toBeUndefined();
      expect(multiBody.exercises[2]).toMatchObject({
        name: 'Cable Row',
        action: 'append',
        weightSpecified: false,
        repsSpecified: false,
      });

      // Merging multi-exercise partial edits preserves existing kg/reps on all three cards
      const activeWorkout = [
        {
          id: 'ex-db',
          name: 'Dumbbell Press',
          muscleGroups: ['chest'] as ('chest')[],
          trackingMode: 'weighted' as const,
          sets: [
            { id: 's1', setNumber: 1, kg: 55, reps: 10, completed: true, prevLabel: '-' },
            { id: 's2', setNumber: 2, kg: 55, reps: 10, completed: true, prevLabel: '-' },
            { id: 's3', setNumber: 3, kg: 55, reps: 10, completed: true, prevLabel: '-' },
          ],
        },
        {
          id: 'ex-lat',
          name: 'Lat Pulldown',
          muscleGroups: ['back'] as ('back')[],
          trackingMode: 'weighted' as const,
          sets: [
            { id: 's4', setNumber: 1, kg: 50, reps: 8, completed: true, prevLabel: '-' },
            { id: 's5', setNumber: 2, kg: 50, reps: 8, completed: true, prevLabel: '-' },
          ],
        },
        {
          id: 'ex-row',
          name: 'Cable Row',
          muscleGroups: ['back'] as ('back')[],
          trackingMode: 'weighted' as const,
          sets: [{ id: 's6', setNumber: 1, kg: 45, reps: 12, completed: true, prevLabel: '-' }],
        },
      ];
      const mergedMulti = mergeParsedDraftsIntoExercises(activeWorkout, multiBody.exercises as never);
      expect(mergedMulti.nextExercises[0].sets).toEqual([
        expect.objectContaining({ kg: 55, reps: 12 }),
        expect.objectContaining({ kg: 55, reps: 12 }),
      ]);
      expect(mergedMulti.nextExercises[1].sets[1]).toMatchObject({ kg: 60, reps: 8 });
      expect(mergedMulti.nextExercises[2].sets[1]).toMatchObject({ setNumber: 2, kg: 45, reps: 12 });

      // Bodyweight keyword check
      const bwRes = await parseWorkoutPost(
        new Request('http://localhost:5173/api/sarvam/parse-workout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-real-ip': '198.51.100.55' },
          body: JSON.stringify({
            transcript: 'Change pull-ups to bodyweight 2 sets of 10 reps and change bench press to 60 kg',
            languageHint: 'en-IN',
          }),
        }),
      );
      const bwBody = (await bwRes.json()) as {
        exercises: Array<{ weightSpecified?: boolean; repsSpecified?: boolean }>;
      };
      expect(bwBody.exercises[0].weightSpecified).toBeUndefined();
      expect(bwBody.exercises[1].repsSpecified).toBe(false);

      // Single-exercise "from <old> to <new>" preserves reps & set count
      const fromToRes = await parseWorkoutPost(
        new Request('http://localhost:5173/api/sarvam/parse-workout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-real-ip': '198.51.100.56' },
          body: JSON.stringify({
            transcript: 'Change dumbbell press from 55 kg 10 reps to 60 kg',
            languageHint: 'en-IN',
          }),
        }),
      );
      const fromToBody = (await fromToRes.json()) as {
        exercises: Array<{ weightSpecified?: boolean; repsSpecified?: boolean; setsSpecified?: boolean }>;
      };
      expect(fromToBody.exercises[0].weightSpecified).toBeUndefined();
      expect(fromToBody.exercises[0].repsSpecified).toBe(false);
      expect(fromToBody.exercises[0].setsSpecified).toBe(false);
    } finally {
      if (originalVitest !== undefined) process.env.VITEST = originalVitest;
      else delete process.env.VITEST;
      if (originalNodeEnv !== undefined) process.env.NODE_ENV = originalNodeEnv;
      else delete process.env.NODE_ENV;
      if (originalApiKey !== undefined) process.env.SARVAM_API_KEY = originalApiKey;
      else delete process.env.SARVAM_API_KEY;
    }
  });

  it('supports 2-digit spoken decimals and guards English "do sets of" without breaking Hindi "do set / do kilo"', () => {
    // 1. Two-digit spoken decimals
    expect(normalizeWorkoutTranscript('Lateral raise one point two five kg')).toBe(
      'Lateral raise 1.25 kg',
    );
    expect(normalizeWorkoutTranscript('Lateral raise two point seven five kg')).toBe(
      'Lateral raise 2.75 kg',
    );
    expect(normalizeWorkoutTranscript('Lateral raise one point twenty five kg')).toBe(
      'Lateral raise 1.25 kg',
    );
    expect(normalizeWorkoutTranscript('Lateral raise 1 point two five kg')).toBe(
      'Lateral raise 1.25 kg',
    );
    // Must NOT merge a trailing set count into a 1-digit decimal
    expect(normalizeWorkoutTranscript('Bench press twenty two point five three sets of ten')).toBe(
      'Bench press 22.5 3 sets of 10',
    );

    expect(parseWorkoutFallback('Lateral raise one point two five kg 3 sets of 12').exercises[0]).toMatchObject({
      name: 'Lateral Raise',
      sets: [
        { kg: 1.25, reps: 12 },
        { kg: 1.25, reps: 12 },
        { kg: 1.25, reps: 12 },
      ],
    });
    expect(parseWorkoutFallback('Lateral raise two point seven five kg 2 sets of 15').exercises[0]).toMatchObject({
      name: 'Lateral Raise',
      sets: [
        { kg: 2.75, reps: 15 },
        { kg: 2.75, reps: 15 },
      ],
    });

    // 2. English "do sets of ..." false homophone guard vs Hindi "do set" / "do kilo"
    expect(normalizeWorkoutTranscript('Bench press 60 kg, do sets of 10')).toBe(
      'Bench press 60 kg, do sets of 10',
    );
    expect(normalizeWorkoutTranscript('Bench press 60 kg, do sats of 10')).toBe(
      'Bench press 60 kg, do sats of 10',
    );
    expect(normalizeWorkoutTranscript('Dumbbell press do set do kilo das rep')).toBe(
      'Dumbbell press 2 set 2 kg 10 rep',
    );
    expect(parseWorkoutFallback('Dumbbell press do set do kilo das reps').exercises[0]).toMatchObject({
      name: 'Dumbbell Press',
      sets: [
        { kg: 2, reps: 10 },
        { kg: 2, reps: 10 },
      ],
    });
  });

  it('tracks lastTouchedExerciseId across manual set actions, restores it on Undo/Fix, and resets on exercise removal or routine switch', async () => {
    const profile = { ...createDemoProfile('Aarav', 4), id: 'user-last-touched-test' };
    const onFinish = vi.fn().mockResolvedValue(undefined);
    const routines = [
      {
        id: 'rt-legs',
        name: 'Lower Strength',
        rotationOrder: 0,
        focusTag: 'Legs',
        exercises: [
          {
            name: 'Back Squat',
            muscleGroups: ['quads', 'glutes'] as ('quads' | 'glutes')[],
            targetSets: 2,
            targetReps: '8',
          },
          {
            name: 'Leg Curl',
            muscleGroups: ['hamstrings'] as ('hamstrings')[],
            targetSets: 2,
            targetReps: '12',
          },
        ],
      },
    ];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
      if (String(url).includes('/api/sarvam/parse-workout')) {
        const body = JSON.parse(String(init?.body ?? '{}')) as { transcript: string };
        const fallback = parseWorkoutFallback(body.transcript);
        return new Response(
          JSON.stringify({
            ...fallback,
            latencyMs: 50,
            cached: false,
            fallbackUsed: true,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('{}', { status: 404 });
    });

    const submitVoiceText = async (text: string) => {
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /Speak your sets/i }));
      });
      const input = screen.getByRole('textbox', { name: /Type sets to log/i });
      await act(async () => {
        fireEvent.change(input, { target: { value: text } });
      });
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /Parse typed sets/i }));
      });
      await waitFor(() => {
        expect(screen.queryByRole('dialog', { name: /Speak to Log Assistant/i })).not.toBeInTheDocument();
      });
    };

    const progressionCheckpoints = [
      ...SEED_DEMO_CHECKPOINTS,
      {
        ...SEED_DEMO_CHECKPOINTS[0],
        id: 'cp-nudge-incline',
        checkpointNumber: 99,
        dateISO: '2026-12-28',
        createdAt: Date.now() - 86_400_000,
        exercises: [
          {
            id: 'ex-hist-inc',
            name: 'Incline Dumbbell Press',
            muscleGroups: ['chest', 'shoulders', 'triceps'] as ('chest' | 'shoulders' | 'triceps')[],
            sets: [
              { id: 'sh-1', setNumber: 1, kg: 22.5, reps: 10, completed: true },
              { id: 'sh-2', setNumber: 2, kg: 22.5, reps: 10, completed: true },
            ],
          },
        ],
      },
    ];

    render(
      <LogTab
        profile={profile}
        checkpoints={progressionCheckpoints}
        routines={routines}
        onFinishCheckpoint={onFinish}
      />,
    );

    // 1. Step set 1 kg on Incline Dumbbell Press (first card, NOT last card) -> sets lastTouched to Incline Dumbbell Press
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^Increase Incline Dumbbell Press set 1 kg$/i }));
    });
    expect(screen.getByLabelText(/^Incline Dumbbell Press set 1 kg$/i)).toHaveValue('25');

    // Generic voice edit must target Incline Dumbbell Press (set 2 -> 30 kg), NOT Lat Pulldown!
    await submitVoiceText('Change set 2 to 30 kg');
    expect(screen.getByLabelText(/^Incline Dumbbell Press set 2 kg$/i)).toHaveValue('30');
    expect(screen.getByLabelText(/^Lat Pulldown set 2 kg$/i)).toHaveValue('55');

    // 2. Log a new card via voice, then Undo -> restores previousLastTouchedId (Incline Dumbbell Press)
    await submitVoiceText('Barbell bench press 60 kg 2 sets of 8');
    expect(screen.getByRole('heading', { name: /^Barbell Bench Press$/i })).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^Undo$/i }));
    });
    expect(screen.queryByRole('heading', { name: /^Barbell Bench Press$/i })).not.toBeInTheDocument();

    await submitVoiceText('Change set 1 to 27.5 kg');
    expect(screen.getByLabelText(/^Incline Dumbbell Press set 1 kg$/i)).toHaveValue('27.5');

    // 3. Log another card via voice, then click Fix -> restores previousLastTouchedId before reopening sheet
    await submitVoiceText('Cable fly 15 kg 2 sets of 12');
    expect(screen.getByRole('heading', { name: /^Cable Fly$/i })).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^Fix$/i }));
    });
    expect(screen.queryByRole('heading', { name: /^Cable Fly$/i })).not.toBeInTheDocument();
    const fixInput = screen.getByRole('textbox', { name: /Type sets to log/i });
    await act(async () => {
      fireEvent.change(fixInput, { target: { value: 'Change set 3 to 32.5 kg' } });
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Parse typed sets/i }));
    });
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /Speak to Log Assistant/i })).not.toBeInTheDocument();
    });
    expect(screen.getByLabelText(/^Incline Dumbbell Press set 3 kg$/i)).toHaveValue('32.5');

    // 4. Touch Lat Pulldown via copySet & deleteSet, then touch Incline via cycleSetType & RIR -> tracks Incline again
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^Copy Lat Pulldown set 1$/i }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^Delete Lat Pulldown set 3$/i }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^Incline Dumbbell Press set 1 type:/i }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^Set RIR for Incline Dumbbell Press set 1$/i }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^2$/i }));
    });
    await submitVoiceText('Change set 2 to 35 kg');
    expect(screen.getByLabelText(/^Incline Dumbbell Press set 2 kg$/i)).toHaveValue('35');

    // 4b. Touch Lat Pulldown, then click Apply +1.25 kg progression bump on Incline -> updates lastTouched to Incline
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^Increase Lat Pulldown set 1 kg$/i }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^Apply \+1\.25 kg$/i }));
    });
    await submitVoiceText('Change set 2 to 36 kg');
    expect(screen.getByLabelText(/^Incline Dumbbell Press set 2 kg$/i)).toHaveValue('36');

    // 4c. Swap first exercise -> sets lastTouched to swapped card
    const swapButtons = screen.getAllByRole('button', { name: /^Swap$/i });
    await act(async () => {
      fireEvent.click(swapButtons[0]);
    });
    const swapModalButtons = await screen.findAllByRole('button', { name: /^Swap$/i });
    // Pick the first exercise inside the Swap modal (after the card Swap buttons)
    await act(async () => {
      fireEvent.click(swapModalButtons[swapModalButtons.length - 1]);
    });
    // Generic voice edit targets the newly swapped first card, NOT Lat Pulldown (which remains 57.5)
    await submitVoiceText('Change set 1 to 42.5 kg');
    expect(screen.getByLabelText(/^Lat Pulldown set 1 kg$/i)).toHaveValue('57.5');

    // 5. Removing the tracked first exercise resets lastTouchedExerciseIdRef -> falls back cleanly to Lat Pulldown
    const removeButtons = screen.getAllByRole('button', { name: /^Remove /i });
    await act(async () => {
      fireEvent.click(removeButtons[0]);
    });
    await submitVoiceText('Change set 1 to 62.5 kg');
    expect(screen.getByLabelText(/^Lat Pulldown set 1 kg$/i)).toHaveValue('62.5');

    // 6. Switching routine resets lastTouchedExerciseIdRef cleanly (targets last card Leg Curl on generic command)
    await act(async () => {
      fireEvent.click(screen.getByRole('combobox', { name: /Choose workout template/i }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('option', { name: /Lower Strength/i }));
    });
    expect(screen.getByRole('heading', { name: /^Back Squat$/i })).toBeInTheDocument();
    await submitVoiceText('Change set 1 to 40 kg');
    expect(screen.getByLabelText(/^Leg Curl set 1 kg$/i)).toHaveValue('40');

    // 7. Adding an exercise via Exercise Library sets lastTouchedExerciseIdRef to the added exercise
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Browse 1,326 Exercises/i }));
    });
    const addModalButtons = await screen.findAllByRole('button', { name: /^Add$/i });
    await act(async () => {
      fireEvent.click(addModalButtons[0]);
    });
    await submitVoiceText('Change set 1 to 77.5 kg');
    expect(screen.getByLabelText(/^Leg Curl set 1 kg$/i)).toHaveValue('40');
    expect(screen.getByLabelText(/^Back Squat set 1 kg$/i)).not.toHaveValue('77.5');
  });

  it('applies RMS audio normalization and edge silence padding inside MediaRecorder fallback decodeBlobToWav16k', async () => {
    const sampleRate = 48_000;
    const rawFrames = 2400; // 50ms -> 800 samples at 16 kHz
    const quietChannel = new Float32Array(rawFrames);
    for (let i = 0; i < rawFrames; i += 1) {
      quietChannel[i] = Math.sin(i * 0.05) * 0.03; // quiet speech ~0.021 RMS
    }
    quietChannel[12] = 0.95; // button tap click

    const closeSpy = vi.fn().mockResolvedValue(undefined);
    class MockAudioContext {
      async decodeAudioData() {
        return {
          numberOfChannels: 1,
          length: rawFrames,
          sampleRate,
          getChannelData: () => quietChannel,
        };
      }
      close = closeSpy;
    }

    Object.defineProperty(window, 'AudioContext', {
      configurable: true,
      value: MockAudioContext,
    });

    try {
      const fakeWebm = new Blob([new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 1, 2, 3, 4])], {
        type: 'audio/webm;codecs=opus',
      });
      const wavBlob = await decodeBlobToWav16k(fakeWebm, 16_000);
      expect(wavBlob.type).toBe('audio/wav');
      expect(closeSpy).toHaveBeenCalledTimes(1);

      const bytes = new Uint8Array(await wavBlob.arrayBuffer());
      expect(detectAudioFormatFromBytes(bytes)).toEqual({ mimeType: 'audio/wav', ext: 'wav' });

      const view = new DataView(bytes.buffer);
      const dataByteLength = view.getUint32(40, true);
      const totalSamples = dataByteLength / 2;
      // 800 resampled samples + 1280 lead (80ms) + 2240 trail (140ms) = 4320 samples
      expect(totalSamples).toBe(800 + 1280 + 2240);

      // Leading 80ms and trailing 140ms must be exact silence padding
      expect(view.getInt16(44, true)).toBe(0);
      expect(view.getInt16(44 + 1279 * 2, true)).toBe(0);
      expect(view.getInt16(44 + (totalSamples - 1) * 2, true)).toBe(0);

      // Interior speech must be RMS-boosted well above raw 0.03 * 32767 (~983)
      let maxInteriorSpeech = 0;
      for (let i = 1280 + 100; i < 1280 + 700; i += 1) {
        const amp = Math.abs(view.getInt16(44 + i * 2, true));
        if (amp > maxInteriorSpeech) maxInteriorSpeech = amp;
      }
      expect(maxInteriorSpeech).toBeGreaterThan(3000);
    } finally {
      delete (window as unknown as Record<string, unknown>).AudioContext;
    }
  });

  it('gives /api/sarvam/transcribe 12/min rate-limit parity with /api/sarvam/parse-workout while keeping mediaRateLimiter at 6/min', async () => {
    const ip = '198.51.100.91';
    for (let i = 0; i < 12; i += 1) {
      const res = await transcribePost(
        new Request('http://localhost:5173/api/sarvam/transcribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-real-ip': ip },
          body: JSON.stringify({ sampleId: 'sample-voice-en' }),
        }),
      );
      expect(res.status).toBe(200);
      expect(res.headers.get('X-RateLimit-Limit')).toBe('12');
    }

    const blocked = await transcribePost(
      new Request('http://localhost:5173/api/sarvam/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-real-ip': ip },
        body: JSON.stringify({ sampleId: 'sample-voice-en' }),
      }),
    );
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('X-RateLimit-Limit')).toBe('12');
    expect(blocked.headers.get('Retry-After')).toBeTruthy();

    // Verify shared limiter capacities remain intact
    expect(transcribeRateLimiter.check('198.51.100.92').limit).toBe(12);
    expect(textRateLimiter.check('198.51.100.92').limit).toBe(12);
    expect(mediaRateLimiter.check('198.51.100.92').limit).toBe(6);
  });

  it('prevents ReDoS in stripOldFromClause and handles comma/bare-unit/adjective from-to edits and 60-kg-2-sets field detection', () => {
    // 1. Adversarial ReDoS probe (must complete in strict O(N) linear time, well under 50ms)
    const adversarial = `Change bench press from ${'3 x 10 '.repeat(100)}foo`;
    const t0 = performance.now();
    const resAdv = detectTranscriptFieldPresence(adversarial);
    const elapsedMs = performance.now() - t0;
    expect(elapsedMs).toBeLessThan(50);
    expect(resAdv.hasSetCount).toBe(true);

    // 2. Comma before "to" and set-type adjectives in "from ... to"
    expect(
      detectTranscriptFieldPresence('Change dumbbell press from 55 kg 10 reps, to 60 kg'),
    ).toEqual({ hasWeight: true, hasReps: false, hasSetCount: false });
    expect(
      parseWorkoutFallback('Change dumbbell press from 55 kg 10 reps, to 60 kg').exercises[0],
    ).toMatchObject({
      name: 'Dumbbell Press',
      action: 'replace',
      repsSpecified: false,
      setsSpecified: false,
      sets: [
        { kg: 60, reps: 10 },
        { kg: 60, reps: 10 },
        { kg: 60, reps: 10 },
      ],
    });
    expect(
      parseWorkoutFallback('Change bench press from 3 working sets of 10 reps to 60 kg').exercises[0],
    ).toMatchObject({
      name: 'Bench Press',
      action: 'replace',
      repsSpecified: false,
      setsSpecified: false,
    });

    // 3. Single-unit propagation when target after "to" omits the unit ("from 55 kg to 60", "from 10 reps to 12", "from 3 sets to 4")
    expect(detectTranscriptFieldPresence('Change bench press from 55 kg to 60')).toEqual({
      hasWeight: true,
      hasReps: false,
      hasSetCount: false,
    });
    expect(parseWorkoutFallback('Change bench press from 55 kg to 60').exercises[0]).toMatchObject({
      name: 'Bench Press',
      action: 'replace',
      repsSpecified: false,
      setsSpecified: false,
      sets: [
        { kg: 60, reps: 10 },
        { kg: 60, reps: 10 },
        { kg: 60, reps: 10 },
      ],
    });
    expect(detectTranscriptFieldPresence('Change bench press from 10 reps to 12')).toEqual({
      hasWeight: false,
      hasReps: true,
      hasSetCount: false,
    });
    expect(parseWorkoutFallback('Change bench press from 10 reps to 12').exercises[0]).toMatchObject({
      name: 'Bench Press',
      action: 'replace',
      weightSpecified: false,
      setsSpecified: false,
      sets: [{ kg: 20, reps: 12 }],
    });
    expect(detectTranscriptFieldPresence('Change bench press from 3 sets to 4')).toEqual({
      hasWeight: false,
      hasReps: false,
      hasSetCount: true,
    });
    expect(parseWorkoutFallback('Change bench press from 3 sets to 4').exercises[0]).toMatchObject({
      name: 'Bench Press',
      action: 'replace',
      weightSpecified: false,
      repsSpecified: false,
    });
    expect(parseWorkoutFallback('Change bench press from 3 sets to 4').exercises[0].sets).toHaveLength(4);

    // 4. "60 kg 2 sets" must NEVER misclassify "2" from "2 sets" as reps
    expect(detectTranscriptFieldPresence('Change dumbbell press to 60 kg 2 sets')).toEqual({
      hasWeight: true,
      hasReps: false,
      hasSetCount: true,
    });
    expect(
      detectTranscriptFieldPresence('Change dumbbell press from 55 kg 10 reps to 60 kg 2 sets'),
    ).toEqual({
      hasWeight: true,
      hasReps: false,
      hasSetCount: true,
    });
  });

  it('handles intra-set comma progressive sets, drop sets vs remove commands, imperative set-to-replace, and spoken decimal/do edge cases', () => {
    // 1. Progressive multi-set variations (intra-set commas, copula "is", reps-first, shared weight)
    expect(
      parseWorkoutFallback('Bench press, set 1 60 kg, 10 reps, set 2 70 kg, 8 reps').exercises,
    ).toEqual([
      expect.objectContaining({
        name: 'Bench Press',
        sets: [
          { kg: 60, reps: 10 },
          { kg: 70, reps: 8 },
        ],
      }),
    ]);
    expect(
      parseWorkoutFallback('Bench press, set 1 is 60 kg 10 reps, set 2 is 70 kg 8 reps').exercises,
    ).toEqual([
      expect.objectContaining({
        name: 'Bench Press',
        sets: [
          { kg: 60, reps: 10 },
          { kg: 70, reps: 8 },
        ],
      }),
    ]);
    expect(
      parseWorkoutFallback('Bench press, set 1 10 reps, 60 kg, set 2 8 reps, 70 kg').exercises,
    ).toEqual([
      expect.objectContaining({
        name: 'Bench Press',
        sets: [
          { kg: 60, reps: 10 },
          { kg: 70, reps: 8 },
        ],
      }),
    ]);
    expect(
      parseWorkoutFallback('Bench press, 60 kg, set 1 10 reps, set 2 8 reps').exercises,
    ).toEqual([
      expect.objectContaining({
        name: 'Bench Press',
        sets: [
          { kg: 60, reps: 10 },
          { kg: 60, reps: 8 },
        ],
      }),
    ]);

    // 2. Gym "drop set" must log/append cleanly and NEVER delete the exercise, while "drop set 2 / drop bench press / drop last set" still removes
    const dropSetLog = parseWorkoutFallback('Bench press 1 drop set 50 kg 12 reps');
    expect(dropSetLog.exercises).toHaveLength(1);
    expect(dropSetLog.exercises[0].action).toBeUndefined();
    expect(dropSetLog.exercises[0]).toMatchObject({
      name: 'Bench Press',
      sets: [{ kg: 50, reps: 12 }],
    });
    const addDropSet = parseWorkoutFallback('Add 1 drop set of bench press 40 kg 12 reps');
    expect(addDropSet.exercises[0]).toMatchObject({
      name: 'Bench Press',
      action: 'append',
      sets: [{ kg: 40, reps: 12 }],
    });
    expect(parseWorkoutFallback('Drop set 2 of bench press').exercises[0]).toMatchObject({
      name: 'Bench Press',
      action: 'remove',
      targetSetNumber: 2,
      sets: [],
    });
    expect(parseWorkoutFallback('Drop last set of bench press').exercises[0]).toMatchObject({
      name: 'Bench Press',
      action: 'remove',
      removeLastSet: true,
      sets: [],
    });
    expect(parseWorkoutFallback('Drop bench press').exercises[0]).toMatchObject({
      name: 'Bench Press',
      action: 'remove',
      sets: [],
    });

    // 3. English "do sets of / do 3 sets / did 3 sets / do wraps of / do set 1" & Hinglish "kar do" never spawn fake cards or misfire as "2"
    const doSetsParsed = parseWorkoutFallback('Bench press 60 kg, do sets of 10');
    expect(doSetsParsed.exercises).toHaveLength(1);
    expect(doSetsParsed.exercises[0]).toMatchObject({
      name: 'Bench Press',
      setsSpecified: false,
      sets: [
        { kg: 60, reps: 10 },
        { kg: 60, reps: 10 },
        { kg: 60, reps: 10 },
      ],
    });
    expect(parseWorkoutFallback('Bench press 60 kg, do 3 sets of 10').exercises).toHaveLength(1);
    expect(parseWorkoutFallback('Bench press 60 kg, did 3 sets of 10').exercises).toHaveLength(1);
    expect(parseWorkoutFallback('Bench press 60 kg, do wraps of 10').exercises).toHaveLength(1);
    expect(parseWorkoutFallback('Do set 1 bench press 60 kg 10 reps').exercises[0]).toMatchObject({
      name: 'Bench Press',
      sets: [{ kg: 60, reps: 10 }],
    });
    expect(normalizeWorkoutTranscript('Dumbbell press ko 60 kg kar do sets 3')).toBe(
      'Dumbbell press ko 60 kg kar do sets 3',
    );
    expect(parseWorkoutFallback('Set bench press to 60 kg').exercises[0]).toMatchObject({
      name: 'Bench Press',
      action: 'replace',
      repsSpecified: false,
      setsSpecified: false,
    });

    // 4. Spoken decimals with trailing set-type adjective, spoken hundreds + decimal, and Hinglish 2-digit decimals
    expect(normalizeWorkoutTranscript('Bench press twenty two point five two working sets')).toBe(
      'Bench press 22.5 2 working sets',
    );
    expect(parseWorkoutFallback('Bench press one twenty point five kg 3 sets of 8').exercises[0]).toMatchObject({
      name: 'Bench Press',
      sets: [
        { kg: 120.5, reps: 8 },
        { kg: 120.5, reps: 8 },
        { kg: 120.5, reps: 8 },
      ],
    });
    expect(parseWorkoutFallback('Lateral raise ek point do paanch kilo 3 sets of 12').exercises[0]).toMatchObject({
      name: 'Lateral Raise',
      sets: [
        { kg: 1.25, reps: 12 },
        { kg: 1.25, reps: 12 },
        { kg: 1.25, reps: 12 },
      ],
    });
  });

  it('scopes multi-exercise partial edits per clause in parse-workout, recovers flat LLM payloads, and protects drop sets from remove override', async () => {
    const originalVitest = process.env.VITEST;
    const originalNodeEnv = process.env.NODE_ENV;
    const originalApiKey = process.env.SARVAM_API_KEY;
    delete process.env.VITEST;
    process.env.NODE_ENV = 'production';
    process.env.SARVAM_API_KEY = 'test-key-redacted';

    const scriptedPayloads = [
      {
        exercises: [
          { name: 'Pull-Ups', action: 'replace', sets: [{ kg: 0, reps: 10 }] },
          {
            name: 'Bench Press',
            action: 'replace',
            sets: [
              { kg: 0, reps: 12 },
              { kg: 0, reps: 12 },
            ],
          },
        ],
        relativeMilestoneHint: 'Updated pull-ups and bench.',
      },
      {
        exercises: [
          { name: 'Dumbbell Press', action: 'replace', sets: [{ kg: 60, reps: 10 }] },
          { name: 'Lat Pulldown', action: 'replace', sets: [{ kg: 50, reps: 10 }] },
        ],
        relativeMilestoneHint: 'Updated weights.',
      },
      {
        exercises: [{ name: 'Lat Pulldown', action: 'update_set', targetSetNumber: 2, kg: 60 }],
        relativeMilestoneHint: 'Updated set 2.',
      },
      {
        exercises: [{ name: 'Bench Press', action: 'log', sets: [{ kg: 50, reps: 12 }] }],
        relativeMilestoneHint: 'Solid drop set.',
      },
      {
        exercises: [{ name: 'Bench Press', action: 'log', sets: [{ kg: 60, reps: 10 }] }],
        relativeMilestoneHint: 'Updated bench load.',
      },
    ];
    let callIdx = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      const payload = scriptedPayloads[callIdx] ?? scriptedPayloads[0];
      callIdx += 1;
      return new Response(
        JSON.stringify({ choices: [{ message: { content: JSON.stringify(payload) } }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });

    try {
      // 1. Mixed bodyweight + weighted partial edit must preserve Bench Press's existing weight (weightSpecified: false)
      const mixedRes = await parseWorkoutPost(
        new Request('http://localhost:5173/api/sarvam/parse-workout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-real-ip': '198.51.100.141' },
          body: JSON.stringify({
            transcript:
              'Change pull-ups to bodyweight 10 reps and change bench press to 2 sets of 12 reps',
            languageHint: 'en-IN',
          }),
        }),
      );
      const mixedData = (await mixedRes.json()) as {
        exercises: Array<{ name: string; weightSpecified?: boolean; setsSpecified?: boolean }>;
      };
      expect(mixedData.exercises[0].weightSpecified).toBeUndefined();
      expect(mixedData.exercises[0].setsSpecified).toBe(false);
      expect(mixedData.exercises[1].weightSpecified).toBe(false);

      // 2. Multi-exercise weight-only replace preserves BOTH repsSpecified: false and setsSpecified: false even when LLM emits placeholder reps: 10
      const weightOnlyRes = await parseWorkoutPost(
        new Request('http://localhost:5173/api/sarvam/parse-workout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-real-ip': '198.51.100.142' },
          body: JSON.stringify({
            transcript: 'Change dumbbell press to 60 kg and change lat pulldown to 50 kg',
            languageHint: 'en-IN',
          }),
        }),
      );
      const weightOnlyData = (await weightOnlyRes.json()) as {
        exercises: Array<{ repsSpecified?: boolean; setsSpecified?: boolean }>;
      };
      expect(weightOnlyData.exercises[0]).toMatchObject({
        repsSpecified: false,
        setsSpecified: false,
      });
      expect(weightOnlyData.exercises[1]).toMatchObject({
        repsSpecified: false,
        setsSpecified: false,
      });

      // 3. Flat LLM update_set payload without `sets` array recovers cleanly (fallbackUsed: false)
      const flatRes = await parseWorkoutPost(
        new Request('http://localhost:5173/api/sarvam/parse-workout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-real-ip': '198.51.100.143' },
          body: JSON.stringify({
            transcript: 'Change lat pulldown set 2 to 60 kg',
            languageHint: 'en-IN',
          }),
        }),
      );
      const flatData = (await flatRes.json()) as {
        fallbackUsed: boolean;
        exercises: Array<{ action?: string; targetSetNumber?: number; repsSpecified?: boolean; sets: Array<{ kg: number }> }>;
      };
      expect(flatData.fallbackUsed).toBe(false);
      expect(flatData.exercises[0]).toMatchObject({
        action: 'update_set',
        targetSetNumber: 2,
        repsSpecified: false,
      });
      expect(flatData.exercises[0].sets[0].kg).toBe(60);

      // 4. Drop set must stay action: 'log' (never overridden to action: 'remove')
      const dropRes = await parseWorkoutPost(
        new Request('http://localhost:5173/api/sarvam/parse-workout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-real-ip': '198.51.100.144' },
          body: JSON.stringify({
            transcript: 'Bench press 1 drop set 50 kg 12 reps',
            languageHint: 'en-IN',
          }),
        }),
      );
      const dropData = (await dropRes.json()) as {
        exercises: Array<{ action?: string; sets: Array<{ kg: number; reps: number }> }>;
      };
      expect(dropData.exercises[0]).toMatchObject({
        action: 'log',
        sets: [{ kg: 50, reps: 12 }],
      });

      // 5. Imperative "Set bench press to 60 kg" promotes to action: 'replace' with omitted reps/sets preserved
      const setToRes = await parseWorkoutPost(
        new Request('http://localhost:5173/api/sarvam/parse-workout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-real-ip': '198.51.100.145' },
          body: JSON.stringify({
            transcript: 'Set bench press to 60 kg',
            languageHint: 'en-IN',
          }),
        }),
      );
      const setToData = (await setToRes.json()) as {
        exercises: Array<{ action?: string; repsSpecified?: boolean; setsSpecified?: boolean }>;
      };
      expect(setToData.exercises[0]).toMatchObject({
        action: 'replace',
        repsSpecified: false,
        setsSpecified: false,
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

  it('resets lastTouchedExerciseIdRef on cowork session & split import load, guards double-tap mic race, and closes leaked AudioContext on fallback', async () => {
    // 1. AudioEncoder safety: NaN samples in normalizeFloat32Audio & AudioContext closed when setup throws before MediaRecorder fallback
    const noisyWithNaN = new Float32Array([0.02, Number.NaN, -0.02, 0.02, 0.02]);
    const cleanedAudio = normalizeFloat32Audio(noisyWithNaN);
    expect(Number.isFinite(cleanedAudio[1])).toBe(true);
    expect(cleanedAudio[1]).toBe(0);

    const leakedCtxCloseSpy = vi.fn().mockResolvedValue(undefined);
    class FailingAudioContext {
      state = 'running';
      createMediaStreamSource() {
        throw new Error('ScriptProcessor unavailable');
      }
      close = leakedCtxCloseSpy;
    }
    class FallbackMediaRecorder {
      state: 'inactive' | 'recording' = 'inactive';
      mimeType = 'audio/webm';
      ondataavailable: ((e: { data: Blob }) => void) | null = null;
      onstop: (() => void) | null = null;
      start() {
        this.state = 'recording';
      }
      stop() {
        this.state = 'inactive';
        this.onstop?.();
      }
    }
    const trackStopSpy = vi.fn();
    Object.defineProperty(window, 'AudioContext', {
      configurable: true,
      value: FailingAudioContext,
    });
    vi.stubGlobal('MediaRecorder', FallbackMediaRecorder);
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue({
          getTracks: () => [{ stop: trackStopSpy }],
        }),
      },
    });
    try {
      const session = await createVoiceCaptureSession();
      expect(leakedCtxCloseSpy).toHaveBeenCalledTimes(1);
      session.cancel();
      expect(trackStopSpy).toHaveBeenCalled();
    } finally {
      delete (window as unknown as Record<string, unknown>).AudioContext;
    }

    // 2. LogTab UI: pendingCoworkSession & handleLoadSplitDay reset lastTouchedExerciseIdRef,
    //    and rapid double-tap on Start voice logging opens only ONE getUserMedia stream
    const profile = { ...createDemoProfile('Aarav', 4), id: 'user-cowork-split-reset-test' };
    const onFinish = vi.fn().mockResolvedValue(undefined);

    let resolveMic!: (stream: MediaStream) => void;
    const delayedMicSpy = vi.fn(
      () =>
        new Promise<MediaStream>((resolve) => {
          resolveMic = resolve;
        }),
    );
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: delayedMicSpy },
    });

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
      const urlStr = String(url);
      if (urlStr.includes('/api/sarvam/parse-workout')) {
        const body = JSON.parse(String(init?.body ?? '{}')) as { transcript: string };
        const fallback = parseWorkoutFallback(body.transcript);
        return new Response(
          JSON.stringify({ ...fallback, latencyMs: 30, cached: false, fallbackUsed: true }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (urlStr.includes('/api/sarvam/import-split')) {
        return new Response(
          JSON.stringify({
            splitTitle: 'Coach Push Pull',
            days: [
              {
                dayLabel: 'Day 1 - Pull Focus',
                exercises: [
                  { name: 'Weighted Pull-Up', targetSets: 2, targetReps: '8', muscleGroups: ['back'] },
                  { name: 'Face Pull', targetSets: 2, targetReps: '15', muscleGroups: ['shoulders'] },
                ],
              },
            ],
            latencyMs: 40,
            cached: false,
            fallbackUsed: true,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('{}', { status: 404 });
    });

    const { rerender } = render(
      <LogTab
        profile={profile}
        checkpoints={SEED_DEMO_CHECKPOINTS}
        onFinishCheckpoint={onFinish}
      />,
    );

    const submitVoiceText = async (text: string) => {
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /Speak your sets/i }));
      });
      const input = screen.getByRole('textbox', { name: /Type sets to log/i });
      await act(async () => {
        fireEvent.change(input, { target: { value: text } });
      });
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /Parse typed sets/i }));
      });
      await waitFor(() => {
        expect(screen.queryByRole('dialog', { name: /Speak to Log Assistant/i })).not.toBeInTheDocument();
      });
    };

    // Double-tap mic while getUserMedia is pending -> must call getUserMedia ONLY ONCE
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Speak your sets/i }));
    });
    const micBtn = screen.getByRole('button', { name: /Start voice logging/i });
    fireEvent.click(micBtn);
    fireEvent.click(micBtn);
    expect(delayedMicSpy).toHaveBeenCalledTimes(1);
    // Close voice panel before mic resolves -> late stream must be cancelled cleanly
    const lateStopSpy = vi.fn();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Dismiss voice sheet/i }));
    });
    await act(async () => {
      resolveMic({ getTracks: () => [{ stop: lateStopSpy }] } as unknown as MediaStream);
    });
    expect(lateStopSpy).toHaveBeenCalled();

    // Touch first exercise (Incline Dumbbell Press), then load a cowork session -> must reset lastTouched
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^Increase Incline Dumbbell Press set 1 kg$/i }));
    });
    rerender(
      <LogTab
        profile={profile}
        checkpoints={SEED_DEMO_CHECKPOINTS}
        onFinishCheckpoint={onFinish}
        pendingCoworkSession={{
          dayLabel: 'Tuesday',
          focus: 'Cowork Lower',
          exercises: [
            { name: 'Front Squat', sets: 2, reps: '6', muscleGroups: ['quads'] },
            { name: 'Calf Raise', sets: 2, reps: '15', muscleGroups: ['calves'] },
          ],
        }}
      />,
    );
    expect(screen.getByRole('heading', { name: /^Front Squat$/i })).toBeInTheDocument();
    // Generic voice edit must target last card (Calf Raise), proving cowork load reset lastTouched
    await submitVoiceText('Change set 1 to 45 kg');
    expect(screen.getByLabelText(/^Calf Raise set 1 kg$/i)).toHaveValue('45');
    expect(screen.getByLabelText(/^Front Squat set 1 kg$/i)).not.toHaveValue('45');

    // Now touch Front Squat (first card), then load a trainer split day -> must reset lastTouched again
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^Increase Front Squat set 1 kg$/i }));
    });
    rerender(
      <LogTab
        profile={profile}
        checkpoints={SEED_DEMO_CHECKPOINTS}
        onFinishCheckpoint={onFinish}
        openSplitImportOnMount
      />,
    );
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Try Sample Trainer Chart/i }));
    });
    const loadSplitBtn = await screen.findByRole('button', { name: /Load Day 1 - Pull Focus into Today's Log/i });
    await act(async () => {
      fireEvent.click(loadSplitBtn);
    });
    expect(screen.getByRole('heading', { name: /^Weighted Pull-Up$/i })).toBeInTheDocument();
    // Generic voice edit must target last card (Face Pull), proving split load reset lastTouched
    await submitVoiceText('Change set 1 to 27.5 kg');
    expect(screen.getByLabelText(/^Face Pull set 1 kg$/i)).toHaveValue('27.5');
    expect(screen.getByLabelText(/^Weighted Pull-Up set 1 kg$/i)).not.toHaveValue('27.5');
  });
});
