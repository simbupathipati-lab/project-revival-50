import { useEffect, useMemo, useRef, useState } from "react";
import type { GameProps } from "../game";
import { useVerse } from "../store";
import { pour, sorted, colorScore } from "@/lib/verse/rules";
import { generateColorPuzzle, layoutKey, solveTubes, type Tubes } from "@/lib/verse/color-gen";
import { randomSeed } from "@/lib/verse/rng";
import { localDate } from "@/lib/verse/data";
import { PuzzleHud, usePuzzleClock } from "./shared";

const palette = ["#fa648a", "#5997ff", "#f6ce62", "#63d6b2", "#ad83f5", "#ff9c63", "#5fe2ec", "#ef8dde"];
const names = ["red", "blue", "yellow", "green", "purple", "orange", "cyan", "pink"];
const UNIT = 40, BASE = 184, RECENT = "verse-color-recent";
type Run = { color: number; units: number };
type Pour = { from: number; to: number; color: number; count: number; before: Tubes; dx: number; dy: number; side: number; start: number };
const ease = (k: number) => { const c = Math.max(0, Math.min(1, k)); return c * c * (3 - 2 * c); };

function toRuns(tube: readonly number[]): Run[] {
  const runs: Run[] = [];
  for (const c of tube) { const last = runs[runs.length - 1]; if (last && last.color === c) last.units++; else runs.push({ color: c, units: 1 }); }
  return runs;
}

/** A glass tube: liquid layers stay level when the glass tilts, with a moving surface on top. */
function Glass({ runs, tilt, pouring, id }: { runs: Run[]; tilt: number; pouring: boolean; id: string }) {
  const total = runs.reduce((n, r) => n + r.units, 0), surface = BASE - total * UNIT, top = runs[runs.length - 1];
  let level = BASE;
  return (
    <svg className="tube-glass" viewBox="0 0 60 196" aria-hidden="true">
      <defs>
        <clipPath id={`clip-${id}`}><path d="M7 6V162A23 23 0 0 0 53 162V6Z" /></clipPath>
        <linearGradient id={`sheen-${id}`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity=".28" /><stop offset=".35" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".22" />
        </linearGradient>
      </defs>
      <path d="M7 6V162A23 23 0 0 0 53 162V6Z" fill="#b4d3ff10" />
      <g clipPath={`url(#clip-${id})`}>
        <g transform={`rotate(${-tilt} 30 ${surface})`}>
          {runs.map((r, i) => { const h = r.units * UNIT; level -= h; return <rect key={i} x={-120} y={level} width={300} height={h + (i === 0 ? 60 : 0.6)} fill={palette[r.color]} />; })}
          {top && total > 0.02 && (
            <g transform={`translate(0 ${surface})`}>
              <path className={`tube-wave ${pouring ? "pouring" : ""}`} d="M-120 0q15-3.2 30 0t30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0V7H-120Z" fill={palette[top.color]} />
              <path className={`tube-wave slow ${pouring ? "pouring" : ""}`} d="M-120 0q15-2.4 30 0t30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0 30 0V3H-120Z" fill="#ffffff55" />
            </g>
          )}
        </g>
        <rect x="0" y="0" width="60" height="196" fill={`url(#sheen-${id})`} />
      </g>
      <path d="M7 6V162A23 23 0 0 0 53 162V6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" opacity=".75" />
      <ellipse cx="30" cy="6" rx="24.5" ry="4" fill="none" stroke="currentColor" strokeWidth="2.2" opacity=".9" />
      <path d="M13 16V150" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" opacity=".28" />
      <path d="M47 30V70" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" opacity=".16" />
    </svg>
  );
}

function recentLayouts(): string[] {
  try { const raw: unknown = JSON.parse(window.localStorage.getItem(RECENT) ?? "[]"); return Array.isArray(raw) ? raw.filter((v): v is string => typeof v === "string") : []; } catch { return []; }
}

export function ColorGame({ difficulty, mode, paused, end, sound, cue }: GameProps) {
  const n = difficulty === "Easy" ? 3 : difficulty === "Medium" ? 5 : difficulty === "Hard" ? 6 : 8;
  const { state, player } = useVerse();
  // Each earlier win makes the next lab a little harder to untangle.
  const [stage] = useState(() => Math.min(6, state.results.filter((r) => r.game === "color" && r.won && r.player === (player?.id ?? "guest")).length));
  const [puzzle] = useState(() => {
    const recent = mode === "Daily" ? [] : recentLayouts();
    const made = generateColorPuzzle(n, mode === "Daily" ? Number(localDate().replaceAll("-", "")) : randomSeed(), recent, stage);
    try { window.localStorage.setItem(RECENT, JSON.stringify([layoutKey(made.tubes), ...recent].slice(0, 20))); } catch { /* storage unavailable */ }
    return made;
  });
  const [tubes, setTubes] = useState<Tubes>(puzzle.tubes), [selected, setSelected] = useState<number | null>(null), [history, setHistory] = useState<Tubes[]>([]);
  const [moves, setMoves] = useState(0), [undos, setUndos] = useState(0), [message, setMessage] = useState("Select a tube, then select where to pour."), [feedback, setFeedback] = useState<"correct" | "wrong" | null>(null), [hint, setHint] = useState<[number, number] | null>(null);
  const [resetClock, setResetClock] = useState(0), [anim, setAnim] = useState<Pour | null>(null), [now, setNow] = useState(0);
  const seconds = usePuzzleClock(paused, resetClock), finished = useRef(false), target = puzzle.target, timeLimit = n * 60;
  const refs = useRef<(HTMLButtonElement | null)[]>([]), room = useRef<HTMLDivElement>(null), lastCountdown = useRef(-1);

  useEffect(() => {
    if (mode !== "Timed") { lastCountdown.current = -1; return; }
    const remaining = timeLimit - seconds;
    if (remaining > 0 && remaining <= 5 && remaining !== lastCountdown.current) {
      lastCountdown.current = remaining;
      cue("countdown");
    }
  }, [cue, mode, seconds, timeLimit]);

  const timing = useMemo(() => { const move = 300, tilt = 200, flow = 240 * (anim?.count ?? 1) + 120; return { move, tilt, flow, total: move + tilt + flow + tilt + move }; }, [anim?.count]);
  useEffect(() => {
    if (!anim) return;
    let frame = 0;
    const tick = () => { const t = performance.now(); if (t - anim.start >= timing.total) { setAnim(null); return; } setNow(t); frame = requestAnimationFrame(tick); };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [anim, timing.total]);

  useEffect(() => {
    if (finished.current || anim) return;
    if (sorted(tubes)) { finished.current = true; end({ score: colorScore(undos, moves, target, mode === "Daily"), won: true, perfect: undos === 0, metric: 1 }); }
    else if ((mode === "Challenge" && moves >= target) || (mode === "Timed" && seconds >= timeLimit)) { finished.current = true; end({ score: 0, won: false, perfect: false, metric: 0 }); }
  }, [tubes, moves, undos, mode, seconds, target, timeLimit, end, anim]);

  const undo = () => { if (paused || anim) return; const prior = history[history.length - 1]; if (prior) { setTubes(prior); setHistory((h) => h.slice(0, -1)); setUndos((u) => u + 1); setMoves((m) => Math.max(0, m - 1)); setSelected(null); setMessage("Last pour undone."); setHint(null); } };
  const restart = () => { if (paused || anim) return; setTubes(puzzle.tubes.map((t) => [...t])); setMoves(0); setUndos(0); setHistory([]); setSelected(null); setHint(null); setResetClock((k) => k + 1); setMessage("Puzzle reset."); };
  const select = (i: number) => {
    if (paused || finished.current || anim) return;
    if (selected === null) { if (!tubes[i]?.length) { setMessage("Choose a tube containing color first."); return; } setSelected(i); setMessage("Now choose a matching or empty destination."); return; }
    if (selected === i) { setSelected(null); return; }
    const next = pour(tubes, selected, i);
    if (!next) { setMessage("That pour is not allowed. Match the top color and leave enough space."); setFeedback("wrong"); setSelected(i); sound(140); cue("wrong"); return; }
    const a = refs.current[selected]?.getBoundingClientRect(), b = refs.current[i]?.getBoundingClientRect(), src = tubes[selected] ?? [];
    const count = src.length - (next[selected]?.length ?? 0), side = a && b && a.left > b.left ? -1 : 1;
    if (a && b) setAnim({ from: selected, to: i, color: src[src.length - 1] ?? 0, count, before: tubes.map((t) => [...t]), dx: b.left - a.left - side * a.width * 0.42, dy: b.top - a.top - a.height * 0.3, side, start: performance.now() });
    setNow(performance.now());
    setHistory((h) => [...h, tubes.map((t) => [...t])]); setTubes(next); setMoves((m) => m + 1); setSelected(null); setHint(null); setMessage("Nice pour. Keep sorting!"); setFeedback("correct"); sound(620); cue("correct");
  };
  const showHint = () => {
    if (paused || anim) return;
    const step = solveTubes(tubes, 30000)?.[0];
    if (step) { setHint(step); setMessage(`Try pouring tube ${step[0] + 1} into tube ${step[1] + 1}.`); }
    else setMessage("No route to a solution from here. Undo a move or reset the puzzle.");
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.code === "KeyU") { e.preventDefault(); undo(); }
      if (e.code === "KeyR") { e.preventDefault(); restart(); }
      if (e.code === "Enter" && selected !== null) { const j = tubes.findIndex((_, i) => pour(tubes, selected, i) !== null); if (j >= 0) select(j); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  // Where the pour is in its sequence: carry over, tilt, flow, straighten, carry back.
  const e = anim ? now - anim.start : 0;
  const carried = anim ? ease(e / timing.move) * (1 - ease((e - timing.total + timing.move) / timing.move)) : 0;
  const tilted = anim ? ease((e - timing.move) / timing.tilt) * (1 - ease((e - timing.move - timing.tilt - timing.flow) / timing.tilt)) : 0;
  const flowed = anim ? Math.max(0, Math.min(1, (e - timing.move - timing.tilt) / timing.flow)) : 0;
  const flowing = !!anim && flowed > 0 && flowed < 1;
  const shown = (i: number): Run[] => {
    if (!anim || (i !== anim.from && i !== anim.to)) return toRuns(tubes[i] ?? []);
    const runs = toRuns(anim.before[i] ?? []);
    if (i === anim.from) { const top = runs[runs.length - 1]; if (top) top.units -= anim.count * flowed; }
    else if (flowed > 0) { const top = runs[runs.length - 1]; if (top && top.color === anim.color) top.units += anim.count * flowed; else runs.push({ color: anim.color, units: anim.count * flowed }); }
    return runs.filter((r) => r.units > 0.001);
  };
  let stream: { left: number; top: number; height: number } | null = null;
  if (anim && flowing) {
    const b = refs.current[anim.to]?.querySelector("svg")?.getBoundingClientRect(), box = room.current?.getBoundingClientRect();
    if (b && box) {
      const level = shown(anim.to).reduce((k, r) => k + r.units, 0), top = b.top - box.top - b.height * 0.1;
      stream = { left: b.left - box.left + b.width / 2 - 4, top, height: b.top - box.top + (b.height * (BASE - level * UNIT)) / 196 - top + 3 };
    }
  }

  return (
    <div className="puzzle-wrap">
      <PuzzleHud items={[["SCORE", 0], ["MOVES", mode === "Challenge" ? `${moves}/${target}` : moves], ["TIME", mode === "Timed" ? `${Math.max(0, timeLimit - seconds)}s` : `${seconds}s`], ["MODE", mode]]} />
      <div className="color-room">
        <span className="section-kicker">COLOR LAB / {difficulty.toUpperCase()} · LEVEL {stage + 1}</span>
        <h2>A place for every color.</h2>
        <p>Pour matching top groups. Fill each tube with one color. Solvable in {puzzle.solution.length} pours — your target is {target}.</p>
        <div className="tubes" ref={room}>
          {tubes.map((tube, i) => {
            const moving = anim?.from === i;
            const style = moving && anim ? { transform: `translate(${anim.dx * carried}px, ${anim.dy * carried}px) rotate(${anim.side * 68 * tilted}deg)`, transition: "none", zIndex: 3 } : undefined;
            return (
              <button ref={(el) => { refs.current[i] = el; }} className={`tube-button ${selected === i ? "selected" : ""} ${hint?.includes(i) ? "hinted" : ""} ${tube.length === 4 && tube.every((c) => c === tube[0]) && !anim ? "complete" : ""}`} aria-label={`Tube ${i + 1}: ${tube.length ? tube.map((c) => names[c]).join(", ") : "empty"}`} key={i} onClick={() => select(i)} disabled={paused} style={style}>
                <Glass runs={shown(i)} tilt={moving && anim ? anim.side * 68 * tilted : 0} pouring={!!anim && (anim.from === i || anim.to === i) && flowing} id={`t${i}`} />
                <strong>{i + 1}</strong>
              </button>
            );
          })}
          {stream && anim && <span className="pour-stream" style={{ left: stream.left, top: stream.top, height: Math.max(0, stream.height), background: palette[anim.color] }} />}
        </div>
        <p className={`puzzle-message ${feedback ? `is-${feedback}` : ""}`} onAnimationEnd={() => setFeedback(null)} role="status">{message}</p>
        <div className="puzzle-actions">
          <button className="button secondary small" onClick={undo} disabled={paused || !!anim || !history.length}>↶ Undo</button>
          <button className="button secondary small" onClick={showHint} disabled={paused || !!anim}>✧ Hint</button>
          <button className="button secondary small" onClick={restart} disabled={paused || !!anim}>↻ Reset puzzle</button>
        </div>
      </div>
    </div>
  );
}
