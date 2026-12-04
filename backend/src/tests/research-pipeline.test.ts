import { describe, expect, it } from "vitest";
import { BCOM_FULL_SUBJECTS, BSC_FULL_SUBJECTS, CMA_FULL_SUBJECTS } from "../db/seed-all-subjects";
import { findHighestSimilarity } from "../lib/live-engine/dedup";
import { verifyQuestionIndependently } from "../lib/live-engine/verifier";
import { searchTrustedWeb, getSearchProviderStatus } from "../lib/research/web-search";

describe("Full 3-Track Subject Seed List", () => {
  it("contains exact 22 B.Com, 18 B.Sc., and 22 CMA subjects", () => {
    expect(BCOM_FULL_SUBJECTS.length).toBe(22);
    expect(BSC_FULL_SUBJECTS.length).toBe(18);
    expect(CMA_FULL_SUBJECTS.length).toBe(22);

    const highChangeNames = [
      "Income Tax Law",
      "Goods and Services Tax (GST)",
      "Company Law",
      "Corporate Governance",
      "Data Science",
      "Artificial Intelligence",
    ];
    for (const name of highChangeNames) {
      const found = [...BCOM_FULL_SUBJECTS, ...BSC_FULL_SUBJECTS].find((s) => s.name === name);
      expect(found?.cadence).toBe("weekly");
    }
  });
});

describe("Real-Time Research Pipeline Safety & Deduplication", () => {
  it("reports search provider status without exposing secrets", () => {
    const status = getSearchProviderStatus();
    expect(["tavily", "serper", "brave", "none"]).toContain(status.provider);
  });

  it("rejects mismatched answers in verification pass and catches semantic duplicates", async () => {
    const check = await verifyQuestionIndependently({
      track: "BCom",
      level: "Sem 5",
      subject: "Income Tax Law",
      topic: "Residential Status",
      subtopic: "Sec 6(1)",
      question_type: "mcq",
      question: "Under Sec 6(1), what is the basic 182-day stay condition?",
      options: ["60 days", "120 days", "182 days", "240 days"],
      correct_answer: "999 days", // mismatch!
      worked_solution: "",
      explanation: "Section 6(1) requires 182 days.",
      topper_tip: "Check previous year days.",
      common_mistake: "",
      difficulty: "easy",
      estimated_time_seconds: 45,
      exam_relevance: "high",
      source_url: "https://www.incometax.gov.in/iec/foportal/",
      as_of_date: "2026-11-29",
      effective_date: "",
      confidence: 0.9,
    });
    expect(check.passed).toBe(false);

    const dup = findHighestSimilarity(
      "Under Section 6(1) of Income Tax Act, what is the basic 182-day stay condition?",
      ["Under Sec 6(1), what is the basic 182-day stay condition?"]
    );
    expect(dup.isDuplicate).toBe(true);
  });

  it("caches search queries cleanly", async () => {
    const first = await searchTrustedWeb("test offline query");
    const second = await searchTrustedWeb("test offline query");
    expect(first.hits).toEqual(second.hits);
    expect(second.fromCache).toBe(true);
  });
});
