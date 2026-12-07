import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import {
  db,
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
import { CMA_SYLLABUS_2022 } from "@/lib/cma-syllabus-2022";
import {
  seededFisherYatesShuffle,
  shuffleOptionsWithCorrectIndex,
} from "@/lib/no-repeat-engine";
import { markQuestionsDealt } from "@/lib/question-history";
import { buildServerSession } from "@/lib/session-builder";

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
      syllabus: track.slug === "cma" ? CMA_SYLLABUS_2022 : [],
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
    const requestedMode =
      d.mode === "revise_mistakes"
        ? "revise_mistakes"
        : d.chapter || d.topicId
          ? "chapter"
          : "mock";
    const historyMode: "mock" | "chapter" =
      requestedMode === "chapter" ? "chapter" : "mock";

    let difficultyFilter = d.difficulty && d.difficulty !== "all" ? d.difficulty : undefined;
    if (body.adaptive && user) {
      difficultyFilter = await getUserAdaptiveTargetDifficulty(user.id);
    }

    const { session: initialSelection } = await buildServerSession({
      mode: requestedMode,
      historyMode,
      filters: {
        trackSlug: track.slug,
        stage: d.stage,
        paperCode: d.paperCode,
        chapter: d.chapter,
        subjectId: d.subjectId,
        topicId: d.topicId,
        difficulty: difficultyFilter,
      },
      requestedCount: qCount,
      userId: user?.id ?? null,
      guestToken,
      seed: `pre-${Date.now()}-${track.id}`,
    });

    if (initialSelection.actualCount === 0) {
      return NextResponse.json(
        {
          error:
            initialSelection.shortfallReason ||
            (requestedMode === "revise_mistakes"
              ? "No mistaken questions to revise in this filter yet!"
              : "No questions matched your selected filters. Try broadening your selection."),
        },
        { status: 400 }
      );
    }

    const startedAt = new Date();
    const endsAt = new Date(startedAt.getTime() + durationMinutes * 60 * 1000);
    const title =
      d.title ||
      (!user
        ? `${track.name} Sample Mock Test (${initialSelection.actualCount} Qs)`
        : requestedMode === "revise_mistakes"
          ? `Revise Mistakes (${initialSelection.actualCount} Qs)`
          : `${track.name} Mock Test (${initialSelection.actualCount} Qs)`);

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
        totalQuestions: initialSelection.actualCount,
        configSnapshotJson: {
          stage: d.stage,
          paperCode: d.paperCode,
          chapter: d.chapter,
          mode: requestedMode,
          subjectId: d.subjectId,
          topicId: d.topicId,
          difficulty: d.difficulty,
          requestedCount: initialSelection.requestedCount,
          questionCount: initialSelection.actualCount,
          newCountInSession: initialSelection.newCountInSession,
          revisionCountInSession: initialSelection.revisionCountInSession,
          fallbackCountInSession: initialSelection.fallbackCountInSession,
          shortfallReason: initialSelection.shortfallReason,
          summaryLabel: initialSelection.summaryLabel,
          durationMinutes,
          perSectionSeconds: d.perSectionSeconds,
        },
      })
      .returning();

    // Re-shuffle question order and option order deterministically using the attempt ID as seed
    const attemptOrdered = seededFisherYatesShuffle(initialSelection.selected, attempt.id);

    for (let i = 0; i < attemptOrdered.length; i++) {
      const q = attemptOrdered[i];
      const optShuffle = shuffleOptionsWithCorrectIndex(
        q.optionsJson,
        q.correctIndex,
        `${attempt.id}:q:${q.id}`
      );
      await db.insert(attemptAnswers).values({
        attemptId: attempt.id,
        questionId: q.id,
        orderIndex: i,
        optionOrderJson: optShuffle.order,
      });
    }

    await markQuestionsDealt({
      userId: user?.id ?? null,
      guestToken,
      mode: historyMode,
      pickedQuestionIds: attemptOrdered.map((q) => q.id),
      cycleResetIds: initialSelection.cycleResetIds,
    });

    if (user) {
      await logStudentActivity(user.id, "test_started", String(attempt.id), {
        title,
        questionCount: attemptOrdered.length,
        durationMinutes,
      });
    }

    return NextResponse.json({
      attemptId: attempt.id,
      requestedCount: initialSelection.requestedCount,
      actualCount: initialSelection.actualCount,
      newCountInSession: initialSelection.newCountInSession,
      revisionCountInSession: initialSelection.revisionCountInSession,
      fallbackCountInSession: initialSelection.fallbackCountInSession,
      shortfallReason: initialSelection.shortfallReason,
      summaryLabel: initialSelection.summaryLabel,
      newCountInPool: initialSelection.newCountInPool,
      revisionCountInPool: initialSelection.revisionCountInPool,
      cycleResetTriggered: initialSelection.cycleResetTriggered,
    });
  } catch (err) {
    console.error("Start test error:", err);
    return NextResponse.json({ error: "Could not start test" }, { status: 500 });
  }
}
