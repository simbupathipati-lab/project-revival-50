import { describe, expect, it } from "vitest";
import { sceneProblems, shadowScenes, shadows } from "@/lib/verse/shadow-scenes";

describe("Shadow Detective scenes", () => {
  it("keeps the original twelve silhouettes and adds new ones", () => {
    expect(shadows.length).toBeGreaterThanOrEqual(22);
    for (const name of ["Bicycle", "Rabbit", "Giraffe", "Umbrella", "Guitar", "Teapot", "Airplane", "Key", "Elephant", "Anchor", "Butterfly", "Castle"]) expect(shadows.some((s) => s.name === name)).toBe(true);
  });

  it("offers four answers per silhouette, exactly one of them correct", () => {
    for (const s of shadows) { expect(new Set(s.options).size).toBe(4); expect(s.options.filter((o) => o === s.name)).toHaveLength(1); }
  });

  it("gives every scene one logical answer and one misleading near-match", () => {
    for (const scene of shadowScenes) expect({ title: scene.title, problems: sceneProblems(scene) }).toEqual({ title: scene.title, problems: [] });
  });

  it("flags a scene where two visitors fit the shadows", () => {
    const broken = { ...shadowScenes[0]!, visitors: shadowScenes[0]!.visitors.map((v) => ({ ...v, items: [...v.items, "Anchor"] })) };
    expect(sceneProblems(broken)).toContain("exactly one visitor must account for all three shadows");
  });
});
