import { timePowerCost, timeScore } from "@/lib/verse/rules";
import { Humanoid, OUTFITS, Particles, type Anim } from "./character";
import { W, H, circle, held, notice, rect, rounded, text, type Engine, type Env } from "./types";

type Rect = { x: number; y: number; w: number; h: number };
type Theme = "temple" | "industrial" | "city" | "lab" | "station";
type Laser = { x: number; len: number; speed: number; phase: number };
export type Chamber = {
  name: string; year: string; theme: Theme; solids: Rect[]; pit: { x: number; w: number }; lasers: Laser[];
  lift?: { x: number; w: number; top: number; bottom: number; speed: number };
  plate?: { x: number; w: number; doorX: number; hold: number };
  crusher?: { x: number; w: number; speed: number };
  crystal: { x: number; y: number }; exit: { x: number; y: number }; gravity: number; jump: number;
};
type Snapshot = { x: number; y: number; mt: number; bridge: number; orb: number; door: number };

export type TimeProbe = { x: number; y: number; grounded: boolean; level: number; warp: number; orb: number; frozen: boolean; energy: number; bridge: number; door: number; chamber: Chamber; liftTop: number; lasers: { x: number; bottom: number }[]; crusherBottom: number };
export const GROUND = 400;
const TOP = 56, HALF_W = 10, HALF_H = 28, RUN = 230;

/** Five chambers, each in its own period, each adding a mechanism that the time powers control. */
export const CHAMBERS: Chamber[] = [
  { name: "ANCIENT TEMPLE", year: "1250 BC", theme: "temple", solids: [{ x: 120, y: 300, w: 90, h: 14 }], pit: { x: 400, w: 180 }, lasers: [{ x: 280, len: 120, speed: 1, phase: 0 }], crystal: { x: 165, y: 270 }, exit: { x: 840, y: 372 }, gravity: 2000, jump: 720 },
  { name: "STEAM FOUNDRY", year: "AD 1890", theme: "industrial", solids: [{ x: 740, y: 250, w: 160, h: 150 }], pit: { x: 380, w: 180 }, lasers: [{ x: 250, len: 120, speed: 1.1, phase: 1 }], lift: { x: 660, w: 80, top: 232, bottom: 400, speed: 1.1 }, crystal: { x: 700, y: 150 }, exit: { x: 840, y: 222 }, gravity: 2000, jump: 720 },
  { name: "MIDNIGHT CITY", year: "AD 2026", theme: "city", solids: [{ x: 110, y: 300, w: 80, h: 14 }], pit: { x: 420, w: 170 }, lasers: [{ x: 240, len: 120, speed: 1.15, phase: 0.5 }, { x: 630, len: 110, speed: 0.8, phase: 2 }], plate: { x: 310, w: 50, doorX: 710, hold: 0.8 }, crystal: { x: 150, y: 270 }, exit: { x: 840, y: 372 }, gravity: 2000, jump: 720 },
  { name: "FUTURISTIC LAB", year: "AD 2180", theme: "lab", solids: [{ x: 750, y: 250, w: 150, h: 150 }, { x: 60, y: 305, w: 70, h: 14 }], pit: { x: 350, w: 170 }, lasers: [{ x: 240, len: 120, speed: 1.2, phase: 0 }], crusher: { x: 570, w: 52, speed: 1.5 }, lift: { x: 674, w: 76, top: 232, bottom: 400, speed: 1.2 }, crystal: { x: 95, y: 275 }, exit: { x: 840, y: 222 }, gravity: 2000, jump: 720 },
  { name: "ORBITAL TIME MACHINE", year: "AD 3020", theme: "station", solids: [{ x: 750, y: 250, w: 150, h: 150 }], pit: { x: 330, w: 190 }, lasers: [{ x: 200, len: 120, speed: 1.2, phase: 1 }, { x: 590, len: 110, speed: 0.9, phase: 0 }], plate: { x: 250, w: 50, doorX: 650, hold: 0.9 }, lift: { x: 678, w: 72, top: 232, bottom: 400, speed: 1.2 }, crystal: { x: 425, y: 300 }, exit: { x: 840, y: 222 }, gravity: 1500, jump: 650 },
];

const PALETTE: Record<Theme, { top: string; bottom: string; ground: string; edge: string; accent: string; solid: string }> = {
  temple: { top: "#2a1c12", bottom: "#4b3520", ground: "#6f5a3c", edge: "#c9a769", accent: "#ffb85c", solid: "#8a7350" },
  industrial: { top: "#1c1512", bottom: "#3a2a22", ground: "#3e3a3a", edge: "#b0683c", accent: "#ff8a4c", solid: "#57504d" },
  city: { top: "#0a1026", bottom: "#1c2148", ground: "#242a3a", edge: "#f2cc58", accent: "#ff5c9a", solid: "#394058" },
  lab: { top: "#06202b", bottom: "#0d3a48", ground: "#16424f", edge: "#5cf2e0", accent: "#5cf2e0", solid: "#1f5a68" },
  station: { top: "#050714", bottom: "#141036", ground: "#2b2f4a", edge: "#a78bfa", accent: "#c4a8ff", solid: "#3c4166" },
};

export function createTime(env: Env): Engine & { probe: () => TimeProbe } {
  const d = env.difficulty, man = new Humanoid(), fx = new Particles();
  let t = 0, score = 0, level = 1, energy = 100, perfect = true, over = false, crystals = 0, actions = 0, levelStart = 0;
  let c = CHAMBERS[0] as Chamber;
  let x = 80, y = GROUND - HALF_H, vx = 0, vy = 0, facing = 1, grounded = true, coyote = 0, buffer = 0, jumpHeld = false, landT = 0, interactT = 0, respawnT = 0;
  let mt = 0, bridge = 1, orb = 0, door = 0, freeze = 0, fast = 0, crystalTaken = false, standingOnLift = false;
  let history: Snapshot[] = [], snapClock = 0, rewinding = 0, warp = 0, warpFrom = "", message = "", messageLife = 0, trail: { x: number; y: number }[] = [];
  const announce = (s: string) => { message = s; messageLife = 3; };
  const liftY = (time: number) => { const l = c.lift; return l ? l.bottom - (l.bottom - l.top) * (0.5 - 0.5 * Math.cos(time * l.speed)) : 0; };
  const laserTop = (l: Laser) => 170 + Math.sin(mt * l.speed * (1 + d * 0.35) + l.phase) * 110;
  const crusherBottom = () => { const k = c.crusher; return k ? TOP + 60 + (GROUND - TOP - 60) * Math.max(0, Math.sin(mt * k.speed * (1 + d * 0.2))) ** 3 : 0; };

  /** Floor pieces: everything except the pit and the shaft the lift rises out of. */
  const floor = (): Rect[] => {
    const holes = [c.pit, ...(c.lift ? [{ x: c.lift.x, w: c.lift.w }] : [])].sort((a, b) => a.x - b.x);
    const pieces: Rect[] = [];
    let from = -40;
    for (const hole of holes) { pieces.push({ x: from, y: GROUND, w: hole.x - from, h: 120 }); from = hole.x + hole.w; }
    pieces.push({ x: from, y: GROUND, w: W + 40 - from, h: 120 });
    return pieces;
  };
  const solids = (): Rect[] => {
    const list: Rect[] = [...floor(), ...c.solids];
    if (bridge > 0.02) list.push({ x: c.pit.x, y: GROUND, w: c.pit.w * bridge, h: 14 });
    if (c.lift) list.push({ x: c.lift.x, y: liftY(mt), w: c.lift.w, h: 12 });
    if (c.plate && door <= 0) list.push({ x: c.plate.doorX, y: TOP, w: 16, h: GROUND - TOP });
    return list;
  };
  const hazards = (): Rect[] => {
    const list: Rect[] = c.lasers.map((l) => ({ x: l.x - 5, y: laserTop(l), w: 10, h: l.len }));
    if (c.crusher) list.push({ x: c.crusher.x, y: TOP, w: c.crusher.w, h: crusherBottom() - TOP });
    return list;
  };
  const touching = (r: Rect) => x - HALF_W < r.x + r.w && x + HALF_W > r.x && y - HALF_H < r.y + r.h && y + HALF_H > r.y;

  const load = (n: number) => {
    c = CHAMBERS[Math.min(n, CHAMBERS.length) - 1] as Chamber;
    x = 80; y = GROUND - HALF_H; vx = 0; vy = 0; mt = 0; bridge = 1; orb = 0; door = 0; freeze = 0; fast = 0;
    crystalTaken = false; history = []; energy = 100; actions = 0; levelStart = t; trail = [];
  };
  const checkpoint = (why: string) => {
    x = 80; y = GROUND - HALF_H; vx = 0; vy = 0; perfect = false; respawnT = 0.6;
    fx.burst(x, y, 14, PALETTE[c.theme].accent, 160);
    announce(why); env.sound(90); env.cue?.("wrong");
  };

  const power = (name: string) => {
    if (over || warp > 0 || rewinding > 0) return;
    if (energy < timePowerCost(name)) { announce("Time energy is recharging"); return; }
    if (name === "rewind") {
      if (history.length < 20) { announce("Move first to record a rewind"); return; }
      rewinding = Math.min(120, history.length - 1); energy -= 25; announce("Rewinding your steps and the mechanisms");
    } else if (name === "freeze") { freeze = 3.5; energy -= 25; announce("Time frozen for 3.5 seconds — hazards cannot hurt you"); }
    else if (name === "fast") { fast = 4; energy -= 20; announce("Mechanisms accelerated"); }
    else return;
    actions++; env.sound(220);
  };

  const step = (dt: number) => {
    if (over) return;
    t += dt;
    messageLife = Math.max(0, messageLife - dt);
    fx.step(dt);
    if (warp > 0) {
      warp -= dt; man.update(dt, "fall");
      if (warp <= 0) { load(level); announce(`${c.name} · ${c.year}`); }
      return;
    }
    if (rewinding > 0) {
      // Play the recording backwards, three snapshots per step.
      for (let i = 0; i < 3 && rewinding > 0; i++) {
        const s = history.pop(); rewinding--;
        if (s) { trail.push({ x, y }); x = s.x; y = s.y; mt = s.mt; bridge = s.bridge; orb = s.orb; door = s.door; }
      }
      if (trail.length > 14) trail.splice(0, trail.length - 14);
      vx = 0; vy = 0; man.update(dt, "tuck");
      if (rewinding <= 0) trail = [];
      return;
    }
    energy = Math.min(100, energy + dt * 4);
    freeze = Math.max(0, freeze - dt); fast = Math.max(0, fast - dt);
    landT = Math.max(0, landT - dt); interactT = Math.max(0, interactT - dt); respawnT = Math.max(0, respawnT - dt);
    const factor = freeze > 0 ? 0 : fast > 0 ? 3 : 1;
    const liftBefore = liftY(mt);
    mt += dt * factor;
    orb = Math.min(1, orb + dt * 0.045 * factor);
    door = Math.max(0, door - dt * factor);
    if (c.lift && standingOnLift) y += liftY(mt) - liftBefore;

    // Horizontal momentum: quick acceleration on the ground, less control in the air.
    const ax = (held(env.keys, "KeyD", "ArrowRight") ? 1 : 0) - (held(env.keys, "KeyA", "ArrowLeft") ? 1 : 0);
    if (ax) { vx += ax * (grounded ? 1900 : 1100) * dt; facing = ax; actions += dt; }
    else if (grounded) vx -= Math.sign(vx) * Math.min(Math.abs(vx), 2300 * dt);
    vx = Math.max(-RUN, Math.min(RUN, vx));
    const jumpNow = held(env.keys, "KeyW", "ArrowUp", "Space");
    if (jumpNow && !jumpHeld) buffer = 0.12;
    jumpHeld = jumpNow;
    buffer = Math.max(0, buffer - dt); coyote = grounded ? 0.1 : Math.max(0, coyote - dt);
    if (buffer > 0 && coyote > 0) { vy = -c.jump; buffer = 0; coyote = 0; grounded = false; actions += 0.5; env.sound(420); fx.burst(x, y + HALF_H, 5, "#d9c9ff", 70); }
    if (!jumpNow && vy < -c.jump * 0.45) vy = -c.jump * 0.45;
    vy = Math.min(1100, vy + c.gravity * dt);

    const blocks = solids();
    x += vx * dt;
    for (const r of blocks) if (touching(r)) { x = vx > 0 || (vx === 0 && x < r.x + r.w / 2) ? r.x - HALF_W : r.x + r.w + HALF_W; vx = 0; }
    x = Math.max(14, Math.min(W - 14, x));
    const wasGrounded = grounded;
    grounded = false; standingOnLift = false;
    y += vy * dt;
    for (const r of blocks) {
      if (!touching(r)) continue;
      if (vy >= 0) {
        if (!wasGrounded && vy > 260) { landT = 0.14; fx.burst(x, r.y, 7, "#cdbfae", 90); env.sound(160); }
        y = r.y - HALF_H; vy = 0; grounded = true;
        if (c.lift && r.h === 12 && r.x === c.lift.x) standingOnLift = true;
      } else { y = r.y + r.h + HALF_H; vy = 0; }
    }
    if (y < TOP + HALF_H) { y = TOP + HALF_H; vy = Math.max(0, vy); }

    // Mechanisms the player touches.
    const onBridge = grounded && x > c.pit.x && x < c.pit.x + c.pit.w;
    if (onBridge && freeze <= 0) bridge = Math.max(0, bridge - dt * 0.5 * factor);
    if (c.plate && grounded && x > c.plate.x && x < c.plate.x + c.plate.w) { if (door <= 0) { env.sound(520); interactT = 0.3; announce("Pressure plate: the gate ahead opens briefly"); } door = c.plate.hold; }
    if (!crystalTaken && Math.hypot(x - c.crystal.x, y - c.crystal.y) < 30) { crystalTaken = true; crystals++; energy = Math.min(100, energy + 35); score += 25; interactT = 0.3; fx.burst(c.crystal.x, c.crystal.y, 14, "#c9b8ff", 150); env.sound(880); env.cue?.("bonus"); }
    if (y > H + 20) checkpoint("You fell. Checkpoint restored — rewind can rebuild the bridge.");
    else if (freeze <= 0 && hazards().some(touching)) checkpoint("Checkpoint restored. Freeze time to pass hazards safely.");
    if (orb >= 1 && Math.abs(x - c.exit.x) < 26 && Math.abs(y - c.exit.y) < 34) {
      score += timeScore(t - levelStart, actions, 0, 35 + d * 10);
      env.sound(660);
      env.cue?.("level");
      level++;
      if (level > CHAMBERS.length) { over = true; env.end(true, { score, perfect, metric: level - 1 }); return; }
      warpFrom = c.year; warp = 1.6; announce(`Chamber ${level - 1} complete!`);
    }
    snapClock += dt;
    if (snapClock >= 1 / 60) { snapClock = 0; history.push({ x, y, mt, bridge, orb, door }); if (history.length > 360) history.shift(); }

    let anim: Anim = "idle";
    if (respawnT > 0.3) anim = "hurt"; else if (!grounded) anim = vy < 0 ? "jump" : "fall"; else if (landT > 0) anim = "land";
    else if (interactT > 0) anim = "interact"; else if (Math.abs(vx) > 150) anim = "run"; else if (Math.abs(vx) > 15) anim = "walk";
    man.update(dt, anim, Math.max(0.5, Math.abs(vx) / RUN));
  };

  const backdrop = (ctx: CanvasRenderingContext2D) => {
    const p = PALETTE[c.theme];
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, p.top); g.addColorStop(1, p.bottom);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (c.theme === "temple") {
      for (const px of [60, 250, 620, 800]) { rect(ctx, px, 70, 44, 330, "#5d4a30"); rect(ctx, px - 8, 62, 60, 14, "#7a6341"); rect(ctx, px - 8, 386, 60, 14, "#7a6341"); for (let j = 0; j < 9; j++) rect(ctx, px + 8 + (j % 2) * 14, 96 + j * 31, 10, 12, "#3f321f"); }
      for (const tx of [170, 720]) { rect(ctx, tx - 3, 190, 6, 36, "#3a2a18"); const f = 10 + Math.sin(mt * 9 + tx) * 3; ctx.shadowColor = "#ffb85c"; ctx.shadowBlur = 30; circle(ctx, tx, 184 - f / 3, f, "#ffb85c"); ctx.shadowBlur = 0; circle(ctx, tx, 186, 5, "#fff0c2"); }
      ctx.fillStyle = "#5d4a3055"; ctx.beginPath(); ctx.moveTo(330, 400); ctx.lineTo(450, 150); ctx.lineTo(570, 400); ctx.fill();
    } else if (c.theme === "industrial") {
      for (let i = 0; i < 12; i++) for (let j = 0; j < 9; j++) rect(ctx, i * 80 + (j % 2) * 40 - 20, 60 + j * 38, 76, 34, j % 3 ? "#3d2c24" : "#463228");
      for (const [gx, gy, r, dir] of [[150, 170, 54, 1], [236, 216, 34, -1], [600, 150, 44, 1]] as const) {
        ctx.save(); ctx.translate(gx, gy); ctx.rotate(mt * dir * (54 / r) * 0.8); ctx.fillStyle = "#6b5142";
        ctx.beginPath(); for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; ctx.lineTo(Math.cos(a) * (r + 8), Math.sin(a) * (r + 8)); ctx.lineTo(Math.cos(a + 0.17) * (r + 8), Math.sin(a + 0.17) * (r + 8)); ctx.lineTo(Math.cos(a + 0.26) * r, Math.sin(a + 0.26) * r); ctx.lineTo(Math.cos(a + 0.44) * r, Math.sin(a + 0.44) * r); }
        ctx.closePath(); ctx.fill(); circle(ctx, 0, 0, r * 0.3, "#2a1f1a"); rect(ctx, -r * 0.7, -3, r * 1.4, 6, "#2a1f1a"); ctx.restore();
      }
      rect(ctx, 0, 96, W, 12, "#59463a"); rect(ctx, 430, 96, 14, 200, "#59463a");
      for (let k = 0; k < 4; k++) { const s = (mt * 0.5 + k * 0.25) % 1; ctx.globalAlpha = 0.25 * (1 - s); circle(ctx, 437 + Math.sin(k + mt) * 8, 290 - s * 90, 10 + s * 22, "#d9d0c8"); } ctx.globalAlpha = 1;
    } else if (c.theme === "city") {
      for (let i = 0; i < 40; i++) rect(ctx, (i * 173) % W, 60 + ((i * 97) % 120), 2, 2, "#cfd8ff");
      for (let i = 0; i < 11; i++) { const bx = i * 86 - 10, bh = 110 + ((i * 67) % 170); rect(ctx, bx, 400 - bh, 78, bh, "#141a36"); for (let wy = 0; wy < bh - 20; wy += 22) for (let wx = 8; wx < 70; wx += 18) if ((i * 7 + wx + wy) % 5 < 2) rect(ctx, bx + wx, 410 - bh + wy, 9, 11, (i + wy) % 3 ? "#f2cc5899" : "#7fd4ff88"); }
      ctx.shadowColor = "#ff5c9a"; ctx.shadowBlur = 18; ctx.strokeStyle = "#ff5c9a"; ctx.lineWidth = 3; ctx.strokeRect(96, 150, 96, 34); ctx.shadowBlur = 0;
      rect(ctx, 770, 250, 8, 150, "#2c3350"); rounded(ctx, 760, 196, 28, 62, 6, "#1b2036");
      ["#ff5b5b", "#f2cc58", "#5bf29a"].forEach((col, k) => circle(ctx, 774, 208 + k * 19, 6, Math.floor(mt / 1.5) % 3 === k ? col : "#30364d"));
    } else if (c.theme === "lab") {
      for (let i = 0; i < 9; i++) { rect(ctx, i * 104, 60, 100, 340, i % 2 ? "#0b2c38" : "#0d3340"); rect(ctx, i * 104 + 100, 60, 4, 340, "#06202b"); }
      rect(ctx, 0, 120, W, 3, "#5cf2e055"); rect(ctx, 0, 330, W, 3, "#5cf2e033");
      for (const sx of [110, 470]) { rounded(ctx, sx, 150, 150, 90, 6, "#082530"); ctx.strokeStyle = "#5cf2e0"; ctx.lineWidth = 1.5; ctx.beginPath(); for (let k = 0; k <= 30; k++) { const yy = 195 + Math.sin(k * 0.6 + mt * 3 + sx) * 22 * Math.sin(k * 0.21); if (k) ctx.lineTo(sx + 10 + k * 4.3, yy); else ctx.moveTo(sx + 10, yy); } ctx.stroke(); }
    } else {
      for (let i = 0; i < 70; i++) rect(ctx, ((i * 131 + mt * (3 + (i % 4) * 3)) % W + W) % W, 60 + ((i * 71) % 330), 1 + (i % 3 ? 0 : 1), 1 + (i % 3 ? 0 : 1), "#dfe4ff");
      const pg = ctx.createRadialGradient(200, 300, 10, 230, 330, 150); pg.addColorStop(0, "#6f8cff"); pg.addColorStop(1, "#191c52"); ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(230, 330, 150, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#a78bfa66"; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(230, 330, 215, 34, -0.3 + Math.sin(mt * 0.2) * 0.05, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 7; i++) rect(ctx, i * 150 - 6, 56, 12, 344, "#1d2040"); rect(ctx, 0, 56, W, 16, "#1d2040");
    }
  };

  const draw = (ctx: CanvasRenderingContext2D) => {
    const p = PALETTE[c.theme], frozen = freeze > 0;
    backdrop(ctx);
    rect(ctx, 0, 0, W, TOP, "#060913");
    // Pit, ground and platforms.
    const pg = ctx.createLinearGradient(0, GROUND, 0, H); pg.addColorStop(0, "#05070d"); pg.addColorStop(1, c.theme === "industrial" ? "#7a2c12" : c.theme === "temple" ? "#3a1f0a" : "#1b1040");
    ctx.fillStyle = pg; ctx.fillRect(c.pit.x, GROUND, c.pit.w, H - GROUND);
    if (c.lift) rect(ctx, c.lift.x, GROUND, c.lift.w, H - GROUND, "#05070d");
    for (const r of floor()) { rect(ctx, r.x, GROUND, r.w, H - GROUND, p.ground); rect(ctx, r.x, GROUND, r.w, 4, p.edge); for (let gx = r.x + 30; gx < r.x + r.w; gx += 60) rect(ctx, gx, GROUND + 14, 2, 60, "#00000030"); }
    for (const r of c.solids) { rect(ctx, r.x, r.y, r.w, r.h, p.solid); rect(ctx, r.x, r.y, r.w, 3, p.edge); if (r.h > 30) for (let yy = r.y + 26; yy < r.y + r.h; yy += 26) rect(ctx, r.x, yy, r.w, 2, "#00000030"); }
    if (bridge > 0.02) { const bw = c.pit.w * bridge; rect(ctx, c.pit.x, GROUND, bw, 12, bridge > 0.35 ? "#7d68c9" : "#c2507d"); for (let bx = c.pit.x + 8; bx < c.pit.x + bw - 4; bx += 18) rect(ctx, bx, GROUND + 2, 2, 8, "#00000040"); }
    text(ctx, bridge > 0.02 ? "COLLAPSING BRIDGE" : "BRIDGE GONE — REWIND", c.pit.x + c.pit.w / 2, GROUND + 34, 9, "#a792c9", "center");
    if (c.lift) { const ly = liftY(mt); rect(ctx, c.lift.x + c.lift.w / 2 - 2, TOP, 4, ly - TOP, "#ffffff22"); rect(ctx, c.lift.x, ly, c.lift.w, 12, p.edge); rect(ctx, c.lift.x + 4, ly + 4, c.lift.w - 8, 4, "#00000055"); }
    if (c.plate) {
      const pressed = door > 0;
      rect(ctx, c.plate.x, GROUND - (pressed ? 2 : 6), c.plate.w, pressed ? 2 : 6, pressed ? "#70ffe0" : "#f2cc58");
      const open = Math.min(1, door / 0.25), dh = (GROUND - TOP) * (1 - open);
      rect(ctx, c.plate.doorX, TOP, 16, dh, "#8b98b5"); for (let yy = TOP + 20; yy < TOP + dh; yy += 40) rect(ctx, c.plate.doorX + 3, yy, 10, 3, "#3a445c");
      if (pressed) text(ctx, `GATE ${door.toFixed(1)}s`, c.plate.doorX + 8, TOP + 20 + dh, 10, "#70ffe0", "center");
    }
    ctx.globalAlpha = frozen ? 0.45 : 1;
    if (c.crusher) { const b = crusherBottom(); rect(ctx, c.crusher.x + c.crusher.w / 2 - 6, TOP, 12, b - TOP - 26, "#77839c"); rect(ctx, c.crusher.x, b - 26, c.crusher.w, 26, frozen ? "#83daff" : "#c9566f"); for (let k = 0; k < 4; k++) rect(ctx, c.crusher.x + 4 + k * 12, b - 4, 8, 4, "#2a1420"); }
    for (const l of c.lasers) {
      const top = laserTop(l), col = frozen ? "#83daff" : "#fa658f";
      rect(ctx, l.x - 2, TOP, 4, top - TOP, "#ffffff18"); rounded(ctx, l.x - 12, top - 14, 24, 14, 4, "#3a445c");
      ctx.shadowColor = col; ctx.shadowBlur = frozen ? 4 : 16; rect(ctx, l.x - 4, top, 8, l.len, col); ctx.shadowBlur = 0; rect(ctx, l.x - 1, top, 2, l.len, "#fff");
      circle(ctx, l.x, top + l.len, 6, col);
    }
    ctx.globalAlpha = 1;
    // Energy mechanism and exit portal.
    const mx = c.exit.x - 190, my = TOP + 26;
    rounded(ctx, mx, my, 180, 8, 4, "#324363"); rounded(ctx, mx, my, 180 * orb, 8, 4, orb >= 1 ? "#70ffe0" : "#aa83ff");
    text(ctx, `ENERGY MECHANISM ${Math.floor(orb * 100)}%`, mx, my + 24, 10, "#b29fd9");
    const open = orb >= 1;
    ctx.save(); ctx.translate(c.exit.x, c.exit.y - 6); ctx.strokeStyle = open ? "#70ffe0" : "#75618e"; ctx.lineWidth = 3;
    for (let j = 0; j < 3; j++) { ctx.globalAlpha = open ? 1 - j * 0.25 : 0.6; ctx.beginPath(); ctx.ellipse(0, 0, 24 - j * 6, 40 - j * 9, Math.sin(t * 2 + j) * (open ? 0.25 : 0.05), 0, Math.PI * 2); ctx.stroke(); }
    ctx.restore(); ctx.globalAlpha = 1;
    text(ctx, open ? "EXIT" : "LOCKED", c.exit.x, c.exit.y - 54, 10, open ? "#c3fff0" : "#c3addc", "center");
    if (!crystalTaken) { const cy = c.crystal.y + Math.sin(t * 3) * 4; ctx.shadowColor = "#c9b8ff"; ctx.shadowBlur = 16; ctx.fillStyle = "#a590ff"; ctx.beginPath(); ctx.moveTo(c.crystal.x, cy - 14); ctx.lineTo(c.crystal.x + 9, cy); ctx.lineTo(c.crystal.x, cy + 14); ctx.lineTo(c.crystal.x - 9, cy); ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0; }
    fx.draw(ctx);
    trail.forEach((g, i) => { ctx.globalAlpha = (i / trail.length) * 0.35; circle(ctx, g.x, g.y, 12, "#bc8dff"); }); ctx.globalAlpha = 1;
    if (respawnT <= 0 || Math.floor(t * 14) % 2 === 0) man.draw(ctx, x, y, { outfit: OUTFITS.traveler, scale: 1.1, facing, flow: Math.abs(vx) / RUN, glow: frozen ? "#83e7ff" : rewinding > 0 ? "#ffcf5c" : null });
    // Time effects over the whole chamber.
    if (frozen) { ctx.fillStyle = "#83e7ff14"; ctx.fillRect(0, TOP, W, H - TOP); text(ctx, `TIME FROZEN ${freeze.toFixed(1)}s`, W / 2, 44, 14, "#83e7ff", "center"); }
    else if (fast > 0) { ctx.globalAlpha = 0.25; for (let i = 0; i < 12; i++) rect(ctx, ((i * 83 + t * 900) % (W + 100)) - 100, 70 + i * 28, 90, 1.5, "#d2b0ff"); ctx.globalAlpha = 1; text(ctx, `FAST FORWARD ${fast.toFixed(1)}s`, W / 2, 44, 14, "#d2b0ff", "center"); }
    if (rewinding > 0) { ctx.fillStyle = "#ffcf5c18"; ctx.fillRect(0, 0, W, H); for (let yy = (t * 300) % 12; yy < H; yy += 12) rect(ctx, 0, yy, W, 1, "#ffffff10"); text(ctx, "◀◀ REWIND", W / 2, 44, 14, "#ffcf5c", "center"); }
    text(ctx, `${c.name} · ${c.year}`, 24, 36, 13, "#c09bfa");
    if (warp > 0) {
      // Time-travel transition: a tunnel of rings while the year rolls to the next period.
      const k = 1 - warp / 1.6, next = CHAMBERS[Math.min(level, CHAMBERS.length) - 1] as Chamber;
      ctx.fillStyle = `rgba(6,4,20,${Math.min(1, k * 3, (1 - k) * 4 + 0.15)})`; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = "#c4a8ff"; ctx.lineWidth = 2;
      for (let j = 0; j < 9; j++) { const r = ((j / 9 + k * 2) % 1) * 520; ctx.globalAlpha = 1 - r / 520; ctx.beginPath(); ctx.ellipse(W / 2, H / 2, r, r * 0.6, k * 3 + j, 0, Math.PI * 2); ctx.stroke(); }
      ctx.globalAlpha = 1;
      text(ctx, k < 0.5 ? warpFrom : next.year, W / 2, H / 2 + 12, 44, "#fff", "center");
      text(ctx, k < 0.5 ? "LEAVING" : `ARRIVING · ${next.name}`, W / 2, H / 2 + 46, 13, "#c4a8ff", "center");
    }
    notice(ctx, message, messageLife);
  };

  announce(`${c.name} · ${c.year}`);
  return {
    /** Read-only view of the chamber, used by the automated play-through test. */
    probe: () => ({ x, y, grounded, level, warp, orb, frozen: freeze > 0, energy, bridge, door, chamber: c, liftTop: liftY(mt), lasers: c.lasers.map((l) => ({ x: l.x, bottom: laserTop(l) + l.len })), crusherBottom: crusherBottom() }),
    step, draw,
    action: (name) => power(name),
    hud: () => ({ score: Math.floor(score), lives: 3, time: Math.floor(t), level: Math.min(level, CHAMBERS.length), coins: crystals, energy: Math.floor(energy), health: 100, distance: 0, boss: 0 }),
  };
}
