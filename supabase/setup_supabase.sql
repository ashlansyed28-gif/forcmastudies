-- =============================================================================

-- SkillPrep / ForCMAStudies Complete PostgreSQL Schema for Supabase

-- Paste and run this entire script in: Supabase Dashboard -> SQL Editor -> New Query

-- Safe & idempotent: can be executed cleanly on fresh or existing databases.

-- =============================================================================



CREATE TABLE IF NOT EXISTS "auth_accounts" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"provider" text NOT NULL,
	"provider_user_id" text NOT NULL,
	"access_token" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "email_verifications" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "login_attempts" (
	"id" serial PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"failed_count" integer DEFAULT 0 NOT NULL,
	"locked_until" timestamp with time zone,
	"last_attempt_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "otp_codes" (
	"id" serial PRIMARY KEY NOT NULL,
	"phone" text NOT NULL,
	"code_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "password_resets" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "sessions" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"user_agent" text,
	"ip_address" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "user_settings" (
	"user_id" integer PRIMARY KEY NOT NULL,
	"timezone" text DEFAULT 'Asia/Kolkata' NOT NULL,
	"public_streak_enabled" boolean DEFAULT false NOT NULL,
	"leaderboard_opt_in" boolean DEFAULT false NOT NULL,
	"friend_requests_opt_in" boolean DEFAULT true NOT NULL,
	"mood_consent_given" boolean DEFAULT false NOT NULL,
	"dpdp_consent_at" timestamp with time zone,
	"theme" text DEFAULT 'system' NOT NULL,
	"language" text DEFAULT 'en' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"password_hash" text,
	"role" text DEFAULT 'student' NOT NULL,
	"email_verified_at" timestamp with time zone,
	"age_confirmed_at" timestamp with time zone,
	"track_id" integer,
	"semester" integer,
	"subjects_json" jsonb DEFAULT '[]'::jsonb,
	"exam_date" text,
	"nickname" text,
	"avatar_id" text DEFAULT 'owl',
	"referral_code" text NOT NULL,
	"phone" text,
	"onboarding_completed" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);

CREATE TABLE IF NOT EXISTS "career_roadmaps" (
	"id" serial PRIMARY KEY NOT NULL,
	"track_id" integer NOT NULL,
	"title" text NOT NULL,
	"summary" text NOT NULL,
	"steps_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "lesson_progress" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"lesson_id" integer NOT NULL,
	"current_card" integer DEFAULT 0 NOT NULL,
	"completed_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "lessons" (
	"id" serial PRIMARY KEY NOT NULL,
	"track_id" integer NOT NULL,
	"subject_id" integer NOT NULL,
	"topic_id" integer NOT NULL,
	"title" text NOT NULL,
	"summary" text DEFAULT '' NOT NULL,
	"cards_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"duration_mins" integer DEFAULT 10 NOT NULL,
	"order_index" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "notes" (
	"id" serial PRIMARY KEY NOT NULL,
	"track_id" integer NOT NULL,
	"subject_id" integer NOT NULL,
	"semester" integer DEFAULT 1 NOT NULL,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"content_markdown" text DEFAULT '' NOT NULL,
	"file_url" text,
	"is_paper" boolean DEFAULT false NOT NULL,
	"year_tag" text,
	"is_premium" boolean DEFAULT false NOT NULL,
	"created_by" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "questions" (
	"id" serial PRIMARY KEY NOT NULL,
	"track_id" integer NOT NULL,
	"subject_id" integer NOT NULL,
	"topic_id" integer NOT NULL,
	"text" text NOT NULL,
	"question_type" text DEFAULT 'mcq' NOT NULL,
	"options_json" jsonb NOT NULL,
	"correct_index" integer NOT NULL,
	"model_answer" text,
	"explanation" text NOT NULL,
	"difficulty" text DEFAULT 'medium' NOT NULL,
	"year_tag" text DEFAULT '2024' NOT NULL,
	"frequency_count" integer DEFAULT 1 NOT NULL,
	"source_type" text DEFAULT 'original' NOT NULL,
	"is_ai_generated" boolean DEFAULT false NOT NULL,
	"verified" boolean DEFAULT true NOT NULL,
	"topper_tip" text,
	"common_mistake" text,
	"source_url" text,
	"source_name" text,
	"as_of_date" text,
	"effective_date" text,
	"syllabus_version" text DEFAULT '2025-26',
	"is_outdated" boolean DEFAULT false NOT NULL,
	"is_new_this_week" boolean DEFAULT false NOT NULL,
	"report_count" integer DEFAULT 0 NOT NULL,
	"attempt_count" integer DEFAULT 0 NOT NULL,
	"dispute_rate" double precision DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "subjects" (
	"id" serial PRIMARY KEY NOT NULL,
	"track_id" integer NOT NULL,
	"semester" integer DEFAULT 1 NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"syllabus_summary" text DEFAULT '' NOT NULL,
	"refresh_cadence" text DEFAULT 'monthly' NOT NULL,
	"last_researched_at" timestamp with time zone,
	"order_index" integer DEFAULT 0 NOT NULL
);

CREATE TABLE IF NOT EXISTS "topics" (
	"id" serial PRIMARY KEY NOT NULL,
	"subject_id" integer NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"is_important" boolean DEFAULT false NOT NULL,
	"importance_score" integer DEFAULT 7 NOT NULL,
	"frequency_score" integer DEFAULT 5 NOT NULL,
	"source_urls_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"last_updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"order_index" integer DEFAULT 0 NOT NULL
);

CREATE TABLE IF NOT EXISTS "tracks" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"accent_color" text NOT NULL,
	"description" text NOT NULL
);

CREATE TABLE IF NOT EXISTS "attempt_answers" (
	"id" serial PRIMARY KEY NOT NULL,
	"attempt_id" integer NOT NULL,
	"question_id" integer NOT NULL,
	"order_index" integer DEFAULT 0 NOT NULL,
	"chosen_index" integer,
	"is_correct" boolean,
	"is_marked_review" boolean DEFAULT false NOT NULL,
	"time_taken_sec" integer DEFAULT 0 NOT NULL,
	"answered_at" timestamp with time zone
);

CREATE TABLE IF NOT EXISTS "bookmarks" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"question_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "retry_queue" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"question_id" integer NOT NULL,
	"interval_level" integer DEFAULT 0 NOT NULL,
	"next_review_date" timestamp with time zone NOT NULL,
	"last_attempted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"times_missed" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "test_attempts" (
	"id" serial PRIMARY KEY NOT NULL,
	"test_id" integer,
	"user_id" integer,
	"guest_token" text,
	"track_id" integer NOT NULL,
	"title" text NOT NULL,
	"status" text DEFAULT 'in_progress' NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"submitted_at" timestamp with time zone,
	"score" integer DEFAULT 0 NOT NULL,
	"total_questions" integer NOT NULL,
	"accuracy" double precision DEFAULT 0 NOT NULL,
	"config_snapshot_json" jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS "tests" (
	"id" serial PRIMARY KEY NOT NULL,
	"track_id" integer NOT NULL,
	"subject_id" integer,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"config_json" jsonb NOT NULL,
	"is_guest_sample" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "topic_stars" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"topic_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "activity_log" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"event_type" text NOT NULL,
	"reference_id" text,
	"metadata_json" jsonb DEFAULT '{}'::jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "badges" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"icon" text DEFAULT 'award' NOT NULL,
	"milestone_days" integer,
	"criteria_json" jsonb DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS "certificates" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"track_id" integer NOT NULL,
	"title" text NOT NULL,
	"verify_code" text NOT NULL,
	"issued_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "friends" (
	"id" serial PRIMARY KEY NOT NULL,
	"requester_id" integer NOT NULL,
	"addressee_id" integer NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "game_scores" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"track_id" integer NOT NULL,
	"game_slug" text NOT NULL,
	"topic_id" integer,
	"score" integer NOT NULL,
	"xp_earned" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "referrals" (
	"id" serial PRIMARY KEY NOT NULL,
	"referrer_id" integer NOT NULL,
	"referred_id" integer NOT NULL,
	"reward_given" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "streak_shares" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"share_id" text NOT NULL,
	"is_public" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"revoked_at" timestamp with time zone
);

CREATE TABLE IF NOT EXISTS "streaks" (
	"user_id" integer PRIMARY KEY NOT NULL,
	"current_streak" integer DEFAULT 0 NOT NULL,
	"longest_streak" integer DEFAULT 0 NOT NULL,
	"last_active_date" text,
	"freezes_available" integer DEFAULT 0 NOT NULL,
	"last_freeze_awarded_at_streak" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "user_badges" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"badge_id" integer NOT NULL,
	"awarded_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "xp_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"source" text NOT NULL,
	"points" integer NOT NULL,
	"reference_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "ai_conversations" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"mode" text DEFAULT 'doubt' NOT NULL,
	"messages_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "mood_checkins" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"mood_level" integer NOT NULL,
	"note_text" text,
	"ai_response" text,
	"flagged_crisis" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "sponsor_slots" (
	"id" serial PRIMARY KEY NOT NULL,
	"placement" text NOT NULL,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"target_url" text NOT NULL,
	"badge_label" text DEFAULT 'Sponsored' NOT NULL,
	"is_active" boolean DEFAULT false NOT NULL,
	"starts_at" timestamp with time zone,
	"ends_at" timestamp with time zone
);

CREATE TABLE IF NOT EXISTS "study_plans" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"week_start" text NOT NULL,
	"plan_json" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "subscriptions" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"plan" text DEFAULT 'free' NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"provider" text,
	"provider_sub_id" text,
	"current_period_end" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "work_submissions" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"track_id" integer NOT NULL,
	"title" text NOT NULL,
	"content_text" text NOT NULL,
	"ai_feedback_json" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "change_alerts" (
	"id" serial PRIMARY KEY NOT NULL,
	"source_id" integer,
	"subject_id" integer,
	"track_slug" text NOT NULL,
	"alert_type" text DEFAULT 'rule_change' NOT NULL,
	"title" text NOT NULL,
	"summary" text NOT NULL,
	"source_url" text NOT NULL,
	"source_name" text DEFAULT 'Official Notification' NOT NULL,
	"as_of_date" text NOT NULL,
	"effective_date" text,
	"status" text DEFAULT 'published' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "content_jobs" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_type" text NOT NULL,
	"track_slug" text NOT NULL,
	"status" text DEFAULT 'running' NOT NULL,
	"items_generated" integer DEFAULT 0 NOT NULL,
	"items_approved" integer DEFAULT 0 NOT NULL,
	"items_rejected" integer DEFAULT 0 NOT NULL,
	"estimated_cost_usd" double precision DEFAULT 0 NOT NULL,
	"error_message" text,
	"metadata_json" jsonb DEFAULT '{}'::jsonb,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone
);

CREATE TABLE IF NOT EXISTS "content_sources" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"domain" text NOT NULL,
	"url" text NOT NULL,
	"track_slug" text NOT NULL,
	"category" text DEFAULT 'official' NOT NULL,
	"is_whitelisted" boolean DEFAULT true NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"last_fetched_at" timestamp with time zone,
	"last_status" text DEFAULT 'ok',
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "generated_questions" (
	"id" serial PRIMARY KEY NOT NULL,
	"track_slug" text NOT NULL,
	"level" text DEFAULT 'Semester 1' NOT NULL,
	"subject_name" text NOT NULL,
	"topic_name" text NOT NULL,
	"subtopic" text DEFAULT '' NOT NULL,
	"question_type" text DEFAULT 'mcq' NOT NULL,
	"question_text" text NOT NULL,
	"options_json" jsonb NOT NULL,
	"correct_answer" text NOT NULL,
	"correct_index" integer NOT NULL,
	"worked_solution" text NOT NULL,
	"explanation" text NOT NULL,
	"topper_tip" text NOT NULL,
	"common_mistake" text DEFAULT '' NOT NULL,
	"difficulty" text DEFAULT 'medium' NOT NULL,
	"estimated_time_seconds" integer DEFAULT 60 NOT NULL,
	"exam_relevance" text DEFAULT 'high' NOT NULL,
	"frequency_score" integer DEFAULT 5 NOT NULL,
	"syllabus_version" text DEFAULT '2025-26' NOT NULL,
	"source_url" text NOT NULL,
	"source_name" text NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	"as_of_date" text NOT NULL,
	"effective_date" text,
	"confidence" double precision DEFAULT 0.85 NOT NULL,
	"verifier_passed" boolean DEFAULT false NOT NULL,
	"verifier_answer" text,
	"verifier_notes" text,
	"numerical_verified" boolean DEFAULT true NOT NULL,
	"similarity_score" double precision DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"auto_published" boolean DEFAULT false NOT NULL,
	"published_question_id" integer,
	"report_count" integer DEFAULT 0 NOT NULL,
	"dispute_rate" double precision DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "question_reports" (
	"id" serial PRIMARY KEY NOT NULL,
	"question_id" integer,
	"generated_question_id" integer,
	"user_id" integer NOT NULL,
	"reason" text NOT NULL,
	"details" text DEFAULT '',
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "question_versions" (
	"id" serial PRIMARY KEY NOT NULL,
	"generated_question_id" integer,
	"question_id" integer,
	"version_number" integer DEFAULT 1 NOT NULL,
	"snapshot_json" jsonb NOT NULL,
	"change_reason" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "review_actions" (
	"id" serial PRIMARY KEY NOT NULL,
	"generated_question_id" integer,
	"question_id" integer,
	"admin_user_id" integer,
	"action" text NOT NULL,
	"notes" text DEFAULT '',
	"diff_json" jsonb DEFAULT '{}'::jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "source_snapshots" (
	"id" serial PRIMARY KEY NOT NULL,
	"source_id" integer NOT NULL,
	"url" text NOT NULL,
	"title" text NOT NULL,
	"content_hash" text NOT NULL,
	"raw_excerpt" text NOT NULL,
	"as_of_date" text NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "syllabus_versions" (
	"id" serial PRIMARY KEY NOT NULL,
	"track_slug" text NOT NULL,
	"version_tag" text NOT NULL,
	"effective_from" text NOT NULL,
	"summary" text NOT NULL,
	"topics_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"is_current" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

DO $$ BEGIN
  ALTER TABLE "auth_accounts" ADD CONSTRAINT "auth_accounts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "email_verifications" ADD CONSTRAINT "email_verifications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "password_resets" ADD CONSTRAINT "password_resets_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "career_roadmaps" ADD CONSTRAINT "career_roadmaps_track_id_tracks_id_fk" FOREIGN KEY ("track_id") REFERENCES "public"."tracks"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "lesson_progress" ADD CONSTRAINT "lesson_progress_lesson_id_lessons_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."lessons"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "lessons" ADD CONSTRAINT "lessons_track_id_tracks_id_fk" FOREIGN KEY ("track_id") REFERENCES "public"."tracks"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "lessons" ADD CONSTRAINT "lessons_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "lessons" ADD CONSTRAINT "lessons_topic_id_topics_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."topics"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "notes" ADD CONSTRAINT "notes_track_id_tracks_id_fk" FOREIGN KEY ("track_id") REFERENCES "public"."tracks"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "notes" ADD CONSTRAINT "notes_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "questions" ADD CONSTRAINT "questions_track_id_tracks_id_fk" FOREIGN KEY ("track_id") REFERENCES "public"."tracks"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "questions" ADD CONSTRAINT "questions_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "questions" ADD CONSTRAINT "questions_topic_id_topics_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."topics"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "subjects" ADD CONSTRAINT "subjects_track_id_tracks_id_fk" FOREIGN KEY ("track_id") REFERENCES "public"."tracks"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "topics" ADD CONSTRAINT "topics_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "attempt_answers" ADD CONSTRAINT "attempt_answers_attempt_id_test_attempts_id_fk" FOREIGN KEY ("attempt_id") REFERENCES "public"."test_attempts"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "attempt_answers" ADD CONSTRAINT "attempt_answers_question_id_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "bookmarks" ADD CONSTRAINT "bookmarks_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "bookmarks" ADD CONSTRAINT "bookmarks_question_id_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "retry_queue" ADD CONSTRAINT "retry_queue_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "retry_queue" ADD CONSTRAINT "retry_queue_question_id_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "test_attempts" ADD CONSTRAINT "test_attempts_test_id_tests_id_fk" FOREIGN KEY ("test_id") REFERENCES "public"."tests"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "test_attempts" ADD CONSTRAINT "test_attempts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "test_attempts" ADD CONSTRAINT "test_attempts_track_id_tracks_id_fk" FOREIGN KEY ("track_id") REFERENCES "public"."tracks"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "tests" ADD CONSTRAINT "tests_track_id_tracks_id_fk" FOREIGN KEY ("track_id") REFERENCES "public"."tracks"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "tests" ADD CONSTRAINT "tests_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "topic_stars" ADD CONSTRAINT "topic_stars_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "topic_stars" ADD CONSTRAINT "topic_stars_topic_id_topics_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."topics"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "activity_log" ADD CONSTRAINT "activity_log_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "certificates" ADD CONSTRAINT "certificates_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "certificates" ADD CONSTRAINT "certificates_track_id_tracks_id_fk" FOREIGN KEY ("track_id") REFERENCES "public"."tracks"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "friends" ADD CONSTRAINT "friends_requester_id_users_id_fk" FOREIGN KEY ("requester_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "friends" ADD CONSTRAINT "friends_addressee_id_users_id_fk" FOREIGN KEY ("addressee_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "game_scores" ADD CONSTRAINT "game_scores_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "game_scores" ADD CONSTRAINT "game_scores_track_id_tracks_id_fk" FOREIGN KEY ("track_id") REFERENCES "public"."tracks"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "game_scores" ADD CONSTRAINT "game_scores_topic_id_topics_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."topics"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "referrals" ADD CONSTRAINT "referrals_referrer_id_users_id_fk" FOREIGN KEY ("referrer_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "referrals" ADD CONSTRAINT "referrals_referred_id_users_id_fk" FOREIGN KEY ("referred_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "streak_shares" ADD CONSTRAINT "streak_shares_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "streaks" ADD CONSTRAINT "streaks_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "user_badges" ADD CONSTRAINT "user_badges_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "user_badges" ADD CONSTRAINT "user_badges_badge_id_badges_id_fk" FOREIGN KEY ("badge_id") REFERENCES "public"."badges"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "xp_events" ADD CONSTRAINT "xp_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "ai_conversations" ADD CONSTRAINT "ai_conversations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "mood_checkins" ADD CONSTRAINT "mood_checkins_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "study_plans" ADD CONSTRAINT "study_plans_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "work_submissions" ADD CONSTRAINT "work_submissions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "work_submissions" ADD CONSTRAINT "work_submissions_track_id_tracks_id_fk" FOREIGN KEY ("track_id") REFERENCES "public"."tracks"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "change_alerts" ADD CONSTRAINT "change_alerts_source_id_content_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."content_sources"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "change_alerts" ADD CONSTRAINT "change_alerts_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "generated_questions" ADD CONSTRAINT "generated_questions_published_question_id_questions_id_fk" FOREIGN KEY ("published_question_id") REFERENCES "public"."questions"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "question_reports" ADD CONSTRAINT "question_reports_question_id_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "question_reports" ADD CONSTRAINT "question_reports_generated_question_id_generated_questions_id_fk" FOREIGN KEY ("generated_question_id") REFERENCES "public"."generated_questions"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "question_versions" ADD CONSTRAINT "question_versions_generated_question_id_generated_questions_id_fk" FOREIGN KEY ("generated_question_id") REFERENCES "public"."generated_questions"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "question_versions" ADD CONSTRAINT "question_versions_question_id_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "review_actions" ADD CONSTRAINT "review_actions_generated_question_id_generated_questions_id_fk" FOREIGN KEY ("generated_question_id") REFERENCES "public"."generated_questions"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "review_actions" ADD CONSTRAINT "review_actions_question_id_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "source_snapshots" ADD CONSTRAINT "source_snapshots_source_id_content_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."content_sources"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "auth_accounts_provider_idx" ON "auth_accounts" USING btree ("provider","provider_user_id");

CREATE INDEX IF NOT EXISTS "auth_accounts_user_idx" ON "auth_accounts" USING btree ("user_id");

CREATE UNIQUE INDEX IF NOT EXISTS "email_verifications_token_idx" ON "email_verifications" USING btree ("token_hash");

CREATE UNIQUE INDEX IF NOT EXISTS "login_attempts_identifier_idx" ON "login_attempts" USING btree ("identifier");

CREATE INDEX IF NOT EXISTS "otp_codes_phone_idx" ON "otp_codes" USING btree ("phone");

CREATE UNIQUE INDEX IF NOT EXISTS "password_resets_token_idx" ON "password_resets" USING btree ("token_hash");

CREATE UNIQUE INDEX IF NOT EXISTS "sessions_token_hash_idx" ON "sessions" USING btree ("token_hash");

CREATE INDEX IF NOT EXISTS "sessions_user_idx" ON "sessions" USING btree ("user_id");

CREATE UNIQUE INDEX IF NOT EXISTS "users_email_unique_idx" ON "users" USING btree ("email");

CREATE UNIQUE INDEX IF NOT EXISTS "users_referral_code_idx" ON "users" USING btree ("referral_code");

CREATE UNIQUE INDEX IF NOT EXISTS "users_nickname_unique_idx" ON "users" USING btree ("nickname");

CREATE UNIQUE INDEX IF NOT EXISTS "lesson_progress_user_lesson_idx" ON "lesson_progress" USING btree ("user_id","lesson_id");

CREATE INDEX IF NOT EXISTS "lessons_track_sub_idx" ON "lessons" USING btree ("track_id","subject_id");

CREATE INDEX IF NOT EXISTS "notes_track_sem_sub_idx" ON "notes" USING btree ("track_id","semester","subject_id");

CREATE INDEX IF NOT EXISTS "questions_track_sub_top_idx" ON "questions" USING btree ("track_id","subject_id","topic_id");

CREATE INDEX IF NOT EXISTS "questions_year_diff_idx" ON "questions" USING btree ("year_tag","difficulty");

CREATE UNIQUE INDEX IF NOT EXISTS "subjects_track_slug_idx" ON "subjects" USING btree ("track_id","slug");

CREATE INDEX IF NOT EXISTS "subjects_track_sem_idx" ON "subjects" USING btree ("track_id","semester");

CREATE UNIQUE INDEX IF NOT EXISTS "topics_subject_slug_idx" ON "topics" USING btree ("subject_id","slug");

CREATE INDEX IF NOT EXISTS "topics_subject_idx" ON "topics" USING btree ("subject_id");

CREATE UNIQUE INDEX IF NOT EXISTS "tracks_slug_idx" ON "tracks" USING btree ("slug");

CREATE UNIQUE INDEX IF NOT EXISTS "attempt_answers_attempt_question_idx" ON "attempt_answers" USING btree ("attempt_id","question_id");

CREATE INDEX IF NOT EXISTS "attempt_answers_attempt_idx" ON "attempt_answers" USING btree ("attempt_id");

CREATE UNIQUE INDEX IF NOT EXISTS "bookmarks_user_question_idx" ON "bookmarks" USING btree ("user_id","question_id");

CREATE UNIQUE INDEX IF NOT EXISTS "retry_queue_user_question_idx" ON "retry_queue" USING btree ("user_id","question_id");

CREATE INDEX IF NOT EXISTS "retry_queue_due_idx" ON "retry_queue" USING btree ("user_id","next_review_date");

CREATE INDEX IF NOT EXISTS "test_attempts_user_idx" ON "test_attempts" USING btree ("user_id","status");

CREATE INDEX IF NOT EXISTS "test_attempts_guest_idx" ON "test_attempts" USING btree ("guest_token");

CREATE UNIQUE INDEX IF NOT EXISTS "topic_stars_user_topic_idx" ON "topic_stars" USING btree ("user_id","topic_id");

CREATE INDEX IF NOT EXISTS "activity_log_user_created_idx" ON "activity_log" USING btree ("user_id","created_at");

CREATE INDEX IF NOT EXISTS "activity_log_user_type_idx" ON "activity_log" USING btree ("user_id","event_type");

CREATE UNIQUE INDEX IF NOT EXISTS "badges_slug_idx" ON "badges" USING btree ("slug");

CREATE UNIQUE INDEX IF NOT EXISTS "certificates_verify_code_idx" ON "certificates" USING btree ("verify_code");

CREATE UNIQUE INDEX IF NOT EXISTS "friends_pair_idx" ON "friends" USING btree ("requester_id","addressee_id");

CREATE INDEX IF NOT EXISTS "friends_addressee_idx" ON "friends" USING btree ("addressee_id");

CREATE INDEX IF NOT EXISTS "game_scores_user_idx" ON "game_scores" USING btree ("user_id","created_at");

CREATE UNIQUE INDEX IF NOT EXISTS "referrals_referred_unique_idx" ON "referrals" USING btree ("referred_id");

CREATE UNIQUE INDEX IF NOT EXISTS "streak_shares_share_id_idx" ON "streak_shares" USING btree ("share_id");

CREATE INDEX IF NOT EXISTS "streak_shares_user_idx" ON "streak_shares" USING btree ("user_id");

CREATE UNIQUE INDEX IF NOT EXISTS "user_badges_unique_idx" ON "user_badges" USING btree ("user_id","badge_id");

CREATE INDEX IF NOT EXISTS "xp_events_user_idx" ON "xp_events" USING btree ("user_id","created_at");

CREATE INDEX IF NOT EXISTS "ai_conversations_user_idx" ON "ai_conversations" USING btree ("user_id");

CREATE INDEX IF NOT EXISTS "mood_checkins_user_idx" ON "mood_checkins" USING btree ("user_id","created_at");

CREATE INDEX IF NOT EXISTS "study_plans_user_idx" ON "study_plans" USING btree ("user_id");

CREATE INDEX IF NOT EXISTS "subscriptions_user_idx" ON "subscriptions" USING btree ("user_id");

CREATE INDEX IF NOT EXISTS "work_submissions_user_idx" ON "work_submissions" USING btree ("user_id");

CREATE INDEX IF NOT EXISTS "change_alerts_track_idx" ON "change_alerts" USING btree ("track_slug","status");

CREATE INDEX IF NOT EXISTS "content_jobs_started_idx" ON "content_jobs" USING btree ("started_at");

CREATE INDEX IF NOT EXISTS "generated_questions_status_idx" ON "generated_questions" USING btree ("status","track_slug");

CREATE INDEX IF NOT EXISTS "question_reports_q_idx" ON "question_reports" USING btree ("question_id");

CREATE INDEX IF NOT EXISTS "question_versions_gq_idx" ON "question_versions" USING btree ("generated_question_id");

CREATE INDEX IF NOT EXISTS "review_actions_gq_idx" ON "review_actions" USING btree ("generated_question_id");

CREATE INDEX IF NOT EXISTS "source_snapshots_source_idx" ON "source_snapshots" USING btree ("source_id");

CREATE TABLE IF NOT EXISTS "flashcards" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"track_id" integer NOT NULL,
	"subject_id" integer,
	"topic_id" integer,
	"question_id" integer,
	"front" text NOT NULL,
	"back" text NOT NULL,
	"hint" text,
	"source_url" text,
	"source_kind" text DEFAULT 'manual' NOT NULL,
	"ease_factor" double precision DEFAULT 2.5 NOT NULL,
	"interval_days" integer DEFAULT 0 NOT NULL,
	"repetitions" integer DEFAULT 0 NOT NULL,
	"next_review_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_reviewed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "personal_notes" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"track_id" integer NOT NULL,
	"subject_id" integer,
	"topic_id" integer,
	"title" text NOT NULL,
	"content_html" text NOT NULL,
	"highlights_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"is_bookmarked" boolean DEFAULT false NOT NULL,
	"source_tag" text DEFAULT 'manual' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "pomodoro_sessions" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"track_id" integer NOT NULL,
	"subject_id" integer,
	"topic_id" integer,
	"duration_mins" integer DEFAULT 25 NOT NULL,
	"label" text,
	"completed_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "study_tasks" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"track_id" integer NOT NULL,
	"subject_id" integer,
	"topic_id" integer,
	"title" text NOT NULL,
	"notes" text,
	"due_at" timestamp with time zone NOT NULL,
	"priority" text DEFAULT 'medium' NOT NULL,
	"status" text DEFAULT 'todo' NOT NULL,
	"repeat_rule" text DEFAULT 'none' NOT NULL,
	"subtasks_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"remind_before_mins" integer DEFAULT 10 NOT NULL,
	"reminder_sent_at" timestamp with time zone,
	"source_type" text DEFAULT 'manual' NOT NULL,
	"completed_at" timestamp with time zone,
	"xp_awarded" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "subject_exam_dates" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"track_id" integer NOT NULL,
	"subject_id" integer NOT NULL,
	"exam_date" text NOT NULL,
	"target_hours_per_day" integer DEFAULT 2 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "user_notifications" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"track_id" integer,
	"kind" text DEFAULT 'task_reminder' NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"link_url" text,
	"is_read" boolean DEFAULT false NOT NULL,
	"emailed_at" timestamp with time zone,
	"dedup_key" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "level_challenges" (
	"id" serial PRIMARY KEY NOT NULL,
	"token" text NOT NULL,
	"challenger_id" integer NOT NULL,
	"track_id" integer NOT NULL,
	"level_id" integer NOT NULL,
	"challenger_score" integer DEFAULT 0 NOT NULL,
	"challenger_stars" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "level_play_tokens" (
	"id" serial PRIMARY KEY NOT NULL,
	"token" text NOT NULL,
	"user_id" integer NOT NULL,
	"level_id" integer NOT NULL,
	"track_id" integer NOT NULL,
	"payload_json" jsonb NOT NULL,
	"consumed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "levels" (
	"id" serial PRIMARY KEY NOT NULL,
	"world_id" integer NOT NULL,
	"track_id" integer NOT NULL,
	"level_number" integer NOT NULL,
	"title" text NOT NULL,
	"topic_id" integer,
	"mode" text DEFAULT 'quick_quiz' NOT NULL,
	"is_mini_boss" boolean DEFAULT false NOT NULL,
	"is_boss" boolean DEFAULT false NOT NULL,
	"config_json" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "user_game_wallets" (
	"user_id" integer PRIMARY KEY NOT NULL,
	"lives" integer DEFAULT 5 NOT NULL,
	"max_lives" integer DEFAULT 5 NOT NULL,
	"lives_updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"coins" integer DEFAULT 120 NOT NULL,
	"boosters_json" jsonb DEFAULT '{"fiftyFifty":2,"extraTime":2,"skip":2,"hint":2}'::jsonb NOT NULL,
	"last_daily_chest_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "user_level_progress" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"track_id" integer NOT NULL,
	"world_id" integer NOT NULL,
	"level_id" integer NOT NULL,
	"best_score" integer DEFAULT 0 NOT NULL,
	"best_stars" integer DEFAULT 0 NOT NULL,
	"best_accuracy" integer DEFAULT 0 NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"completed_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "user_world_unlocks" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"world_id" integer NOT NULL,
	"unlocked_via" text DEFAULT 'stars' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "worlds" (
	"id" serial PRIMARY KEY NOT NULL,
	"track_id" integer NOT NULL,
	"subject_id" integer NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"theme_gradient" text DEFAULT 'from-[#7C6CF6] via-[#9D8DFB] to-[#E6E0FF]' NOT NULL,
	"accent_color" text DEFAULT '#FF6B2C' NOT NULL,
	"order_index" integer DEFAULT 1 NOT NULL,
	"unlock_min_stars" integer DEFAULT 0 NOT NULL,
	"skip_xp_cost" integer DEFAULT 120 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE "user_settings" ADD COLUMN IF NOT EXISTS "font_size_scale" text DEFAULT 'normal' NOT NULL;

ALTER TABLE "user_settings" ADD COLUMN IF NOT EXISTS "daily_study_hours" integer DEFAULT 3 NOT NULL;

ALTER TABLE "user_settings" ADD COLUMN IF NOT EXISTS "email_reminders_opt_in" boolean DEFAULT false NOT NULL;

ALTER TABLE "user_settings" ADD COLUMN IF NOT EXISTS "weekly_report_opt_in" boolean DEFAULT true NOT NULL;

ALTER TABLE "user_settings" ADD COLUMN IF NOT EXISTS "onboarding_tour_completed" boolean DEFAULT false NOT NULL;

ALTER TABLE "user_settings" ADD COLUMN IF NOT EXISTS "push_subscription_json" jsonb;

ALTER TABLE "study_plans" ADD COLUMN IF NOT EXISTS "track_id" integer;

DO $$ BEGIN
  ALTER TABLE "flashcards" ADD CONSTRAINT "flashcards_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "flashcards" ADD CONSTRAINT "flashcards_track_id_tracks_id_fk" FOREIGN KEY ("track_id") REFERENCES "public"."tracks"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "flashcards" ADD CONSTRAINT "flashcards_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "flashcards" ADD CONSTRAINT "flashcards_topic_id_topics_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."topics"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "flashcards" ADD CONSTRAINT "flashcards_question_id_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "personal_notes" ADD CONSTRAINT "personal_notes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "personal_notes" ADD CONSTRAINT "personal_notes_track_id_tracks_id_fk" FOREIGN KEY ("track_id") REFERENCES "public"."tracks"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "personal_notes" ADD CONSTRAINT "personal_notes_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "personal_notes" ADD CONSTRAINT "personal_notes_topic_id_topics_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."topics"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "pomodoro_sessions" ADD CONSTRAINT "pomodoro_sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "pomodoro_sessions" ADD CONSTRAINT "pomodoro_sessions_track_id_tracks_id_fk" FOREIGN KEY ("track_id") REFERENCES "public"."tracks"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "pomodoro_sessions" ADD CONSTRAINT "pomodoro_sessions_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "pomodoro_sessions" ADD CONSTRAINT "pomodoro_sessions_topic_id_topics_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."topics"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "study_tasks" ADD CONSTRAINT "study_tasks_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "study_tasks" ADD CONSTRAINT "study_tasks_track_id_tracks_id_fk" FOREIGN KEY ("track_id") REFERENCES "public"."tracks"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "study_tasks" ADD CONSTRAINT "study_tasks_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "study_tasks" ADD CONSTRAINT "study_tasks_topic_id_topics_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."topics"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "subject_exam_dates" ADD CONSTRAINT "subject_exam_dates_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "subject_exam_dates" ADD CONSTRAINT "subject_exam_dates_track_id_tracks_id_fk" FOREIGN KEY ("track_id") REFERENCES "public"."tracks"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "subject_exam_dates" ADD CONSTRAINT "subject_exam_dates_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "user_notifications" ADD CONSTRAINT "user_notifications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "user_notifications" ADD CONSTRAINT "user_notifications_track_id_tracks_id_fk" FOREIGN KEY ("track_id") REFERENCES "public"."tracks"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "level_challenges" ADD CONSTRAINT "level_challenges_challenger_id_users_id_fk" FOREIGN KEY ("challenger_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "level_challenges" ADD CONSTRAINT "level_challenges_track_id_tracks_id_fk" FOREIGN KEY ("track_id") REFERENCES "public"."tracks"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "level_challenges" ADD CONSTRAINT "level_challenges_level_id_levels_id_fk" FOREIGN KEY ("level_id") REFERENCES "public"."levels"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "level_play_tokens" ADD CONSTRAINT "level_play_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "level_play_tokens" ADD CONSTRAINT "level_play_tokens_level_id_levels_id_fk" FOREIGN KEY ("level_id") REFERENCES "public"."levels"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "level_play_tokens" ADD CONSTRAINT "level_play_tokens_track_id_tracks_id_fk" FOREIGN KEY ("track_id") REFERENCES "public"."tracks"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "levels" ADD CONSTRAINT "levels_world_id_worlds_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."worlds"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "levels" ADD CONSTRAINT "levels_track_id_tracks_id_fk" FOREIGN KEY ("track_id") REFERENCES "public"."tracks"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "levels" ADD CONSTRAINT "levels_topic_id_topics_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."topics"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "user_game_wallets" ADD CONSTRAINT "user_game_wallets_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "user_level_progress" ADD CONSTRAINT "user_level_progress_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "user_level_progress" ADD CONSTRAINT "user_level_progress_track_id_tracks_id_fk" FOREIGN KEY ("track_id") REFERENCES "public"."tracks"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "user_level_progress" ADD CONSTRAINT "user_level_progress_world_id_worlds_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."worlds"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "user_level_progress" ADD CONSTRAINT "user_level_progress_level_id_levels_id_fk" FOREIGN KEY ("level_id") REFERENCES "public"."levels"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "user_world_unlocks" ADD CONSTRAINT "user_world_unlocks_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "user_world_unlocks" ADD CONSTRAINT "user_world_unlocks_world_id_worlds_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."worlds"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "worlds" ADD CONSTRAINT "worlds_track_id_tracks_id_fk" FOREIGN KEY ("track_id") REFERENCES "public"."tracks"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "worlds" ADD CONSTRAINT "worlds_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS "flashcards_user_track_due_idx" ON "flashcards" USING btree ("user_id","track_id","next_review_at");

CREATE INDEX IF NOT EXISTS "personal_notes_user_track_idx" ON "personal_notes" USING btree ("user_id","track_id");

CREATE INDEX IF NOT EXISTS "pomodoro_user_track_idx" ON "pomodoro_sessions" USING btree ("user_id","track_id","completed_at");

CREATE INDEX IF NOT EXISTS "study_tasks_user_track_due_idx" ON "study_tasks" USING btree ("user_id","track_id","due_at");

CREATE INDEX IF NOT EXISTS "study_tasks_status_idx" ON "study_tasks" USING btree ("user_id","status");

CREATE UNIQUE INDEX IF NOT EXISTS "subject_exam_dates_user_subj_idx" ON "subject_exam_dates" USING btree ("user_id","subject_id");

CREATE INDEX IF NOT EXISTS "user_notifications_user_read_idx" ON "user_notifications" USING btree ("user_id","is_read","created_at");

CREATE UNIQUE INDEX IF NOT EXISTS "level_challenges_token_idx" ON "level_challenges" USING btree ("token");

CREATE UNIQUE INDEX IF NOT EXISTS "level_play_tokens_token_idx" ON "level_play_tokens" USING btree ("token");

CREATE UNIQUE INDEX IF NOT EXISTS "levels_world_num_unique_idx" ON "levels" USING btree ("world_id","level_number");

CREATE INDEX IF NOT EXISTS "levels_track_world_idx" ON "levels" USING btree ("track_id","world_id");

CREATE UNIQUE INDEX IF NOT EXISTS "user_level_progress_unique_idx" ON "user_level_progress" USING btree ("user_id","level_id");

CREATE INDEX IF NOT EXISTS "user_level_progress_world_idx" ON "user_level_progress" USING btree ("user_id","track_id","world_id");

CREATE UNIQUE INDEX IF NOT EXISTS "user_world_unlock_unique_idx" ON "user_world_unlocks" USING btree ("user_id","world_id");

CREATE UNIQUE INDEX IF NOT EXISTS "worlds_subject_unique_idx" ON "worlds" USING btree ("subject_id");

CREATE UNIQUE INDEX IF NOT EXISTS "worlds_slug_unique_idx" ON "worlds" USING btree ("slug");

CREATE INDEX IF NOT EXISTS "worlds_track_order_idx" ON "worlds" USING btree ("track_id","order_index");

DO $$ BEGIN
  ALTER TABLE "study_plans" ADD CONSTRAINT "study_plans_track_id_tracks_id_fk" FOREIGN KEY ("track_id") REFERENCES "public"."tracks"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "questions"
  ADD COLUMN IF NOT EXISTS "stage" text,
  ADD COLUMN IF NOT EXISTS "paper_code" text,
  ADD COLUMN IF NOT EXISTS "chapter" text,
  ADD COLUMN IF NOT EXISTS "tags_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
  ADD COLUMN IF NOT EXISTS "needs_review" boolean DEFAULT false NOT NULL;

ALTER TABLE "attempt_answers"
  ADD COLUMN IF NOT EXISTS "option_order_json" jsonb;

CREATE TABLE IF NOT EXISTS "question_attempt_history" (
  "id" serial PRIMARY KEY NOT NULL,
  "owner_key" text NOT NULL,
  "user_id" integer REFERENCES "public"."users"("id") ON DELETE cascade,
  "mode" text NOT NULL,
  "question_id" integer NOT NULL REFERENCES "public"."questions"("id") ON DELETE cascade,
  "seen" boolean DEFAULT true NOT NULL,
  "correct_count" integer DEFAULT 0 NOT NULL,
  "wrong_count" integer DEFAULT 0 NOT NULL,
  "attempt_count" integer DEFAULT 0 NOT NULL,
  "needs_revision" boolean DEFAULT false NOT NULL,
  "last_result" text DEFAULT 'seen' NOT NULL,
  "cycle_number" integer DEFAULT 1 NOT NULL,
  "last_attempted_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "q_history_owner_mode_q_idx" ON "question_attempt_history" USING btree ("owner_key","mode","question_id");

CREATE INDEX IF NOT EXISTS "q_history_owner_mode_idx" ON "question_attempt_history" USING btree ("owner_key","mode");
