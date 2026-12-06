import { describe, expect, it } from "vitest";
import { getFreeApiGuide } from "../lib/ai/claude";
import { STARTER_FLASHCARDS_BY_TRACK } from "../lib/flashcards-starter";
import { TRICK_LESSONS } from "../db/seed-tricks-lessons";

describe("AI free guides, starter flashcards & trick lessons", () => {
  it("lists 100% free API providers without paid subscriptions", () => {
    const guide = getFreeApiGuide();
    const vars = guide.map((g) => g.envVar);
    expect(vars).toContain("GEMINI_API_KEY");
    expect(vars).toContain("GROQ_API_KEY");
    expect(vars).toContain("OPENROUTER_API_KEY");
    expect(vars).not.toContain("ANTHROPIC_API_KEY");
  });

  it("provides at least 18 flashcards per course track", () => {
    expect(STARTER_FLASHCARDS_BY_TRACK.bcom.length).toBeGreaterThanOrEqual(18);
    expect(STARTER_FLASHCARDS_BY_TRACK.bsc.length).toBeGreaterThanOrEqual(18);
    expect(STARTER_FLASHCARDS_BY_TRACK.cma.length).toBeGreaterThanOrEqual(18);
  });

  it("includes trick cards and quick checks in new 10-min lessons for every track", () => {
    for (const slug of ["bcom", "bsc", "cma"] as const) {
      const trackLessons = TRICK_LESSONS.filter((l) => l.trackSlug === slug);
      expect(trackLessons.length).toBeGreaterThanOrEqual(3);
      for (const lesson of trackLessons) {
        expect(lesson.cards.some((c) => c.type === "trick")).toBe(true);
        expect(lesson.cards.some((c) => c.type === "quiz")).toBe(true);
      }
    }
  });
});
