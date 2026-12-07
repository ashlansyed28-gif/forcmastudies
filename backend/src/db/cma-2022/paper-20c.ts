import { PAPER_20C_PART_A_QUESTIONS } from "./paper-20ca";
import { PAPER_20C_PART_B_QUESTIONS } from "./paper-20cb";
import type { StructuredCmaQuestion } from "./types";

export const PAPER_20C_QUESTIONS: StructuredCmaQuestion[] = [
  ...PAPER_20C_PART_A_QUESTIONS,
  ...PAPER_20C_PART_B_QUESTIONS,
];
