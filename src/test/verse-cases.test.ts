import { describe, expect, it } from "vitest";
import { caseProblems, classicCases, generateCase, implicated, sessionCase } from "@/lib/verse/cases";

describe("Detective case files", () => {
  it("keeps all seven original cases sound and solvable", () => {
    expect(classicCases).toHaveLength(7);
    for (const c of classicCases) expect({ title: c.title, problems: caseProblems(c) }).toEqual({ title: c.title, problems: [] });
  });

  it("generates only fair, logically solvable cases at every complexity", () => {
    for (let seed = 1; seed <= 150; seed++) {
      for (const complexity of [1, 2, 3]) {
        const c = generateCase(seed, complexity);
        expect({ seed, complexity, problems: caseProblems(c) }).toEqual({ seed, complexity, problems: [] });
        // The evidence singles out exactly one suspect, and that suspect is the culprit.
        expect(implicated(c)).toEqual([c.culprit]);
        // Every innocent suspect can be eliminated with visible evidence.
        c.suspects.forEach((_, i) => { if (i !== c.culprit) expect(c.evidence.some((e) => e.clears === i && !e.hidden)).toBe(true); });
        // Each suspect has a different face.
        expect(new Set(c.suspects.map((s) => s.portrait)).size).toBe(c.suspects.length);
      }
    }
  });

  it("adds suspects and false leads as complexity rises", () => {
    const easy = generateCase(42, 1), hard = generateCase(42, 3);
    expect(hard.suspects.length).toBeGreaterThan(easy.suspects.length);
    expect(hard.evidence.filter((e) => e.misleading).length).toBeGreaterThan(easy.evidence.filter((e) => e.misleading).length);
  });

  it("produces many different mysteries", () => {
    const titles = new Set(Array.from({ length: 60 }, (_, i) => { const c = generateCase(i + 1, 2); return `${c.title}|${c.locations[0]?.name}|${c.suspects[c.culprit]?.role}`; }));
    expect(titles.size).toBeGreaterThan(40);
  });

  it("flags a case whose culprit is never contradicted or whose false lead is never explained", () => {
    const c = generateCase(7, 2);
    const noContradiction = { ...c, evidence: c.evidence.map((e) => { const { contradicts: _drop, ...rest } = e; return rest; }) };
    expect(caseProblems(noContradiction)).toContain("culprit's statement is never contradicted");
    const unresolved = { ...c, evidence: c.evidence.filter((e) => e.id !== "lost") };
    expect(caseProblems(unresolved).some((p) => p.includes("misleading clue is never resolved"))).toBe(true);
  });

  it("alternates classic and generated cases through a session", () => {
    expect(sessionCase(0, 0, 5).generated).toBe(false);
    expect(sessionCase(1, 0, 5).generated).toBe(true);
    expect(sessionCase(2, 0, 5).title).toBe(classicCases[1]?.title);
  });
});
