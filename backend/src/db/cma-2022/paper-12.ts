import { PAPER_12A_QUESTIONS } from "./paper-12a";
import { PAPER_12B_QUESTIONS } from "./paper-12b";
import { PAPER_12C_QUESTIONS } from "./paper-12c";
import type { StructuredCmaQuestion } from "./types";

export const PAPER_12_QUESTIONS: StructuredCmaQuestion[] = [
  ...PAPER_12A_QUESTIONS,
  ...PAPER_12B_QUESTIONS,
  ...PAPER_12C_QUESTIONS,
];
