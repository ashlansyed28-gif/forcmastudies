import type { CmaStage } from "@/lib/cma-syllabus-2022";

export type CmaQuestionType = "mcq" | "numerical" | "true_false";
export type CmaDifficulty = "easy" | "medium" | "hard";

export interface StructuredCmaQuestion {
  id: string;
  stage: CmaStage;
  paper: string; // e.g. "P1"
  chapter: string;
  topic: string;
  type: CmaQuestionType;
  difficulty: CmaDifficulty;
  question: string;
  options: string[];
  correctAnswer: number;
  explanation: string;
  tags: string[];
  needsReview: boolean;
}
