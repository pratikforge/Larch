import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { MobileReplicaFrame } from './components/common/MobileReplicaFrame';

interface AppRouteProps {
  autoSeedDemo?: boolean;
  forceFreshOnboarding?: boolean;
  embed?: boolean;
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
}

const SCROLL_STORAGE_KEY = 'larch_route_scroll_v1';

function readLocation(): LocationState {
  if (typeof window === 'undefined') {
    return { pathname: '/', search: '' };
  }
  return {
    pathname: window.location.pathname || '/',
    search: window.location.search || '',
  };
}

function normalizePath(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith('/')) {
    return pathname.slice(0, -1);
  }
  return pathname;
}

function saveScrollPosition(routeKey: string, y: number): void {
  try {
    const raw = window.sessionStorage.getItem(SCROLL_STORAGE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    map[routeKey] = Math.max(0, Math.round(y));
    window.sessionStorage.setItem(SCROLL_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage failures
  }
}

function readSavedScrollPosition(routeKey: string): number | null {
  try {
    const raw = window.sessionStorage.getItem(SCROLL_STORAGE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, number>;
    return typeof map[routeKey] === 'number' ? map[routeKey] : null;
  } catch {
    return null;
  }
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
    setLocation({ pathname: '/', search: '' });
  }, []);

  if (isNative) {
    return (
      <Suspense fallback={<RouteFallback />}>
        <LazyApp />
      </Suspense>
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
      <Suspense fallback={<RouteFallback />}>
        <LazyDownloadPage onNavigate={navigate} onGoBack={goBack} />
      </Suspense>
    );
  }

  if (normalized === '/demo') {
    if (isEmbed) {
      return (
        <Suspense fallback={<RouteFallback />}>
          <LazyApp
            key="demo-frame"
            autoSeedDemo
            embed
            initialTab={initialTab}
            initialClubSubView={initialClubSubView}
            initialStatsSubView={initialStatsSubView}
          />
        </Suspense>
      );
    }
    return (
      <MobileReplicaFrame mode="demo" onNavigate={navigate} onGoBack={goBack}>
        <Suspense fallback={<RouteFallback />}>
          <LazyApp
            key="demo-frame"
            autoSeedDemo
            embed
            initialTab={initialTab}
            initialClubSubView={initialClubSubView}
            initialStatsSubView={initialStatsSubView}
          />
        </Suspense>
      </MobileReplicaFrame>
    );
  }

  if (normalized === '/app' || normalized === '/onboarding') {
    return (
      <MobileReplicaFrame mode="app" onNavigate={navigate} onGoBack={goBack}>
        <Suspense fallback={<RouteFallback />}>
          <LazyApp key="app-fresh" embed forceFreshOnboarding />
        </Suspense>
      </MobileReplicaFrame>
    );
  }

  return (
    <Suspense fallback={<RouteFallback />}>
      <LazyLandingPage onNavigate={navigate} />
    </Suspense>
  );
};

export default RootRouter;
