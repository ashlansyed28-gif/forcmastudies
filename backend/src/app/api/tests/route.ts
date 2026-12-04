import { NextResponse } from "next/server";
import { and, desc, eq, sql } from "drizzle-orm";
import {
  db,
  questions,
  subjects,
  topics,
  tracks,
  testAttempts,
  attemptAnswers,
} from "@/db";
import {
  getCurrentUser,
  getOrCreateGuestToken,
  readGuestToken,
} from "@/lib/auth/session";
import { resolveStrictCourse } from "@/lib/course-scope";
import { startTestSchema } from "@/lib/validators";
import { logStudentActivity } from "@/lib/activity-logger";
import { getUserAdaptiveTargetDifficulty } from "@/lib/live-engine/pipeline";

export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    const url = new URL(req.url);
    const strictCourse = await resolveStrictCourse(user, url.searchParams.get("track"));
    const trackSlug = strictCourse?.trackSlug || "bcom";

    const [track] = await db
      .select()
      .from(tracks)
      .where(eq(tracks.slug, trackSlug))
      .limit(1);

    if (!track) {
      return NextResponse.json({ subjects: [], topics: [], recentAttempts: [] });
    }

    const trackSubjects = await db
      .select()
      .from(subjects)
      .where(eq(subjects.trackId, track.id));

    const trackTopics = await db
      .select({ id: topics.id, subjectId: topics.subjectId, name: topics.name })
      .from(topics)
      .innerJoin(subjects, eq(topics.subjectId, subjects.id))
      .where(eq(subjects.trackId, track.id));

    let recentAttempts: (typeof testAttempts.$inferSelect)[] = [];
    if (user) {
      recentAttempts = await db
        .select()
        .from(testAttempts)
        .where(and(eq(testAttempts.userId, user.id), eq(testAttempts.trackId, track.id)))
        .orderBy(desc(testAttempts.startedAt))
        .limit(10);
    } else {
      const guestToken = await readGuestToken();
      if (guestToken) {
        recentAttempts = await db
          .select()
          .from(testAttempts)
          .where(eq(testAttempts.guestToken, guestToken))
          .orderBy(desc(testAttempts.startedAt))
          .limit(3);
      }
    }

    return NextResponse.json({
      track,
      subjects: trackSubjects,
      topics: trackTopics,
      recentAttempts,
    });
  } catch (err) {
    console.error("Tests GET error:", err);
    return NextResponse.json({ error: "Failed to load test options" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    const body = await req.json();

    // Optional: retry mistakes from a previous attempt
    const retryFromAttemptId = body.retryFromAttemptId
      ? Number(body.retryFromAttemptId)
      : null;

    if (retryFromAttemptId) {
      if (!user) {
        return NextResponse.json({ error: "Sign up to retry mistakes" }, { status: 401 });
      }
      const [sourceAttempt] = await db
        .select()
        .from(testAttempts)
        .where(and(eq(testAttempts.id, retryFromAttemptId), eq(testAttempts.userId, user.id)))
        .limit(1);

      if (!sourceAttempt) {
        return NextResponse.json({ error: "Source attempt not found" }, { status: 404 });
      }

      const wrongAnswers = await db
        .select({ questionId: attemptAnswers.questionId })
        .from(attemptAnswers)
        .where(
          and(
            eq(attemptAnswers.attemptId, retryFromAttemptId),
            eq(attemptAnswers.isCorrect, false)
          )
        );

      if (wrongAnswers.length === 0) {
        return NextResponse.json(
          { error: "No mistakes to retry in this test!" },
          { status: 400 }
        );
      }

      const qIds = wrongAnswers.map((w) => w.questionId);
      const durationMinutes = Math.max(3, qIds.length * 2);
      const startedAt = new Date();
      const endsAt = new Date(startedAt.getTime() + durationMinutes * 60 * 1000);

      const [attempt] = await db
        .insert(testAttempts)
        .values({
          userId: user.id,
          trackId: sourceAttempt.trackId,
          title: `Retry Mistakes: ${sourceAttempt.title}`,
          status: "in_progress",
          startedAt,
          endsAt,
          totalQuestions: qIds.length,
          configSnapshotJson: {
            questionCount: qIds.length,
            durationMinutes,
            questionIds: qIds,
          },
        })
        .returning();

      for (let i = 0; i < qIds.length; i++) {
        await db.insert(attemptAnswers).values({
          attemptId: attempt.id,
          questionId: qIds[i],
          orderIndex: i,
        });
      }

      await logStudentActivity(user.id, "test_started", String(attempt.id), {
        title: attempt.title,
        retryFromAttemptId,
      });

      return NextResponse.json({ attemptId: attempt.id });
    }

    const parsed = startTestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid test configuration" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const trackSlug = user?.trackSlug || d.trackSlug || "bcom";
    const [track] = await db
      .select()
      .from(tracks)
      .where(eq(tracks.slug, trackSlug))
      .limit(1);

    if (!track) {
      return NextResponse.json({ error: "Track not found" }, { status: 404 });
    }

    // Guest mode enforcement: max 1 sample mock test without an account
    let guestToken: string | null = null;
    if (!user) {
      guestToken = await getOrCreateGuestToken();
      const existingGuestAttempts = await db
        .select({ id: testAttempts.id, status: testAttempts.status })
        .from(testAttempts)
        .where(eq(testAttempts.guestToken, guestToken));

      if (existingGuestAttempts.length >= 1) {
        const active = existingGuestAttempts.find((a) => a.status === "in_progress");
        if (active) {
          return NextResponse.json({ attemptId: active.id, resumed: true });
        }
        return NextResponse.json(
          {
            error: "You've tried the free guest mock test. Sign up to unlock unlimited mock tests and save your streak!",
            requiresSignup: true,
          },
          { status: 403 }
        );
      }
    }

    const qCount = !user ? 5 : d.questionCount;
    const durationMinutes = !user ? 5 : d.durationMinutes;

    const conditions = [
      eq(questions.trackId, track.id),
      eq(questions.isActive, true),
      eq(questions.isOutdated, false),
    ];
    if (d.subjectId) conditions.push(eq(questions.subjectId, d.subjectId));
    if (d.topicId) conditions.push(eq(questions.topicId, d.topicId));
    if (body.adaptive && user) {
      const targetDiff = await getUserAdaptiveTargetDifficulty(user.id);
      conditions.push(eq(questions.difficulty, targetDiff));
    } else if (d.difficulty && d.difficulty !== "all") {
      conditions.push(eq(questions.difficulty, d.difficulty));
    }

    const selectedQuestions = await db
      .select({ id: questions.id })
      .from(questions)
      .where(and(...conditions))
      .orderBy(sql`random()`)
      .limit(qCount);

    if (selectedQuestions.length === 0) {
      return NextResponse.json(
        { error: "No questions matched your selected filters. Try broadening your selection." },
        { status: 400 }
      );
    }

    const startedAt = new Date();
    const endsAt = new Date(startedAt.getTime() + durationMinutes * 60 * 1000);
    const title =
      d.title ||
      (!user
        ? `${track.name} Sample Mock Test`
        : `${track.name} Mock Test (${selectedQuestions.length} Qs)`);

    const [attempt] = await db
      .insert(testAttempts)
      .values({
        userId: user?.id ?? null,
        guestToken: user ? null : guestToken,
        trackId: track.id,
        title,
        status: "in_progress",
        startedAt,
        endsAt,
        totalQuestions: selectedQuestions.length,
        configSnapshotJson: {
          subjectId: d.subjectId,
          topicId: d.topicId,
          difficulty: d.difficulty,
          questionCount: selectedQuestions.length,
          durationMinutes,
          perSectionSeconds: d.perSectionSeconds,
        },
      })
      .returning();

    for (let i = 0; i < selectedQuestions.length; i++) {
      await db.insert(attemptAnswers).values({
        attemptId: attempt.id,
        questionId: selectedQuestions[i].id,
        orderIndex: i,
      });
    }

    if (user) {
      await logStudentActivity(user.id, "test_started", String(attempt.id), {
        title,
        questionCount: selectedQuestions.length,
        durationMinutes,
      });
    }

    return NextResponse.json({ attemptId: attempt.id });
  } catch (err) {
    console.error("Start test error:", err);
    return NextResponse.json({ error: "Could not start test" }, { status: 500 });
  }
}
