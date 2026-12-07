import { and, eq, inArray, sql } from "drizzle-orm";
import { db, questionAttemptHistory } from "@/db";
import type { AttemptMode, QuestionAttemptState } from "./no-repeat-engine";

export type PersistedAttemptMode = Exclude<AttemptMode, "revise_mistakes">;

const globalForHistorySchema = globalThis as unknown as {
  __noRepeatSchemaReady?: Promise<void>;
};

export function resolveHistoryOwnerKey(
  userId?: number | null,
  guestToken?: string | null
): string | null {
  if (typeof userId === "number" && Number.isFinite(userId)) {
    return `u:${userId}`;
  }
  if (guestToken && guestToken.trim()) {
    return `g:${guestToken.trim()}`;
  }
  return null;
}

/**
 * Ensures the no-repeat schema columns/tables exist safely on any existing Postgres/PGlite instance.
 */
export async function ensureNoRepeatSchema(): Promise<void> {
  if (!globalForHistorySchema.__noRepeatSchemaReady) {
    globalForHistorySchema.__noRepeatSchemaReady = (async () => {
      try {
        await db.execute(sql`
          ALTER TABLE questions
            ADD COLUMN IF NOT EXISTS stage text,
            ADD COLUMN IF NOT EXISTS paper_code text,
            ADD COLUMN IF NOT EXISTS chapter text,
            ADD COLUMN IF NOT EXISTS tags_json jsonb NOT NULL DEFAULT '[]'::jsonb,
            ADD COLUMN IF NOT EXISTS needs_review boolean NOT NULL DEFAULT false
        `);
        await db.execute(sql`
          ALTER TABLE attempt_answers
            ADD COLUMN IF NOT EXISTS option_order_json jsonb
        `);
        await db.execute(sql`
          CREATE TABLE IF NOT EXISTS question_attempt_history (
            id serial PRIMARY KEY,
            owner_key text NOT NULL,
            user_id integer REFERENCES users(id) ON DELETE CASCADE,
            mode text NOT NULL,
            question_id integer NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
            seen boolean NOT NULL DEFAULT true,
            correct_count integer NOT NULL DEFAULT 0,
            wrong_count integer NOT NULL DEFAULT 0,
            attempt_count integer NOT NULL DEFAULT 0,
            needs_revision boolean NOT NULL DEFAULT false,
            last_result text NOT NULL DEFAULT 'seen',
            cycle_number integer NOT NULL DEFAULT 1,
            last_attempted_at timestamptz NOT NULL DEFAULT now()
          )
        `);
        await db.execute(sql`
          CREATE UNIQUE INDEX IF NOT EXISTS q_history_owner_mode_q_idx
            ON question_attempt_history (owner_key, mode, question_id)
        `);
        await db.execute(sql`
          CREATE INDEX IF NOT EXISTS q_history_owner_mode_idx
            ON question_attempt_history (owner_key, mode)
        `);
        await db.execute(sql`
          CREATE TABLE IF NOT EXISTS no_repeat_migrations (
            version text PRIMARY KEY,
            applied_at timestamptz NOT NULL DEFAULT now()
          )
        `);

        // One-time migration: clear stale "seen" rows from pre-fix versions that had zero actual answers
        // so orphaned sessions never lock users out of unseen questions.
        const applied = await db.execute(sql`
          INSERT INTO no_repeat_migrations (version)
          VALUES ('v2_repair_stale_seen_progress')
          ON CONFLICT (version) DO NOTHING
          RETURNING version
        `);
        if (Array.isArray(applied.rows) && applied.rows.length > 0) {
          await db.execute(sql`
            DELETE FROM question_attempt_history
            WHERE seen = true
              AND attempt_count = 0
              AND correct_count = 0
              AND wrong_count = 0
              AND last_result = 'seen'
          `);
          await db.execute(sql`
            UPDATE question_attempt_history
            SET needs_revision = false
            WHERE wrong_count = 0
              AND correct_count > 0
              AND needs_revision = true
          `);
        }
      } catch (err) {
        globalForHistorySchema.__noRepeatSchemaReady = undefined;
        throw err;
      }
    })();
  }
  return globalForHistorySchema.__noRepeatSchemaReady;
}

export async function loadUserQuestionHistory(params: {
  userId?: number | null;
  guestToken?: string | null;
  mode: PersistedAttemptMode;
  questionIds?: number[];
}): Promise<Map<number, QuestionAttemptState>> {
  const map = new Map<number, QuestionAttemptState>();
  const ownerKey = resolveHistoryOwnerKey(params.userId, params.guestToken);
  if (!ownerKey) return map;

  await ensureNoRepeatSchema();

  const conditions = [
    eq(questionAttemptHistory.ownerKey, ownerKey),
    eq(questionAttemptHistory.mode, params.mode),
  ];
  if (params.questionIds && params.questionIds.length > 0) {
    conditions.push(inArray(questionAttemptHistory.questionId, params.questionIds));
  }

  const rows = await db
    .select()
    .from(questionAttemptHistory)
    .where(and(...conditions));

  for (const r of rows) {
    map.set(r.questionId, {
      seen: r.seen,
      correct: r.correctCount,
      wrong: r.wrongCount,
      attemptCount: r.attemptCount,
      lastAttemptedAt: r.lastAttemptedAt,
      needsRevision: r.needsRevision,
    });
  }
  return map;
}

/**
 * Resets `seen` for correctly answered items on cycle exhaustion while preserving mistake priority,
 * and marks newly dealt questions as `seen = true`.
 */
export async function markQuestionsDealt(params: {
  userId?: number | null;
  guestToken?: string | null;
  mode: PersistedAttemptMode;
  pickedQuestionIds: number[];
  cycleResetIds?: number[];
}): Promise<void> {
  const ownerKey = resolveHistoryOwnerKey(params.userId, params.guestToken);
  if (!ownerKey) return;

  await ensureNoRepeatSchema();
  const now = new Date();

  if (params.cycleResetIds && params.cycleResetIds.length > 0) {
    await db
      .update(questionAttemptHistory)
      .set({
        seen: false,
        cycleNumber: sql`${questionAttemptHistory.cycleNumber} + 1`,
      })
      .where(
        and(
          eq(questionAttemptHistory.ownerKey, ownerKey),
          eq(questionAttemptHistory.mode, params.mode),
          eq(questionAttemptHistory.needsRevision, false),
          inArray(questionAttemptHistory.questionId, params.cycleResetIds)
        )
      );
  }

  for (const qId of params.pickedQuestionIds) {
    await db
      .insert(questionAttemptHistory)
      .values({
        ownerKey,
        userId: params.userId ?? null,
        mode: params.mode,
        questionId: qId,
        seen: true,
        correctCount: 0,
        wrongCount: 0,
        attemptCount: 0,
        needsRevision: false,
        lastResult: "seen",
        cycleNumber: 1,
        lastAttemptedAt: now,
      })
      .onConflictDoUpdate({
        target: [
          questionAttemptHistory.ownerKey,
          questionAttemptHistory.mode,
          questionAttemptHistory.questionId,
        ],
        set: {
          seen: true,
          lastAttemptedAt: now,
        },
      });
  }
}

/**
 * Updates per-user/per-mode question attempt stats (`seen`, `correct`, `wrong`, `attemptCount`, `lastAttemptedAt`).
 */
export async function recordQuestionOutcomes(params: {
  userId?: number | null;
  guestToken?: string | null;
  mode: PersistedAttemptMode;
  outcomes: Array<{ questionId: number; isCorrect: boolean }>;
}): Promise<void> {
  const ownerKey = resolveHistoryOwnerKey(params.userId, params.guestToken);
  if (!ownerKey || params.outcomes.length === 0) return;

  await ensureNoRepeatSchema();
  const now = new Date();

  for (const item of params.outcomes) {
    if (!Number.isFinite(item.questionId) || item.questionId <= 0) continue;
    const isCorrect = Boolean(item.isCorrect);

    await db
      .insert(questionAttemptHistory)
      .values({
        ownerKey,
        userId: params.userId ?? null,
        mode: params.mode,
        questionId: item.questionId,
        seen: true,
        correctCount: isCorrect ? 1 : 0,
        wrongCount: isCorrect ? 0 : 1,
        attemptCount: 1,
        needsRevision: !isCorrect,
        lastResult: isCorrect ? "correct" : "wrong",
        cycleNumber: 1,
        lastAttemptedAt: now,
      })
      .onConflictDoUpdate({
        target: [
          questionAttemptHistory.ownerKey,
          questionAttemptHistory.mode,
          questionAttemptHistory.questionId,
        ],
        set: {
          seen: true,
          correctCount: isCorrect
            ? sql`${questionAttemptHistory.correctCount} + 1`
            : questionAttemptHistory.correctCount,
          wrongCount: isCorrect
            ? questionAttemptHistory.wrongCount
            : sql`${questionAttemptHistory.wrongCount} + 1`,
          attemptCount: sql`${questionAttemptHistory.attemptCount} + 1`,
          needsRevision: !isCorrect,
          lastResult: isCorrect ? "correct" : "wrong",
          lastAttemptedAt: now,
        },
      });
  }
}

export async function resetUserQuestionProgress(params: {
  userId?: number | null;
  guestToken?: string | null;
  mode?: PersistedAttemptMode;
  questionIds?: number[];
}): Promise<number> {
  const ownerKey = resolveHistoryOwnerKey(params.userId, params.guestToken);
  if (!ownerKey) return 0;

  await ensureNoRepeatSchema();
  const conditions = [eq(questionAttemptHistory.ownerKey, ownerKey)];
  if (params.mode) {
    conditions.push(eq(questionAttemptHistory.mode, params.mode));
  }
  if (params.questionIds && params.questionIds.length > 0) {
    conditions.push(inArray(questionAttemptHistory.questionId, params.questionIds));
  }

  const deleted = await db
    .delete(questionAttemptHistory)
    .where(and(...conditions))
    .returning({ id: questionAttemptHistory.id });
  return deleted.length;
}
