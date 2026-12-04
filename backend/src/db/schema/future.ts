import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";
import { users } from "./auth";
import { tracks } from "./curriculum";

export const workSubmissions = pgTable(
  "work_submissions",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    trackId: integer("track_id")
      .notNull()
      .references(() => tracks.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    contentText: text("content_text").notNull(),
    aiFeedbackJson: jsonb("ai_feedback_json").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("work_submissions_user_idx").on(table.userId)]
);

export const studyPlans = pgTable(
  "study_plans",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    trackId: integer("track_id").references(() => tracks.id, { onDelete: "cascade" }),
    weekStart: text("week_start").notNull(),
    planJson: jsonb("plan_json").$type<Record<string, unknown>>().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("study_plans_user_idx").on(table.userId)]
);

export const aiConversations = pgTable(
  "ai_conversations",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    mode: text("mode").notNull().default("doubt"), // "doubt" | "analysis" | "wellbeing"
    messagesJson: jsonb("messages_json").$type<Array<{ role: string; content: string }>>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("ai_conversations_user_idx").on(table.userId)]
);

export const moodCheckins = pgTable(
  "mood_checkins",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    moodLevel: integer("mood_level").notNull(), // 1..5
    noteText: text("note_text"),
    aiResponse: text("ai_response"),
    flaggedCrisis: boolean("flagged_crisis").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("mood_checkins_user_idx").on(table.userId, table.createdAt)]
);

export const subscriptions = pgTable(
  "subscriptions",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    plan: text("plan").notNull().default("free"), // "free" | "premium"
    status: text("status").notNull().default("active"),
    provider: text("provider"),
    providerSubId: text("provider_sub_id"),
    currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("subscriptions_user_idx").on(table.userId)]
);

export const sponsorSlots = pgTable("sponsor_slots", {
  id: serial("id").primaryKey(),
  placement: text("placement").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  targetUrl: text("target_url").notNull(),
  badgeLabel: text("badge_label").notNull().default("Sponsored"),
  isActive: boolean("is_active").notNull().default(false),
  startsAt: timestamp("starts_at", { withTimezone: true }),
  endsAt: timestamp("ends_at", { withTimezone: true }),
});
