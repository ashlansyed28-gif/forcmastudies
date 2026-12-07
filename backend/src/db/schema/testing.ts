import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  doublePrecision,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import { tracks, subjects, topics, questions } from "./curriculum";
import { users } from "./auth";

export interface TestConfig {
  stage?: string;
  paperCode?: string;
  chapter?: string;
  mode?: "mock" | "chapter" | "revise_mistakes";
  subjectId?: number;
  topicId?: number;
  difficulty?: string;
  requestedCount?: number;
  questionCount: number;
  newCountInSession?: number;
  revisionCountInSession?: number;
  fallbackCountInSession?: number;
  shortfallReason?: string | null;
  summaryLabel?: string;
  durationMinutes: number;
  perSectionSeconds?: number;
  questionIds?: number[];
}

export const tests = pgTable("tests", {
  id: serial("id").primaryKey(),
  trackId: integer("track_id")
    .notNull()
    .references(() => tracks.id, { onDelete: "cascade" }),
  subjectId: integer("subject_id").references(() => subjects.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  configJson: jsonb("config_json").$type<TestConfig>().notNull(),
  isGuestSample: boolean("is_guest_sample").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const testAttempts = pgTable(
  "test_attempts",
  {
    id: serial("id").primaryKey(),
    testId: integer("test_id").references(() => tests.id, { onDelete: "set null" }),
    userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
    guestToken: text("guest_token"),
    trackId: integer("track_id")
      .notNull()
      .references(() => tracks.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    status: text("status").notNull().default("in_progress"), // "in_progress" | "submitted" | "auto_submitted"
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    score: integer("score").notNull().default(0),
    totalQuestions: integer("total_questions").notNull(),
    accuracy: doublePrecision("accuracy").notNull().default(0),
    configSnapshotJson: jsonb("config_snapshot_json").$type<TestConfig>().notNull(),
  },
  (table) => [
    index("test_attempts_user_idx").on(table.userId, table.status),
    index("test_attempts_guest_idx").on(table.guestToken),
  ]
);

export const attemptAnswers = pgTable(
  "attempt_answers",
  {
    id: serial("id").primaryKey(),
    attemptId: integer("attempt_id")
      .notNull()
      .references(() => testAttempts.id, { onDelete: "cascade" }),
    questionId: integer("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    orderIndex: integer("order_index").notNull().default(0),
    optionOrderJson: jsonb("option_order_json").$type<number[]>(),
    chosenIndex: integer("chosen_index"),
    isCorrect: boolean("is_correct"),
    isMarkedReview: boolean("is_marked_review").notNull().default(false),
    timeTakenSec: integer("time_taken_sec").notNull().default(0),
    answeredAt: timestamp("answered_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("attempt_answers_attempt_question_idx").on(table.attemptId, table.questionId),
    index("attempt_answers_attempt_idx").on(table.attemptId),
  ]
);

export const bookmarks = pgTable(
  "bookmarks",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    questionId: integer("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("bookmarks_user_question_idx").on(table.userId, table.questionId)]
);

export const topicStars = pgTable(
  "topic_stars",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    topicId: integer("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("topic_stars_user_topic_idx").on(table.userId, table.topicId)]
);

export const retryQueue = pgTable(
  "retry_queue",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    questionId: integer("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    intervalLevel: integer("interval_level").notNull().default(0), // 0=>1d, 1=>3d, 2=>7d, 3=>14d
    nextReviewDate: timestamp("next_review_date", { withTimezone: true }).notNull(),
    lastAttemptedAt: timestamp("last_attempted_at", { withTimezone: true }).notNull().defaultNow(),
    timesMissed: integer("times_missed").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("retry_queue_user_question_idx").on(table.userId, table.questionId),
    index("retry_queue_due_idx").on(table.userId, table.nextReviewDate),
  ]
);

export const questionAttemptHistory = pgTable(
  "question_attempt_history",
  {
    id: serial("id").primaryKey(),
    ownerKey: text("owner_key").notNull(), // "u:<userId>" or "g:<guestToken>"
    userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
    mode: text("mode").notNull(), // "mock" | "bank" | "game" | "chapter"
    questionId: integer("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    seen: boolean("seen").notNull().default(true),
    correctCount: integer("correct_count").notNull().default(0),
    wrongCount: integer("wrong_count").notNull().default(0),
    attemptCount: integer("attempt_count").notNull().default(0),
    needsRevision: boolean("needs_revision").notNull().default(false),
    lastResult: text("last_result").notNull().default("seen"), // "seen" | "correct" | "wrong"
    cycleNumber: integer("cycle_number").notNull().default(1),
    lastAttemptedAt: timestamp("last_attempted_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("q_history_owner_mode_q_idx").on(table.ownerKey, table.mode, table.questionId),
    index("q_history_owner_mode_idx").on(table.ownerKey, table.mode),
  ]
);
