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
import { mergeParsedDraftsIntoExercises, parseWorkoutFallback } from '../lib/workoutLogic';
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
});
