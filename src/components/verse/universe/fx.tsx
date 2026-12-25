import {useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject} from 'react';
import {ChevronsUpDown, Fingerprint, Hourglass, FlaskConical, Eye, Crosshair} from 'lucide-react';
import type {GameId} from '@/lib/verse/data';

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function GameIcon({id, size = 18}: {id: GameId; size?: number}) {
  const Icon = id === 'gravity' ? ChevronsUpDown : id === 'detective' ? Fingerprint : id === 'time' ? Hourglass : id === 'color' ? FlaskConical : id === 'shadow' ? Eye : Crosshair;
  return <Icon size={size} aria-hidden="true"/>;
}

/** 3D tilt for [data-tilt] cards and a magnetic pull for [data-magnetic] buttons, from one pointer listener. */
export function usePointerFx(root: RefObject<HTMLElement | null>, enabled: boolean) {
  useEffect(() => {
    const el = root.current;
    if (!el || !enabled || reducedMotion() || !window.matchMedia('(hover:hover) and (pointer:fine)').matches) return;
    let active: HTMLElement | null = null, raf = 0, event: PointerEvent | null = null;
    const reset = (t: HTMLElement) => { for (const p of ['--rx', '--ry', '--mx', '--my', '--tx', '--ty']) t.style.removeProperty(p); };
    const apply = () => {
      raf = 0; if (!event) return;
      const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-tilt],[data-magnetic]') : null;
      if (active && active !== target) reset(active);
      active = target; if (!target) return;
      const r = target.getBoundingClientRect(), px = (event.clientX - r.left) / r.width - 0.5, py = (event.clientY - r.top) / r.height - 0.5;
      if (target.dataset['tilt'] !== undefined) {
        target.style.setProperty('--rx', `${(-py * 7).toFixed(2)}deg`); target.style.setProperty('--ry', `${(px * 9).toFixed(2)}deg`);
        target.style.setProperty('--mx', `${((px + 0.5) * 100).toFixed(1)}%`); target.style.setProperty('--my', `${((py + 0.5) * 100).toFixed(1)}%`);
      } else { target.style.setProperty('--tx', `${(px * 14).toFixed(1)}px`); target.style.setProperty('--ty', `${(py * 10).toFixed(1)}px`); }
    };
    const move = (e: PointerEvent) => { event = e; if (!raf) raf = requestAnimationFrame(apply); };
    const leave = () => { if (active) reset(active); active = null; };
    el.addEventListener('pointermove', move, {passive: true}); el.addEventListener('pointerleave', leave);
    return () => { cancelAnimationFrame(raf); leave(); el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); };
  }, [root, enabled]);
}

/** Reveals content as it scrolls into view. Content already on screen is never hidden. */
export function Reveal({children, className = '', delay = 0}: {children: ReactNode; className?: string; delay?: number}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !('IntersectionObserver' in window) || reducedMotion() || el.closest('.no-motion')) return;
    if (el.getBoundingClientRect().top < window.innerHeight * 0.92) return;
    el.classList.add('reveal-wait');
    const io = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) { el.classList.remove('reveal-wait'); el.classList.add('reveal-in'); io.disconnect(); } }, {rootMargin: '0px 0px -6% 0px'});
    io.observe(el);
    return () => { io.disconnect(); el.classList.remove('reveal-wait'); };
  }, []);
  return <div ref={ref} className={`reveal ${className}`} style={{'--reveal-delay': `${delay}ms`} as CSSProperties}>{children}</div>;
}

/** Counts a statistic up to its real value once. */
export function CountUp({value, prefix = '', suffix = ''}: {value: number; prefix?: string; suffix?: string}) {
  const [shown, setShown] = useState(value), ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (reducedMotion() || ref.current?.closest('.no-motion') || value <= 0) { setShown(value); return; }
    let raf = 0; const start = performance.now(), duration = 900;
    const tick = (now: number) => { const t = Math.min(1, (now - start) / duration); setShown(Math.round(value * (1 - Math.pow(1 - t, 3)))); if (t < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <span ref={ref}>{prefix}{shown.toLocaleString()}{suffix}</span>;
}

/** Live countdown to the daily reset at midnight UTC. */
export function ResetCountdown() {
  const [left, setLeft] = useState<string | null>(null);
  useEffect(() => {
    const tick = () => { const now = new Date(), next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1), s = Math.max(0, Math.floor((next - now.getTime()) / 1000)), two = (n: number) => String(n).padStart(2, '0'); setLeft(`${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`); };
    tick(); const id = window.setInterval(tick, 1000); return () => window.clearInterval(id);
  }, []);
  return left ? <>Resets in <b>{left}</b> · midnight UTC</> : <>Resets at midnight UTC</>;
}

/** Interface sounds and the optional ambient soundscape. Silent unless the player switched sound on. */
export function useInterfaceSound(sound: boolean, ambient: boolean, volume: number) {
  useEffect(() => {
    if (!sound || !volume) return;
    let ctx: AudioContext | null = null, lastTarget: Element | null = null, lastAt = 0, stopAmbient: (() => void) | null = null;
    const level = volume / 100;
    const tone = (freq: number, length: number, gain: number, type: OscillatorType) => {
      if (!ctx) return;
      const osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = type; osc.frequency.setValueAtTime(freq, ctx.currentTime); osc.frequency.exponentialRampToValueAtTime(freq * 1.25, ctx.currentTime + length);
      g.gain.setValueAtTime(gain * level, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + length);
      osc.connect(g); g.connect(ctx.destination); osc.start(); osc.stop(ctx.currentTime + length + 0.02);
    };
    const startAmbient = () => {
      if (!ctx || stopAmbient || !ambient) return;
      const out = ctx.createGain(), filter = ctx.createBiquadFilter(), lfo = ctx.createOscillator(), depth = ctx.createGain();
      out.gain.setValueAtTime(0.0001, ctx.currentTime); out.gain.exponentialRampToValueAtTime(0.05 * level, ctx.currentTime + 3);
      filter.type = 'lowpass'; filter.frequency.value = 380; lfo.frequency.value = 0.07; depth.gain.value = 160;
      lfo.connect(depth); depth.connect(filter.frequency); filter.connect(out); out.connect(ctx.destination);
      const voices = [55, 82.4, 110.4, 164.8].map((f, i) => { const o = ctx!.createOscillator(); o.type = i % 2 ? 'sine' : 'triangle'; o.frequency.value = f; o.detune.value = i * 4 - 6; o.connect(filter); o.start(); return o; });
      lfo.start();
      stopAmbient = () => { try { voices.forEach(o => o.stop()); lfo.stop(); out.disconnect(); } catch { /* already stopped */ } };
    };
    const inGame = (t: Element) => !!t.closest('.game-stage');
    const down = (e: Event) => {
      try {
        ctx ??= new AudioContext(); if (ctx.state === 'suspended') void ctx.resume();
        startAmbient();
        const t = e.target instanceof Element ? e.target.closest('a,button,[role="tab"],select,input[type="checkbox"]') : null;
        if (t && !inGame(t)) tone(660, 0.09, 0.05, 'triangle');
      } catch { /* audio unavailable */ }
    };
    const over = (e: Event) => {
      if (!ctx || ctx.state !== 'running') return;
      const t = e.target instanceof Element ? e.target.closest('a,button') : null, now = performance.now();
      if (!t || t === lastTarget || now - lastAt < 80 || inGame(t)) { if (!t) lastTarget = null; return; }
      lastTarget = t; lastAt = now; tone(1240, 0.035, 0.014, 'sine');
    };
    document.addEventListener('pointerdown', down); document.addEventListener('pointerover', over, {passive: true});
    return () => { document.removeEventListener('pointerdown', down); document.removeEventListener('pointerover', over); stopAmbient?.(); void ctx?.close(); };
  }, [sound, ambient, volume]);
}
