import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { MobileReplicaFrame } from './components/common/MobileReplicaFrame';

interface AppRouteProps {
  autoSeedDemo?: boolean;
  embed?: boolean;
  initialTab?: 'you' | 'plan' | 'log' | 'stats' | 'club';
  initialClubSubView?: 'feed' | 'profiles' | 'board';
  initialStatsSubView?: 'overview' | 'muscles' | 'lifts' | 'vault';
}

const LazyLandingPage = lazy(() =>
  import('./components/landing/LandingPage').then((m) => ({ default: m.LandingPage })),
);

const LazyApp = lazy(
  () => import('./App') as Promise<{ default: React.ComponentType<AppRouteProps> }>,
);

interface LocationState {
  pathname: string;
  search: string;
}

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

  useEffect(() => {
    if (isNative || typeof window === 'undefined') return;
    const handlePopState = () => {
      setLocation(readLocation());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [isNative]);

  const navigate = useCallback((nextPath: string) => {
    if (typeof window === 'undefined') return;
    const targetUrl = new URL(nextPath, window.location.origin);
    window.history.pushState({}, '', `${targetUrl.pathname}${targetUrl.search}${targetUrl.hash}`);
    setLocation({
      pathname: targetUrl.pathname,
      search: targetUrl.search,
    });
    if (!targetUrl.hash) {
      window.scrollTo(0, 0);
    }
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
    rawClubView === 'feed' || rawClubView === 'profiles' || rawClubView === 'board'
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

  if (normalized === '/demo') {
    if (isEmbed) {
      return (
        <Suspense fallback={<RouteFallback />}>
          <LazyApp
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
      <MobileReplicaFrame mode="demo" onNavigate={navigate}>
        <Suspense fallback={<RouteFallback />}>
          <LazyApp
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
      <MobileReplicaFrame mode="app" onNavigate={navigate}>
        <Suspense fallback={<RouteFallback />}>
          <LazyApp embed />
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
