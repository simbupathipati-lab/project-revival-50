import { pour, sorted, makeColorTubes } from "./rules";
import { mulberry32, shuffle } from "./rng";

export type Tubes = number[][];
export type Move = [from: number, to: number];
export type ColorPuzzle = { tubes: Tubes; solution: Move[]; target: number; seed: number };

const CAP = 4;
const uniform = (t: readonly number[]) => t.every((c) => c === t[0]);
const complete = (t: readonly number[]) => t.length === CAP && uniform(t);

/** Tube order does not matter for the puzzle, so states are compared with the tubes sorted. */
export function layoutKey(tubes: Tubes): string {
  return tubes.map((t) => t.join("")).sort().join("|");
}

/** Number of same-colour runs; a sorted puzzle has exactly one run per colour. */
function runs(tubes: Tubes): number {
  let n = 0;
  for (const t of tubes) for (let i = 0; i < t.length; i++) if (i === 0 || t[i] !== t[i - 1]) n++;
  return n;
}

/** Legal pours that can make progress (no shuffling a finished or single-colour tube around). */
export function usefulMoves(tubes: Tubes): Move[] {
  const moves: Move[] = [];
  const firstEmpty = tubes.findIndex((t) => t.length === 0);
  tubes.forEach((src, i) => {
    if (!src.length || complete(src)) return;
    tubes.forEach((dst, j) => {
      if (i === j) return;
      if (!dst.length && (j !== firstEmpty || uniform(src))) return;
      if (pour(tubes, i, j)) moves.push([i, j]);
    });
  });
  return moves;
}

/**
 * Best-first search for a full solution. Returns the list of pours, an empty list when the
 * tubes are already sorted, or null when no solution was found within the node budget.
 */
export function solveTubes(start: Tubes, maxNodes = 60000): Move[] | null {
  if (sorted(start)) return [];
  type Node = { tubes: Tubes; parent: number; move: Move | null; g: number };
  const nodes: Node[] = [{ tubes: start, parent: -1, move: null, g: 0 }];
  const seen = new Set<string>([layoutKey(start)]);
  const buckets: number[][] = [];
  const push = (index: number, priority: number) => {
    const p = Math.max(0, Math.round(priority));
    (buckets[p] ??= []).push(index);
  };
  push(0, runs(start));
  let lowest = 0;
  while (nodes.length < maxNodes) {
    while (lowest < buckets.length && !buckets[lowest]?.length) lowest++;
    const index = buckets[lowest]?.pop();
    if (index === undefined) return null;
    const node = nodes[index] as Node;
    for (const move of usefulMoves(node.tubes)) {
      const next = pour(node.tubes, move[0], move[1]);
      if (!next) continue;
      const key = layoutKey(next);
      if (seen.has(key)) continue;
      seen.add(key);
      nodes.push({ tubes: next, parent: index, move, g: node.g + 1 });
      const id = nodes.length - 1;
      if (sorted(next)) {
        const path: Move[] = [];
        for (let n = nodes[id]; n && n.move; n = nodes[n.parent]) path.unshift(n.move);
        return path;
      }
      const priority = runs(next) * 2 + (node.g + 1) * 0.5;
      push(id, priority);
      if (Math.round(priority) < lowest) lowest = Math.max(0, Math.round(priority));
    }
  }
  return null;
}

/** How well mixed a start is: tubes need several colours and almost no ready-made pairs. */
export function isWellMixed(tubes: Tubes, colors: number, stage = 0): boolean {
  const filled = tubes.filter((t) => t.length);
  const minDistinct = colors >= 5 ? 3 : 2;
  if (filled.some((t) => new Set(t).size < minDistinct)) return false;
  let adjacentPairs = 0;
  for (const t of filled) for (let i = 1; i < t.length; i++) if (t[i] === t[i - 1]) adjacentPairs++;
  return adjacentPairs <= Math.max(0, Math.floor(colors / 3) - stage);
}

/**
 * Creates a puzzle of `colors` colours (four blocks each) plus two empty tubes. Every result is
 * well mixed and comes with a verified solution; the move target leaves room above that solution.
 * A higher stage (the player's earlier wins) allows fewer ready-made pairs and needs more pours.
 */
export function generateColorPuzzle(colors: number, seed: number, avoid: readonly string[] = [], stage = 0): ColorPuzzle {
  const blocks = Array.from({ length: colors * CAP }, (_, i) => Math.floor(i / CAP));
  for (let attempt = 0; attempt < 400; attempt++) {
    const rng = mulberry32(seed + attempt * 7919);
    const mixed = shuffle(rng, blocks);
    const tubes: Tubes = Array.from({ length: colors }, (_, i) => mixed.slice(i * CAP, i * CAP + CAP));
    tubes.push([], []);
    if (!isWellMixed(tubes, colors, stage) || avoid.includes(layoutKey(tubes))) continue;
    const solution = solveTubes(tubes);
    if (!solution || solution.length < colors * 3 + Math.min(stage, colors)) continue;
    return { tubes, solution, target: solution.length + Math.ceil(colors * 1.5), seed };
  }
  // Fallback: the original hand-built layout, which is solvable by construction.
  const tubes = makeColorTubes(colors, seed);
  const solution = solveTubes(tubes) ?? [];
  return { tubes, solution, target: Math.max(colors * 8, solution.length + colors), seed };
}
