import { describe, expect, it } from "vitest";
import {
  CURATED_QUIZ_DECKS,
  MAX_QUIZ_QUESTIONS,
  buildFiveQuestionDeck,
  type QuizQuestionItem,
} from "../lib/games/quiz-bank";

describe("Quiz Games Design & Max 5 Questions Guarantee", () => {
  it("enforces MAX_QUIZ_QUESTIONS = 5 across all curated decks with 4 options each", () => {
    expect(MAX_QUIZ_QUESTIONS).toBe(5);
    expect(CURATED_QUIZ_DECKS.length).toBeGreaterThanOrEqual(12);

    for (const deck of CURATED_QUIZ_DECKS) {
      expect(deck.questions.length).toBeLessThanOrEqual(5);
      expect(deck.questions.length).toBe(5);
      for (const q of deck.questions) {
        expect(q.options.length).toBe(4);
        expect(q.correctIndex).toBeGreaterThanOrEqual(0);
        expect(q.correctIndex).toBeLessThan(q.options.length);
      }
    }
  });

  it("strictly caps built decks at 5 questions even when DB + fallback pool exceeds 5", () => {
    const dbPool: QuizQuestionItem[] = Array.from({ length: 12 }, (_, idx) => ({
      id: idx + 1,
      prompt: `Unique DB Quiz Prompt #${idx + 1}`,
      options: ["Opt A", "Opt B", "Opt C", "Opt D"],
      correctIndex: 1,
      explanation: "Explanation",
      hint: "Hint",
      topicName: "Topic",
      subjectName: "Subject",
      difficulty: "medium",
    }));

    const deck = buildFiveQuestionDeck(dbPool, CURATED_QUIZ_DECKS[0].questions);
    expect(deck.length).toBe(5);
  });

  it("deduplicates duplicate question stems across DB and fallback pools", () => {
    const sample = CURATED_QUIZ_DECKS[0].questions[0];
    const deck = buildFiveQuestionDeck([sample], CURATED_QUIZ_DECKS[0].questions);
    expect(deck.length).toBe(5);
    const uniquePrompts = new Set(deck.map((q) => q.prompt.toLowerCase()));
    expect(uniquePrompts.size).toBe(deck.length);
  });
});
