import {useEffect, useRef} from 'react';
import type {Universe, Tier} from './scene';

/** Picks how heavy the 3D scene may be on this device. */
function deviceTier(): Tier {
  const nav = navigator as Navigator & {deviceMemory?: number};
  const small = Math.min(window.innerWidth, window.innerHeight) < 700 || window.matchMedia('(pointer:coarse)').matches;
  const weak = (nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 4;
  return small ? 'low' : weak ? 'mid' : 'high';
}
function supportsWebGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') ?? c.getContext('webgl')); } catch { return false; }
}

/**
 * Fixed 3D backdrop behind the whole interface. The scene (and three.js) loads after the page is interactive;
 * until then, and on devices without WebGL, the CSS backdrop in universe.css is what shows.
 */
export function UniverseBackground({animate, theme, path, quiet}: {animate: boolean; theme: string; path: string; quiet: boolean}) {
  const canvas = useRef<HTMLCanvasElement>(null), universe = useRef<Universe | null>(null);
  const latest = useRef({animate, theme, path, quiet}); latest.current = {animate, theme, path, quiet};
  useEffect(() => {
    const root = document.documentElement, node = canvas.current;
    if (!node || !supportsWebGL()) { root.dataset['fx'] = 'off'; return; }
    let cancelled = false;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const wantsMotion = () => latest.current.animate && !reduced.matches;
    const onReduced = () => universe.current?.setMotion(wantsMotion());
    const start = () => {
      void import('./scene').then(m => {
        if (cancelled) return;
        try {
          const u = m.createUniverse(node, {tier: deviceTier(), motion: wantsMotion(), theme: latest.current.theme, onLost: () => { root.dataset['fx'] = 'off'; }});
          u.setRoute(latest.current.path); u.setQuiet(latest.current.quiet);
          universe.current = u; root.dataset['fx'] = 'on';
        } catch { root.dataset['fx'] = 'off'; }
      }).catch(() => { root.dataset['fx'] = 'off'; });
    };
    const idle = window.setTimeout(start, 120);
    reduced.addEventListener('change', onReduced);
    return () => { cancelled = true; window.clearTimeout(idle); reduced.removeEventListener('change', onReduced); universe.current?.dispose(); universe.current = null; delete root.dataset['fx']; };
  }, []);
  useEffect(() => { universe.current?.setMotion(animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches); }, [animate]);
  useEffect(() => { universe.current?.setTheme(theme); }, [theme]);
  useEffect(() => { universe.current?.setRoute(path); }, [path]);
  useEffect(() => { universe.current?.setQuiet(quiet); }, [quiet]);
  return <div className="verse-bg" aria-hidden="true"><canvas ref={canvas}/></div>;
}
