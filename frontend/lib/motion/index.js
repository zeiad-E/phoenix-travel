import { useEffect, useSyncExternalStore } from 'react';

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const REDUCED = '(prefers-reduced-motion: reduce)';
const watchReduced = (onChange) => {
  const query = window.matchMedia(REDUCED);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};

/** True when the visitor asked their device for less motion. */
export const useReducedMotion = () =>
  useSyncExternalStore(watchReduced, () => window.matchMedia(REDUCED).matches, () => false);

/** Adds data-seen to every [data-reveal] inside `ref` the first time it comes on screen. */
export function useReveal(ref) {
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.dataset.seen = '';
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.2, rootMargin: '0px 0px -8% 0px' },
    );
    ref.current.querySelectorAll('[data-reveal]').forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [ref]);
}
