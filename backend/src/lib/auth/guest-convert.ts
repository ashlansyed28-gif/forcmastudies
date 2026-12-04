import { and, eq, isNull } from "drizzle-orm";
import { db, testAttempts, attemptAnswers, retryQueue } from "@/db";
import { initialRetryEntry } from "@/lib/spaced-repetition";
import { logStudentActivity, awardXp, applyQualifyingActionForStreak } from "@/lib/activity-logger";
import { clearGuestToken, readGuestToken } from "./session";

/**
 * Converts any guest mock test attempts tied to the visitor's guest cookie
 * into the newly authenticated student's account.
 */
export async function convertGuestAttemptsToUser(
  userId: number,
  timeZone = "Asia/Kolkata"
): Promise<number> {
  const guestToken = await readGuestToken();
  if (!guestToken) return 0;

  const guestAttempts = await db
    .select()
    .from(testAttempts)
    .where(and(eq(testAttempts.guestToken, guestToken), isNull(testAttempts.userId)));

  if (guestAttempts.length === 0) {
    await clearGuestToken();
    return 0;
  }

  let converted = 0;
  for (const attempt of guestAttempts) {
    await db
      .update(testAttempts)
      .set({ userId, guestToken: null })
      .where(eq(testAttempts.id, attempt.id));

    if (attempt.status !== "in_progress") {
      // Populate retry_queue for wrong answers from the guest attempt
      const answers = await db
        .select()
        .from(attemptAnswers)
        .where(eq(attemptAnswers.attemptId, attempt.id));

      const retryDefaults = initialRetryEntry();
      for (const ans of answers) {
        if (ans.isCorrect === false) {
          await db
            .insert(retryQueue)
            .values({
              userId,
              questionId: ans.questionId,
              intervalLevel: retryDefaults.intervalLevel,
              nextReviewDate: retryDefaults.nextReviewDate,
              lastAttemptedAt: new Date(),
              timesMissed: 1,
            })
            .onConflictDoNothing();
        }
      }

      await logStudentActivity(userId, "test_submitted", String(attempt.id), {
        title: attempt.title,
        score: attempt.score,
        totalQuestions: attempt.totalQuestions,
        convertedFromGuest: true,
      });

      const xp = Math.max(20, attempt.score * 10);
      await awardXp(userId, "test_completed", xp, String(attempt.id));
      await applyQualifyingActionForStreak(userId, "test_submitted", timeZone);
    }

    converted += 1;
  }

  await clearGuestToken();
  return converted;
}
