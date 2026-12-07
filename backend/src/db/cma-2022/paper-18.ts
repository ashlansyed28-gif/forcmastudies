import { PAPER_18_PART_A_QUESTIONS } from "./paper-18a";
import { PAPER_18_PART_B_QUESTIONS } from "./paper-18b";
import type { StructuredCmaQuestion } from "./types";

export const PAPER_18_QUESTIONS: StructuredCmaQuestion[] = [
  ...PAPER_18_PART_A_QUESTIONS,
  ...PAPER_18_PART_B_QUESTIONS,
];
