import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  doublePrecision,
  index,
} from "drizzle-orm/pg-core";
import { questions, subjects } from "./curriculum";

export const contentSources = pgTable("content_sources", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  domain: text("domain").notNull(),
  url: text("url").notNull(),
  trackSlug: text("track_slug").notNull(), // "bcom" | "bsc" | "cma" | "all"
  category: text("category").notNull().default("official"), // "official" | "news"
  isWhitelisted: boolean("is_whitelisted").notNull().default(true),
  isActive: boolean("is_active").notNull().default(true),
  lastFetchedAt: timestamp("last_fetched_at", { withTimezone: true }),
  lastStatus: text("last_status").default("ok"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sourceSnapshots = pgTable(
  "source_snapshots",
  {
    id: serial("id").primaryKey(),
    sourceId: integer("source_id")
      .notNull()
      .references(() => contentSources.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    title: text("title").notNull(),
    contentHash: text("content_hash").notNull(),
    rawExcerpt: text("raw_excerpt").notNull(),
    asOfDate: text("as_of_date").notNull(),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("source_snapshots_source_idx").on(table.sourceId)]
);

export const changeAlerts = pgTable(
  "change_alerts",
  {
    id: serial("id").primaryKey(),
    sourceId: integer("source_id").references(() => contentSources.id, { onDelete: "set null" }),
    subjectId: integer("subject_id").references(() => subjects.id, { onDelete: "set null" }),
    trackSlug: text("track_slug").notNull(), // "bcom" | "bsc" | "cma"
    alertType: text("alert_type").notNull().default("rule_change"), // "rule_change" | "exam_alert" | "daily_concept"
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    sourceUrl: text("source_url").notNull(),
    sourceName: text("source_name").notNull().default("Official Notification"),
    asOfDate: text("as_of_date").notNull(),
    effectiveDate: text("effective_date"),
    status: text("status").notNull().default("published"), // "pending" | "published" | "archived"
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("change_alerts_track_idx").on(table.trackSlug, table.status)]
);

export const syllabusVersions = pgTable("syllabus_versions", {
  id: serial("id").primaryKey(),
  trackSlug: text("track_slug").notNull(), // "bcom" | "bsc" | "cma"
  versionTag: text("version_tag").notNull(),
  effectiveFrom: text("effective_from").notNull(),
  summary: text("summary").notNull(),
  topicsJson: jsonb("topics_json").$type<string[]>().notNull().default([]),
  isCurrent: boolean("is_current").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const generatedQuestions = pgTable(
  "generated_questions",
  {
    id: serial("id").primaryKey(),
    trackSlug: text("track_slug").notNull(), // "bcom" | "bsc" | "cma"
    level: text("level").notNull().default("Semester 1"),
    subjectName: text("subject_name").notNull(),
    topicName: text("topic_name").notNull(),
    subtopic: text("subtopic").notNull().default(""),
    questionType: text("question_type").notNull().default("mcq"), // "mcq" | "numerical" | "case_based" | "theory" | "true_false"
    questionText: text("question_text").notNull(),
    optionsJson: jsonb("options_json").$type<string[]>().notNull(),
    correctAnswer: text("correct_answer").notNull(),
    correctIndex: integer("correct_index").notNull(),
    workedSolution: text("worked_solution").notNull(),
    explanation: text("explanation").notNull(),
    topperTip: text("topper_tip").notNull(),
    commonMistake: text("common_mistake").notNull().default(""),
    difficulty: text("difficulty").notNull().default("medium"),
    estimatedTimeSeconds: integer("estimated_time_seconds").notNull().default(60),
    examRelevance: text("exam_relevance").notNull().default("high"),
    frequencyScore: integer("frequency_score").notNull().default(5),
    syllabusVersion: text("syllabus_version").notNull().default("2025-26"),
    sourceUrl: text("source_url").notNull(),
    sourceName: text("source_name").notNull(),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
    asOfDate: text("as_of_date").notNull(),
    effectiveDate: text("effective_date"),
    confidence: doublePrecision("confidence").notNull().default(0.85),
    verifierPassed: boolean("verifier_passed").notNull().default(false),
    verifierAnswer: text("verifier_answer"),
    verifierNotes: text("verifier_notes"),
    numericalVerified: boolean("numerical_verified").notNull().default(true),
    similarityScore: doublePrecision("similarity_score").notNull().default(0),
    status: text("status").notNull().default("pending"), // "pending" | "approved" | "rejected" | "outdated"
    autoPublished: boolean("auto_published").notNull().default(false),
    publishedQuestionId: integer("published_question_id").references(() => questions.id, {
      onDelete: "set null",
    }),
    reportCount: integer("report_count").notNull().default(0),
    disputeRate: doublePrecision("dispute_rate").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("generated_questions_status_idx").on(table.status, table.trackSlug),
  ]
);

export const questionReports = pgTable(
  "question_reports",
  {
    id: serial("id").primaryKey(),
    questionId: integer("question_id").references(() => questions.id, { onDelete: "cascade" }),
    generatedQuestionId: integer("generated_question_id").references(
      () => generatedQuestions.id,
      { onDelete: "cascade" }
    ),
    userId: integer("user_id").notNull(),
    reason: text("reason").notNull(), // "wrong_answer" | "outdated_rule" | "typo" | "unclear"
    details: text("details").default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("question_reports_q_idx").on(table.questionId)]
);

export const questionVersions = pgTable(
  "question_versions",
  {
    id: serial("id").primaryKey(),
    generatedQuestionId: integer("generated_question_id").references(
      () => generatedQuestions.id,
      { onDelete: "cascade" }
    ),
    questionId: integer("question_id").references(() => questions.id, { onDelete: "cascade" }),
    versionNumber: integer("version_number").notNull().default(1),
    snapshotJson: jsonb("snapshot_json").$type<Record<string, unknown>>().notNull(),
    changeReason: text("change_reason").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("question_versions_gq_idx").on(table.generatedQuestionId)]
);

export const contentJobs = pgTable(
  "content_jobs",
  {
    id: serial("id").primaryKey(),
    jobType: text("job_type").notNull(), // "weekly_refresh" | "event_alert" | "daily_concept" | "reverify_topic"
    trackSlug: text("track_slug").notNull(),
    status: text("status").notNull().default("running"), // "running" | "completed" | "failed"
    itemsGenerated: integer("items_generated").notNull().default(0),
    itemsApproved: integer("items_approved").notNull().default(0),
    itemsRejected: integer("items_rejected").notNull().default(0),
    estimatedCostUsd: doublePrecision("estimated_cost_usd").notNull().default(0),
    errorMessage: text("error_message"),
    metadataJson: jsonb("metadata_json").$type<Record<string, unknown>>().default({}),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (table) => [index("content_jobs_started_idx").on(table.startedAt)]
);

export const reviewActions = pgTable(
  "review_actions",
  {
    id: serial("id").primaryKey(),
    generatedQuestionId: integer("generated_question_id").references(
      () => generatedQuestions.id,
      { onDelete: "cascade" }
    ),
    questionId: integer("question_id").references(() => questions.id, { onDelete: "cascade" }),
    adminUserId: integer("admin_user_id"),
    action: text("action").notNull(), // "approve" | "edit" | "reject" | "mark_outdated" | "reverify" | "auto_hide_reports"
    notes: text("notes").default(""),
    diffJson: jsonb("diff_json").$type<Record<string, unknown>>().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("review_actions_gq_idx").on(table.generatedQuestionId)]
);
