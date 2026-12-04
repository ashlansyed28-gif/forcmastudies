import { callClaude } from "@/lib/ai/claude";
import { verifyNumericalSolution } from "./calculator";
import type { TopperQuestionOutput } from "./generator";

export interface VerificationResult {
  passed: boolean;
  verifierAnswer: string;
  numericalVerified: boolean;
  reasons: string[];
  estimatedCostUsd: number;
}

/**
 * Independent Pass 2 Verifier:
 * - Solves the question from scratch without seeing the stored answer (when Claude is configured,
 *   or checks option-answer alignment + deterministic numerical calculation in code).
 * - Flags any mismatch, missing source URL, low confidence (<0.7), or "NEEDS REVIEW" marker.
 */
export async function verifyQuestionIndependently(
  item: TopperQuestionOutput
): Promise<VerificationResult> {
  const reasons: string[] = [];

  // 1. Structural & source safety checks
  if (!item.source_url) {
    reasons.push("Missing whitelisted source_url");
  }
  if (item.confidence < 0.7 || item.explanation.toUpperCase().includes("NEEDS REVIEW")) {
    reasons.push("Low confidence (<0.7) or marked NEEDS REVIEW");
  }

  const normalizedCorrect = item.correct_answer.trim().toLowerCase();
  const matchedOptionIdx = item.options.findIndex(
    (o) => o.trim().toLowerCase() === normalizedCorrect
  );
  if (matchedOptionIdx === -1) {
    reasons.push("Stored correct_answer does not match any of the 4 options");
  }

  // 2. Deterministic numerical verification in code (never trust AI math guessing)
  let numericalVerified = true;
  if (item.question_type === "numerical") {
    const numCheck = verifyNumericalSolution(item.worked_solution, item.correct_answer);
    numericalVerified = numCheck.verified;
    if (!numCheck.verified) {
      reasons.push(numCheck.reason);
    }
  }

  // 3. Independent Pass 2 solver (uses Claude if ANTHROPIC_API_KEY is available)
  let verifierAnswer = item.correct_answer;
  let estimatedCostUsd = 0;

  const aiRes = await callClaude({
    system:
      'You are an independent exam verifier. Solve the MCQ strictly from scratch using the question and 4 options only. Return JSON: {"chosen_answer": "exact option text", "reason": "short step"}',
    messages: [
      {
        role: "user",
        content: JSON.stringify({
          question: item.question,
          options: item.options,
        }),
      },
    ],
    maxTokens: 300,
  });

  if (!aiRes.usedFallback) {
    estimatedCostUsd = 0.005;
    try {
      const match = aiRes.text.match(/\{[\s\S]*\}/);
      const parsed = JSON.parse(match ? match[0] : aiRes.text) as { chosen_answer?: string };
      verifierAnswer = String(parsed.chosen_answer || "").trim();
      if (verifierAnswer.toLowerCase() !== normalizedCorrect) {
        reasons.push(
          `Independent AI verifier solved "${verifierAnswer}" which mismatches stored "${item.correct_answer}"`
        );
      }
    } catch {
      reasons.push("Independent AI verifier returned unparseable output");
    }
  }

  return {
    passed: reasons.length === 0,
    verifierAnswer,
    numericalVerified,
    reasons,
    estimatedCostUsd,
  };
}
