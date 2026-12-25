import { between, intBetween, weighted, type Rng } from "./rng";

/** Shared Gravity Flip world constants: the game and the fairness check use the same physics. */
export const GF = {
  W: 900,
  H: 480,
  floorY: 440,
  ceilY: 40,
  playerH: 56,
  playerW: 22,
  gravity: 2600,
  maxFall: 1100,
  /** Seconds of timing slack a fair pattern must leave the player. */
  reaction: 0.12,
} as const;

export type HazardKind = "spike" | "gap" | "laser" | "mine" | "saw";
/** lane 0 = floor, 1 = ceiling, 2 = floating in the middle of the tunnel. */
export type Hazard = { kind: HazardKind; lane: 0 | 1 | 2; x: number; w: number; h: number };
export type Pickup = { type: "coin" | "orb" | "shield"; x: number; y: number };
export type Chunk = { hazards: Hazard[]; pickups: Pickup[]; length: number };
export type Box = { x: number; y: number; w: number; h: number };

const travel = GF.floorY - GF.ceilY - GF.playerH;

/** Distance the body has moved t seconds after a flip (accelerate, then terminal velocity). */
export function flipDistance(t: number): number {
  const tv = GF.maxFall / GF.gravity;
  const d = t < tv ? 0.5 * GF.gravity * t * t : 0.5 * GF.gravity * tv * tv + GF.maxFall * (t - tv);
  return Math.min(travel, d);
}

/** Seconds a full floor-to-ceiling flip takes. */
export function flipTime(): number {
  const tv = GF.maxFall / GF.gravity;
  const dv = 0.5 * GF.gravity * tv * tv;
  return dv >= travel ? Math.sqrt((2 * travel) / GF.gravity) : tv + (travel - dv) / GF.maxFall;
}

/** The part of a hazard that hurts, in tunnel coordinates. */
export function hazardBox(h: Hazard): Box {
  if (h.lane === 0) return { x: h.x, y: GF.floorY - h.h, w: h.w, h: h.h };
  if (h.lane === 1) return { x: h.x, y: GF.ceilY, w: h.w, h: h.h };
  return { x: h.x, y: GF.H / 2 - h.h / 2, w: h.w, h: h.h };
}

/** The player's (slightly forgiving) hit box for a body centred at x, y. */
export function playerBox(x: number, y: number): Box {
  return { x: x - 8, y: y - 24, w: 16, h: 48 };
}

export function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

const laneY = (lane: 0 | 1) => (lane === 0 ? GF.floorY - GF.playerH / 2 : GF.ceilY + GF.playerH / 2);

/**
 * Proves a pattern can be passed: searches every sequence of "stay" and "flip" decisions at the
 * given scroll speed, with each hazard widened by the reaction slack on both sides.
 */
export function isPassable(hazards: readonly Hazard[], length: number, speed: number): boolean {
  const dx = 8;
  const dt = dx / speed;
  const slack = speed * GF.reaction;
  const boxes = hazards.map((h) => {
    const b = hazardBox(h);
    return { x: b.x - slack, y: b.y, w: b.w + slack * 2, h: b.h };
  });
  const steps = Math.ceil(flipTime() / dt);
  const safe = (x: number, y: number) => {
    const p = playerBox(x, y);
    return !boxes.some((b) => overlaps(p, b));
  };
  // State: 0 floor, 1 ceiling, 2+k rising toward the ceiling at step k, 2+steps+k falling to the floor.
  let frontier = new Set<number>([0, 1]);
  for (let i = 0; i * dx <= length; i++) {
    const x = i * dx;
    const next = new Set<number>();
    for (const s of frontier) {
      let y: number;
      if (s < 2) y = laneY(s as 0 | 1);
      else {
        const rising = s < 2 + steps;
        const k = rising ? s - 2 : s - 2 - steps;
        const d = flipDistance((k + 1) * dt);
        y = rising ? laneY(0) - d : laneY(1) + d;
      }
      if (!safe(x, y)) continue;
      if (s < 2) {
        next.add(s);
        next.add(s === 0 ? 2 : 2 + steps);
      } else {
        const rising = s < 2 + steps;
        const k = rising ? s - 2 : s - 2 - steps;
        next.add(k + 1 >= steps ? (rising ? 1 : 0) : s + 1);
      }
    }
    if (!next.size) return false;
    frontier = next;
  }
  return true;
}

type Pattern = "spikes" | "gap" | "laser" | "double" | "zigzag" | "corridor" | "saw";

function build(rng: Rng, level: number, speed: number): Chunk {
  const hazards: Hazard[] = [];
  const pickups: Pickup[] = [];
  const switchDist = speed * (flipTime() + 0.34);
  const breathe = Math.max(0.3, 1.25 - level * 0.07);
  let x = switchDist * 0.6;
  let lastLane: 0 | 1 | null = null;
  const lane = (): 0 | 1 => (rng() < 0.5 ? 0 : 1);
  const other = (l: 0 | 1): 0 | 1 => (l === 0 ? 1 : 0);
  const coinY = (l: 0 | 1) => (l === 0 ? GF.floorY - 34 : GF.ceilY + 34);
  const place = (kind: HazardKind, l: 0 | 1, w: number, h: number) => {
    if (lastLane !== null && lastLane !== l) x += switchDist;
    hazards.push({ kind, lane: l, x, w, h });
    // Reward the safe side with a short coin trail.
    if (rng() < 0.6) for (let i = 0; i < 3; i++) pickups.push({ type: "coin", x: x + w / 2 - 36 + i * 36, y: coinY(other(l)) });
    x += w;
    lastLane = l;
  };
  const lanePiece = (l: 0 | 1) => {
    const kind = weighted<HazardKind>(rng, [["spike", 5], ["gap", level >= 2 ? 3 : 1], ["laser", level >= 3 ? 2 : 0]]);
    if (kind === "spike") place("spike", l, 34 * intBetween(rng, 1, Math.min(4, 1 + Math.ceil(level / 2))), 50);
    else if (kind === "gap") place("gap", l, between(rng, 90, 150 + Math.min(60, level * 8)), 14);
    else place("laser", l, 16, between(rng, 90, 150));
  };
  const count = intBetween(rng, 2, 3 + Math.min(3, Math.floor(level / 3)));
  for (let n = 0; n < count; n++) {
    const pattern = weighted<Pattern>(rng, [
      ["spikes", 4], ["gap", 2], ["laser", level >= 3 ? 2 : 0], ["double", level >= 2 ? 3 : 0],
      ["zigzag", level >= 4 ? 2 : 0], ["corridor", level >= 3 ? 2 : 0], ["saw", level >= 5 ? 2 : 0],
    ]);
    if (pattern === "double" || pattern === "zigzag") {
      let l = lane();
      for (let i = 0; i < (pattern === "double" ? 2 : 3); i++) { lanePiece(l); l = other(l); }
    } else if (pattern === "corridor") {
      const l = lane();
      const start = x + (lastLane !== null && lastLane !== l ? switchDist : 0);
      place("spike", l, 34 * intBetween(rng, 5, 8), 50);
      hazards.push({ kind: "mine", lane: 2, x: (start + x) / 2 - 23, w: 46, h: 46 });
    } else if (pattern === "saw") {
      // A saw sweeps the middle of the tunnel: stay on a lane until it has passed.
      x += switchDist * 0.5;
      hazards.push({ kind: "saw", lane: 2, x, w: 54, h: 190 });
      x += 54 + switchDist * 0.5;
    } else if (pattern === "gap") place("gap", lane(), between(rng, 90, 170), 14);
    else if (pattern === "laser") place("laser", lane(), 16, between(rng, 90, 150));
    else place("spike", lane(), 34 * intBetween(rng, 1, 3), 50);
    if (rng() < 0.3) pickups.push({ type: rng() < 0.3 ? "shield" : "orb", x: x + speed * 0.2, y: GF.H / 2 + between(rng, -70, 70) });
    x += speed * between(rng, 0.25, 0.25 + breathe);
  }
  return { hazards, pickups, length: x + switchDist * 0.4 };
}

/**
 * Builds the next stretch of tunnel. Patterns vary with the level, and every chunk is checked
 * with isPassable at the current speed and a faster one before it is used.
 */
export function generateChunk(rng: Rng, level: number, speed: number): Chunk {
  for (let attempt = 0; attempt < 12; attempt++) {
    const chunk = build(rng, level, speed);
    if (isPassable(chunk.hazards, chunk.length, speed) && isPassable(chunk.hazards, chunk.length, speed * 1.12)) return chunk;
  }
  // A single low spike is always passable; used only if every attempt above failed.
  const safeLength = speed * 2.4;
  return { hazards: [{ kind: "spike", lane: rng() < 0.5 ? 0 : 1, x: safeLength / 2, w: 34, h: 50 }], pickups: [], length: safeLength };
}
