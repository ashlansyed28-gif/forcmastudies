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

export const tracks = pgTable(
  "tracks",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull(), // "bcom" | "bsc"
    name: text("name").notNull(),
    accentColor: text("accent_color").notNull(),
    description: text("description").notNull(),
  },
  (table) => [uniqueIndex("tracks_slug_idx").on(table.slug)]
);

export const subjects = pgTable(
  "subjects",
  {
    id: serial("id").primaryKey(),
    trackId: integer("track_id")
      .notNull()
      .references(() => tracks.id, { onDelete: "cascade" }),
    semester: integer("semester").notNull().default(1),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    description: text("description").notNull().default(""),
    syllabusSummary: text("syllabus_summary").notNull().default(""),
    refreshCadence: text("refresh_cadence").notNull().default("monthly"), // "weekly" | "monthly"
    lastResearchedAt: timestamp("last_researched_at", { withTimezone: true }),
    orderIndex: integer("order_index").notNull().default(0),
  },
  (table) => [
    uniqueIndex("subjects_track_slug_idx").on(table.trackId, table.slug),
    index("subjects_track_sem_idx").on(table.trackId, table.semester),
  ]
);

export const topics = pgTable(
  "topics",
  {
    id: serial("id").primaryKey(),
    subjectId: integer("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    isImportant: boolean("is_important").notNull().default(false),
    importanceScore: integer("importance_score").notNull().default(7), // 1..10
    frequencyScore: integer("frequency_score").notNull().default(5),
    sourceUrlsJson: jsonb("source_urls_json").$type<string[]>().notNull().default([]),
    lastUpdatedAt: timestamp("last_updated_at", { withTimezone: true }).notNull().defaultNow(),
    orderIndex: integer("order_index").notNull().default(0),
  },
  (table) => [
    uniqueIndex("topics_subject_slug_idx").on(table.subjectId, table.slug),
    index("topics_subject_idx").on(table.subjectId),
  ]
);

export const questions = pgTable(
  "questions",
  {
    id: serial("id").primaryKey(),
    trackId: integer("track_id")
      .notNull()
      .references(() => tracks.id, { onDelete: "cascade" }),
    subjectId: integer("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    topicId: integer("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    text: text("text").notNull(),
    questionType: text("question_type").notNull().default("mcq"), // "mcq" | "short" | "long" | "numerical"
    optionsJson: jsonb("options_json").$type<string[]>().notNull(),
    correctIndex: integer("correct_index").notNull(),
    modelAnswer: text("model_answer"),
    explanation: text("explanation").notNull(),
    difficulty: text("difficulty").notNull().default("medium"), // "easy" | "medium" | "hard"
    yearTag: text("year_tag").notNull().default("2024"),
    frequencyCount: integer("frequency_count").notNull().default(1),
    sourceType: text("source_type").notNull().default("original"), // "original" | "pyp_inspired" | "practice" | "live_engine"
    isAiGenerated: boolean("is_ai_generated").notNull().default(false),
    verified: boolean("verified").notNull().default(true),
    topperTip: text("topper_tip"),
    commonMistake: text("common_mistake"),
    sourceUrl: text("source_url"),
    sourceName: text("source_name"),
    asOfDate: text("as_of_date"),
    effectiveDate: text("effective_date"),
    syllabusVersion: text("syllabus_version").default("2025-26"),
    stage: text("stage"), // "foundation" | "intermediate" | "final"
    paperCode: text("paper_code"), // "P1".."P19", "P20A".."P20C"
    chapter: text("chapter"),
    tagsJson: jsonb("tags_json").$type<string[]>().notNull().default([]),
    needsReview: boolean("needs_review").notNull().default(false),
    isOutdated: boolean("is_outdated").notNull().default(false),
    isNewThisWeek: boolean("is_new_this_week").notNull().default(false),
    reportCount: integer("report_count").notNull().default(0),
    attemptCount: integer("attempt_count").notNull().default(0),
    disputeRate: doublePrecision("dispute_rate").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("questions_track_sub_top_idx").on(table.trackId, table.subjectId, table.topicId),
    index("questions_year_diff_idx").on(table.yearTag, table.difficulty),
  ]
);

export const notes = pgTable(
  "notes",
  {
    id: serial("id").primaryKey(),
    trackId: integer("track_id")
      .notNull()
      .references(() => tracks.id, { onDelete: "cascade" }),
    subjectId: integer("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    semester: integer("semester").notNull().default(1),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    contentMarkdown: text("content_markdown").notNull().default(""),
    fileUrl: text("file_url"),
    isPaper: boolean("is_paper").notNull().default(false),
    yearTag: text("year_tag"),
    isPremium: boolean("is_premium").notNull().default(false),
    createdBy: integer("created_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("notes_track_sem_sub_idx").on(table.trackId, table.semester, table.subjectId)]
);

export interface LessonCard {
  id: string;
  type: "concept" | "trick" | "example" | "quiz";
  title: string;
  body: string;
  question?: string;
  options?: string[];
  correctIndex?: number;
  explanation?: string;
}

export const lessons = pgTable(
  "lessons",
  {
    id: serial("id").primaryKey(),
    trackId: integer("track_id")
      .notNull()
      .references(() => tracks.id, { onDelete: "cascade" }),
    subjectId: integer("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    topicId: integer("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    summary: text("summary").notNull().default(""),
    cardsJson: jsonb("cards_json").$type<LessonCard[]>().notNull().default([]),
    durationMins: integer("duration_mins").notNull().default(10),
    orderIndex: integer("order_index").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("lessons_track_sub_idx").on(table.trackId, table.subjectId)]
);

export const lessonProgress = pgTable(
  "lesson_progress",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull(),
    lessonId: integer("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    currentCard: integer("current_card").notNull().default(0),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("lesson_progress_user_lesson_idx").on(table.userId, table.lessonId)]
);

export interface RoadmapStep {
  step: number;
  title: string;
  description: string;
  skills: string[];
  roles: string[];
  nextAction: string;
}

export const careerRoadmaps = pgTable("career_roadmaps", {
  id: serial("id").primaryKey(),
  trackId: integer("track_id")
    .notNull()
    .references(() => tracks.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  summary: text("summary").notNull(),
  stepsJson: jsonb("steps_json").$type<RoadmapStep[]>().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
