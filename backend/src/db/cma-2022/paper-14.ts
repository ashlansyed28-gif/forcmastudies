import { PAPER_14A_QUESTIONS } from "./paper-14a";
import { PAPER_14B_QUESTIONS } from "./paper-14b";
import { PAPER_14C_QUESTIONS } from "./paper-14c";
import type { StructuredCmaQuestion } from "./types";

export const PAPER_14_QUESTIONS: StructuredCmaQuestion[] = [
  ...PAPER_14A_QUESTIONS,
  ...PAPER_14B_QUESTIONS,
  ...PAPER_14C_QUESTIONS,
];
