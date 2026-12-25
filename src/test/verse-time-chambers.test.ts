import { describe, expect, it } from "vitest";
import { CHAMBERS, GROUND, createTime } from "@/components/verse/arcade/time";
import { STEP } from "@/components/verse/arcade/types";

/** A simple scripted player: waits for hazards, rides lifts, freezes time for gates. */
function playThrough(difficulty: number) {
  const keys = new Set<string>();
  let result: { won: boolean; score: number } | null = null;
  const engine = createTime({ keys, pointer: { x: 0, y: 0 }, difficulty, mode: "Classic", sound: () => {}, end: (won, r) => { result = { won, score: r.score }; } });
  let jumpHold = 0;
  for (let i = 0; i < 400 * 120 && !result; i++) {
    const p = engine.probe(), c = p.chamber;
    keys.clear();
    if (p.warp <= 0) {
      let go = true, jump = false;
      const ledge = c.solids.find((s) => s.h > 100);
      if (!p.frozen) {
        for (const l of p.lasers) if (l.x > p.x - 14 && l.x - p.x < 48 && l.bottom > p.y - 28 - 45) go = false;
        if (c.crusher && c.crusher.x + c.crusher.w > p.x - 12 && c.crusher.x - p.x < 44 && p.crusherBottom > p.y - 28 - 70) go = false;
      }
      if (c.plate) {
        const onPlate = p.x > c.plate.x && p.x < c.plate.x + c.plate.w;
        if (onPlate && !p.frozen) { if (p.energy >= 25) engine.action("freeze"); else go = false; }
        if (p.x > c.plate.x + c.plate.w && p.x < c.plate.doorX && p.door <= 0 && !p.frozen && c.plate.doorX - p.x < 40) go = false;
      }
      // Jump the part of the pit the bridge no longer covers.
      const bridgeEnd = c.pit.x + c.pit.w * p.bridge;
      if (p.grounded && p.x > bridgeEnd - 14 && p.x < c.pit.x + c.pit.w && p.bridge < 0.98) jump = true;
      if (c.lift && ledge) {
        const onLift = p.x > c.lift.x + 8 && p.x < c.lift.x + c.lift.w && p.y < GROUND - 20 + 1 && Math.abs(p.y + 28 - p.liftTop) < 3;
        if (onLift) { go = p.liftTop < ledge.y + 60; jump = go; }
        else if (p.y > ledge.y && p.x > c.lift.x - 46 && p.x < c.lift.x) { if (p.liftTop > GROUND - 50 && p.x > c.lift.x - 30) jump = true; else if (p.x > c.lift.x - 24) go = false; }
      }
      if (p.orb < 1 && p.energy >= 60 && !p.frozen && !c.plate) engine.action("fast");
      if (p.x >= c.exit.x) go = false;
      if (go) keys.add("KeyD");
      if (jump || jumpHold > 0) { keys.add("KeyW"); jumpHold = jump ? 20 : jumpHold - 1; }
    }
    engine.step(STEP);
  }
  return result as { won: boolean; score: number } | null;
}

describe("Time Traveler chambers", () => {
  it("has five chambers in five different periods", () => {
    expect(CHAMBERS).toHaveLength(5);
    expect(new Set(CHAMBERS.map((c) => c.theme)).size).toBe(5);
  });

  it("keeps every crystal and lift ledge within reach of a jump", () => {
    for (const c of CHAMBERS) {
      const apex = (c.jump * c.jump) / (2 * c.gravity);
      for (const s of c.solids.filter((r) => r.h < 30)) expect(GROUND - s.y).toBeLessThan(apex - 10);
      const ledge = c.solids.find((r) => r.h > 100);
      if (ledge) { expect(c.lift).toBeDefined(); expect(GROUND - ledge.y).toBeGreaterThan(apex); expect(c.lift?.top ?? 0).toBeLessThan(ledge.y); }
    }
  });

  it("needs the freeze power for every timed gate, and freeze is enough", () => {
    for (const c of CHAMBERS) {
      if (!c.plate) continue;
      const run = (c.plate.doorX - (c.plate.x + c.plate.w)) / 230;
      expect(run).toBeGreaterThan(c.plate.hold);
      expect(run).toBeLessThan(c.plate.hold + 3.5);
    }
  });

  it.each([0, 3])("can be completed from start to finish (difficulty %i)", (difficulty) => {
    const result = playThrough(difficulty);
    expect(result?.won).toBe(true);
    expect(result?.score ?? 0).toBeGreaterThan(1000);
  });
});
