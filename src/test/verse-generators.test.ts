import { describe, expect, it } from "vitest";
import { mulberry32 } from "@/lib/verse/rng";
import { generateChunk, isPassable, GF, type Hazard } from "@/lib/verse/gravity-gen";
import { generateColorPuzzle, isWellMixed, layoutKey, solveTubes } from "@/lib/verse/color-gen";
import { pour, sorted } from "@/lib/verse/rules";

describe("Gravity Flip obstacle generation", () => {
  it("only produces patterns that can be passed, at every level and speed", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const rng = mulberry32(seed);
      for (const level of [1, 3, 6, 12]) {
        for (const speed of [240, 420, 640]) {
          const chunk = generateChunk(rng, level, speed);
          expect(isPassable(chunk.hazards, chunk.length, speed)).toBe(true);
        }
      }
    }
  });

  it("rejects a wall of spikes on both lanes", () => {
    const wall: Hazard[] = [
      { kind: "spike", lane: 0, x: 400, w: 68, h: 50 },
      { kind: "spike", lane: 1, x: 400, w: 68, h: 50 },
    ];
    expect(isPassable(wall, 900, 300)).toBe(false);
  });

  it("rejects a saw that blocks the only place to switch lanes", () => {
    const hazards: Hazard[] = [
      { kind: "spike", lane: 0, x: 300, w: 200, h: 50 },
      { kind: "saw", lane: 2, x: 500, w: 60, h: 190 },
      { kind: "spike", lane: 1, x: 560, w: 200, h: 50 },
    ];
    expect(isPassable(hazards, 1200, 400)).toBe(false);
    // The same spikes without the saw leave room to flip between them.
    expect(isPassable(hazards.filter((h) => h.kind !== "saw"), 1200, 400)).toBe(true);
  });

  it("never starts a chunk with an obstacle on top of the player", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const chunk = generateChunk(mulberry32(seed), 5, 400);
      expect(Math.min(...chunk.hazards.map((h) => h.x))).toBeGreaterThan(GF.playerW * 4);
    }
  });

  it("varies the layout from seed to seed", () => {
    const layouts = new Set<string>();
    for (let seed = 1; seed <= 30; seed++) layouts.add(JSON.stringify(generateChunk(mulberry32(seed), 6, 400).hazards.map((h) => [h.kind, h.lane, Math.round(h.x)])));
    expect(layouts.size).toBeGreaterThan(25);
  });
});

describe("Color Chaos puzzle generation", () => {
  it.each([3, 5, 6, 8])("makes a well-mixed, solvable puzzle with %i colours", (colors) => {
    for (let seed = 1; seed <= 12; seed++) {
      const puzzle = generateColorPuzzle(colors, seed * 1013);
      expect(puzzle.tubes.filter((t) => t.length).length).toBe(colors);
      expect(isWellMixed(puzzle.tubes, colors)).toBe(true);
      // No colour starts sorted.
      expect(puzzle.tubes.some((t) => t.length === 4 && t.every((c) => c === t[0]))).toBe(false);
      // Replaying the stored solution with the game's own pour rule sorts every tube.
      let state = puzzle.tubes;
      for (const [from, to] of puzzle.solution) {
        const next = pour(state, from, to);
        expect(next).not.toBeNull();
        state = next ?? state;
      }
      expect(sorted(state)).toBe(true);
      expect(puzzle.solution.length).toBeLessThanOrEqual(puzzle.target);
    }
  });

  it("gives different layouts for different seeds and the same one for the same seed", () => {
    const keys = new Set(Array.from({ length: 20 }, (_, i) => layoutKey(generateColorPuzzle(6, 500 + i).tubes)));
    expect(keys.size).toBe(20);
    expect(layoutKey(generateColorPuzzle(6, 77).tubes)).toBe(layoutKey(generateColorPuzzle(6, 77).tubes));
  });

  it("reports an unsolvable layout instead of inventing a solution", () => {
    // Two colours locked under each other with no spare tube.
    expect(solveTubes([[0, 1, 0, 1], [1, 0, 1, 0]])).toBeNull();
  });
});
