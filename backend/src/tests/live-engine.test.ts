import { describe, expect, it } from "vitest";
import { verifyNumericalSolution, evaluateSafeArithmetic } from "../lib/live-engine/calculator";
import { findHighestSimilarity } from "../lib/live-engine/dedup";
import { isWhitelistedSourceUrl } from "../lib/live-engine/sources";
import { verifyQuestionIndependently } from "../lib/live-engine/verifier";
import {
  canAutoPublish,
  computeAdaptiveTargetDifficulty,
} from "../lib/live-engine/pipeline";
import type { TopperQuestionOutput } from "../lib/live-engine/generator";

function makeSampleQuestion(overrides: Partial<TopperQuestionOutput> = {}): TopperQuestionOutput {
  return {
    track: "CMA",
    level: "Intermediate",
    subject: "Cost & Management Accounting",
    topic: "Material Control & EOQ",
    subtopic: "EOQ",
    question_type: "numerical",
    question: "Annual demand is 2000, ordering cost Rs. 100, carrying cost Rs. 4. Find EOQ.",
    options: ["200 units", "316 units", "500 units", "1000 units"],
    correct_answer: "316 units",
    worked_solution: "EOQ = sqrt((2 * 2000 * 100) / 4) = 316.23",
    explanation: "EOQ is sqrt(2AO/C).",
    topper_tip: "Check units of carrying cost.",
    common_mistake: "Forgetting factor of 2.",
    difficulty: "medium",
    estimated_time_seconds: 60,
    exam_relevance: "high, core ICMAI formula",
    source_url: "https://icmai.in/students/Syllabus.php",
    as_of_date: "2026-11-29",
    effective_date: "",
    confidence: 0.9,
    ...overrides,
  };
}

describe("Live Content Engine safety & verification", () => {
  it("catches wrong-answer numerical questions via deterministic calculator & verifier", async () => {
    expect(evaluateSafeArithmetic("sqrt((2 * 2000 * 100) / 4)")).toBeCloseTo(316.227, 2);

    const wrongMath = verifyNumericalSolution(
      "EOQ = sqrt((2 * 2000 * 100) / 4) = 200",
      "200 units"
    );
    expect(wrongMath.verified).toBe(false);

    const mismatchedOption = await verifyQuestionIndependently(
      makeSampleQuestion({ correct_answer: "999 units" })
    );
    expect(mismatchedOption.passed).toBe(false);
  });

  it("rejects duplicates above similarity threshold", () => {
    const existing = [
      "In a CMA Cost Sheet, Direct Material plus Direct Labour plus Direct Expenses equals Prime Cost.",
    ];
    const dup = findHighestSimilarity(
      "In a CMA Cost Sheet, Direct Material + Direct Labour + Direct Expenses equals what?",
      existing
    );
    expect(dup.isDuplicate).toBe(true);
    expect(dup.maxSimilarity).toBeGreaterThanOrEqual(0.72);
  });

  it("enforces official whitelist and blocks copyrighted coaching sites", () => {
    expect(isWhitelistedSourceUrl("https://icmai.in/students/Syllabus.php")).toBe(true);
    expect(isWhitelistedSourceUrl("https://cbic-gst.gov.in/")).toBe(true);
    expect(isWhitelistedSourceUrl("https://testbook.com/some-paper")).toBe(false);
    expect(isWhitelistedSourceUrl("https://chegg.com/homework")).toBe(false);
  });

  it("never auto-publishes unverified facts, low confidence, or tax/law/date items", () => {
    const lowConf = makeSampleQuestion({ confidence: 0.55, explanation: "NEEDS REVIEW" });
    expect(canAutoPublish(lowConf, false, false).allowed).toBe(false);

    const taxRule = makeSampleQuestion({
      question_type: "mcq",
      subject: "Direct & Indirect Taxation",
      topic: "GST Input Tax Credit",
      effective_date: "2026-04-01",
      worked_solution: "",
    });
    expect(canAutoPublish(taxRule, true, false).allowed).toBe(false);

    const safeConcept = makeSampleQuestion({
      question_type: "theory",
      subject: "Physics",
      topic: "Thermodynamics",
      question: "Why does Carnot efficiency require Kelvin scale?",
      worked_solution: "",
      confidence: 0.92,
      effective_date: "",
    });
    expect(canAutoPublish(safeConcept, true, false).allowed).toBe(true);
  });

  it("computes adaptive difficulty (raise after 3 correct, lower after 2 wrong)", () => {
    expect(computeAdaptiveTargetDifficulty([true, true, true])).toBe("hard");
    expect(computeAdaptiveTargetDifficulty([false, false, true])).toBe("easy");
    expect(computeAdaptiveTargetDifficulty([true, false, true])).toBe("medium");
  });
});
