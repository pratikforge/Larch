import { Capacitor } from '@capacitor/core';

export const DEFAULT_NATIVE_API_BASE_URL = 'https://larch-phi.vercel.app';

/**
 * Resolves the backend API base URL.
 * On native Capacitor Android/iOS shells, uses VITE_API_BASE_URL if provided
 * or falls back cleanly to the live HTTPS Larch backend.
 * On web, defaults to relative '' unless explicitly overridden.
 */
export function resolveApiBaseUrl(): string {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  const configured = env?.VITE_API_BASE_URL?.trim().replace(/\/+$/, '') ?? '';
  if (!configured) {
    return Capacitor.isNativePlatform() ? DEFAULT_NATIVE_API_BASE_URL : '';
  }

  try {
    const parsed = new URL(configured);
    const isSecure = parsed.protocol === 'https:';
    const isLocalDev =
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
    if (isSecure || isLocalDev) {
      return configured;
    }
  } catch {
    return Capacitor.isNativePlatform() ? DEFAULT_NATIVE_API_BASE_URL : '';
  }

  return Capacitor.isNativePlatform() ? DEFAULT_NATIVE_API_BASE_URL : '';
}

export function isNativePlatformShell(): boolean {
  return Capacitor.isNativePlatform();
}

export async function triggerHaptic(
  style: 'light' | 'medium' | 'heavy' | 'success' = 'light',
): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    try {
      const { Haptics, ImpactStyle, NotificationType } = await import('@capacitor/haptics');
      if (style === 'success') {
        await Haptics.notification({ type: NotificationType.Success });
        return;
      }
      const mapped =
        style === 'heavy'
          ? ImpactStyle.Heavy
          : style === 'medium'
            ? ImpactStyle.Medium
            : ImpactStyle.Light;
      await Haptics.impact({ style: mapped });
      return;
    } catch {
      // Ignore haptics plugin error on unsupported devices
    }
  }

  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    const pattern =
      style === 'success' ? [12, 30, 18] : style === 'heavy' ? 28 : style === 'medium' ? 18 : 10;
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore vibration permission blocks
    }
  }
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const commaIdx = reader.result.indexOf(',');
        resolve(commaIdx >= 0 ? reader.result.slice(commaIdx + 1) : reader.result);
      } else {
        reject(new Error('Unable to encode blob'));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error('FileReader failed'));
    reader.readAsDataURL(blob);
  });
}

function triggerWebDownload(blob: Blob, filename: string): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined') {
    return;
  }
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}

/**
 * Shares a generated story PNG natively via Capacitor Share or Web Share API,
 * falling back cleanly to a direct PNG download.
 */
export async function shareStoryPng(
  blob: Blob,
  filename: string,
  text: string,
): Promise<'shared' | 'downloaded'> {
  const safeFilename = filename.replace(/[^a-zA-Z0-9._-]/g, '_') || 'larch-story.png';

  if (Capacitor.isNativePlatform()) {
    try {
      const [{ Filesystem, Directory }, { Share }] = await Promise.all([
        import('@capacitor/filesystem'),
        import('@capacitor/share'),
      ]);
      const base64Data = await blobToBase64(blob);
      const written = await Filesystem.writeFile({
        path: 'shared/latest-story.png',
        data: base64Data,
        directory: Directory.Cache,
        recursive: true,
      });
      await Share.share({
        title: 'Larch Checkpoint',
        text,
        files: [written.uri],
        dialogTitle: 'Share your Larch card',
      });
      return 'shared';
    } catch {
      // Fall through to web download fallback
    }
  }

  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof File !== 'undefined'
  ) {
    try {
      const file = new File([blob], safeFilename, { type: blob.type || 'image/png' });
      const canShareFiles =
        typeof navigator.canShare === 'function' ? navigator.canShare({ files: [file] }) : false;
      if (canShareFiles) {
        await navigator.share({
          title: 'Larch Checkpoint',
          text,
          files: [file],
        });
        return 'shared';
      }
    } catch {
      // Fall back to direct download if share sheet dismissed or unsupported
    }
  }

  triggerWebDownload(blob, safeFilename);
  return 'downloaded';
}
