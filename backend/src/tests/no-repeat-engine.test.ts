import { describe, expect, it, vi } from "vitest";
import {
  applyOptionOrder,
  buildSession,
  computePoolProgressCounts,
  deduplicateQuestionItems,
  selectQuestionsWithHistory,
  type AttemptMode,
  type QuestionAttemptState,
} from "../lib/no-repeat-engine";
import {
  CMA_SYLLABUS_2022,
  findCmaPaperByCodeOrSubject,
  getCmaPapersByStage,
} from "../lib/cma-syllabus-2022";
import { ALL_STRUCTURED_CMA_QUESTIONS } from "../db/cma-2022/seed-cma-papers";

function makePool(n: number) {
  return Array.from({ length: n }, (_, i) => ({
    id: i + 1,
    text: `CMA Syllabus 2022 Sample Question #${i + 1}`,
    optionsJson: [
      `Option A for Q${i + 1}`,
      `Option B for Q${i + 1}`,
      `Option C for Q${i + 1}`,
      `Option D for Q${i + 1}`,
    ],
    correctIndex: i % 4,
  }));
}

describe("No-Repeat Question Engine", () => {
  it("removes exact and near-duplicate questions while never repeating within one session", () => {
    const base = makePool(20);
    const poolWithDupes = [
      ...base,
      { ...base[0], id: 901, text: "[P1] cma syllabus 2022 sample question 1!!" },
      { ...base[1], id: 902 },
    ];

    const deduped = deduplicateQuestionItems(poolWithDupes);
    expect(deduped).toHaveLength(20);

    const res = selectQuestionsWithHistory({
      pool: poolWithDupes,
      historyByQuestionId: new Map(),
      count: 15,
      mode: "mock",
      seed: 101,
    });
    expect(res.selected).toHaveLength(15);
    expect(new Set(res.selectedIds).size).toBe(15);
  });

  it("prioritizes unseen questions without repeating across sessions until pool exhaustion", () => {
    const pool = makePool(12);
    const history = new Map<number, QuestionAttemptState>();

    // Run 1: deals 6 unseen
    const r1 = selectQuestionsWithHistory({
      pool,
      historyByQuestionId: history,
      count: 6,
      mode: "mock",
      seed: 1,
    });
    expect(r1.selected).toHaveLength(6);
    expect(r1.newCountInPool).toBe(12);
    expect(r1.cycleResetTriggered).toBe(false);

    for (const id of r1.selectedIds) {
      history.set(id, {
        seen: true,
        correct: 1,
        wrong: 0,
        attemptCount: 1,
        lastAttemptedAt: new Date(),
        needsRevision: false,
      });
    }

    // Run 2: deals remaining 6 unseen, zero overlap with Run 1
    const r2 = selectQuestionsWithHistory({
      pool,
      historyByQuestionId: history,
      count: 6,
      mode: "mock",
      seed: 2,
    });
    expect(r2.selected).toHaveLength(6);
    expect(r2.newCountInPool).toBe(6);
    expect(r2.cycleResetTriggered).toBe(false);
    const overlap = r2.selectedIds.filter((id) => r1.selectedIds.includes(id));
    expect(overlap).toHaveLength(0);
  });

  it("resurfaces previously mistaken questions (~20-30%) and supports revise_mistakes mode", () => {
    const pool = makePool(30);
    const history = new Map<number, QuestionAttemptState>();

    // Mark IDs 1..5 as mistaken, 6..10 as answered correctly
    for (let id = 1; id <= 5; id++) {
      history.set(id, {
        seen: true,
        correct: 0,
        wrong: 1,
        attemptCount: 1,
        lastAttemptedAt: new Date(),
        needsRevision: true,
      });
    }
    for (let id = 6; id <= 10; id++) {
      history.set(id, {
        seen: true,
        correct: 1,
        wrong: 0,
        attemptCount: 1,
        lastAttemptedAt: new Date(),
        needsRevision: false,
      });
    }

    const counts = computePoolProgressCounts(pool, history);
    expect(counts.newCount).toBe(20);
    expect(counts.revisionCount).toBe(5);

    // Mixed run of 20 Qs: ~25% (5 Qs) from mistakes + 15 from unseen (11..30)
    const mixed = selectQuestionsWithHistory({
      pool,
      historyByQuestionId: history,
      count: 20,
      mode: "mock",
      seed: 55,
    });
    const mistakeHits = mixed.selectedIds.filter((id) => id >= 1 && id <= 5);
    const unseenHits = mixed.selectedIds.filter((id) => id >= 11 && id <= 30);
    expect(mistakeHits.length).toBeGreaterThanOrEqual(4);
    expect(mistakeHits.length).toBeLessThanOrEqual(6);
    expect(unseenHits.length).toBe(20 - mistakeHits.length);

    // Revise mistakes mode: strictly returns mistaken questions
    const revise = selectQuestionsWithHistory({
      pool,
      historyByQuestionId: history,
      count: 10,
      mode: "revise_mistakes",
      seed: 77,
    });
    expect(revise.selected).toHaveLength(5);
    expect(revise.selectedIds.every((id) => id >= 1 && id <= 5)).toBe(true);
  });

  it("triggers cycle reset only after unseen pool is exhausted while preserving mistake priority", () => {
    const pool = makePool(8);
    const history = new Map<number, QuestionAttemptState>();
    for (const q of pool) {
      history.set(q.id, {
        seen: true,
        correct: q.id <= 6 ? 1 : 0,
        wrong: q.id > 6 ? 1 : 0,
        attemptCount: 1,
        lastAttemptedAt: new Date(),
        needsRevision: q.id > 6,
      });
    }

    const res = selectQuestionsWithHistory({
      pool,
      historyByQuestionId: history,
      count: 6,
      mode: "bank",
      seed: 999,
    });
    expect(res.cycleResetTriggered).toBe(true);
    expect(res.cycleResetIds).toEqual([1, 2, 3, 4, 5, 6]);
    expect(res.selected).toHaveLength(6);
    // Mistaken items (7, 8) should still be prioritized in the reset batch
    expect(res.selectedIds.some((id) => id === 7 || id === 8)).toBe(true);
  });

  it("shuffles question sequence by attemptId and shuffles options preserving exact answer mapping", () => {
    const pool = makePool(15);
    const runA = selectQuestionsWithHistory({
      pool,
      historyByQuestionId: new Map(),
      count: 15,
      mode: "mock",
      seed: 1001,
    });
    const runB = selectQuestionsWithHistory({
      pool,
      historyByQuestionId: new Map(),
      count: 15,
      mode: "mock",
      seed: 1002,
    });

    expect(runA.selectedIds).not.toEqual(runB.selectedIds);

    for (const q of runA.selected) {
      const perm = runA.optionOrders[q.id];
      const origCorrectText = q.optionsJson[q.correctIndex];
      expect(perm.options[perm.correctIndex]).toBe(origCorrectText);

      const reApplied = applyOptionOrder(q.optionsJson, q.correctIndex, perm.order);
      expect(reApplied.options).toEqual(perm.options);
      expect(reApplied.correctIndex).toBe(perm.correctIndex);
    }
  });
});

describe("CMA Syllabus 2022 Single Config", () => {
  it("contains Foundation (4), Intermediate (8), and Final (8 + electives 20A/20B/20C) with 100% weightages", () => {
    expect(getCmaPapersByStage("foundation")).toHaveLength(4);
    expect(getCmaPapersByStage("intermediate")).toHaveLength(8);
    expect(getCmaPapersByStage("final")).toHaveLength(10); // Papers 13-19 + 20A, 20B, 20C

    for (const paper of CMA_SYLLABUS_2022) {
      expect(paper.totalMarks).toBe(100);
      const totalWeightage = paper.chapters.reduce((s, c) => s + c.weightagePct, 0);
      expect(totalWeightage).toBe(100);
    }
  });

  it("All expanded CMA papers have >= 50 Qs per chapter, >= 100 Qs per paper, valid schema, and zero duplicates", () => {
    const deduped = deduplicateQuestionItems(
      ALL_STRUCTURED_CMA_QUESTIONS.map((q) => ({ text: q.question }))
    );
    expect(deduped).toHaveLength(ALL_STRUCTURED_CMA_QUESTIONS.length);

    const expandedPaperCodes = ["P1", "P2", "P3", "P4", "P5", "P6", "P7", "P8", "P9", "P10", "P11", "P12", "P13", "P14", "P15", "P16", "P17", "P18", "P19", "P20A", "P20B", "P20C"];
    for (const paperCode of expandedPaperCodes) {
      const paperCfg = CMA_SYLLABUS_2022.find((p) => p.paperCode === paperCode)!;
      const paperQs = ALL_STRUCTURED_CMA_QUESTIONS.filter((q) => q.paper === paperCode);
      expect(paperQs.length).toBeGreaterThanOrEqual(100);

      const byChapter = new Map<string, number>();
      for (const q of paperQs) {
        expect(q.stage).toBe(paperCfg.stage);
        expect(q.options.length).toBeGreaterThanOrEqual(2);
        expect(q.correctAnswer).toBeGreaterThanOrEqual(0);
        expect(q.correctAnswer).toBeLessThan(q.options.length);
        expect(q.explanation.trim().length).toBeGreaterThan(10);
        expect(paperCfg.chapters.some((c) => c.name === q.chapter)).toBe(true);
        byChapter.set(q.chapter, (byChapter.get(q.chapter) ?? 0) + 1);
      }

      for (const ch of paperCfg.chapters) {
        expect(byChapter.get(ch.name) ?? 0).toBeGreaterThanOrEqual(50);
      }
    }
  });
});

describe("Single Source of Truth buildSession() + Follow-Up Guarantees", () => {
  it("preview actualCount matches built session questions.length for every mode (mock, bank, game, chapter)", () => {
    const pool = makePool(30);
    const history = new Map<number, QuestionAttemptState>();
    const modes: AttemptMode[] = ["mock", "bank", "game", "chapter"];

    for (const mode of modes) {
      const preview = buildSession(mode, { trackSlug: "cma", paperCode: "P1" }, 25, {
        pool,
        historyByQuestionId: history,
        seed: "preview",
      });
      const started = buildSession(mode, { trackSlug: "cma", paperCode: "P1" }, 25, {
        pool,
        historyByQuestionId: history,
        seed: `attempt-${mode}-1`,
      });

      expect(preview.actualCount).toBe(25);
      expect(started.actualCount).toBe(preview.actualCount);
      expect(started.questions).toHaveLength(started.actualCount);
      expect(started.shortfallReason).toBeNull();
    }
  });

  it("starting 3 consecutive attempts never repeats within a session and serves unseen questions cleanly", () => {
    const pool = makePool(75);
    const history = new Map<number, QuestionAttemptState>();
    const allSeenAcross3: number[] = [];

    for (let attemptIdx = 1; attemptIdx <= 3; attemptIdx++) {
      const session = buildSession("mock", { trackSlug: "cma" }, 25, {
        pool,
        historyByQuestionId: history,
        seed: `attempt-${attemptIdx}`,
      });

      expect(session.actualCount).toBe(25);
      expect(session.questions).toHaveLength(25);
      expect(new Set(session.selectedIds).size).toBe(25);

      for (const id of session.selectedIds) {
        expect(allSeenAcross3).not.toContain(id);
        allSeenAcross3.push(id);
        history.set(id, {
          seen: true,
          correct: 1,
          wrong: 0,
          attemptCount: 1,
          lastAttemptedAt: new Date(Date.now() + attemptIdx * 1000),
          needsRevision: false,
        });
      }
    }

    expect(allSeenAcross3).toHaveLength(75);
  });

  it("tops up nearly exhausted pools from mistakes first, then oldest-attempted correct questions, or shows honest smaller count", () => {
    const pool = makePool(30);
    const history = new Map<number, QuestionAttemptState>();

    // IDs 1..3 remain unseen; IDs 4..6 are mistakes; IDs 7..30 are seen-correct with staggered timestamps
    for (let id = 4; id <= 6; id++) {
      history.set(id, {
        seen: true,
        correct: 0,
        wrong: 2,
        attemptCount: 2,
        lastAttemptedAt: new Date(1_700_000_000_000 + id * 10_000),
        needsRevision: true,
      });
    }
    for (let id = 7; id <= 30; id++) {
      history.set(id, {
        seen: true,
        correct: 1,
        wrong: 0,
        attemptCount: 1,
        // ID 7 is oldest, ID 30 is newest
        lastAttemptedAt: new Date(1_700_000_000_000 + id * 60_000),
        needsRevision: false,
      });
    }

    // Request 12 when only 3 unseen exist -> must return 12: all 3 unseen + all 3 mistakes + 6 oldest correct (IDs 7..12)
    const toppedUp = buildSession("mock", { trackSlug: "cma" }, 12, {
      pool,
      historyByQuestionId: history,
      seed: "topup-1",
    });
    expect(toppedUp.actualCount).toBe(12);
    expect(toppedUp.questions).toHaveLength(12);
    expect(new Set(toppedUp.selectedIds).size).toBe(12);
    expect(toppedUp.newCountInSession).toBe(3);
    expect(toppedUp.revisionCountInSession).toBe(3);
    expect(toppedUp.fallbackCountInSession).toBe(6);
    expect(toppedUp.shortfallReason).toBeNull();
    // Verify oldest correct (7..12) were chosen before newer ones (13..30)
    for (let id = 7; id <= 12; id++) {
      expect(toppedUp.selectedIds).toContain(id);
    }

    // Small chapter pool of only 8 questions when 25 requested -> honest count = 8 + shortfallReason
    const smallPool = makePool(8);
    const honest = buildSession("chapter", { trackSlug: "bcom" }, 25, {
      pool: smallPool,
      historyByQuestionId: new Map(),
      seed: "small-1",
    });
    expect(honest.requestedCount).toBe(25);
    expect(honest.actualCount).toBe(8);
    expect(honest.questions).toHaveLength(8);
    expect(honest.shortfallReason).toContain("Only 8 questions available");
  });

  it("restores the full pool cleanly after progress reset", () => {
    const pool = makePool(25);
    const history = new Map<number, QuestionAttemptState>();
    for (const q of pool) {
      history.set(q.id, {
        seen: true,
        correct: 1,
        wrong: 0,
        attemptCount: 1,
        lastAttemptedAt: new Date(),
        needsRevision: false,
      });
    }

    const beforeReset = buildSession("mock", { trackSlug: "cma" }, 25, {
      pool,
      historyByQuestionId: history,
      seed: "before",
    });
    expect(beforeReset.newCountInPool).toBe(0);

    // Simulate Reset Progress
    history.clear();
    const afterReset = buildSession("mock", { trackSlug: "cma" }, 25, {
      pool,
      historyByQuestionId: history,
      seed: "after",
    });
    expect(afterReset.newCountInPool).toBe(25);
    expect(afterReset.newCountInSession).toBe(25);
    expect(afterReset.fallbackCountInSession).toBe(0);
    expect(afterReset.actualCount).toBe(25);
  });

  it("skips malformed questions (missing options / invalid correctIndex / empty text) with console.warn instead of crashing", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const mixedPool = [
      ...makePool(5),
      { id: 101, text: "   ", optionsJson: ["A", "B"], correctIndex: 0 },
      { id: 102, text: "Only one option", optionsJson: ["A"], correctIndex: 0 },
      { id: 103, text: "Bad index", optionsJson: ["A", "B", "C", "D"], correctIndex: 9 },
      { id: 0, text: "Bad id", optionsJson: ["A", "B"], correctIndex: 0 },
    ];

    const session = buildSession("mock", { trackSlug: "cma" }, 10, {
      pool: mixedPool,
      historyByQuestionId: new Map(),
      seed: "warn-check",
    });

    expect(session.actualCount).toBe(5);
    expect(session.invalidSkippedCount).toBe(4);
    expect(warnSpy).toHaveBeenCalledTimes(4);
    warnSpy.mockRestore();
  });

  it("resolves exact CMA papers without colliding similar subject names (e.g. P2 vs P6/P8)", () => {
    expect(findCmaPaperByCodeOrSubject(null, "Fundamentals of Financial and Cost Accounting")?.paperCode).toBe("P2");
    expect(findCmaPaperByCodeOrSubject(null, "Financial Accounting")?.paperCode).toBe("P6");
    expect(findCmaPaperByCodeOrSubject(null, "Cost Accounting")?.paperCode).toBe("P8");
    expect(findCmaPaperByCodeOrSubject("P11", null)?.subjectName).toBe(
      "Financial Management and Business Data Analytics"
    );
  });
});
