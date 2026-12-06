import { z } from "zod";

export const signupSchema = z.object({
  email: z.string().email("Please enter a valid email address").max(200),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(100),
  ageConfirmed: z.literal(true, {
    errorMap: () => ({ message: "Please confirm age or parental consent to continue" }),
  }),
  dpdpConsent: z.literal(true, {
    errorMap: () => ({ message: "Please accept the privacy policy to continue" }),
  }),
  referralCode: z.string().trim().max(24).optional(),
  preferredTrack: z.enum(["bcom", "bsc", "cma"]).optional(),
});

export const loginSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export const onboardingSchema = z.object({
  trackSlug: z.enum(["bcom", "bsc", "cma"]),
  semester: z.coerce.number().int().min(1).max(6),
  subjectIds: z.array(z.coerce.number().int().positive()).min(1, "Select at least one subject"),
  examDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format")
    .optional()
    .or(z.literal("")),
  nickname: z
    .string()
    .trim()
    .min(3, "Nickname must be at least 3 characters")
    .max(24, "Nickname must be 24 characters or fewer")
    .regex(/^[a-zA-Z0-9_]+$/, "Only letters, numbers, and underscores allowed"),
  avatarId: z.enum(["owl", "fox", "lion", "panda", "eagle", "lotus"]).default("owl"),
  timezone: z.string().min(3).max(60).default("Asia/Kolkata"),
});

export const startTestSchema = z.object({
  trackSlug: z.enum(["bcom", "bsc", "cma"]).optional(),
  stage: z.enum(["foundation", "intermediate", "final"]).optional(),
  paperCode: z.string().trim().max(16).optional(),
  chapter: z.string().trim().max(160).optional(),
  mode: z.enum(["mock", "chapter", "revise_mistakes"]).optional(),
  subjectId: z.coerce.number().int().positive().optional(),
  topicId: z.coerce.number().int().positive().optional(),
  difficulty: z.enum(["all", "easy", "medium", "hard"]).optional(),
  questionCount: z.coerce.number().int().min(3).max(100).default(10),
  durationMinutes: z.coerce.number().int().min(2).max(180).default(15),
  perSectionSeconds: z.coerce.number().int().min(0).max(3600).optional(),
  isGuestSample: z.boolean().optional(),
  title: z.string().trim().max(120).optional(),
});

export const saveAnswerSchema = z.object({
  questionId: z.coerce.number().int().positive(),
  chosenIndex: z.coerce.number().int().min(0).max(5).nullable().optional(),
  isMarkedReview: z.boolean().optional(),
  timeTakenSec: z.coerce.number().int().min(0).max(3600).default(0),
});

export const adminQuestionSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  trackId: z.coerce.number().int().positive(),
  subjectId: z.coerce.number().int().positive(),
  topicId: z.coerce.number().int().positive(),
  text: z.string().trim().min(5),
  options: z.array(z.string().trim().min(1)).length(4),
  correctIndex: z.coerce.number().int().min(0).max(3),
  explanation: z.string().trim().min(5),
  difficulty: z.enum(["easy", "medium", "hard"]),
  yearTag: z.string().trim().min(2).max(16),
  frequencyCount: z.coerce.number().int().min(1).max(100).default(1),
  sourceType: z.enum(["original", "pyp_inspired", "practice"]).default("original"),
});

export const adminNoteSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  trackId: z.coerce.number().int().positive(),
  subjectId: z.coerce.number().int().positive(),
  semester: z.coerce.number().int().min(1).max(6),
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().max(500).default(""),
  contentMarkdown: z.string().trim().min(10),
  isPaper: z.boolean().default(false),
  yearTag: z.string().trim().max(16).optional(),
});

export const adminTopicSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  subjectId: z.coerce.number().int().positive(),
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().min(2).max(120).optional(),
  orderIndex: z.coerce.number().int().min(0).default(0),
});

export const adminLessonSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  trackId: z.coerce.number().int().positive(),
  subjectId: z.coerce.number().int().positive(),
  topicId: z.coerce.number().int().positive(),
  title: z.string().trim().min(3).max(160),
  summary: z.string().trim().max(400).default(""),
  durationMins: z.coerce.number().int().min(1).max(60).default(10),
  cards: z
    .array(
      z.object({
        id: z.string().min(1),
        type: z.enum(["concept", "example", "quiz"]),
        title: z.string().min(1),
        body: z.string().min(1),
        question: z.string().optional(),
        options: z.array(z.string()).optional(),
        correctIndex: z.number().int().min(0).max(3).optional(),
        explanation: z.string().optional(),
      })
    )
    .min(1),
});

export const adminRoadmapSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  trackId: z.coerce.number().int().positive(),
  title: z.string().trim().min(3).max(160),
  summary: z.string().trim().min(5).max(600),
  stepsJson: z
    .array(
      z.object({
        step: z.coerce.number().int().positive(),
        title: z.string().min(2),
        description: z.string().min(5),
        skills: z.array(z.string()),
        roles: z.array(z.string()),
        nextAction: z.string().min(2),
      })
    )
    .min(1),
});
