import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { MobileReplicaFrame } from './components/common/MobileReplicaFrame';

interface AppRouteProps {
  autoSeedDemo?: boolean;
  forceFreshOnboarding?: boolean;
  embed?: boolean;
  ephemeralDemo?: boolean;
  initialTab?: 'you' | 'plan' | 'log' | 'stats' | 'club';
  initialClubSubView?: 'feed' | 'discover' | 'profile' | 'profiles' | 'board';
  initialStatsSubView?: 'overview' | 'muscles' | 'lifts' | 'vault';
}

const LazyLandingPage = lazy(() =>
  import('./components/landing/LandingPage').then((m) => ({ default: m.LandingPage })),
);

const LazyDownloadPage = lazy(() =>
  import('./components/landing/DownloadPage').then((m) => ({ default: m.DownloadPage })),
);

const LazyApp = lazy(
  () => import('./App') as Promise<{ default: React.ComponentType<AppRouteProps> }>,
);

interface LocationState {
  pathname: string;
  search: string;
  hash: string;
}

const SCROLL_STORAGE_KEY = 'larch_route_scroll_v1';
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function readLocation(): LocationState {
  if (typeof window === 'undefined') {
    return { pathname: '/', search: '', hash: '' };
  }
  return {
    pathname: window.location.pathname || '/',
    search: window.location.search || '',
    hash: window.location.hash || '',
  };
}

function normalizePath(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith('/')) {
    return pathname.slice(0, -1);
  }
  return pathname;
}

function readSafeScrollMap(): Record<string, number> {
  const safeMap = Object.create(null) as Record<string, number>;
  if (typeof window === 'undefined') return safeMap;
  try {
    const raw = window.sessionStorage.getItem(SCROLL_STORAGE_KEY);
    if (!raw) return safeMap;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return safeMap;
    }
    const entries = Object.entries(parsed as Record<string, unknown>);
    let count = 0;
    for (const [k, v] of entries) {
      if (count >= 100) break;
      if (FORBIDDEN_KEYS.has(k) || k.length === 0 || k.length > 200) continue;
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1_000_000) {
        safeMap[k] = Math.round(v);
        count += 1;
      }
    }
  } catch {
    // Ignore corrupt or restricted storage
  }
  return safeMap;
}

function saveScrollPosition(routeKey: string, y: number): void {
  if (FORBIDDEN_KEYS.has(routeKey) || routeKey.length === 0 || routeKey.length > 200) return;
  try {
    const map = readSafeScrollMap();
    const safeY = Number.isFinite(y) ? Math.min(1_000_000, Math.max(0, Math.round(y))) : 0;
    map[routeKey] = safeY;
    window.sessionStorage.setItem(SCROLL_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage failures
  }
}

function readSavedScrollPosition(routeKey: string): number | null {
  if (FORBIDDEN_KEYS.has(routeKey)) return null;
  const map = readSafeScrollMap();
  const val = map[routeKey];
  return typeof val === 'number' && Number.isFinite(val) ? val : null;
}

function restoreScrollY(targetY: number): void {
  if (typeof window === 'undefined') return;
  const apply = () => {
    window.scrollTo({ top: targetY, left: 0, behavior: 'auto' });
    window.dispatchEvent(new Event('scroll'));
  };
  requestAnimationFrame(() => {
    apply();
    window.setTimeout(apply, 60);
    window.setTimeout(apply, 180);
  });
}

const RouteFallback: React.FC = () => (
  <div className="flex min-h-dvh w-full items-center justify-center bg-[var(--bg-canvas)] px-4">
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] px-5 py-3 text-[13.5px] font-bold text-[var(--ink-primary)] shadow-[var(--shadow-card)]">
      Loading Larch...
    </div>
  </div>
);

interface RouteErrorBoundaryState {
  hasError: boolean;
}

class RouteErrorBoundary extends React.Component<
  { children: React.ReactNode },
  RouteErrorBoundaryState
> {
  state: RouteErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): RouteErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(): void {
    // Chunk load or route render failure handled calmly in UI
  }

  private handleReload = (): void => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    } else {
      this.setState({ hasError: false });
    }
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-dvh w-full items-center justify-center bg-[var(--bg-canvas)] px-5 text-[var(--ink-primary)]">
          <div className="w-full max-w-sm rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-alt)] p-6 text-center shadow-[var(--shadow-card)]">
            <h1 className="font-display text-[20px] font-bold text-[var(--ink-primary)]">
              View interrupted
            </h1>
            <p className="mt-2 text-[14px] leading-[1.55] text-[var(--ink-muted)]">
              A recent update or connection hiccup paused this screen. Reload to continue cleanly.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="mt-5 inline-flex items-center justify-center rounded-full bg-[var(--brand-primary)] px-5 py-2.5 text-[13.5px] font-bold text-[var(--brand-primary-ink)] transition-opacity hover:opacity-90 cursor-pointer"
            >
              Reload view
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export const RootRouter: React.FC = () => {
  const isNative = Capacitor.isNativePlatform();
  const [location, setLocation] = useState<LocationState>(readLocation);
  const internalDepthRef = useRef(0);
  const pendingRestoreYRef = useRef<number | null>(null);

  useEffect(() => {
    if (isNative || typeof window === 'undefined') return;
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    const handlePopState = (event: PopStateEvent) => {
      const next = readLocation();
      const routeKey = `${normalizePath(next.pathname)}${next.search}`;
      const stateScroll =
        event.state && typeof (event.state as { scrollY?: unknown }).scrollY === 'number'
          ? (event.state as { scrollY: number }).scrollY
          : null;
      const saved = stateScroll ?? readSavedScrollPosition(routeKey);
      internalDepthRef.current = Math.max(0, internalDepthRef.current - 1);
      pendingRestoreYRef.current = saved;
      setLocation(next);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [isNative]);

  useEffect(() => {
    if (isNative || pendingRestoreYRef.current === null) return;
    const targetY = pendingRestoreYRef.current;
    pendingRestoreYRef.current = null;
    restoreScrollY(targetY);
  }, [isNative, location]);

  // Smoothly scroll to /#section targets after lazy route mounts
  useEffect(() => {
    if (isNative || typeof window === 'undefined' || !location.hash) return;
    const rawId = location.hash.replace(/^#/, '');
    if (!rawId) return;
    let targetId = rawId;
    try {
      targetId = decodeURIComponent(rawId);
    } catch {
      // Keep rawId if malformed percent encoding
    }

    let cancelled = false;
    let attempts = 0;
    const timers: number[] = [];

    const tryScroll = () => {
      if (cancelled) return;
      const el = document.getElementById(targetId);
      if (el) {
        const reduced =
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
        return;
      }
      attempts += 1;
      if (attempts < 15) {
        timers.push(window.setTimeout(tryScroll, 80));
      }
    };

    const rafId = window.requestAnimationFrame(tryScroll);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [isNative, location.pathname, location.hash]);

  const navigate = useCallback((nextPath: string) => {
    if (typeof window === 'undefined') return;
    const currentKey = `${normalizePath(window.location.pathname || '/')}${window.location.search || ''}`;
    const currentScrollY = window.scrollY;
    saveScrollPosition(currentKey, currentScrollY);
    window.history.replaceState(
      { ...window.history.state, scrollY: currentScrollY },
      '',
      window.location.href,
    );

    const targetUrl = new URL(nextPath, window.location.origin);
    const nextUrlStr = `${targetUrl.pathname}${targetUrl.search}${targetUrl.hash}`;
    window.history.pushState({ scrollY: 0 }, '', nextUrlStr);
    internalDepthRef.current += 1;
    pendingRestoreYRef.current = null;
    setLocation({
      pathname: targetUrl.pathname,
      search: targetUrl.search,
      hash: targetUrl.hash,
    });
    if (!targetUrl.hash) {
      window.scrollTo(0, 0);
    }
  }, []);

  const goBack = useCallback(() => {
    if (typeof window === 'undefined') return;
    if (internalDepthRef.current > 0) {
      window.history.back();
      return;
    }
    const savedHomeScroll = readSavedScrollPosition('/');
    window.history.pushState({ scrollY: savedHomeScroll ?? 0 }, '', '/');
    pendingRestoreYRef.current = savedHomeScroll ?? 0;
    setLocation({ pathname: '/', search: '', hash: '' });
  }, []);

  if (isNative) {
    return (
      <RouteErrorBoundary>
        <Suspense fallback={<RouteFallback />}>
          <LazyApp />
        </Suspense>
      </RouteErrorBoundary>
    );
  }

  const normalized = normalizePath(location.pathname);
  const searchParams = new URLSearchParams(location.search);
  const isEmbed = searchParams.get('embed') === '1';

  const rawTab = searchParams.get('tab');
  const initialTab: AppRouteProps['initialTab'] =
    rawTab === 'you' ||
    rawTab === 'plan' ||
    rawTab === 'log' ||
    rawTab === 'stats' ||
    rawTab === 'club'
      ? rawTab
      : undefined;

  const rawClubView = searchParams.get('clubView');
  const initialClubSubView: AppRouteProps['initialClubSubView'] =
    rawClubView === 'feed' ||
    rawClubView === 'discover' ||
    rawClubView === 'profile' ||
    rawClubView === 'profiles' ||
    rawClubView === 'board'
      ? rawClubView
      : undefined;

  const rawStatsView = searchParams.get('statsView');
  const initialStatsSubView: AppRouteProps['initialStatsSubView'] =
    rawStatsView === 'overview' ||
    rawStatsView === 'muscles' ||
    rawStatsView === 'lifts' ||
    rawStatsView === 'vault'
      ? rawStatsView
      : undefined;

  if (normalized === '/download') {
    return (
      <RouteErrorBoundary key={normalized}>
        <Suspense fallback={<RouteFallback />}>
          <LazyDownloadPage onNavigate={navigate} onGoBack={goBack} />
        </Suspense>
      </RouteErrorBoundary>
    );
  }

  if (normalized === '/demo') {
    if (isEmbed) {
      return (
        <RouteErrorBoundary key={normalized}>
          <Suspense fallback={<RouteFallback />}>
            <LazyApp
              key="demo-frame"
              autoSeedDemo
              embed
              ephemeralDemo
              initialTab={initialTab}
              initialClubSubView={initialClubSubView}
              initialStatsSubView={initialStatsSubView}
            />
          </Suspense>
        </RouteErrorBoundary>
      );
    }
    return (
      <RouteErrorBoundary key={normalized}>
        <MobileReplicaFrame mode="demo" onNavigate={navigate} onGoBack={goBack}>
          <Suspense fallback={<RouteFallback />}>
            <LazyApp
              key="demo-frame"
              autoSeedDemo
              embed
              ephemeralDemo={false}
              initialTab={initialTab}
              initialClubSubView={initialClubSubView}
              initialStatsSubView={initialStatsSubView}
            />
          </Suspense>
        </MobileReplicaFrame>
      </RouteErrorBoundary>
    );
  }

  if (normalized === '/app' || normalized === '/onboarding') {
    return (
      <RouteErrorBoundary key={normalized}>
        <MobileReplicaFrame mode="app" onNavigate={navigate} onGoBack={goBack}>
          <Suspense fallback={<RouteFallback />}>
            <LazyApp key="app-fresh" embed ephemeralDemo={false} forceFreshOnboarding />
          </Suspense>
        </MobileReplicaFrame>
      </RouteErrorBoundary>
    );
  }

  return (
    <RouteErrorBoundary key={normalized}>
      <Suspense fallback={<RouteFallback />}>
        <LazyLandingPage onNavigate={navigate} />
      </Suspense>
    </RouteErrorBoundary>
  );
};

export default RootRouter;
