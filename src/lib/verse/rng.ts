/** Small seeded random helpers so game content can be generated, replayed and tested. */
export type Rng = () => number;

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomSeed(): number {
  return Math.floor(Math.random() * 0xffffffff);
}

export function between(rng: Rng, lo: number, hi: number): number {
  return lo + rng() * (hi - lo);
}

export function intBetween(rng: Rng, lo: number, hi: number): number {
  return Math.floor(between(rng, lo, hi + 1));
}

export function pick<T>(rng: Rng, items: readonly T[]): T {
  const item = items[Math.floor(rng() * items.length)];
  if (item === undefined) throw new Error("Cannot pick from an empty list");
  return item;
}

export function shuffle<T>(rng: Rng, items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const a = out[i] as T;
    out[i] = out[j] as T;
    out[j] = a;
  }
  return out;
}

/** Weighted choice: entries of [item, weight]; zero or negative weights are skipped. */
export function weighted<T>(rng: Rng, entries: readonly (readonly [T, number])[]): T {
  const usable = entries.filter(([, w]) => w > 0);
  const total = usable.reduce((n, [, w]) => n + w, 0);
  let roll = rng() * total;
  for (const [item, w] of usable) {
    roll -= w;
    if (roll <= 0) return item;
  }
  const last = usable[usable.length - 1];
  if (!last) throw new Error("Cannot pick from an empty list");
  return last[0];
}
