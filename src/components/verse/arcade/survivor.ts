import { enemyPoints } from "@/lib/verse/rules";
import { between, intBetween, mulberry32, pick, randomSeed, weighted } from "@/lib/verse/rng";
import { Humanoid, OUTFITS, Particles, type Anim } from "./character";
import { W, H, circle, held, notice, rect, rounded, text, type Engine, type Env } from "./types";

type Enemy = { x: number; y: number; vx: number; vy: number; type: string; hp: number; max: number; r: number; side: number; flash: number; seed: number };
type Bullet = { x: number; y: number; vx: number; vy: number; dead: boolean };
type Obstacle = { x: number; y: number; w: number; h: number; kind: "crate" | "pillar" | "wall" | "barrel"; hp: number };
type Trap = { x: number; y: number; r: number; kind: "spikes" | "toxic"; phase: number; grow: number };
type Meteor = { x: number; y: number; t: number };
type Drop = { x: number; y: number; type: "health" | "shield" };
export type Scenario = "Standard" | "Swarm" | "Blackout" | "Meteor storm" | "Toxic leak";

const TOP = 60, PR = 13, MAX_SPEED = 215;
const SPIKE_CYCLE = 3.2;
/** Spike plates rest, flash a warning, then strike: the warning always comes first. */
export function spikeState(time: number, phase: number): "safe" | "warn" | "active" {
  const c = (((time + phase) % SPIKE_CYCLE) + SPIKE_CYCLE) % SPIKE_CYCLE;
  return c < 1.8 ? "safe" : c < 2.4 ? "warn" : "active";
}

/** Pushes a circle out of a rectangle; returns the push direction, or null when they do not touch. */
function pushOut(p: { x: number; y: number }, r: number, o: Obstacle): { nx: number; ny: number } | null {
  const cx = Math.max(o.x, Math.min(o.x + o.w, p.x)), cy = Math.max(o.y, Math.min(o.y + o.h, p.y));
  let dx = p.x - cx, dy = p.y - cy;
  const dist = Math.hypot(dx, dy);
  if (dist >= r) return null;
  if (dist < 0.001) {
    // Centre is inside: leave through the nearest side.
    const sides = [p.x - o.x, o.x + o.w - p.x, p.y - o.y, o.y + o.h - p.y], m = Math.min(...sides);
    if (m === sides[0]) { p.x = o.x - r; return { nx: -1, ny: 0 }; }
    if (m === sides[1]) { p.x = o.x + o.w + r; return { nx: 1, ny: 0 }; }
    if (m === sides[2]) { p.y = o.y - r; return { nx: 0, ny: -1 }; }
    p.y = o.y + o.h + r; return { nx: 0, ny: 1 };
  }
  dx /= dist; dy /= dist;
  p.x = cx + dx * r; p.y = cy + dy * r;
  return { nx: dx, ny: dy };
}

/**
 * Random arena furniture for a wave. Pieces keep a wide corridor between each other and stay
 * clear of the player, so the arena can never be sealed off.
 */
export function layoutArena(rng: () => number, wave: number, player: { x: number; y: number }): Obstacle[] {
  const out: Obstacle[] = [], want = 4 + Math.min(4, Math.floor(wave / 2));
  for (let tries = 0; tries < 120 && out.length < want; tries++) {
    const kind = weighted<Obstacle["kind"]>(rng, [["crate", 4], ["pillar", 3], ["wall", 2], ["barrel", wave >= 2 ? 2 : 0]]);
    const tall = rng() < 0.5;
    const w = kind === "crate" ? between(rng, 44, 66) : kind === "pillar" ? 38 : kind === "barrel" ? 28 : tall ? 26 : 110;
    const h = kind === "crate" ? w * 0.8 : kind === "pillar" ? 38 : kind === "barrel" ? 28 : tall ? 100 : 26;
    const o: Obstacle = { x: between(rng, 90, W - 90 - w), y: between(rng, TOP + 50, H - 70 - h), w, h, kind, hp: kind === "barrel" ? 50 : 0 };
    const gap = 58;
    const crowded = out.some((b) => o.x < b.x + b.w + gap && o.x + o.w + gap > b.x && o.y < b.y + b.h + gap && o.y + o.h + gap > b.y);
    const nearPlayer = Math.hypot(o.x + w / 2 - player.x, o.y + h / 2 - player.y) < 120;
    if (!crowded && !nearPlayer) out.push(o);
  }
  return out;
}

export function createSurvivor(env: Env): Engine {
  const d = env.difficulty, rng = mulberry32(randomSeed()), man = new Humanoid(), fx = new Particles();
  let t = 0, score = 0, health = 100, energy = 100, perfect = true, over = false, wave = 1, waveSpawned = false, intermission = 1.2;
  let x = W / 2, y = H / 2 + 40, vx = 0, vy = 0, facing = 1, aim = 0, invulnerable = 0, shield = 0, hurtT = 0, shake = 0;
  let shotCooldown = 0, dashCooldown = 0, dashT = 0, dashX = 1, dashY = 0, blast = 0, bossHp = 0, bossMax = 1, slow = 0;
  let enemies: Enemy[] = [], bullets: Bullet[] = [], obstacles: Obstacle[] = [], traps: Trap[] = [], meteors: Meteor[] = [], drops: Drop[] = [];
  let scenario: Scenario = "Standard", meteorClock = 0, message = "", messageLife = 0;
  const announce = (s: string) => { message = s; messageLife = 3; };

  const hurt = (amount: number, why?: string) => {
    if (invulnerable > 0 || shield > 0 || over) return;
    health -= amount; invulnerable = 0.8; hurtT = 0.25; shake = 7; perfect = false;
    fx.burst(x, y - 20, 10, "#ff6b83", 160); env.sound(90); env.cue?.("wrong");
    if (why) announce(why);
    if (health <= 0) { over = true; env.end(false, { score, perfect, metric: wave - 1 }); }
  };
  const explode = (ex: number, ey: number) => {
    fx.burst(ex, ey, 28, "#ffb347", 320, 0, 4); fx.burst(ex, ey, 14, "#fff1ae", 200, 0, 3); shake = 9; env.sound(70);
    for (const e of enemies) if (Math.hypot(e.x - ex, e.y - ey) < 95) { e.hp -= 80; e.flash = 0.15; }
    for (const o of obstacles) if (o.kind === "barrel" && o.hp > 0 && Math.hypot(o.x + 14 - ex, o.y + 14 - ey) < 95) o.hp = Math.min(o.hp, 1);
    if (Math.hypot(x - ex, y - ey) < 85) hurt(20, "Caught in a barrel blast!");
  };

  const startWave = () => {
    waveSpawned = true;
    const bossWave = wave % 5 === 0 || env.mode === "Boss challenge";
    scenario = wave === 1 || bossWave ? "Standard" : pick<Scenario>(rng, ["Standard", "Swarm", "Blackout", "Meteor storm", "Toxic leak"]);
    obstacles = layoutArena(rng, wave, { x, y });
    traps = [];
    const trapCount = Math.min(5, Math.floor(wave / 2) + (scenario === "Toxic leak" ? 3 : 0));
    for (let tries = 0; tries < 80 && traps.length < trapCount; tries++) {
      const trap: Trap = { x: between(rng, 80, W - 80), y: between(rng, TOP + 50, H - 60), r: 26, kind: scenario === "Toxic leak" || rng() < 0.35 ? "toxic" : "spikes", phase: between(rng, 0, SPIKE_CYCLE), grow: scenario === "Toxic leak" ? 1 : 0 };
      const blocked = Math.hypot(trap.x - x, trap.y - y) < 130 || traps.some((o) => Math.hypot(o.x - trap.x, o.y - trap.y) < 120) || obstacles.some((o) => trap.x > o.x - 40 && trap.x < o.x + o.w + 40 && trap.y > o.y - 40 && trap.y < o.y + o.h + 40);
      if (!blocked) traps.push(trap);
    }
    const count = Math.round((3 + wave * 2 + d * 2) * (scenario === "Swarm" ? 1.6 : 1));
    for (let i = 0; i < count; i++) {
      let type = i % 5 === 0 && wave >= 3 ? "exploder" : i % 4 === 0 && wave >= 2 ? "tank" : i % 3 === 0 ? "runner" : "chaser";
      if (scenario === "Swarm") type = i % 2 ? "runner" : "chaser";
      if (wave >= 4 && i === 1 && scenario !== "Swarm") type = "elite";
      if (bossWave && i === 0) type = "boss";
      let ex = 0, ey = 0;
      // Enemies enter from the edges, never right next to the player.
      for (let tries = 0; tries < 20; tries++) {
        const edge = intBetween(rng, 0, 3);
        ex = edge === 0 ? 24 : edge === 1 ? W - 24 : between(rng, 30, W - 30);
        ey = edge === 2 ? TOP + 14 : edge === 3 ? H - 24 : between(rng, TOP + 14, H - 24);
        if (Math.hypot(ex - x, ey - y) > 230) break;
      }
      const base = type === "boss" ? 300 + wave * 40 : type === "tank" ? 80 : type === "elite" ? 120 : 35;
      const hp = scenario === "Swarm" ? base * 0.7 : base;
      enemies.push({ x: ex, y: ey, vx: 0, vy: 0, type, hp, max: hp, r: type === "boss" ? 30 : type === "tank" ? 17 : 12, side: rng() < 0.5 ? -1 : 1, flash: 0, seed: rng() * 10 });
    }
    announce(scenario === "Standard" ? `Wave ${wave} incoming` : `Wave ${wave} · ${scenario}`);
  };

  const attack = () => {
    if (shotCooldown > 0 || over) return;
    shotCooldown = 0.2;
    let tx = env.pointer.x, ty = env.pointer.y;
    if (env.keys.has("TouchAttack")) { const near = [...enemies].sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]; if (near) { tx = near.x; ty = near.y - 8; } }
    const ox = x, oy = y - 18, angle = Math.atan2(ty - oy, tx - ox);
    facing = Math.cos(angle) >= 0 ? 1 : -1;
    bullets.push({ x: ox + Math.cos(angle) * 16, y: oy + Math.sin(angle) * 16, vx: Math.cos(angle) * 640, vy: Math.sin(angle) * 640, dead: false });
    fx.burst(ox + Math.cos(angle) * 22, oy + Math.sin(angle) * 22, 3, "#fff1ae", 80, 0, 2);
    env.sound(550);
  };

  const step = (dt: number) => {
    if (over) return;
    t += dt;
    energy = Math.min(100, energy + dt * 6);
    invulnerable = Math.max(0, invulnerable - dt); shield = Math.max(0, shield - dt); hurtT = Math.max(0, hurtT - dt);
    shotCooldown -= dt; dashCooldown -= dt; blast = Math.max(0, blast - dt); shake = Math.max(0, shake - dt * 24); messageLife = Math.max(0, messageLife - dt);
    fx.step(dt);

    // Momentum: build up to full speed, slide to a stop, slower in toxic pools.
    const ix = (held(env.keys, "KeyD", "ArrowRight") ? 1 : 0) - (held(env.keys, "KeyA", "ArrowLeft") ? 1 : 0);
    const iy = (held(env.keys, "KeyS", "ArrowDown") ? 1 : 0) - (held(env.keys, "KeyW", "ArrowUp") ? 1 : 0);
    const len = Math.hypot(ix, iy) || 1, cap = MAX_SPEED * (slow > 0 ? 0.6 : 1);
    if (dashT > 0) { dashT -= dt; vx = dashX * 620; vy = dashY * 620; if (Math.random() < 0.5) fx.burst(x, y - 14, 1, "#b8ffd9", 30, 0, 3); }
    else {
      vx += (ix / len) * 1500 * dt; vy += (iy / len) * 1500 * dt;
      if (!ix) vx -= Math.sign(vx) * Math.min(Math.abs(vx), 1300 * dt);
      if (!iy) vy -= Math.sign(vy) * Math.min(Math.abs(vy), 1300 * dt);
      const sp = Math.hypot(vx, vy); if (sp > cap) { vx = (vx / sp) * cap; vy = (vy / sp) * cap; }
    }
    const me = { x: x + vx * dt, y: y + vy * dt };
    for (const o of obstacles) if (o.hp >= 0) { const n = pushOut(me, PR, o); if (n) { const dot = vx * n.nx + vy * n.ny; if (dot < 0) { vx -= dot * n.nx; vy -= dot * n.ny; } } }
    x = Math.max(25, Math.min(W - 25, me.x)); y = Math.max(TOP + 10, Math.min(H - 22, me.y));
    slow = Math.max(0, slow - dt);
    if (held(env.keys, "MouseAttack", "TouchAttack")) attack();
    if (!env.keys.has("TouchAttack")) { const a = Math.atan2(env.pointer.y - (y - 18), env.pointer.x - x); if (Math.abs(env.pointer.x - x) > 6) facing = Math.cos(a) >= 0 ? 1 : -1; aim = Math.atan2(Math.sin(a), Math.abs(Math.cos(a))); }

    if (!waveSpawned) { intermission -= dt; if (intermission <= 0) startWave(); }
    const pace = 1 + d * 0.18 + wave * 0.04;
    for (const e of enemies) {
      e.flash = Math.max(0, e.flash - dt);
      const angle = Math.atan2(y - e.y, x - e.x), base = e.type === "tank" ? 38 : e.type === "runner" ? 100 : e.type === "boss" ? 35 : 65;
      const sp = base * pace * (e.type === "boss" && Math.floor(t * 2) % 8 === 0 ? 2 : 1);
      // Steer toward the player with a little inertia, sliding around whatever is in the way.
      e.vx += (Math.cos(angle) * sp - e.vx) * Math.min(1, dt * 5); e.vy += (Math.sin(angle) * sp - e.vy) * Math.min(1, dt * 5);
      const pos = { x: e.x + e.vx * dt, y: e.y + e.vy * dt };
      for (const o of obstacles) { const n = pushOut(pos, e.r, o); if (n && Math.cos(angle) * n.nx + Math.sin(angle) * n.ny < -0.5) { pos.x += -n.ny * e.side * sp * dt; pos.y += n.nx * e.side * sp * dt; } }
      for (const other of enemies) { if (other === e) continue; const dx = pos.x - other.x, dy = pos.y - other.y, dist = Math.hypot(dx, dy), min = e.r + other.r; if (dist > 0.01 && dist < min) { pos.x += (dx / dist) * (min - dist) * 0.5; pos.y += (dy / dist) * (min - dist) * 0.5; } }
      e.x = Math.max(16, Math.min(W - 16, pos.x)); e.y = Math.max(TOP + 6, Math.min(H - 16, pos.y));
      if (Math.hypot(e.x - x, e.y - y) < e.r + PR - 2) {
        const before = health;
        hurt(e.type === "tank" ? 22 : e.type === "boss" ? 30 : e.type === "exploder" ? 35 : e.type === "elite" ? 24 : 12);
        if (health < before && e.type === "exploder") e.hp = 0;
      }
    }
    for (const b of bullets) {
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.x < 0 || b.x > W || b.y < TOP - 10 || b.y > H) b.dead = true;
      for (const o of obstacles) if (!b.dead && b.x > o.x && b.x < o.x + o.w && b.y > o.y - 22 && b.y < o.y + o.h) { b.dead = true; fx.burst(b.x, b.y, 4, o.kind === "barrel" ? "#ffb347" : "#c8d4e6", 90, 0, 2); if (o.kind === "barrel") o.hp -= 25; }
      for (const e of enemies) if (!b.dead && Math.hypot(e.x - b.x, e.y - 8 - b.y) < e.r + 6) { e.hp -= 25; e.flash = 0.1; e.vx += b.vx * 0.12; e.vy += b.vy * 0.12; b.dead = true; fx.burst(b.x, b.y, 4, "#d3ff9f", 100, 0, 2); }
    }
    bullets = bullets.filter((b) => !b.dead);
    for (const o of obstacles) if (o.kind === "barrel" && o.hp <= 0 && o.hp > -100) { o.hp = -100; explode(o.x + 14, o.y + 14); }
    obstacles = obstacles.filter((o) => o.hp > -100);

    for (const trap of traps) {
      if (trap.kind === "toxic") {
        if (trap.grow) trap.r = Math.min(64, trap.r + dt * 2.2);
        if (Math.hypot(trap.x - x, (trap.y - y) * 1.6) < trap.r) { slow = 0.2; if (invulnerable <= 0 && shield <= 0) { health -= 14 * dt; perfect = false; if (health <= 0) { over = true; env.end(false, { score, perfect, metric: wave - 1 }); return; } } }
      } else if (spikeState(t, trap.phase) === "active") {
        if (Math.hypot(trap.x - x, trap.y - y) < trap.r + 4) hurt(15, "Spike plate! Watch for the warning flash.");
        for (const e of enemies) if (Math.hypot(trap.x - e.x, trap.y - e.y) < trap.r) e.hp -= 60 * dt;
      }
    }
    if (scenario === "Meteor storm" && waveSpawned) {
      meteorClock -= dt;
      if (meteorClock <= 0) { meteorClock = Math.max(0.8, 1.6 - wave * 0.05); meteors.push({ x: Math.max(50, Math.min(W - 50, x + between(rng, -130, 130))), y: Math.max(TOP + 40, Math.min(H - 40, y + between(rng, -110, 110))), t: 1.1 }); }
    }
    for (const m of meteors) {
      m.t -= dt;
      if (m.t <= 0) { fx.burst(m.x, m.y, 22, "#ff8a4c", 260, 0, 4); shake = 6; env.sound(80); if (Math.hypot(m.x - x, m.y - y) < 50) hurt(18, "Meteor strike! Leave the marked circle."); for (const e of enemies) if (Math.hypot(m.x - e.x, m.y - e.y) < 54) { e.hp -= 60; e.flash = 0.15; } }
    }
    meteors = meteors.filter((m) => m.t > 0);

    enemies = enemies.filter((e) => {
      if (e.hp > 0) return true;
      score += enemyPoints(e.type);
      fx.burst(e.x, e.y - 6, e.type === "boss" ? 40 : 12, e.type === "exploder" ? "#ffbb64" : "#fb5f83", 180, 0, 3);
      if (e.type === "exploder") explode(e.x, e.y);
      if (rng() < 0.23) drops.push({ x: e.x, y: e.y, type: rng() < 0.55 ? "health" : "shield" });
      return false;
    });
    for (const p of drops) if (Math.hypot(p.x - x, p.y - y) < 26) { if (p.type === "health") health = Math.min(100, health + 25); else shield = 4; p.x = -999; env.sound(700); env.cue?.("bonus"); }
    drops = drops.filter((p) => p.x > -900);
    if (waveSpawned && enemies.length === 0) {
      score += 150; wave++; waveSpawned = false; intermission = 1.6; energy = Math.min(100, energy + 35); meteors = [];
      env.cue?.("level");
      if ((env.mode === "Wave challenge" && wave > 5) || (env.mode === "Boss challenge" && wave > 3)) { over = true; env.end(true, { score, perfect, metric: wave - 1 }); return; }
      announce("Wave cleared — the arena is shifting");
    }
    score += dt * 5;
    const boss = enemies.find((e) => e.type === "boss"); bossHp = boss?.hp ?? 0; if (boss) bossMax = boss.max;

    const speed = Math.hypot(vx, vy);
    let anim: Anim = "idle";
    if (hurtT > 0) anim = "hurt"; else if (dashT > 0) anim = "jump"; else if (speed > 120) anim = "run"; else if (speed > 14) anim = "walk";
    man.update(dt, anim, Math.max(0.5, speed / MAX_SPEED));
  };

  const drawMonster = (ctx: CanvasRenderingContext2D, e: Enemy) => {
    const colour = e.flash > 0 ? "#ffffff" : e.type === "boss" ? "#bd79ff" : e.type === "tank" ? "#ffa55a" : e.type === "exploder" ? "#ffbb64" : e.type === "elite" ? "#fb85b9" : "#fb5f83";
    const bob = Math.sin(t * 9 + e.seed) * 2, r = e.r, angle = Math.atan2(y - e.y, x - e.x);
    ctx.fillStyle = "#00000055"; ctx.beginPath(); ctx.ellipse(e.x, e.y + 4, r * 1.1, r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.translate(e.x, e.y - 8 + bob); ctx.rotate(angle);
    ctx.strokeStyle = colour; ctx.lineWidth = 3; ctx.lineCap = "round";
    for (const side of [-1, 1]) for (let i = 0; i < 3; i++) { const k = Math.sin(t * 12 + i * 2 + e.seed) * 3; ctx.beginPath(); ctx.moveTo(-r / 2 + (i * r) / 2, side * r * 0.6); ctx.lineTo(-r + (i * r) / 2 + k, side * (r + 5)); ctx.lineTo(-r + (i * r) / 2 - 5 + k, side * (r + 9)); ctx.stroke(); }
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 2, 0, 0, r); g.addColorStop(0, "#ffffffcc"); g.addColorStop(0.35, colour); g.addColorStop(1, colour);
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.72, 0, 0, Math.PI * 2); ctx.fill();
    if (["boss", "elite", "tank"].includes(e.type)) { ctx.fillStyle = "#394359"; ctx.beginPath(); ctx.moveTo(-r, -r * 0.4); ctx.lineTo(-r * 0.4, -r * 0.85); ctx.lineTo(0, -r * 0.45); ctx.lineTo(-r * 0.2, 0); ctx.lineTo(0, r * 0.45); ctx.lineTo(-r * 0.4, r * 0.85); ctx.lineTo(-r, r * 0.4); ctx.closePath(); ctx.fill(); }
    if (e.type === "exploder") { ctx.shadowColor = "#ff5f3c"; ctx.shadowBlur = 10 + Math.sin(t * 14) * 6; circle(ctx, -r * 0.2, 0, 4, "#ff5f3c"); ctx.shadowBlur = 0; }
    ctx.shadowColor = "#fff1ae"; ctx.shadowBlur = scenario === "Blackout" ? 12 : 0;
    circle(ctx, r * 0.5, -r * 0.3, 3, "#fff1ae"); circle(ctx, r * 0.5, r * 0.3, 3, "#fff1ae"); ctx.shadowBlur = 0;
    ctx.strokeStyle = "#301329"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(r * 0.72, -3); ctx.lineTo(r * 0.95, 0); ctx.lineTo(r * 0.72, 3); ctx.stroke();
    ctx.restore();
    if (e.type === "tank" || e.type === "elite" || e.type === "boss") { rect(ctx, e.x - 18, e.y - r - 22, 36, 3, "#00000066"); rect(ctx, e.x - 18, e.y - r - 22, Math.max(0, (e.hp / e.max) * 36), 3, colour); }
  };

  const drawObstacle = (ctx: CanvasRenderingContext2D, o: Obstacle) => {
    const lift = o.kind === "barrel" ? 22 : 26;
    ctx.fillStyle = "#00000050"; ctx.fillRect(o.x + 4, o.y + o.h - 4, o.w + 4, 10);
    if (o.kind === "barrel") {
      const cx = o.x + 14;
      rounded(ctx, o.x, o.y - lift + 8, 28, o.h + lift - 8, 6, "#b3432f"); rect(ctx, o.x, o.y - 2, 28, 4, "#f2cc58"); rect(ctx, o.x, o.y + 12, 28, 3, "#7a2a1c");
      ctx.fillStyle = "#d9614a"; ctx.beginPath(); ctx.ellipse(cx, o.y - lift + 10, 14, 6, 0, 0, Math.PI * 2); ctx.fill(); text(ctx, "!", cx, o.y + 9, 12, "#fff1ae", "center");
      return;
    }
    const top = o.kind === "crate" ? "#8a6a45" : o.kind === "pillar" ? "#6f7d96" : "#56627a", front = o.kind === "crate" ? "#5e4630" : o.kind === "pillar" ? "#4a556b" : "#3b455a";
    rect(ctx, o.x, o.y + o.h - lift, o.w, lift, front); rect(ctx, o.x, o.y - lift, o.w, o.h, top);
    ctx.strokeStyle = "#00000040"; ctx.lineWidth = 1.5; ctx.strokeRect(o.x + 1, o.y - lift + 1, o.w - 2, o.h - 2);
    if (o.kind === "crate") { ctx.beginPath(); ctx.moveTo(o.x + 3, o.y - lift + 3); ctx.lineTo(o.x + o.w - 3, o.y - lift + o.h - 3); ctx.moveTo(o.x + o.w - 3, o.y - lift + 3); ctx.lineTo(o.x + 3, o.y - lift + o.h - 3); ctx.stroke(); }
  };

  const draw = (ctx: CanvasRenderingContext2D) => {
    ctx.save();
    if (shake > 0.2) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#0a1620"); g.addColorStop(1, "#0f2420");
    ctx.fillStyle = g; ctx.fillRect(-10, -10, W + 20, H + 20);
    ctx.strokeStyle = "#1d3a3460"; ctx.lineWidth = 1;
    for (let gx = 0; gx <= W; gx += 60) { ctx.beginPath(); ctx.moveTo(gx, TOP); ctx.lineTo(gx, H); ctx.stroke(); }
    for (let gy = TOP; gy <= H; gy += 42) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke(); }
    rect(ctx, 0, TOP - 4, W, 4, "#255f50"); ctx.strokeStyle = "#2a6b5a"; ctx.lineWidth = 3; ctx.strokeRect(14, TOP + 2, W - 28, H - TOP - 14);

    for (const trap of traps) {
      if (trap.kind === "toxic") {
        const tg = ctx.createRadialGradient(trap.x, trap.y, 4, trap.x, trap.y, trap.r); tg.addColorStop(0, "#9dff5c99"); tg.addColorStop(1, "#3d7a1c22");
        ctx.fillStyle = tg; ctx.beginPath(); ctx.ellipse(trap.x, trap.y, trap.r, trap.r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
        for (let k = 0; k < 3; k++) { const s = (t * 0.6 + k / 3 + trap.phase) % 1; ctx.globalAlpha = 1 - s; circle(ctx, trap.x + Math.sin(k * 2.1 + trap.phase) * trap.r * 0.5, trap.y - s * 16, 2 + s * 3, "#c9ff8f"); } ctx.globalAlpha = 1;
      } else {
        const state = spikeState(t, trap.phase);
        rounded(ctx, trap.x - trap.r, trap.y - trap.r * 0.62, trap.r * 2, trap.r * 1.24, 5, state === "warn" && Math.floor(t * 10) % 2 ? "#7a2f3a" : "#243040");
        ctx.strokeStyle = state === "safe" ? "#3c4c63" : "#ff6b83"; ctx.lineWidth = 2; ctx.strokeRect(trap.x - trap.r + 3, trap.y - trap.r * 0.62 + 3, trap.r * 2 - 6, trap.r * 1.24 - 6);
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j += 2) { const sx = trap.x + i * 15, sy = trap.y + j * 7, hgt = state === "active" ? 16 : state === "warn" ? 4 : 1; ctx.fillStyle = "#d7e1f0"; ctx.beginPath(); ctx.moveTo(sx - 4, sy + 3); ctx.lineTo(sx, sy + 3 - hgt); ctx.lineTo(sx + 4, sy + 3); ctx.closePath(); ctx.fill(); }
      }
    }
    for (const m of meteors) { const k = 1 - m.t / 1.1; ctx.strokeStyle = "#ff8a4c"; ctx.lineWidth = 2; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 20); ctx.beginPath(); ctx.ellipse(m.x, m.y, 48, 30, 0, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 0.25; ctx.fillStyle = "#ff8a4c"; ctx.beginPath(); ctx.ellipse(m.x, m.y, 48 * k, 30 * k, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; circle(ctx, m.x + (1 - k) * 120, m.y - (1 - k) * 420, 9, "#ffd9a8"); }
    for (const p of drops) { ctx.shadowColor = p.type === "health" ? "#65efa4" : "#83bfff"; ctx.shadowBlur = 12; circle(ctx, p.x, p.y - 6 + Math.sin(t * 4 + p.x) * 2, 11, p.type === "health" ? "#65efa4" : "#83bfff"); ctx.shadowBlur = 0; text(ctx, p.type === "health" ? "+" : "S", p.x, p.y - 1 + Math.sin(t * 4 + p.x) * 2, 14, "#142034", "center"); }

    // Depth sort: things lower on screen are drawn in front.
    const layers: { z: number; paint: () => void }[] = [];
    for (const o of obstacles) layers.push({ z: o.y + o.h, paint: () => drawObstacle(ctx, o) });
    for (const e of enemies) layers.push({ z: e.y, paint: () => drawMonster(ctx, e) });
    layers.push({ z: y, paint: () => {
      ctx.fillStyle = "#00000060"; ctx.beginPath(); ctx.ellipse(x, y + 3, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
      if (invulnerable <= 0 || Math.floor(t * 14) % 2 === 0) man.draw(ctx, x, y - 25, { outfit: OUTFITS.survivor, facing, aim: hurtT > 0 || dashT > 0 ? null : aim, flow: Math.hypot(vx, vy) / MAX_SPEED, glow: shield > 0 ? "#6dafff" : null });
      if (shield > 0) { ctx.strokeStyle = "#6dafff"; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y - 24, 24, 34, 0, 0, Math.PI * 2); ctx.stroke(); }
    } });
    layers.sort((a, b) => a.z - b.z).forEach((l) => l.paint());
    for (const b of bullets) { ctx.strokeStyle = "#d3ff9f"; ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - b.vx * 0.018, b.y - b.vy * 0.018); ctx.stroke(); }
    fx.draw(ctx);
    if (blast > 0) { ctx.strokeStyle = "#c2ffd9"; ctx.lineWidth = 4; ctx.globalAlpha = blast / 0.4; ctx.beginPath(); ctx.arc(x, y - 14, 180 * (1 - blast / 0.4), 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1; }
    if (scenario === "Blackout" && waveSpawned) { const dg = ctx.createRadialGradient(x, y - 20, 90, x, y - 20, 230); dg.addColorStop(0, "rgba(2,5,10,0)"); dg.addColorStop(1, "rgba(2,5,10,0.94)"); ctx.fillStyle = dg; ctx.fillRect(-10, TOP, W + 20, H); }
    rect(ctx, 0, 0, W, TOP - 4, "#08121a");
    text(ctx, `WAVE ${wave}   ENEMIES ${enemies.length}`, 24, 36, 13, "#78d7b1");
    text(ctx, scenario.toUpperCase(), W - 24, 36, 12, scenario === "Standard" ? "#4f7f70" : "#ffb347", "right");
    if (dashCooldown > 0) text(ctx, `DASH ${dashCooldown.toFixed(1)}s`, 240, 36, 11, "#5f8f80");
    if (bossHp > 0) { text(ctx, `BOSS ${Math.ceil(bossHp)}`, W / 2, 28, 12, "#cc99ff", "center"); rounded(ctx, W / 2 - 110, 36, 220, 7, 3, "#30243e"); rounded(ctx, W / 2 - 110, 36, Math.max(0, (bossHp / bossMax) * 220), 7, 3, "#bd79ff"); }
    notice(ctx, message, messageLife);
    ctx.restore();
  };

  return {
    step, draw,
    action: (name) => {
      if (over) return;
      if (name === "attack") attack();
      if (name === "special" && energy >= 40) { energy -= 40; blast = 0.4; for (const e of enemies) if (Math.hypot(e.x - x, e.y - y) < 180) { e.hp -= 100; e.flash = 0.15; } env.sound(120); }
      if (name === "dash" && dashCooldown <= 0) {
        const ix = (held(env.keys, "KeyD", "ArrowRight") ? 1 : 0) - (held(env.keys, "KeyA", "ArrowLeft") ? 1 : 0), iy = (held(env.keys, "KeyS", "ArrowDown") ? 1 : 0) - (held(env.keys, "KeyW", "ArrowUp") ? 1 : 0);
        const a = ix || iy ? Math.atan2(iy, ix) : facing > 0 ? 0 : Math.PI;
        dashX = Math.cos(a); dashY = Math.sin(a); dashT = 0.18; dashCooldown = 2; invulnerable = Math.max(invulnerable, 0.5); env.sound(300);
      }
    },
    hud: () => ({ score: Math.floor(score), lives: 3, time: Math.floor(t), level: wave, coins: 0, energy: Math.floor(energy), health: Math.max(0, Math.floor(health)), distance: 0, boss: Math.ceil(bossHp) }),
  };
}
