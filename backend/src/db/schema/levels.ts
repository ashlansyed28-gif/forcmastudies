import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { users } from "./auth";
import { tracks, subjects, topics } from "./curriculum";

export type LevelGameMode =
  | "quick_quiz"
  | "match_pair"
  | "drag_sort"
  | "number_crunch";

export interface LevelConfigJson {
  questionCount: number;
  timeLimitSec: number;
  targetScore: number;
  minCorrectForOneStar: number;
  difficulty: "easy" | "medium" | "hard";
  comboMultiplierCap: number;
  rewardCoins: number;
  rewardXp: number;
}

export interface BoosterInventory {
  fiftyFifty: number;
  extraTime: number;
  skip: number;
  hint: number;
}

export const worlds = pgTable(
  "worlds",
  {
    id: serial("id").primaryKey(),
    trackId: integer("track_id")
      .notNull()
      .references(() => tracks.id, { onDelete: "cascade" }),
    subjectId: integer("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    themeGradient: text("theme_gradient").notNull().default("from-[#7C6CF6] via-[#9D8DFB] to-[#E6E0FF]"),
    accentColor: text("accent_color").notNull().default("#FF6B2C"),
    orderIndex: integer("order_index").notNull().default(1),
    unlockMinStars: integer("unlock_min_stars").notNull().default(0),
    skipXpCost: integer("skip_xp_cost").notNull().default(120),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("worlds_subject_unique_idx").on(table.subjectId),
    uniqueIndex("worlds_slug_unique_idx").on(table.slug),
    index("worlds_track_order_idx").on(table.trackId, table.orderIndex),
  ]
);

export const levels = pgTable(
  "levels",
  {
    id: serial("id").primaryKey(),
    worldId: integer("world_id")
      .notNull()
      .references(() => worlds.id, { onDelete: "cascade" }),
    trackId: integer("track_id")
      .notNull()
      .references(() => tracks.id, { onDelete: "cascade" }),
    levelNumber: integer("level_number").notNull(), // 1..20
    title: text("title").notNull(),
    topicId: integer("topic_id").references(() => topics.id, { onDelete: "set null" }),
    mode: text("mode").$type<LevelGameMode>().notNull().default("quick_quiz"),
    isMiniBoss: boolean("is_mini_boss").notNull().default(false),
    isBoss: boolean("is_boss").notNull().default(false),
    configJson: jsonb("config_json").$type<LevelConfigJson>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("levels_world_num_unique_idx").on(table.worldId, table.levelNumber),
    index("levels_track_world_idx").on(table.trackId, table.worldId),
  ]
);

export const userLevelProgress = pgTable(
  "user_level_progress",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    trackId: integer("track_id")
      .notNull()
      .references(() => tracks.id, { onDelete: "cascade" }),
    worldId: integer("world_id")
      .notNull()
      .references(() => worlds.id, { onDelete: "cascade" }),
    levelId: integer("level_id")
      .notNull()
      .references(() => levels.id, { onDelete: "cascade" }),
    bestScore: integer("best_score").notNull().default(0),
    bestStars: integer("best_stars").notNull().default(0), // 0..3
    bestAccuracy: integer("best_accuracy").notNull().default(0), // 0..100
    attempts: integer("attempts").notNull().default(0),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("user_level_progress_unique_idx").on(table.userId, table.levelId),
    index("user_level_progress_world_idx").on(table.userId, table.trackId, table.worldId),
  ]
);

export const userWorldUnlocks = pgTable(
  "user_world_unlocks",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    worldId: integer("world_id")
      .notNull()
      .references(() => worlds.id, { onDelete: "cascade" }),
    unlockedVia: text("unlocked_via").notNull().default("stars"), // "stars" | "xp_skip"
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("user_world_unlock_unique_idx").on(table.userId, table.worldId)]
);

export const userGameWallets = pgTable("user_game_wallets", {
  userId: integer("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  lives: integer("lives").notNull().default(5),
  maxLives: integer("max_lives").notNull().default(5),
  livesUpdatedAt: timestamp("lives_updated_at", { withTimezone: true }).notNull().defaultNow(),
  coins: integer("coins").notNull().default(120),
  boostersJson: jsonb("boosters_json")
    .$type<BoosterInventory>()
    .notNull()
    .default({ fiftyFifty: 2, extraTime: 2, skip: 2, hint: 2 }),
  lastDailyChestAt: timestamp("last_daily_chest_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const levelPlayTokens = pgTable(
  "level_play_tokens",
  {
    id: serial("id").primaryKey(),
    token: text("token").notNull(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    levelId: integer("level_id")
      .notNull()
      .references(() => levels.id, { onDelete: "cascade" }),
    trackId: integer("track_id")
      .notNull()
      .references(() => tracks.id, { onDelete: "cascade" }),
    payloadJson: jsonb("payload_json").$type<Record<string, unknown>>().notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("level_play_tokens_token_idx").on(table.token)]
);

export const levelChallenges = pgTable(
  "level_challenges",
  {
    id: serial("id").primaryKey(),
    token: text("token").notNull(),
    challengerId: integer("challenger_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    trackId: integer("track_id")
      .notNull()
      .references(() => tracks.id, { onDelete: "cascade" }),
    levelId: integer("level_id")
      .notNull()
      .references(() => levels.id, { onDelete: "cascade" }),
    challengerScore: integer("challenger_score").notNull().default(0),
    challengerStars: integer("challenger_stars").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("level_challenges_token_idx").on(table.token)]
);
