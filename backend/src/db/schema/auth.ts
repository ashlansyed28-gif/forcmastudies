import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    email: text("email").notNull(),
    passwordHash: text("password_hash"),
    role: text("role").notNull().default("student"), // "student" | "admin"
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    ageConfirmedAt: timestamp("age_confirmed_at", { withTimezone: true }),
    trackId: integer("track_id"),
    semester: integer("semester"),
    subjectsJson: jsonb("subjects_json").$type<number[]>().default([]),
    examDate: text("exam_date"), // YYYY-MM-DD
    nickname: text("nickname"),
    avatarId: text("avatar_id").default("owl"),
    referralCode: text("referral_code").notNull(),
    phone: text("phone"),
    onboardingCompleted: boolean("onboarding_completed").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("users_email_unique_idx").on(table.email),
    uniqueIndex("users_referral_code_idx").on(table.referralCode),
    uniqueIndex("users_nickname_unique_idx").on(table.nickname),
  ]
);

export const userSettings = pgTable("user_settings", {
  userId: integer("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  timezone: text("timezone").notNull().default("Asia/Kolkata"),
  publicStreakEnabled: boolean("public_streak_enabled").notNull().default(false),
  leaderboardOptIn: boolean("leaderboard_opt_in").notNull().default(false),
  friendRequestsOptIn: boolean("friend_requests_opt_in").notNull().default(true),
  moodConsentGiven: boolean("mood_consent_given").notNull().default(false),
  dpdpConsentAt: timestamp("dpdp_consent_at", { withTimezone: true }),
  theme: text("theme").notNull().default("system"), // "system" | "light" | "dark"
  language: text("language").notNull().default("en"),
  fontSizeScale: text("font_size_scale").notNull().default("normal"), // "normal" | "large" | "xl"
  dailyStudyHours: integer("daily_study_hours").notNull().default(3),
  emailRemindersOptIn: boolean("email_reminders_opt_in").notNull().default(false),
  weeklyReportOptIn: boolean("weekly_report_opt_in").notNull().default(true),
  onboardingTourCompleted: boolean("onboarding_tour_completed").notNull().default(false),
  pushSubscriptionJson: jsonb("push_subscription_json").$type<Record<string, unknown> | null>(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const authAccounts = pgTable(
  "auth_accounts",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(), // "google" | "credentials" | "phone"
    providerUserId: text("provider_user_id").notNull(),
    accessToken: text("access_token"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("auth_accounts_provider_idx").on(table.provider, table.providerUserId),
    index("auth_accounts_user_idx").on(table.userId),
  ]
);

export const sessions = pgTable(
  "sessions",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    userAgent: text("user_agent"),
    ipAddress: text("ip_address"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("sessions_token_hash_idx").on(table.tokenHash),
    index("sessions_user_idx").on(table.userId),
  ]
);

export const emailVerifications = pgTable(
  "email_verifications",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("email_verifications_token_idx").on(table.tokenHash)]
);

export const passwordResets = pgTable(
  "password_resets",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("password_resets_token_idx").on(table.tokenHash)]
);

export const otpCodes = pgTable(
  "otp_codes",
  {
    id: serial("id").primaryKey(),
    phone: text("phone").notNull(),
    codeHash: text("code_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    attempts: integer("attempts").notNull().default(0),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("otp_codes_phone_idx").on(table.phone)]
);

export const loginAttempts = pgTable(
  "login_attempts",
  {
    id: serial("id").primaryKey(),
    identifier: text("identifier").notNull(), // email or ip:email
    failedCount: integer("failed_count").notNull().default(0),
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
    lastAttemptAt: timestamp("last_attempt_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("login_attempts_identifier_idx").on(table.identifier)]
);
