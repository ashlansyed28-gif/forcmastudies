import { PAPER_06A_QUESTIONS } from "./paper-06a";
import { PAPER_06B_QUESTIONS } from "./paper-06b";
import type { StructuredCmaQuestion } from "./types";

export const PAPER_06_QUESTIONS: StructuredCmaQuestion[] = [
  ...PAPER_06A_QUESTIONS,
  ...PAPER_06B_QUESTIONS,
];
