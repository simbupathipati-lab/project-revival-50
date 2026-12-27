import { gravityScore } from "@/lib/verse/rules";
import { GF, generateChunk, hazardBox, overlaps, playerBox, type Hazard, type Pickup, type Box } from "@/lib/verse/gravity-gen";
import { mulberry32, randomSeed } from "@/lib/verse/rng";
import { Humanoid, OUTFITS, Particles, type Anim } from "./character";
import { W, H, circle, held, notice, rect, text, type Engine, type Env } from "./types";

type LiveHazard = Hazard & { hit: boolean };
type LivePickup = Pickup & { taken: boolean };
const FLOOR = GF.floorY - GF.playerH / 2;
const CEIL = GF.ceilY + GF.playerH / 2;

export function createGravity(env: Env): Engine {
  const d = env.difficulty, rng = mulberry32(randomSeed()), man = new Humanoid(), fx = new Particles();
  let t = 0, scroll = 0, distance = 0, level = 1, milestones = 0, perfectLevels = 0, levelLives = 3;
  let lives = 3, coins = 0, orbs = 0, shield = 0, invulnerable = 0, perfect = true, over = false;
  let px = 150, vx = 0, y = FLOOR, vy = 0, dir = 1, grounded = true, rot = 0, landT = 0, shake = 0, hurtT = 0;
  let hazards: LiveHazard[] = [], pickups: LivePickup[] = [], nextChunk = GF.W + 260;
  let message = "", messageLife = 0;
  const speed = () => Math.min(700, 240 + d * 45 + t * 2.2);
  const score = () => gravityScore(t, coins, orbs, milestones, perfectLevels);
  const announce = (s: string) => { message = s; messageLife = 3; };
  const sawBox = (h: Hazard): Box => ({ x: h.x, y: H / 2 + Math.sin(t * 2.2 + h.x * 0.01) * 68 - 27, w: 54, h: 54 });
  const liveBox = (h: Hazard) => (h.kind === "saw" ? sawBox(h) : hazardBox(h));

  const damage = () => {
    if (invulnerable > 0 || shield > 0 || over) return;
    lives--; perfect = false; invulnerable = 1.8; hurtT = 0.35; shake = 8;
    fx.burst(px, y, 16, "#ff6b97", 220, 0, 3.5);
    env.sound(95); env.cue?.("wrong"); announce("Life lost — keep going!");
    if (lives <= 0) { over = true; env.end(false, { score: score(), perfect, metric: coins }); }
  };

  const step = (dt: number) => {
    if (over) return;
    t += dt;
    const sp = speed();
    scroll += sp * dt; distance += (sp * dt) / 10;
    const nextLevel = Math.floor(distance / 400) + 1;
    if (nextLevel > level) { milestones++; if (lives === levelLives) perfectLevels++; levelLives = lives; level = nextLevel; env.cue?.("level"); announce(`Level ${level} · Speed increased`); }

    // Momentum: accelerate toward the pressed side, coast to a stop with drag.
    const ax = (held(env.keys, "KeyD", "ArrowRight") ? 1 : 0) - (held(env.keys, "KeyA", "ArrowLeft") ? 1 : 0);
    vx += ax * 1100 * dt;
    if (!ax) vx -= vx * Math.min(1, dt * 7);
    vx = Math.max(-240, Math.min(240, vx));
    px += vx * dt;
    if (px < 60) { px = 60; vx = 0; } else if (px > 300) { px = 300; vx = 0; }

    // Gravity with terminal velocity; landing reports how hard the impact was.
    vy = Math.max(-GF.maxFall, Math.min(GF.maxFall, vy + GF.gravity * dir * dt));
    y += vy * dt;
    const target = dir > 0 ? FLOOR : CEIL;
    if ((dir > 0 && y >= target) || (dir < 0 && y <= target)) {
      if (!grounded) {
        const impact = Math.abs(vy);
        landT = 0.16; shake = Math.max(shake, Math.min(6, impact / 180));
        fx.burst(px, dir > 0 ? GF.floorY : GF.ceilY, 10, "#9fd8ff", 150, 0, 2.6);
        env.sound(170);
      }
      y = target; vy = 0; grounded = true;
    } else grounded = false;
    rot += ((dir > 0 ? 0 : Math.PI) - rot) * (1 - Math.exp(-dt * 11));

    let anim: Anim = "run";
    const turn = rot / Math.PI;
    if (hurtT > 0) anim = "hurt"; else if (!grounded) anim = turn > 0.2 && turn < 0.8 ? "tuck" : "fall"; else if (landT > 0) anim = "land";
    man.update(dt, anim, sp / 300);

    while (nextChunk < scroll + GF.W + 200) {
      const chunk = generateChunk(rng, level, sp);
      for (const h of chunk.hazards) hazards.push({ ...h, x: h.x + nextChunk, hit: false });
      for (const p of chunk.pickups) pickups.push({ ...p, x: p.x + nextChunk, taken: false });
      nextChunk += chunk.length;
    }
    const worldX = scroll + px, body = playerBox(worldX, y);
    for (const h of hazards) if (!h.hit && overlaps(body, liveBox(h))) { h.hit = true; damage(); }
    for (const p of pickups) {
      if (p.taken || Math.hypot(p.x - worldX, p.y - y) > 32) continue;
      p.taken = true;
      if (p.type === "coin") coins++; else if (p.type === "orb") orbs++; else { shield = 5; announce("Shield active for 5 seconds"); }
      fx.burst(px, p.y, 8, p.type === "coin" ? "#f2cc58" : p.type === "orb" ? "#be83ff" : "#69ebcc", 130, 0, 2.4);
      env.sound(760); env.cue?.("bonus");
    }
    hazards = hazards.filter((h) => h.x + h.w > scroll - 60);
    pickups = pickups.filter((p) => !p.taken && p.x > scroll - 40);
    fx.step(dt, sp * 0.6);
    invulnerable = Math.max(0, invulnerable - dt); shield = Math.max(0, shield - dt); landT = Math.max(0, landT - dt);
    hurtT = Math.max(0, hurtT - dt); shake = Math.max(0, shake - dt * 22); messageLife = Math.max(0, messageLife - dt);
  };

  const drawHazard = (ctx: CanvasRenderingContext2D, h: LiveHazard) => {
    const x = h.x - scroll, top = h.lane === 1;
    if (h.kind === "spike") {
      const base = top ? GF.ceilY : GF.floorY, tip = top ? base + h.h : base - h.h;
      rect(ctx, x - 3, top ? base : base - 6, h.w + 6, 6, "#3a2440");
      for (let i = 0; i < h.w / 34; i++) {
        const sx = x + i * 34, g = ctx.createLinearGradient(sx, base, sx + 34, tip);
        g.addColorStop(0, "#7a2a55"); g.addColorStop(0.55, "#f76b97"); g.addColorStop(1, "#ffd1e0");
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(sx, base); ctx.lineTo(sx + 17, tip); ctx.lineTo(sx + 34, base); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "#ffe3ec88"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(sx + 17, tip); ctx.lineTo(sx + 8, base); ctx.stroke();
      }
    } else if (h.kind === "gap") {
      const yy = top ? 0 : GF.floorY;
      rect(ctx, x, yy, h.w, 40, "#02040a");
      const g = ctx.createLinearGradient(0, top ? 40 : GF.floorY, 0, top ? 0 : H);
      g.addColorStop(0, "#fa678e55"); g.addColorStop(1, "#fa678e00");
      ctx.fillStyle = g; ctx.fillRect(x, yy, h.w, 40);
      for (const ex of [x - 8, x + h.w]) for (let i = 0; i < 4; i++) rect(ctx, ex, yy + i * 10 + (top ? 0 : 0), 8, 5, i % 2 ? "#1c2333" : "#f2cc58");
    } else if (h.kind === "laser") {
      const base = top ? GF.ceilY : GF.floorY, end = top ? base + h.h : base - h.h, flick = 0.6 + 0.4 * Math.sin(t * 40 + h.x);
      rect(ctx, x - 6, top ? base : base - 10, h.w + 12, 10, "#40304f");
      ctx.shadowColor = "#ff4f8b"; ctx.shadowBlur = 16;
      rect(ctx, x + h.w / 2 - 2 - flick, Math.min(base, end), 4 + flick * 2, h.h, "#ff7caf");
      ctx.shadowBlur = 0;
      rect(ctx, x + h.w / 2 - 1, Math.min(base, end), 2, h.h, "#ffe6f0");
      circle(ctx, x + h.w / 2, end, 5, "#ffd1e0");
    } else if (h.kind === "mine") {
      const cx = x + h.w / 2, cy = H / 2, pulse = 0.5 + 0.5 * Math.sin(t * 6 + h.x);
      ctx.strokeStyle = "#8b98b5"; ctx.lineWidth = 3;
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + t; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * 14, cy + Math.sin(a) * 14); ctx.lineTo(cx + Math.cos(a) * 23, cy + Math.sin(a) * 23); ctx.stroke(); }
      circle(ctx, cx, cy, 16, "#39445c");
      ctx.shadowColor = "#ff4f6f"; ctx.shadowBlur = 10 + pulse * 12; circle(ctx, cx, cy, 6 + pulse * 2, "#ff5f7f"); ctx.shadowBlur = 0;
    } else {
      const b = sawBox(h), cx = b.x - scroll + 27, cy = b.y + 27;
      rect(ctx, cx - 2, H / 2 - 100, 4, 200, "#2a3b5a");
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(t * 9);
      ctx.fillStyle = "#c9d6ea"; ctx.beginPath();
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; ctx.lineTo(Math.cos(a) * 27, Math.sin(a) * 27); ctx.lineTo(Math.cos(a + 0.26) * 19, Math.sin(a + 0.26) * 19); }
      ctx.closePath(); ctx.fill(); circle(ctx, 0, 0, 7, "#51607c"); ctx.restore();
    }
  };

  const draw = (ctx: CanvasRenderingContext2D) => {
    const sp = speed();
    ctx.save();
    if (shake > 0.2) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#07101f"); bg.addColorStop(0.5, "#0b1830"); bg.addColorStop(1, "#07101f");
    ctx.fillStyle = bg; ctx.fillRect(-10, -10, W + 20, H + 20);
    // Parallax: far pillars, mid light strips, near speed streaks.
    for (let i = 0; i < 7; i++) { const x = (((i * 180 - scroll * 0.22) % 1260) + 1260) % 1260 - 180; rect(ctx, x, GF.ceilY, 70, GF.floorY - GF.ceilY, "#0f2140"); rect(ctx, x + 30, GF.ceilY, 4, GF.floorY - GF.ceilY, "#17335c"); }
    for (let i = 0; i < 9; i++) { const x = (((i * 130 - scroll * 0.5) % 1170) + 1170) % 1170 - 130; rect(ctx, x, 150, 60, 2, "#1d4c7a"); rect(ctx, x + 40, 330, 60, 2, "#1d3f7a"); }
    ctx.globalAlpha = Math.min(0.5, sp / 1400);
    for (let i = 0; i < 10; i++) { const x = (((i * 97 - scroll * 1.3) % 970) + 970) % 970 - 70; rect(ctx, x, 90 + ((i * 53) % 300), 46 + (i % 3) * 20, 1.5, "#8fd6ff"); }
    ctx.globalAlpha = 1;
    rect(ctx, 0, 0, W, GF.ceilY, "#0d1a30"); rect(ctx, 0, GF.floorY, W, H - GF.floorY, "#0d1a30");
    for (let i = 0; i < 14; i++) { const x = (((i * 70 - scroll) % 980) + 980) % 980 - 70; rect(ctx, x, GF.floorY + 10, 36, 2, "#2266ba"); rect(ctx, x, GF.ceilY - 12, 36, 2, "#19668b"); rect(ctx, x + 60, GF.floorY, 2, 40, "#15294a"); rect(ctx, x + 60, 0, 2, GF.ceilY, "#15294a"); }
    ctx.shadowBlur = 12; ctx.shadowColor = "#20c7ed"; rect(ctx, 0, GF.ceilY - 3, W, 3, "#20c7ed");
    ctx.shadowColor = "#347dff"; rect(ctx, 0, GF.floorY, W, 3, "#347dff"); ctx.shadowBlur = 0;

    for (const h of hazards) if (h.x - scroll < W + 60) drawHazard(ctx, h);
    for (const p of pickups) {
      const x = p.x - scroll;
      if (x > W + 30) continue;
      if (p.type === "coin") { ctx.fillStyle = "#f2cc58"; ctx.beginPath(); ctx.ellipse(x, p.y, 10 * Math.abs(Math.cos(t * 5 + p.x * 0.02)) + 1.5, 10, 0, 0, Math.PI * 2); ctx.fill(); }
      else { const c = p.type === "orb" ? "#be83ff" : "#69ebcc"; ctx.shadowColor = c; ctx.shadowBlur = 16; circle(ctx, x, p.y + Math.sin(t * 3 + p.x) * 4, 10, c); ctx.shadowBlur = 0; text(ctx, p.type === "orb" ? "✧" : "S", x, p.y + 5 + Math.sin(t * 3 + p.x) * 4, 12, "#10182a", "center"); }
    }
    fx.draw(ctx);
    if (invulnerable <= 0 || Math.floor(t * 12) % 2 === 0) {
      const squash = landT > 0 ? (dir > 0 ? 2 : -2) : 0;
      man.draw(ctx, px, y + squash, { outfit: OUTFITS.runner, scale: 1.15, rotation: rot, facing: rot > Math.PI / 2 ? -1 : 1, flow: 1, glow: shield > 0 ? "#5bffd2" : "#00e5ff" });
    }
    if (shield > 0) { ctx.strokeStyle = "#6af5cb"; ctx.lineWidth = 2; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 10); ctx.beginPath(); ctx.arc(px, y, 36, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1; }
    text(ctx, `DISTANCE ${Math.floor(distance)} m`, 25, 70, 12, "#75aadd");
    text(ctx, `LEVEL ${level}   SPEED ${(sp / 240).toFixed(1)}×`, W - 25, 70, 12, "#75aadd", "right");
    if (shield > 0) text(ctx, `SHIELD ${shield.toFixed(1)}s`, 25, 90, 11, "#7cecc7");
    notice(ctx, message, messageLife);
    ctx.restore();
  };

  return {
    step, draw,
    action: (name) => { if (name === "flip" && !over) { dir = -dir; grounded = false; env.sound(340); fx.burst(px, y, 5, "#75d7ff", 90, 0, 2); } },
    hud: () => ({ score: Math.floor(score()), lives, time: Math.floor(t), level, coins, energy: 100, health: 100, distance: Math.floor(distance), boss: 0 }),
  };
}
