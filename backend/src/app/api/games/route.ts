import { NextResponse } from "next/server";
import { and, asc, desc, eq, gte, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import {
  db,
  bookmarks,
  gameScores,
  questions,
  subjects,
  topics,
  tracks,
  users,
  xpEvents,
} from "@/db";
import {
  BCOM_FULL_SUBJECTS,
  BSC_FULL_SUBJECTS,
  CMA_FULL_SUBJECTS,
} from "@/db/seed-all-subjects";
import { ensureCma2022BankSeeded } from "@/db/cma-2022/ensure-seeded";
import { AuthError, requireUser } from "@/lib/auth/session";
import {
  applyQualifyingActionForStreak,
  awardXp,
  logStudentActivity,
} from "@/lib/activity-logger";
import {
  CURATED_QUIZ_DECKS,
  MAX_QUIZ_QUESTIONS,
  buildFiveQuestionDeck,
  type QuizQuestionItem,
} from "@/lib/games/quiz-bank";
import { CMA_SYLLABUS_2022, findCmaPaperByCodeOrSubject } from "@/lib/cma-syllabus-2022";
import {
  buildSession,
  computePoolProgressCounts,
  deduplicateQuestionItems,
} from "@/lib/no-repeat-engine";
import {
  loadUserQuestionHistory,
  recordQuestionOutcomes,
} from "@/lib/question-history";

function getCanonicalNames(slug: string): string[] | null {
  if (slug === "bcom") return BCOM_FULL_SUBJECTS.map((s) => s.name);
  if (slug === "bsc") return BSC_FULL_SUBJECTS.map((s) => s.name);
  if (slug === "cma") return CMA_FULL_SUBJECTS.map((s) => s.name);
  return null;
}

async function computeUserGameStats(userId: number) {
  const [xpRow] = await db
    .select({ totalXp: sql<number>`coalesce(sum(${xpEvents.points}), 0)::int` })
    .from(xpEvents)
    .where(eq(xpEvents.userId, userId));

  const xpTotal = xpRow?.totalXp ?? 0;

  // Rank among active users ordered by total XP descending
  const allUserXp = await db
    .select({
      uid: users.id,
      pts: sql<number>`coalesce(sum(${xpEvents.points}), 0)::int`,
    })
    .from(users)
    .leftJoin(xpEvents, eq(users.id, xpEvents.userId))
    .where(isNull(users.deletedAt))
    .groupBy(users.id)
    .orderBy(desc(sql`coalesce(sum(${xpEvents.points}), 0)`), asc(users.id));

  const idx = allUserXp.findIndex((r) => r.uid === userId);
  const rank = idx >= 0 ? idx + 1 : 1;

  // Today's completed quiz questions (each completed round counts up to 5 toward daily 5/5 goal)
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const todayRounds = await db
    .select({ id: gameScores.id })
    .from(gameScores)
    .where(and(eq(gameScores.userId, userId), gte(gameScores.createdAt, startOfDay)));

  const dailyQuestionsDone = Math.min(
    MAX_QUIZ_QUESTIONS,
    todayRounds.length * MAX_QUIZ_QUESTIONS
  );

  return {
    xpTotal,
    rank,
    totalPlayers: Math.max(allUserXp.length, 1),
    dailyQuestionsDone,
    dailyTarget: MAX_QUIZ_QUESTIONS,
    dailyRoundsToday: todayRounds.length,
  };
}

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const requestedSubjectId = Number(url.searchParams.get("subjectId") || 0);
    const stageParam = url.searchParams.get("stage");
    const paperCodeParam = url.searchParams.get("paperCode");
    const chapterParam = url.searchParams.get("chapter");
    const seed = url.searchParams.get("seed") || `${Date.now()}-${Math.random()}`;

    // Strictly enforce the user's active course (prevent cross-course ?track= override)
    const activeTrackSlug: "bcom" | "bsc" | "cma" =
      user.trackSlug === "bsc" || user.trackSlug === "cma" ? user.trackSlug : "bcom";

    const [trackRow] = await db
      .select()
      .from(tracks)
      .where(eq(tracks.slug, activeTrackSlug))
      .limit(1);

    const recent = await db
      .select()
      .from(gameScores)
      .where(eq(gameScores.userId, user.id))
      .orderBy(desc(gameScores.createdAt))
      .limit(15);

    const stats = await computeUserGameStats(user.id);

    const userBookmarks = await db
      .select({ questionId: bookmarks.questionId })
      .from(bookmarks)
      .where(eq(bookmarks.userId, user.id));
    const bookmarkedQuestionIds = userBookmarks.map((b) => b.questionId);

    // Load canonical subjects for track
    if (activeTrackSlug === "cma") {
      await ensureCma2022BankSeeded();
    }

    const rawSubjects = trackRow
      ? await db
          .select()
          .from(subjects)
          .where(eq(subjects.trackId, trackRow.id))
          .orderBy(asc(subjects.semester), asc(subjects.orderIndex))
      : [];

    const canonicalOrder = getCanonicalNames(activeTrackSlug);
    const canonicalSet = canonicalOrder ? new Set(canonicalOrder) : null;
    const matchedCanonical = canonicalSet
      ? rawSubjects.filter((s) => canonicalSet.has(s.name))
      : [];
    const orderedSubjects =
      canonicalOrder && matchedCanonical.length > 0
        ? matchedCanonical.sort(
            (a, b) => canonicalOrder.indexOf(a.name) - canonicalOrder.indexOf(b.name)
          )
        : rawSubjects;

    // Load published MCQ questions with topic/subject info for this track
    const dbQuestionRows = trackRow
      ? await db
          .select({
            id: questions.id,
            subjectId: questions.subjectId,
            subjectName: subjects.name,
            topicName: topics.name,
            topicSlug: topics.slug,
            prompt: questions.text,
            options: questions.optionsJson,
            correctIndex: questions.correctIndex,
            explanation: questions.explanation,
            difficulty: questions.difficulty,
            yearTag: questions.yearTag,
            frequencyCount: questions.frequencyCount,
            stage: questions.stage,
            paperCode: questions.paperCode,
            chapter: questions.chapter,
          })
          .from(questions)
          .innerJoin(subjects, eq(questions.subjectId, subjects.id))
          .innerJoin(topics, eq(questions.topicId, topics.id))
          .where(
            and(
              eq(questions.trackId, trackRow.id),
              eq(questions.isActive, true),
              eq(questions.isOutdated, false)
            )
          )
      : [];

    const filteredDbRows = dbQuestionRows.filter((r) => {
      const inferred = findCmaPaperByCodeOrSubject(r.paperCode, r.subjectName);
      const effStage = (r.stage || inferred?.stage || "").toLowerCase();
      const effPaper = (r.paperCode || inferred?.paperCode || "").toUpperCase();
      const effChapter = (r.chapter || r.topicName || "").toLowerCase();
      if (stageParam && stageParam !== "all" && effStage !== stageParam.toLowerCase()) return false;
      if (paperCodeParam && paperCodeParam !== "all" && effPaper !== paperCodeParam.toUpperCase()) return false;
      if (chapterParam && chapterParam !== "all" && !effChapter.includes(chapterParam.toLowerCase())) return false;
      return true;
    });

    const uniqueDbRows = deduplicateQuestionItems(filteredDbRows);
    const historyMap = await loadUserQuestionHistory({
      userId: user.id,
      mode: "game",
      questionIds: uniqueDbRows.map((r) => r.id),
    });
    const gameProgress = computePoolProgressCounts(uniqueDbRows, historyMap);

    const toQuizItem = (r: (typeof uniqueDbRows)[number]): QuizQuestionItem => ({
      id: r.id,
      prompt: r.prompt,
      options: Array.isArray(r.options) ? r.options : [],
      correctIndex: r.correctIndex,
      explanation: r.explanation,
      hint: `Topic focus: ${r.topicName} (${r.difficulty}). Read key keywords carefully.`,
      topicName: r.topicName,
      topicSlug: r.topicSlug,
      subjectName: r.subjectName,
      difficulty: r.difficulty,
      yearTag: r.yearTag,
    });

    const mappedDbQuestions = uniqueDbRows.map(toQuizItem);

    interface BuiltDeckMeta {
      questions: QuizQuestionItem[];
      requestedCount: number;
      actualCount: number;
      newCountInSession: number;
      revisionCountInSession: number;
      fallbackCountInSession: number;
      shortfallReason: string | null;
      summaryLabel: string;
    }

    const pickNoRepeatDeck = (
      pool: Array<(typeof uniqueDbRows)[number]>,
      fallback: QuizQuestionItem[],
      deckSeed: string,
      deckMode: "game" | "revise_mistakes" = "game"
    ): BuiltDeckMeta => {
      if (pool.length === 0) {
        if (deckMode === "revise_mistakes") {
          return {
            questions: [],
            requestedCount: MAX_QUIZ_QUESTIONS,
            actualCount: 0,
            newCountInSession: 0,
            revisionCountInSession: 0,
            fallbackCountInSession: 0,
            shortfallReason: "No mistaken questions to revise in games yet.",
            summaryLabel: "0 questions",
          };
        }
        const builtFallback = buildFiveQuestionDeck([], fallback, { seed: deckSeed, shuffle: true });
        return {
          questions: builtFallback,
          requestedCount: MAX_QUIZ_QUESTIONS,
          actualCount: builtFallback.length,
          newCountInSession: builtFallback.length,
          revisionCountInSession: 0,
          fallbackCountInSession: 0,
          shortfallReason:
            builtFallback.length < MAX_QUIZ_QUESTIONS
              ? `Only ${builtFallback.length} questions available for this deck.`
              : null,
          summaryLabel: `${builtFallback.length} question${builtFallback.length === 1 ? "" : "s"}`,
        };
      }

      const built = buildSession(
        deckMode,
        {
          trackSlug: activeTrackSlug,
          stage: stageParam,
          paperCode: paperCodeParam,
          chapter: chapterParam,
        },
        MAX_QUIZ_QUESTIONS,
        {
          pool: pool.map((p) => ({
            ...p,
            optionsJson: Array.isArray(p.options) ? p.options : [],
          })),
          historyByQuestionId: historyMap,
          seed: deckSeed,
        }
      );

      const selectedItems = built.selected.map((q) => {
        const perm = built.optionOrders[q.id];
        const base = toQuizItem(q);
        return perm
          ? { ...base, options: perm.options, correctIndex: perm.correctIndex }
          : base;
      });

      if (deckMode === "revise_mistakes" || selectedItems.length >= MAX_QUIZ_QUESTIONS) {
        return {
          questions: selectedItems,
          requestedCount: built.requestedCount,
          actualCount: selectedItems.length,
          newCountInSession: built.newCountInSession,
          revisionCountInSession: built.revisionCountInSession,
          fallbackCountInSession: built.fallbackCountInSession,
          shortfallReason: built.shortfallReason,
          summaryLabel: built.summaryLabel,
        };
      }

      const finalQuestions = buildFiveQuestionDeck(selectedItems, fallback, {
        seed: `${deckSeed}:fill`,
        shuffle: false,
      });
      const fallbackExtras = Math.max(0, finalQuestions.length - selectedItems.length);
      return {
        questions: finalQuestions,
        requestedCount: built.requestedCount,
        actualCount: finalQuestions.length,
        newCountInSession: built.newCountInSession + fallbackExtras,
        revisionCountInSession: built.revisionCountInSession,
        fallbackCountInSession: built.fallbackCountInSession,
        shortfallReason:
          finalQuestions.length < MAX_QUIZ_QUESTIONS
            ? `Only ${finalQuestions.length} questions available for this selection.`
            : null,
        summaryLabel: `${finalQuestions.length} question${finalQuestions.length === 1 ? "" : "s"}${
          built.newCountInSession + fallbackExtras > 0 || built.revisionCountInSession > 0
            ? ` (${built.newCountInSession + fallbackExtras} new${
                built.revisionCountInSession > 0 ? ` + ${built.revisionCountInSession} revision` : ""
              })`
            : ""
        }`,
      };
    };

    // Group DB questions by subjectId so every subject tile can launch a non-repeating Sprint
    const rowsBySubject = new Map<number, Array<(typeof uniqueDbRows)[number]>>();
    for (const row of uniqueDbRows) {
      const list = rowsBySubject.get(row.subjectId) || [];
      list.push(row);
      rowsBySubject.set(row.subjectId, list);
    }

    const trackFallbackPool = CURATED_QUIZ_DECKS.filter((d) => d.track === activeTrackSlug).flatMap(
      (d) => d.questions
    );

    const subjectQuizzes = orderedSubjects.map((s) => {
      const subjDb = rowsBySubject.get(s.id) || [];
      const sameKeywords = trackFallbackPool.filter((q) =>
        q.subjectName.toLowerCase().includes(s.name.toLowerCase()) ||
        s.name.toLowerCase().includes(q.subjectName.toLowerCase())
      );
      const deckBuilt = pickNoRepeatDeck(
        subjDb,
        sameKeywords.length > 0 ? sameKeywords : trackFallbackPool,
        `${seed}:subj:${s.id}`
      );
      return {
        id: s.id,
        slug: `subject-${s.slug}`,
        name: s.name,
        semester: s.semester,
        questionCount: deckBuilt.actualCount,
        requestedCount: deckBuilt.requestedCount,
        summaryLabel: deckBuilt.summaryLabel,
        shortfallReason: deckBuilt.shortfallReason,
        dbQuestionCount: subjDb.length,
        questions: deckBuilt.questions,
      };
    });

    // Build curated + DB enriched game mode decks via single buildSession engine
    const decks = CURATED_QUIZ_DECKS.filter((d) => d.track === activeTrackSlug).map((deck) => {
      const matchingDb = uniqueDbRows.filter((q) =>
        deck.subjectMatchKeywords.some((kw) =>
          q.subjectName.toLowerCase().includes(kw.toLowerCase())
        )
      );
      const builtDeck = pickNoRepeatDeck(matchingDb, deck.questions, `${seed}:deck:${deck.slug}`);
      return {
        slug: deck.slug,
        track: deck.track,
        title: deck.title,
        subtitle: deck.subtitle,
        topicSlug: deck.topicSlug,
        iconKey: deck.iconKey,
        playersCount: deck.playersCount,
        questionCount: builtDeck.actualCount,
        requestedCount: builtDeck.requestedCount,
        summaryLabel: builtDeck.summaryLabel,
        shortfallReason: builtDeck.shortfallReason,
        questions: builtDeck.questions,
      };
    });

    // Dedicated "Revise Mistakes" deck when user has previous mistakes in Game mode
    const mistakeBuilt = pickNoRepeatDeck(
      uniqueDbRows,
      [],
      `${seed}:revise`,
      "revise_mistakes"
    );
    if (mistakeBuilt.questions.length > 0) {
      decks.unshift({
        slug: `${activeTrackSlug}-revise-mistakes`,
        track: activeTrackSlug,
        title: `Revise Mistakes (${gameProgress.revisionCount})`,
        subtitle: `Priority Wrong Answers • ${mistakeBuilt.summaryLabel}`,
        topicSlug: mistakeBuilt.questions[0]?.topicSlug || "",
        iconKey: "compass",
        playersCount: gameProgress.revisionCount,
        questionCount: mistakeBuilt.actualCount,
        requestedCount: mistakeBuilt.requestedCount,
        summaryLabel: mistakeBuilt.summaryLabel,
        shortfallReason: mistakeBuilt.shortfallReason,
        questions: mistakeBuilt.questions,
      });
    }

    // Dedicated "Daily Mixed Topper" using No-Repeat Engine
    if (mappedDbQuestions.length > 0) {
      const topperBuilt = pickNoRepeatDeck(uniqueDbRows, trackFallbackPool, `${seed}:topper`);
      decks.unshift({
        slug: `${activeTrackSlug}-topper-mixed-5`,
        track: activeTrackSlug,
        title: `${activeTrackSlug.toUpperCase()} No-Repeat ${topperBuilt.actualCount}`,
        subtitle: `${gameProgress.newCount} New / ${gameProgress.revisionCount} Revision`,
        topicSlug: mappedDbQuestions[0]?.topicSlug || "",
        iconKey: "sword",
        playersCount: 3180,
        questionCount: topperBuilt.actualCount,
        requestedCount: topperBuilt.requestedCount,
        summaryLabel: topperBuilt.summaryLabel,
        shortfallReason: topperBuilt.shortfallReason,
        questions: topperBuilt.questions,
      });
    }

    const requestedSubjectQuiz = requestedSubjectId
      ? subjectQuizzes.find((sq) => sq.id === requestedSubjectId) || null
      : null;

    return NextResponse.json({
      trackSlug: activeTrackSlug,
      maxQuestionsPerQuiz: MAX_QUIZ_QUESTIONS,
      gameProgress,
      syllabus: activeTrackSlug === "cma" ? CMA_SYLLABUS_2022 : [],
      userProfile: {
        name: user.nickname || user.email.split("@")[0] || "Scholar",
        avatarId: user.avatarId || "owl",
        trackSlug: user.trackSlug || activeTrackSlug,
        ...stats,
      },
      bookmarkedQuestionIds,
      subjects: subjectQuizzes,
      decks,
      requestedSubjectQuiz,
      scores: recent,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Games GET error:", err);
    return NextResponse.json({ error: "Failed to load games" }, { status: 500 });
  }
}

const scoreSchema = z.object({
  gameSlug: z.string().min(2).max(80),
  topicSlug: z.string().optional(),
  score: z.coerce.number().int().min(0).max(10000),
  correctCount: z.coerce.number().int().min(0).max(MAX_QUIZ_QUESTIONS).optional(),
  totalQuestions: z.coerce.number().int().min(1).max(MAX_QUIZ_QUESTIONS).optional(),
  outcomes: z
    .array(
      z.object({
        questionId: z.coerce.number().int().positive(),
        isCorrect: z.boolean(),
      })
    )
    .optional(),
});

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const parsed = scoreSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid score payload" }, { status: 400 });
    }

    let topicId: number | null = null;
    if (parsed.data.topicSlug) {
      const [t] = await db
        .select({ id: topics.id })
        .from(topics)
        .innerJoin(subjects, eq(topics.subjectId, subjects.id))
        .where(eq(topics.slug, parsed.data.topicSlug))
        .limit(1);
      topicId = t?.id ?? null;
    }

    const totalQ = Math.min(MAX_QUIZ_QUESTIONS, parsed.data.totalQuestions ?? MAX_QUIZ_QUESTIONS);
    const correctCount = Math.min(totalQ, parsed.data.correctCount ?? Math.round(parsed.data.score / 25));

    // Balanced XP reward for max-5-question blitz rounds
    const xpEarned = Math.max(15, Math.min(90, correctCount * 14 + Math.round(parsed.data.score / 8) + 10));

    const [created] = await db
      .insert(gameScores)
      .values({
        userId: user.id,
        trackId: user.trackId || 1,
        gameSlug: parsed.data.gameSlug,
        topicId,
        score: parsed.data.score,
        xpEarned,
      })
      .returning();

    await logStudentActivity(user.id, "game_played", String(created.id), {
      gameSlug: parsed.data.gameSlug,
      score: parsed.data.score,
      correctCount,
      totalQuestions: totalQ,
      xpEarned,
    });
    await awardXp(user.id, "game_round", xpEarned, String(created.id));
    const streakResult = await applyQualifyingActionForStreak(
      user.id,
      "game_played",
      user.timezone
    );

    if (parsed.data.outcomes && parsed.data.outcomes.length > 0) {
      await recordQuestionOutcomes({
        userId: user.id,
        mode: "game",
        outcomes: parsed.data.outcomes,
      }).catch(() => {});
    }

    const updatedStats = await computeUserGameStats(user.id);

    return NextResponse.json({
      scoreRecord: created,
      xpEarned,
      streakResult,
      updatedStats,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to save game score" }, { status: 500 });
  }
}
