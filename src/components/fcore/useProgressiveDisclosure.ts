import { useEffect } from 'react';

const STORAGE_PREFIX = 'larch_fc_pd_seen_v1:';

export function useProgressiveDisclosure(routeKey: string, selector = '[data-fc-reveal]'): void {
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const targets = Array.from(document.querySelectorAll<HTMLElement>(selector));
    if (targets.length === 0) return;

    const reducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const storageKey = `${STORAGE_PREFIX}${routeKey}`;
    const seen = new Set<string>();
    try {
      const raw = window.sessionStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            if (typeof item === 'string') seen.add(item);
          }
        }
      }
    } catch {
      // Ignore storage access restrictions
    }

    const persist = () => {
      try {
        window.sessionStorage.setItem(storageKey, JSON.stringify(Array.from(seen)));
      } catch {
        // Ignore storage quota errors
      }
    };

    const settle = (el: HTMLElement, key: string) => {
      el.setAttribute('data-fc-pd', 'settled');
      el.style.removeProperty('--fc-pd-delay');
      if (!seen.has(key)) {
        seen.add(key);
        persist();
      }
    };

    if (reducedMotion || typeof IntersectionObserver === 'undefined') {
      targets.forEach((el, idx) => settle(el, `pd-${idx}`));
      return;
    }

    document.documentElement.classList.add('fc-pd-ready');
    const thresholdY = (window.innerHeight || 900) * 0.94;
    const pending: Array<{ el: HTMLElement; key: string }> = [];

    targets.forEach((el, idx) => {
      const key = `pd-${idx}`;
      el.setAttribute('data-fc-pd-key', key);
      const rect = el.getBoundingClientRect();
      if (seen.has(key) || rect.top < thresholdY) {
        settle(el, key);
      } else {
        el.style.setProperty('--fc-pd-delay', `${(idx % 4) * 55}ms`);
        el.setAttribute('data-fc-pd', 'pending');
        pending.push({ el, key });
      }
    });

    if (pending.length === 0) return;

    const reveal = (el: HTMLElement, key: string) => {
      if (el.getAttribute('data-fc-pd') !== 'pending') return;
      el.setAttribute('data-fc-pd', 'revealed');
      seen.add(key);
      persist();
      window.setTimeout(() => {
        el.setAttribute('data-fc-pd', 'settled');
        el.style.removeProperty('--fc-pd-delay');
      }, 860);
    };

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const node = entry.target as HTMLElement;
          const nodeKey = node.getAttribute('data-fc-pd-key') ?? '';
          if (entry.isIntersecting) {
            reveal(node, nodeKey);
            io.unobserve(node);
          } else if (entry.boundingClientRect.bottom < 0) {
            settle(node, nodeKey);
            io.unobserve(node);
          }
        }
      },
      { threshold: 0.06, rootMargin: '0px 0px -36px 0px' },
    );

    pending.forEach((item) => io.observe(item.el));

    return () => {
      io.disconnect();
    };
  }, [routeKey, selector]);
}
