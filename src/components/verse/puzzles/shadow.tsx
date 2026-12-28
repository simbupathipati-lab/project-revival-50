import "./shadow.css";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { GameProps } from "../game";
import { shadowPoints, shadowRoundOver } from "@/lib/verse/rules";
import { shadowByName, shadowScenes, type Shadow } from "@/lib/verse/shadow-scenes";
import { mulberry32, randomSeed, shuffle } from "@/lib/verse/rng";
import { PuzzleHud, usePuzzleClock } from "./shared";

type Question = { kind: "shadow"; name: string } | { kind: "deduce" };
const SLOTS: [number, number][] = [[18, 40], [50, 33], [80, 42], [33, 72], [68, 74]];

function Outline({ shadow, className, style }: { shadow: Shadow; className?: string; style?: CSSProperties }) {
  return <svg viewBox="0 0 160 160" className={className} style={style} aria-hidden="true"><path d={shadow.path} fill={shadow.stroke ? "none" : "currentColor"} stroke="currentColor" strokeWidth={shadow.stroke ? 6 : 2} strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

export function ShadowGame({ difficulty, mode, paused, end, sound, cue }: GameProps) {
  const level = ["Easy", "Medium", "Hard", "Expert"].indexOf(difficulty), sceneCount = [2, 3, 4, 5][level] ?? 2, hintLimit = difficulty === "Expert" ? 1 : 3;
  const [seed] = useState(randomSeed);
  // Each room: which scene, where its shadows hide, and how each silhouette is turned.
  const rooms = useMemo(() => {
    const rng = mulberry32(seed);
    return shuffle(rng, shadowScenes).slice(0, sceneCount).map((scene) => ({ scene, slots: shuffle(rng, SLOTS), turns: scene.objects.map(() => (level >= 2 ? (rng() - 0.5) * (level === 3 ? 140 : 60) : 0)), flips: scene.objects.map(() => level === 3 && rng() < 0.5), order: shuffle(rng, scene.visitors.map((_, i) => i)) }));
  }, [seed, sceneCount, level]);
  const total = rooms.length * 4;
  const [roomIndex, setRoomIndex] = useState(0), [done, setDone] = useState<string[]>([]), [secret, setSecret] = useState(false), [question, setQuestion] = useState<Question | null>(null);
  const [index, setIndex] = useState(0), [score, setScore] = useState(0), [lives, setLives] = useState(3), [streak, setStreak] = useState(0), [hints, setHints] = useState(0), [usedHint, setUsedHint] = useState(false);
  const [answer, setAnswer] = useState<string | null>(null), [selected, setSelected] = useState(0), [correct, setCorrect] = useState(0), [note, setNote] = useState("Sweep your light across the room. Three shadows are hiding — and one secret.");
  const seconds = usePuzzleClock(paused), ended = useRef(false), stage = useRef<HTMLDivElement>(null);
  const room = rooms[Math.min(roomIndex, rooms.length - 1)]!, scene = room.scene;
  const subject = question?.kind === "shadow" ? shadowByName(question.name) : undefined;
  const options = question?.kind === "deduce" ? room.order.map((i) => scene.visitors[i]?.name ?? "") : subject?.options ?? [];
  const right = question?.kind === "deduce" ? scene.visitors[scene.answer]?.name ?? "" : subject?.name ?? "";
  const allFound = scene.objects.every((o) => done.includes(o));
  const aim = (x: number, y: number) => { stage.current?.style.setProperty("--lx", `${x}%`); stage.current?.style.setProperty("--ly", `${y}%`); };

  const choose = (name: string) => {
    if (paused || answer || ended.current || !question) return;
    const ok = name === right, nextStreak = ok ? streak + 1 : 0;
    setAnswer(name); setStreak(nextStreak); setScore((s) => Math.max(0, s + shadowPoints(ok, nextStreak, usedHint)));
    if (ok) { setCorrect((n) => n + 1); sound(750); cue("correct"); } else { setLives((l) => Math.max(0, l - 1)); sound(100); cue("wrong"); }
  };
  const next = () => {
    if (paused || !answer || ended.current || !question) return;
    if (shadowRoundOver(mode, index, total, lives)) { ended.current = true; end({ score, won: index === total - 1 && (mode !== "Survival" || lives > 0), perfect: correct === total && hints === 0, metric: correct }); return; }
    setIndex((i) => i + 1); setAnswer(null); setUsedHint(false); setSelected(0);
    cue("level");
    if (question.kind === "shadow") { setDone((d) => [...d, question.name]); setNote(done.length >= 2 ? "All three shadows named. Now connect them." : "Back to the dark. Keep searching."); }
    else { setRoomIndex((r) => r + 1); setDone([]); setSecret(false); setNote("A new room. Sweep your light across it."); }
    setQuestion(null);
  };
  const hint = () => { if (paused || answer || usedHint || hints >= hintLimit || !question) return; setHints((h) => h + 1); setUsedHint(true); sound(300); };
  const findSecret = () => { if (paused || secret) return; setSecret(true); setScore((s) => s + 50); sound(900); cue("bonus"); setNote(`Secret evidence: a ${scene.secret.toLowerCase()} — +50. Remember who carries one.`); };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (paused || !question) return;
      if (e.code === "KeyW" || e.code === "ArrowUp") { e.preventDefault(); setSelected((n) => (n + options.length - 1) % options.length); }
      if (e.code === "KeyS" || e.code === "ArrowDown") { e.preventDefault(); setSelected((n) => (n + 1) % options.length); }
      if (e.code === "KeyH") { e.preventDefault(); hint(); }
      if (e.code === "Enter") { e.preventDefault(); if (answer) next(); else choose(options[selected] ?? ""); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  // A used hint removes wrong answers, as before: every other wrong option is ruled out.
  const ruledOut = (i: number) => usedHint && options[i] !== right && i % 2 === (options.indexOf(right) % 2 === 0 ? 1 : 0);
  const turn = question?.kind === "shadow" ? room.turns[scene.objects.indexOf(question.name)] ?? 0 : 0, flip = question?.kind === "shadow" ? room.flips[scene.objects.indexOf(question.name)] ?? false : false;

  return (
    <div className="puzzle-wrap">
      <PuzzleHud items={[["SCORE", score], ["LIVES", "♥".repeat(Math.max(0, lives))], ["QUESTION", `${Math.min(index + 1, total)} / ${total}`], ["STREAK", streak], ["TIME", `${seconds}s`]]} />
      <div className="shadow-room" style={{ "--hue": scene.hue } as CSSProperties}>
        <span className="section-kicker">OBSERVATION LAB / {difficulty.toUpperCase()} · ROOM {roomIndex + 1} OF {rooms.length}</span>
        <h2>{question ? (question.kind === "deduce" ? "Who cast these shadows?" : "What hides in the shadow?") : scene.title}</h2>
        <p>{question ? (question.kind === "deduce" ? "Three shadows, one visitor. Compare the notes — one of them only seems to fit." : "Study the silhouette. Look beyond the obvious.") : `Search ${scene.place}. Move your light, then select each shadow you uncover.`}</p>

        {!question && (
          <div key={roomIndex} className={`shadow-scene level-${level}`} ref={stage} onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); aim(((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100); }} onPointerDown={(e) => { const r = e.currentTarget.getBoundingClientRect(); aim(((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100); }}>
            <svg className="scene-set" viewBox="0 0 160 90" preserveAspectRatio="none" aria-hidden="true">
              <rect width="160" height="62" fill="hsl(var(--hue) 22% 22%)" /><rect y="62" width="160" height="28" fill="hsl(var(--hue) 18% 13%)" />
              <path d="M0 62h160" stroke="hsl(var(--hue) 20% 32%)" strokeWidth=".6" />
              <rect x="64" y="8" width="32" height="34" fill="hsl(var(--hue) 45% 34%)" stroke="hsl(var(--hue) 15% 12%)" strokeWidth="1.4" /><path d="M80 8v34M64 25h32" stroke="hsl(var(--hue) 15% 12%)" strokeWidth="1" />
              <circle cx="88" cy="16" r="4" fill="#f4f1dc" opacity=".8" />
              <rect x="6" y="20" width="26" height="42" fill="hsl(var(--hue) 18% 15%)" /><path d="M6 34h26M6 48h26" stroke="hsl(var(--hue) 20% 26%)" strokeWidth=".8" />
              <rect x="122" y="40" width="30" height="4" fill="hsl(var(--hue) 18% 15%)" /><rect x="125" y="44" width="3" height="20" fill="hsl(var(--hue) 18% 15%)" /><rect x="146" y="44" width="3" height="20" fill="hsl(var(--hue) 18% 15%)" />
              <path d="M40 0v10" stroke="#111" strokeWidth=".6" /><path className="swing" d="M36 10h8l3 6h-14z" fill="#16181f" />
            </svg>
            {scene.objects.map((name, i) => { const s = shadowByName(name), p = room.slots[i] ?? [50, 50], named = done.includes(name); return s && <button key={name} className={`cast ${named ? "named" : ""}`} style={{ left: `${p[0]}%`, top: `${p[1]}%`, "--turn": `${room.turns[i] ?? 0}deg` } as CSSProperties} disabled={paused || named} onFocus={() => aim(p[0], p[1])} onClick={() => { setQuestion({ kind: "shadow", name }); setSelected(0); sound(520); }} aria-label={named ? `${name} shadow, identified` : `Unidentified shadow ${i + 1}`}><Outline shadow={s} /></button>; })}
            {(() => { const s = shadowByName(scene.secret), p = room.slots[3] ?? [30, 70]; return s && !secret && <button className="cast secret" style={{ left: `${p[0]}%`, top: `${p[1]}%` }} disabled={paused} onFocus={() => aim(p[0], p[1])} onClick={findSecret} aria-label="Faint secret shadow"><Outline shadow={s} /></button>; })()}
            <div className="darkness" /><div className="dust" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, top: `${(i * 53) % 100}%`, animationDelay: `${-i * 0.9}s` }} />)}</div>
            {scene.objects.map((name, i) => { const p = room.slots[i] ?? [50, 50]; return done.includes(name) && <span key={name} className="found-tag" style={{ left: `${p[0]}%`, top: `${p[1]}%` }}>✓ {name}</span>; })}
            <span className="scene-progress">{done.length}/3 shadows named{secret ? " · secret found" : ""}</span>
          </div>
        )}
        {!question && <><p className="puzzle-message" role="status">{note}</p>{allFound && <div className="puzzle-actions"><button className="button" disabled={paused} onClick={() => { setQuestion({ kind: "deduce" }); setSelected(0); }}>Connect the shadows →</button></div>}</>}

        {question?.kind === "shadow" && subject && <div className="silhouette reveal"><Outline shadow={subject} style={{ transform: `rotate(${turn}deg) scaleX(${flip ? -1 : 1})` }} className={level === 3 && !answer ? "sweep" : ""} /><span>SHADOW {String(index + 1).padStart(2, "0")}</span></div>}
        {question?.kind === "deduce" && <div className="deduction reveal">
          <div className="deduction-shadows">{scene.objects.map((o) => { const s = shadowByName(o); return s && <figure key={o}><Outline shadow={s} /><figcaption>{o}</figcaption></figure>; })}{secret && (() => { const s = shadowByName(scene.secret); return s && <figure className="bonus"><Outline shadow={s} /><figcaption>{scene.secret} ✧</figcaption></figure>; })()}</div>
          <ul className="case-notes">{room.order.map((i) => { const v = scene.visitors[i]; return v && <li key={v.name}><strong>{v.name}</strong> was seen with: {v.items.slice(0, 3).map((x) => x.toLowerCase()).join(", ")}{v.items[3] && secret ? `, ${v.items[3].toLowerCase()}` : ""}.</li>; })}</ul>
        </div>}
        {question && <>
          <div className="shadow-options">{options.map((o, i) => <button key={o} className={`${selected === i ? "focused" : ""} ${answer ? (o === right ? "correct" : o === answer ? "incorrect" : "") : ""}`} onClick={() => choose(o)} disabled={paused || !!answer || ruledOut(i)}><span>{String.fromCharCode(65 + i)}</span>{o}{answer && o === right && " ✓"}</button>)}</div>
          {answer ? <div className="shadow-feedback" role="status"><h3>{answer === right ? (question.kind === "deduce" ? "Case connected. Well reasoned!" : "Sharp eyes. Well spotted!") : question.kind === "deduce" ? "Not quite. One visitor only seemed to fit." : "Not quite. Look at the outline."}</h3><p>{question.kind === "deduce" ? scene.explanation : subject?.explanation}</p><button className="button" onClick={next} disabled={paused}>{shadowRoundOver(mode, index, total, lives) ? "See results" : question.kind === "deduce" ? "Next room" : "Back to the room"} →</button></div>
            : <div className="puzzle-actions"><button className="button secondary small" onClick={hint} disabled={paused || usedHint || hints >= hintLimit}>✧ Use hint ({hintLimit - hints} left)</button>{usedHint && <p className="hint-text">{question.kind === "deduce" ? "Look for the visitor who carries all three — two matches are not enough." : `Look for: ${((subject?.explanation.split(" identify ")[0] ?? "").split(" form ")[0] ?? "").split(" make ")[0]}`}</p>}</div>}
        </>}
      </div>
    </div>
  );
}
