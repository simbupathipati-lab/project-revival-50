import "./detective.css";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { GameProps } from "../game";
import { detectiveScore } from "@/lib/verse/rules";
import { clock, sessionCase, type Evidence } from "@/lib/verse/cases";
import { portraitArt, sceneArt } from "@/lib/verse/detective-art";
import { randomSeed } from "@/lib/verse/rng";
import { PuzzleHud, usePuzzleClock } from "./shared";

type Tab = "scene" | "suspects" | "board" | "timeline";
type Link = { evidence: string; suspect: number; type: "implicates" | "clears"; state: "holds" | "misleading" };
const ANCHORS: [number, number][] = [[18, 70], [47, 58], [76, 68], [32, 84], [62, 86], [88, 56]];
const KIND_LABEL: Record<Evidence["kind"], string> = { photo: "Scene photograph", document: "Document", cctv: "Camera footage", interview: "Recorded interview" };
const KIND_ICON: Record<Evidence["kind"], string> = { photo: "📷", document: "📄", cctv: "🎥", interview: "🎙️" };

function useTyped(text: string) {
  const [n, setN] = useState(0);
  useEffect(() => { setN(0); const i = setInterval(() => setN((k) => (k >= text.length ? k : k + 2)), 22); return () => clearInterval(i); }, [text]);
  return text.slice(0, n);
}

function Viewer({ item, scene, portrait, zoom, anchor, canReveal, onReveal }: { item: Evidence; scene: string; portrait: string | null; zoom: number; anchor: [number, number]; canReveal: boolean; onReveal: () => void }) {
  const typed = useTyped(item.kind === "interview" ? item.clue : "");
  const spot = canReveal && zoom >= 3 ? <button className="hidden-spot" onClick={onReveal} aria-label="Examine the hidden detail"><i />Something is hidden here</button> : null;
  if (item.kind === "document") return (
    <div className="ev-visual paper" style={{ "--zoom": zoom } as CSSProperties}>
      <div className="paper-sheet"><small>RECORD · {item.name.toUpperCase()}</small><p>{item.clue}</p><div className="paper-foot"><span>{item.time !== undefined ? `Logged ${clock(item.time)}` : "Filed copy"}</span><svg viewBox="0 0 80 24" aria-hidden="true"><path d="M3 17c8-14 11 6 17-4s6 9 13-2 8 8 14 0 9 6 14-3 7 5 15 1" fill="none" stroke="#2c3a5c" strokeWidth="1.6" strokeLinecap="round" /></svg></div><b className="paper-stamp">EVIDENCE</b></div>
      {spot}
    </div>
  );
  if (item.kind === "cctv") return (
    <div className="ev-visual cctv">
      <div className="cctv-feed" style={{ backgroundImage: `url(${scene})` }} />
      <svg className="cctv-figure" viewBox="0 0 40 90" aria-hidden="true"><circle cx="20" cy="12" r="9" /><path d="M9 26h22l4 34h-8l-2 28h-10l-2-28H5z" /><rect x="29" y="44" width="11" height="16" rx="2" /></svg>
      <div className="cctv-lines" /><span className="cctv-rec"><i />REC</span><span className="cctv-cam">CAM 0{(item.location + 1) * 2 + 1}</span><span className="cctv-time">{item.time !== undefined ? clock(item.time) : "--:--"}:<em>07</em></span>
      {spot}
    </div>
  );
  if (item.kind === "interview") return (
    <div className="ev-visual interview">
      {portrait ? <img src={portrait} alt="Recorded interview witness portrait" width={512} height={512} loading="lazy" decoding="async" /> : <div className="interview-anon" aria-hidden="true">🎧</div>}
      <div className="interview-side"><div className="wave" aria-hidden="true">{Array.from({ length: 22 }, (_, i) => <i key={i} style={{ animationDelay: `${(i * 37) % 400}ms` }} />)}</div><p>{typed}<b className="caret" /></p></div>
      {spot}
    </div>
  );
  return (
    <div className="ev-visual photo">
      <div className="photo-print"><div className="photo-image" style={{ backgroundImage: `url(${scene})`, backgroundSize: `${zoom * 230}%`, backgroundPosition: `${anchor[0]}% ${anchor[1]}%` }} /><span className="photo-tag">{item.name}</span><span className="photo-scale" aria-hidden="true" /></div>
      {spot}
    </div>
  );
}

export function DetectiveGame({ difficulty, paused, end, sound, cue }: GameProps) {
  const start = difficulty === "Easy" ? 0 : difficulty === "Medium" ? 1 : difficulty === "Hard" ? 2 : 3, STAGES = 7;
  const [seed] = useState(randomSeed), sessionPerfect = useRef(true), ended = useRef(false);
  const [stage, setStage] = useState(0), [tab, setTab] = useState<Tab>("scene"), [location, setLocation] = useState(0), [found, setFound] = useState<string[]>([]);
  const [open, setOpen] = useState<string | null>(null), [zoom, setZoom] = useState(1), [links, setLinks] = useState<Link[]>([]), [pinned, setPinned] = useState<string | null>(null), [linkType, setLinkType] = useState<Link["type"]>("implicates");
  const [exposed, setExposed] = useState(false), [challenge, setChallenge] = useState<number | null>(null), [hints, setHints] = useState(0), [wrong, setWrong] = useState(0);
  const [suspect, setSuspect] = useState<number | null>(null), [reason, setReason] = useState<number | null>(null), [message, setMessage] = useState("Examine the numbered markers and build your evidence notebook."), [feedback, setFeedback] = useState<"correct" | "wrong" | null>(null), [report, setReport] = useState(false), [total, setTotal] = useState(0);
  const seconds = usePuzzleClock(paused), c = useMemo(() => sessionCase(stage, start, seed), [stage, start, seed]);
  const collected = c.evidence.filter((e) => found.includes(e.id)), important = collected.filter((e) => !e.hidden).length, hidden = collected.filter((e) => e.hidden).length + (exposed ? 1 : 0);
  const score = report ? total : total + detectiveScore(important, hidden, false, false, hints, wrong), limit = difficulty === "Hard" || difficulty === "Expert" ? 2 : 3, maxHints = difficulty === "Easy" ? 3 : 2;
  const here = c.evidence.filter((e) => e.location === location && !e.hidden), current = c.evidence.find((e) => e.id === open) ?? null, unlocked = important >= 3;
  const cleared = (i: number) => links.some((l) => l.suspect === i && l.type === "clears");
  const first = (i: number) => c.suspects[i]?.name ?? "the suspect";

  const collect = (e: Evidence) => { if (!found.includes(e.id)) { setFound((f) => [...f, e.id]); sound(e.hidden ? 820 : 600); cue(e.hidden ? "bonus" : "correct"); } };
  const inspect = (e: Evidence) => { if (paused) return; collect(e); setOpen(e.id); setZoom(1); setMessage(e.clue); };
  const reveal = (parent: Evidence) => { const secret = c.evidence.find((e) => e.hidden && e.revealedBy === parent.id && !found.includes(e.id)); if (!secret || paused) return; collect(secret); setOpen(secret.id); setZoom(1); setMessage(`Hidden clue found — ${secret.clue}`); };
  const present = (i: number, e: Evidence) => {
    if (paused) return;
    setChallenge(null);
    if (e.contradicts === i) { if (!exposed) { sound(880); cue("correct"); } setFeedback("correct"); setExposed(true); setMessage(`Inconsistency exposed: ${first(i)}’s statement cannot be true. ${c.suspects[i]?.followUp ?? ""}`); }
    else if (e.clears === i) setMessage(`${first(i)} nods. “That’s exactly what I told you.” The record supports the statement.`);
    else { sound(160); cue("wrong"); setFeedback("wrong"); setMessage(`${first(i)} shrugs. That evidence does not contradict the statement.`); }
  };
  const connect = (i: number) => {
    const e = c.evidence.find((x) => x.id === pinned);
    if (paused || !e) { setMessage("Pin a piece of evidence first, then choose the suspect it concerns."); return; }
    if (links.some((l) => l.evidence === e.id && l.suspect === i)) return;
    if (linkType === "implicates" && e.misleading?.suspect === i) {
      const explained = found.includes(e.misleading.resolvedBy), fix = c.evidence.find((x) => x.id === e.misleading?.resolvedBy);
      setLinks((l) => [...l, { evidence: e.id, suspect: i, type: "implicates", state: "misleading" }]);
      setMessage(explained ? `It looked bad for ${first(i)} — but the ${fix?.name.toLowerCase() ?? "other evidence"} explains it away.` : `It looks bad for ${first(i)}. Keep digging: is there another explanation?`);
    } else if ((linkType === "implicates" && e.implicates === i && !e.misleading) || (linkType === "clears" && e.clears === i)) {
      setLinks((l) => [...l, { evidence: e.id, suspect: i, type: linkType, state: "holds" }]); sound(700); cue("correct"); setFeedback("correct");
      setMessage(linkType === "clears" ? `${first(i)} is eliminated: the ${e.name.toLowerCase()} accounts for them.` : `The thread holds: the ${e.name.toLowerCase()} points to ${first(i)}.`);
    } else { sound(150); cue("wrong"); setFeedback("wrong"); setMessage("That connection does not hold. Read the evidence again."); }
    setPinned(null);
  };
  const accuse = () => {
    if (paused || ended.current) return;
    if (found.length < 3) { setMessage("Collect at least three clues before submitting your report."); return; }
    if (suspect === null || reason === null) { setMessage("Choose a suspect and an explanation."); return; }
    if (suspect !== c.culprit || reason !== c.reason) {
      const attempts = wrong + 1; setWrong(attempts); setMessage("Your report is inconsistent with the evidence. Check the motive, timing, and exact details."); sound(100); cue("wrong"); setFeedback("wrong");
      if (attempts >= limit) { ended.current = true; end({ score: Math.max(0, score - 50), won: false, perfect: false, metric: 0 }); }
      return;
    }
    sessionPerfect.current = sessionPerfect.current && hints === 0 && wrong === 0;
    const earned = detectiveScore(important, hidden, true, true, hints, wrong);
    sound(880); cue("correct"); setFeedback("correct"); setTotal((t) => t + earned); setReport(true); setMessage("Case solved! The evidence supports your report.");
  };
  const closeCase = () => { if (paused) return; ended.current = true; end({ score: total, won: true, perfect: sessionPerfect.current, metric: stage + 1 }); };
  const next = () => {
    if (paused) return;
    if (stage >= STAGES - 1) { closeCase(); return; }
    cue("level");
    setStage((s) => s + 1); setLocation(0); setFound([]); setHints(0); setWrong(0); setSuspect(null); setReason(null); setReport(false); setOpen(null); setLinks([]); setPinned(null); setExposed(false); setChallenge(null); setTab("scene");
    setMessage("A new case is open. Investigate the scene."); setFeedback(null);
  };
  const hint = () => {
    if (paused || hints >= maxHints) return;
    const unseen = c.evidence.find((e) => !e.hidden && !found.includes(e.id)), breaker = c.evidence.find((e) => e.contradicts === c.culprit);
    setHints((h) => h + 1); sound(300);
    if (hints === 0 && unseen) setMessage(`Hint: there is still something to examine in the ${c.locations[unseen.location]?.name.toLowerCase()}.`);
    else if (hints <= 1 && breaker && !exposed) setMessage(`Hint: one statement cannot survive the ${breaker.name.toLowerCase()}. Challenge it.`);
    else setMessage(`Hint: focus on ${first(c.culprit)}’s statement and compare the access records.`);
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement) return;
      if (e.code === "KeyE") { e.preventDefault(); const item = here.find((i) => !found.includes(i.id)); if (item) inspect(item); }
      if (e.code === "Enter") { e.preventDefault(); if (report) closeCase(); else accuse(); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  const scene = sceneArt[c.locations[location]?.scene ?? "museum"];
  const timeline = [...collected.filter((e) => e.time !== undefined).map((e) => ({ time: e.time as number, label: e.name, text: e.clue, crime: false })), ...(c.crimeTime !== undefined ? [{ time: c.crimeTime, label: "The incident", text: c.intro, crime: true }] : [])].sort((a, b) => a.time - b.time);
  const point = (kind: "s" | "e", i: number, n: number): [number, number] => kind === "s" ? [((i + 0.5) / n) * 100, 20] : [(((i % 4) + 0.5) / 4) * 100, 56 + Math.floor(i / 4) * 16];

  return (
    <div className="puzzle-wrap">
      <PuzzleHud items={[["SCORE", score], ["EVIDENCE", `${found.length}/${c.evidence.length}`], ["ATTEMPTS", `${limit - wrong}/${limit}`], ["TIME", `${seconds}s`]]} />
      <div className="detective-room">
        <span className="section-kicker amber-text">CASE FILE {String(stage + 1).padStart(2, "0")} / {difficulty.toUpperCase()}{c.generated ? " · NEW CASE" : ""}</span>
        <h2>{c.title}</h2>
        <p className="case-intro">{c.intro}</p>
        {report ? (
          <div className="case-solved">
            <img className="solved-portrait" src={portraitArt[c.suspects[c.culprit]?.portrait ?? "guard"]} alt={`${first(c.culprit)}, ${c.suspects[c.culprit]?.role}`} width={512} height={512} loading="lazy" decoding="async" />
            <h3>Truth uncovered.</h3><p>{c.explanations[c.reason]}</p>
            {c.suspects[c.culprit]?.followUp && <p className="confession">{c.suspects[c.culprit]?.followUp}</p>}
            <div className="puzzle-actions"><button className="button" onClick={closeCase}>Finish & save result</button><button className="button secondary" onClick={next}>{stage < STAGES - 1 ? "Next case" : "Close all case files"}</button></div>
          </div>
        ) : (
          <div className="investigation-grid">
            <div>
              <div className="filter-tabs case-tabs" role="tablist" aria-label="Investigation sections">
                {(["scene", "suspects", "board", "timeline"] as Tab[]).map((t, idx) => <button key={t} id={`case-tab-${t}`} role="tab" aria-selected={tab === t} tabIndex={tab === t ? 0 : -1} className={tab === t ? "active" : ""} disabled={paused || ((t === "board" || t === "timeline") && !unlocked)} onClick={() => setTab(t)} onKeyDown={(e) => { if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return; e.preventDefault(); const avail = (["scene", "suspects", "board", "timeline"] as Tab[]).filter((x) => unlocked || (x !== "board" && x !== "timeline")); const cur = avail.indexOf(t); const nextTab = e.key === "Home" ? avail[0] : e.key === "End" ? avail[avail.length - 1] : avail[(cur + (e.key === "ArrowRight" ? 1 : -1) + avail.length) % avail.length]; if (nextTab && idx >= 0) { setTab(nextTab); document.getElementById(`case-tab-${nextTab}`)?.focus(); } }}>{t === "scene" ? "🔦 Scenes" : t === "suspects" ? "🗣️ Suspects" : t === "board" ? "📌 Board" : "🕘 Timeline"}{(t === "board" || t === "timeline") && !unlocked ? " 🔒" : ""}</button>)}
              </div>
              {!unlocked && <p className="stage-note">Stage 1 of 3 · Collect three clues to open the investigation board and the timeline.</p>}
              {tab === "scene" && <div key={`${stage}-${location}`} className="case-fade">
                <div className="filter-tabs">{c.locations.map((l, i) => <button key={l.name} className={location === i ? "active" : ""} onClick={() => { if (!paused) { setLocation(i); setOpen(null); } }}>{l.name}</button>)}</div>
                <div className="case-scene" style={{ backgroundImage: `url(${scene})` }} onPointerMove={(ev) => { const r = ev.currentTarget.getBoundingClientRect(); ev.currentTarget.style.setProperty("--mx", `${((ev.clientX - r.left) / r.width) * 100}%`); ev.currentTarget.style.setProperty("--my", `${((ev.clientY - r.top) / r.height) * 100}%`); }}>
                  <div className="scene-torch" />
                  {here.map((e, j) => { const a = ANCHORS[j % ANCHORS.length] as [number, number]; return <button key={e.id} className={`evidence-marker ${found.includes(e.id) ? "examined" : ""} ${open === e.id ? "open" : ""}`} style={{ left: `${a[0]}%`, top: `${a[1]}%` }} onClick={() => inspect(e)} disabled={paused} aria-label={`Examine ${e.name}`}><b>{j + 1}</b><span>{e.name}</span></button>; })}
                  <span className="scene-caption">{c.locations[location]?.name} · {here.filter((e) => found.includes(e.id)).length}/{here.length} examined</span>
                </div>
                {current && current.location === location && (
                  <div className="evidence-viewer" key={current.id}>
                    <Viewer item={current} scene={scene} portrait={current.witness !== undefined ? portraitArt[c.suspects[current.witness]?.portrait ?? "guard"] : null} zoom={zoom} anchor={ANCHORS[Math.max(0, here.findIndex((e) => e.id === (current.hidden ? current.revealedBy : current.id))) % ANCHORS.length] as [number, number]} canReveal={c.evidence.some((e) => e.hidden && e.revealedBy === current.id && !found.includes(e.id))} onReveal={() => reveal(current)} />
                    <div className="ev-notes">
                      <small>{KIND_ICON[current.kind]} {KIND_LABEL[current.kind]}{current.hidden ? " · ✧ Hidden clue" : ""}{current.time !== undefined ? ` · ${clock(current.time)}` : ""}</small>
                      <strong>{current.name}</strong><p>{current.clue}</p>
                      {current.kind !== "interview" && current.kind !== "cctv" && <label className="zoom-control">Look closer<input type="range" min={1} max={4} step={0.5} value={zoom} onChange={(ev) => setZoom(Number(ev.target.value))} disabled={paused} aria-label="Zoom into evidence" /><span>{zoom}×</span></label>}
                      {(current.kind === "interview" || current.kind === "cctv") && c.evidence.some((e) => e.hidden && e.revealedBy === current.id && !found.includes(e.id)) && <button className="button secondary small" onClick={() => setZoom(4)}>Enhance recording</button>}
                    </div>
                  </div>
                )}
              </div>}
              {tab === "suspects" && <div className="suspect-grid case-fade">{c.suspects.map((s, i) => (
                <article key={s.name} className={`suspect-card ${suspect === i ? "selected" : ""} ${cleared(i) ? "eliminated" : ""}`}>
                  <img src={portraitArt[s.portrait]} alt={`${s.name}, ${s.role}`} width={512} height={512} loading="lazy" decoding="async" />
                  <div><strong>{s.name} · {s.role}</strong><p>{s.statement}</p>
                    {exposed && i === c.culprit && s.followUp && <p className="follow-up">⚠ Statement broken. {s.followUp}</p>}
                    {cleared(i) && <span className="stamp">ELIMINATED</span>}
                    <div className="suspect-actions"><button className="button secondary small" onClick={() => { if (!paused) { setSuspect(i); sound(450); setMessage(`${s.name} is named in your report.`); } }}>{suspect === i ? "✓ Named in report" : "Name in report"}</button><button className="button secondary small" disabled={paused || !found.length} onClick={() => setChallenge(challenge === i ? null : i)}>Challenge statement</button></div>
                    {challenge === i && <div className="challenge"><small>Present evidence that contradicts this statement:</small>{collected.map((e) => <button key={e.id} onClick={() => present(i, e)}>{KIND_ICON[e.kind]} {e.name}</button>)}</div>}
                  </div>
                </article>))}</div>}
              {tab === "board" && <div className="case-fade">
                <div className="board-tools"><span>Pin evidence, then pick the suspect it</span><button className={linkType === "implicates" ? "active red" : ""} onClick={() => setLinkType("implicates")}>implicates</button><button className={linkType === "clears" ? "active green" : ""} onClick={() => setLinkType("clears")}>clears</button></div>
                <div className="case-board">
                  <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">{links.map((l) => { const a = point("e", collected.findIndex((e) => e.id === l.evidence), 0), b = point("s", l.suspect, c.suspects.length); return <line key={`${l.evidence}-${l.suspect}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} className={l.state === "misleading" ? "thread amber" : l.type === "clears" ? "thread green" : "thread red"} vectorEffect="non-scaling-stroke" />; })}</svg>
                  {c.suspects.map((s, i) => { const p = point("s", i, c.suspects.length); return <button key={s.name} className={`board-suspect ${cleared(i) ? "eliminated" : ""}`} style={{ left: `${p[0]}%`, top: `${p[1]}%` }} onClick={() => connect(i)} disabled={paused} aria-label={`Connect to ${s.name}`}><img src={portraitArt[s.portrait]} alt="" width={512} height={512} loading="lazy" decoding="async" /><span>{s.name}</span></button>; })}
                  {collected.map((e, j) => { const p = point("e", j, 0); return <button key={e.id} className={`board-card ${pinned === e.id ? "pinned" : ""}`} style={{ left: `${p[0]}%`, top: `${p[1]}%` }} onClick={() => { if (!paused) { setPinned(pinned === e.id ? null : e.id); setMessage(e.clue); } }} aria-label={`Pin ${e.name}`}><i />{KIND_ICON[e.kind]} {e.name}</button>; })}
                </div>
                <p className="stage-note">Stage 2 of 3 · {links.filter((l) => l.state === "holds").length} solid connections · {c.suspects.filter((_, i) => cleared(i)).length} suspects eliminated</p>
              </div>}
              {tab === "timeline" && <ol className="case-timeline case-fade">{timeline.map((t, i) => <li key={`${t.label}-${i}`} className={t.crime ? "crime" : ""}><time>{clock(t.time)}</time><div><strong>{t.label}</strong><p>{t.text}</p></div></li>)}{!timeline.length && <li><div><p>No timed evidence yet. Logs, footage and statements appear here once collected.</p></div></li>}</ol>}
            </div>
            <aside className="evidence-notebook">
              <h3>📓 Evidence notebook</h3>
              {collected.length ? collected.map((i) => <div key={i.id}><strong>{KIND_ICON[i.kind]} {i.name} {i.hidden && "✧ Hidden"}</strong><p>{i.clue}</p></div>) : <p>Examine the scene markers to save evidence here.</p>}
              {exposed && <div><strong>⚠ Inconsistency</strong><p>{first(c.culprit)}’s statement is contradicted by the evidence.</p></div>}
              <h3>Final report</h3>
              <label>Name the culprit<select aria-label="Culprit" value={suspect ?? ""} onChange={(e) => setSuspect(e.target.value === "" ? null : Number(e.target.value))} disabled={paused}><option value="">Choose a suspect</option>{c.suspects.map((s, i) => <option value={i} key={s.name}>{s.name} · {s.role}</option>)}</select></label>
              <label>Explain the mystery<select aria-label="Case explanation" value={reason ?? ""} onChange={(e) => setReason(e.target.value === "" ? null : Number(e.target.value))} disabled={paused}><option value="">Choose your reasoning</option>{c.explanations.map((s, i) => <option value={i} key={s}>{s}</option>)}</select></label>
              <button className="button" onClick={accuse} disabled={paused}>Submit accusation</button>
              <button className="text-link" onClick={hint} disabled={paused || hints >= maxHints}>Request hint (−25 points)</button>
            </aside>
          </div>
        )}
        <p className={`puzzle-message ${feedback ? `is-${feedback}` : ""}`} onAnimationEnd={() => setFeedback(null)} role="status">{message}</p>
      </div>
    </div>
  );
}
