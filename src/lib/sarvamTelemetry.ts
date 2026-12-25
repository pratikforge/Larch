import type { SarvamProductKey, SarvamTelemetryEvent } from '../contracts/types';

export interface SarvamCatalogItem {
  key: SarvamProductKey;
  label: string;
  route: string;
  shortRole: string;
}

export const SARVAM_PRODUCT_CATALOG: readonly SarvamCatalogItem[] = [
  { key: 'sarvam-105b', label: 'Sarvam 105B', route: '/api/sarvam/parse-workout', shortRole: 'Hinglish set parser' },
  { key: 'token-factory', label: 'Token Factory', route: '/api/sarvam/journey-wrap', shortRole: 'Weekly Journey wrap' },
  { key: 'sarvam-prism', label: 'Sarvam Prism', route: '/api/sarvam/readiness', shortRole: 'Readiness triage' },
  { key: 'saaras', label: 'Saaras v4', route: '/api/sarvam/transcribe', shortRole: '10-lang voice STT' },
  { key: 'bulbul', label: 'Bulbul TTS', route: '/api/sarvam/cheer', shortRole: 'Milestone voice cheers' },
  { key: 'dictate', label: 'Dictate', route: '/api/sarvam/dictate', shortRole: 'Reflection cleanup' },
  { key: 'mayura-translate', label: 'Mayura Translate', route: '/api/sarvam/translate', shortRole: '1-tap Club translate' },
  { key: 'document-ai', label: 'Document AI', route: '/api/sarvam/import-split', shortRole: 'Trainer sheet OCR' },
  { key: 'voice-agents', label: 'Voice Agents', route: '/api/sarvam/voice-agent', shortRole: 'Spoken gym partner' },
  { key: 'content-studio', label: 'Content Studio', route: '/api/sarvam/content-studio', shortRole: 'Milestone dubbing' },
  { key: 'cowork', label: 'Sarvam Cowork', route: '/api/sarvam/cowork-agent', shortRole: 'Weekly plan agent' },
] as const;

type TelemetryListener = (events: readonly SarvamTelemetryEvent[]) => void;

const MAX_EVENTS = 24;
let events: SarvamTelemetryEvent[] = [];
const listeners = new Set<TelemetryListener>();

function notify() {
  const snapshot = [...events];
  for (const listener of listeners) {
    listener(snapshot);
  }
}

export function recordSarvamCall(
  input: Omit<SarvamTelemetryEvent, 'id' | 'productLabel' | 'timestamp'>,
): SarvamTelemetryEvent {
  const catalog = SARVAM_PRODUCT_CATALOG.find((item) => item.key === input.product);
  const entry: SarvamTelemetryEvent = {
    ...input,
    id: `tel-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    productLabel: catalog?.label ?? input.product,
    timestamp: Date.now(),
  };
  events = [entry, ...events].slice(0, MAX_EVENTS);
  notify();
  return entry;
}

export function getSarvamTelemetryHistory(): readonly SarvamTelemetryEvent[] {
  return [...events];
}

export function subscribeSarvamTelemetry(listener: TelemetryListener): () => void {
  listeners.add(listener);
  listener([...events]);
  return () => {
    listeners.delete(listener);
  };
}

export function clearSarvamTelemetry(): void {
  events = [];
  notify();
}
