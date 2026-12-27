import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Capacitor } from '@capacitor/core';
import { DEFAULT_NATIVE_API_BASE_URL, resolveApiBaseUrl } from '../../src/lib/nativeBridge';
import { isAllowedOrigin } from '../../src/lib/sanitizer';

describe('Android Native Mobile App, Capacitor Config & Security Hardening', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('resolves live HTTPS backend automatically on native Capacitor shells and relative path on web', () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(false);
    expect(resolveApiBaseUrl()).toBe('');

    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    expect(resolveApiBaseUrl()).toBe(DEFAULT_NATIVE_API_BASE_URL);
    expect(resolveApiBaseUrl().startsWith('https://')).toBe(true);
  });

  it('allows Capacitor Android and iOS WebView origins through strict CORS allowlist', () => {
    expect(isAllowedOrigin('https://localhost')).toBe(true);
    expect(isAllowedOrigin('capacitor://localhost')).toBe(true);
    expect(isAllowedOrigin('https://larch-phi.vercel.app')).toBe(true);
    expect(isAllowedOrigin('http://evil.example.com')).toBe(false);
  });

  it('ships hardened capacitor.config.json, AndroidManifest.xml, network_security_config, and MainActivity', () => {
    const root = path.resolve(__dirname, '../..');
    const capJson = JSON.parse(
      fs.readFileSync(path.join(root, 'capacitor.config.json'), 'utf8'),
    ) as {
      appId: string;
      appName: string;
      webDir: string;
      server?: { androidScheme?: string; cleartext?: boolean };
      android?: { allowMixedContent?: boolean; webContentsDebuggingEnabled?: boolean };
    };

    expect(capJson.appId).toBe('app.larch.gym');
    expect(capJson.appName).toBe('Larch');
    expect(capJson.webDir).toBe('dist');
    expect(capJson.server?.androidScheme).toBe('https');
    expect(capJson.server?.cleartext).toBe(false);
    expect(capJson.android?.allowMixedContent).toBe(false);
    expect(capJson.android?.webContentsDebuggingEnabled).toBe(false);

    const manifest = fs.readFileSync(
      path.join(root, 'android/app/src/main/AndroidManifest.xml'),
      'utf8',
    );
    expect(manifest).toContain('android:allowBackup="false"');
    expect(manifest).toContain('android:usesCleartextTraffic="false"');
    expect(manifest).toContain('android:networkSecurityConfig="@xml/network_security_config"');
    expect(manifest).toContain('android:windowSoftInputMode="adjustResize"');
    expect(manifest).toContain('android.permission.RECORD_AUDIO');
    expect(manifest).toContain('android.permission.VIBRATE');
    expect(manifest).not.toContain('ACCESS_FINE_LOCATION');
    expect(manifest).not.toContain('ACCESS_COARSE_LOCATION');

    const netSec = fs.readFileSync(
      path.join(root, 'android/app/src/main/res/xml/network_security_config.xml'),
      'utf8',
    );
    expect(netSec).toContain('cleartextTrafficPermitted="false"');

    const mainActivity = fs.readFileSync(
      path.join(root, 'android/app/src/main/java/app/larch/gym/MainActivity.java'),
      'utf8',
    );
    expect(mainActivity).toContain('larch:android-back');
    expect(mainActivity).toContain('RESOURCE_AUDIO_CAPTURE');
    expect(mainActivity).toContain('"localhost".equalsIgnoreCase(originHost)');
  });
});
