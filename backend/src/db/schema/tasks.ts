import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  doublePrecision,
  timestamp,
  jsonb,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { users } from "./auth";
import { tracks, subjects, topics, questions } from "./curriculum";

export interface TaskSubtask {
  id: string;
  title: string;
  done: boolean;
}

export const studyTasks = pgTable(
  "study_tasks",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    trackId: integer("track_id")
      .notNull()
      .references(() => tracks.id, { onDelete: "cascade" }),
    subjectId: integer("subject_id").references(() => subjects.id, { onDelete: "set null" }),
    topicId: integer("topic_id").references(() => topics.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    notes: text("notes"),
    dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
    priority: text("priority").notNull().default("medium"), // "low" | "medium" | "high"
    status: text("status").notNull().default("todo"), // "todo" | "doing" | "done"
    repeatRule: text("repeat_rule").notNull().default("none"), // "none" | "daily" | "weekly"
    subtasksJson: jsonb("subtasks_json").$type<TaskSubtask[]>().notNull().default([]),
    remindBeforeMins: integer("remind_before_mins").notNull().default(10), // 0 | 10 | 60 | 1440
    reminderSentAt: timestamp("reminder_sent_at", { withTimezone: true }),
    sourceType: text("source_type").notNull().default("manual"), // "manual" | "planner" | "weak_topic" | "level_mistake" | "test"
    completedAt: timestamp("completed_at", { withTimezone: true }),
    xpAwarded: boolean("xp_awarded").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("study_tasks_user_track_due_idx").on(table.userId, table.trackId, table.dueAt),
    index("study_tasks_status_idx").on(table.userId, table.status),
  ]
);

export const userNotifications = pgTable(
  "user_notifications",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    trackId: integer("track_id").references(() => tracks.id, { onDelete: "cascade" }),
    kind: text("kind").notNull().default("task_reminder"), // "task_reminder" | "study_nudge" | "revision_due" | "weekly_report" | "achievement"
    title: text("title").notNull(),
    body: text("body").notNull(),
    linkUrl: text("link_url"),
    isRead: boolean("is_read").notNull().default(false),
    emailedAt: timestamp("emailed_at", { withTimezone: true }),
    dedupKey: text("dedup_key"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("user_notifications_user_read_idx").on(table.userId, table.isRead, table.createdAt),
  ]
);

export const subjectExamDates = pgTable(
  "subject_exam_dates",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    trackId: integer("track_id")
      .notNull()
      .references(() => tracks.id, { onDelete: "cascade" }),
    subjectId: integer("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    examDate: text("exam_date").notNull(), // YYYY-MM-DD
    targetHoursPerDay: integer("target_hours_per_day").notNull().default(2),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("subject_exam_dates_user_subj_idx").on(table.userId, table.subjectId),
  ]
);

export const flashcards = pgTable(
  "flashcards",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    trackId: integer("track_id")
      .notNull()
      .references(() => tracks.id, { onDelete: "cascade" }),
    subjectId: integer("subject_id").references(() => subjects.id, { onDelete: "set null" }),
    topicId: integer("topic_id").references(() => topics.id, { onDelete: "set null" }),
    questionId: integer("question_id").references(() => questions.id, { onDelete: "set null" }),
    front: text("front").notNull(),
    back: text("back").notNull(),
    hint: text("hint"),
    sourceUrl: text("source_url"),
    sourceKind: text("source_kind").notNull().default("manual"), // "wrong_answer" | "bookmark" | "ai_doubt" | "level_mistake" | "manual"
    easeFactor: doublePrecision("ease_factor").notNull().default(2.5),
    intervalDays: integer("interval_days").notNull().default(0),
    repetitions: integer("repetitions").notNull().default(0),
    nextReviewAt: timestamp("next_review_at", { withTimezone: true }).notNull().defaultNow(),
    lastReviewedAt: timestamp("last_reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("flashcards_user_track_due_idx").on(table.userId, table.trackId, table.nextReviewAt),
  ]
);

export const pomodoroSessions = pgTable(
  "pomodoro_sessions",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    trackId: integer("track_id")
      .notNull()
      .references(() => tracks.id, { onDelete: "cascade" }),
    subjectId: integer("subject_id").references(() => subjects.id, { onDelete: "set null" }),
    topicId: integer("topic_id").references(() => topics.id, { onDelete: "set null" }),
    durationMins: integer("duration_mins").notNull().default(25),
    label: text("label"),
    completedAt: timestamp("completed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("pomodoro_user_track_idx").on(table.userId, table.trackId, table.completedAt),
  ]
);

export const personalNotes = pgTable(
  "personal_notes",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    trackId: integer("track_id")
      .notNull()
      .references(() => tracks.id, { onDelete: "cascade" }),
    subjectId: integer("subject_id").references(() => subjects.id, { onDelete: "set null" }),
    topicId: integer("topic_id").references(() => topics.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    contentHtml: text("content_html").notNull(),
    highlightsJson: jsonb("highlights_json").$type<string[]>().notNull().default([]),
    isBookmarked: boolean("is_bookmarked").notNull().default(false),
    sourceTag: text("source_tag").notNull().default("manual"), // "manual" | "ai_doubt" | "formula"
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("personal_notes_user_track_idx").on(table.userId, table.trackId)]
);
