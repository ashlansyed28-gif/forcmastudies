import { NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { db, questions, subjects, topics, bookmarks } from "@/db";
import { getCurrentUser, readGuestToken } from "@/lib/auth/session";
import { resolveStrictCourse } from "@/lib/course-scope";
import { CMA_SYLLABUS_2022 } from "@/lib/cma-syllabus-2022";
import {
  BCOM_FULL_SUBJECTS,
  BSC_FULL_SUBJECTS,
  CMA_FULL_SUBJECTS,
} from "@/db/seed-all-subjects";
import {
  buildSession,
  computePoolProgressCounts,
  deduplicateQuestionItems,
  filterValidQuestions,
} from "@/lib/no-repeat-engine";
import {
  loadUserQuestionHistory,
  markQuestionsDealt,
  type PersistedAttemptMode,
} from "@/lib/question-history";
import { queryFilteredQuestionPool } from "@/lib/question-pool-query";

export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    const guestToken = user ? null : await readGuestToken();
    const url = new URL(req.url);
    const strictCourse = await resolveStrictCourse(user, url.searchParams.get("track"));
    const trackSlug = strictCourse?.trackSlug || "bcom";

    const subjectIdParam = url.searchParams.get("subjectId");
    const topicIdParam = url.searchParams.get("topicId");
    const stageParam = url.searchParams.get("stage");
    const paperCodeParam = url.searchParams.get("paperCode");
    const chapterParam = url.searchParams.get("chapter");
    const difficulty = url.searchParams.get("difficulty");
    const questionType = url.searchParams.get("type");
    const yearTag = url.searchParams.get("year");
    const qSearch = url.searchParams.get("q")?.trim().toLowerCase();
    const view = url.searchParams.get("view") || "no_repeat"; // "no_repeat" | "revise_mistakes" | "all" | "repeated" | "updated"
    const page = Math.max(1, Number(url.searchParams.get("page") || 1));
    const seed = url.searchParams.get("seed") || String(Date.now());
    const rawLimit = Number(url.searchParams.get("requestedCount") || 15);
    const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(100, Math.floor(rawLimit))) : 15;
    const offset = (page - 1) * limit;

    const { track, rows: poolRows } = await queryFilteredQuestionPool({
      trackSlug,
      stage: stageParam,
      paperCode: paperCodeParam,
      chapter: chapterParam,
      subjectId: subjectIdParam && subjectIdParam !== "all" ? Number(subjectIdParam) : null,
      topicId: topicIdParam && topicIdParam !== "all" ? Number(topicIdParam) : null,
      difficulty,
      questionType,
    });

    if (!track) {
      return NextResponse.json({
        questions: [],
        subjects: [],
        topics: [],
        topicHeatmap: [],
        progress: { totalUniquePool: 0, newCount: 0, revisionCount: 0, masteredCount: 0 },
        syllabus: [],
      });
    }

    const { validItems } = filterValidQuestions(poolRows, "questions GET");
    let filtered = deduplicateQuestionItems(validItems);
    if (yearTag && yearTag !== "all") {
      filtered = filtered.filter((r) => r.yearTag === yearTag);
    }
    if (qSearch) {
      filtered = filtered.filter(
        (r) =>
          r.text.toLowerCase().includes(qSearch) ||
          r.explanation.toLowerCase().includes(qSearch) ||
          r.topicName.toLowerCase().includes(qSearch)
      );
    }
    if (view === "updated") {
      filtered = filtered.filter((r) => r.isNewThisWeek);
    }

    const historyMode: PersistedAttemptMode =
      chapterParam && chapterParam !== "all" ? "chapter" : "bank";
    const historyMap = await loadUserQuestionHistory({
      userId: user?.id ?? null,
      guestToken,
      mode: historyMode,
      questionIds: filtered.map((q) => q.id),
    });

    const progress = computePoolProgressCounts(filtered, historyMap);

    let resultRows: typeof filtered = [];
    let cycleResetTriggered = false;
    let optionOrders: Record<number, { options: string[]; correctIndex: number }> = {};
    let sessionSummary: {
      requestedCount: number;
      actualCount: number;
      newCountInSession: number;
      revisionCountInSession: number;
      fallbackCountInSession: number;
      shortfallReason: string | null;
      summaryLabel: string;
    };

    if (view === "no_repeat" || view === "revise_mistakes") {
      const built = buildSession(
        view === "revise_mistakes" ? "revise_mistakes" : historyMode,
        {
          trackSlug,
          stage: stageParam,
          paperCode: paperCodeParam,
          chapter: chapterParam,
          subjectId: subjectIdParam && subjectIdParam !== "all" ? Number(subjectIdParam) : null,
          topicId: topicIdParam && topicIdParam !== "all" ? Number(topicIdParam) : null,
          difficulty,
          questionType,
        },
        limit,
        {
          pool: filtered,
          historyByQuestionId: historyMap,
          seed,
        }
      );
      resultRows = built.selected;
      cycleResetTriggered = built.cycleResetTriggered;
      optionOrders = built.optionOrders;
      sessionSummary = {
        requestedCount: built.requestedCount,
        actualCount: built.actualCount,
        newCountInSession: built.newCountInSession,
        revisionCountInSession: built.revisionCountInSession,
        fallbackCountInSession: built.fallbackCountInSession,
        shortfallReason: built.shortfallReason,
        summaryLabel: built.summaryLabel,
      };

      if (resultRows.length > 0 && view === "no_repeat") {
        await markQuestionsDealt({
          userId: user?.id ?? null,
          guestToken,
          mode: historyMode,
          pickedQuestionIds: resultRows.map((r) => r.id),
          cycleResetIds: built.cycleResetIds,
        });
      }
    } else {
      const sorted = [...filtered];
      if (view === "repeated") {
        sorted.sort((a, b) => b.frequencyCount - a.frequencyCount || b.id - a.id);
      } else if (view === "updated") {
        sorted.sort(
          (a, b) =>
            new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime() || b.id - a.id
        );
      } else {
        sorted.sort((a, b) => a.id - b.id);
      }
      resultRows = sorted.slice(offset, offset + limit);
      sessionSummary = {
        requestedCount: limit,
        actualCount: resultRows.length,
        newCountInSession: resultRows.length,
        revisionCountInSession: 0,
        fallbackCountInSession: 0,
        shortfallReason:
          resultRows.length < limit && filtered.length < limit
            ? `Only ${filtered.length} questions match this filter.`
            : null,
        summaryLabel: `${resultRows.length} question${resultRows.length === 1 ? "" : "s"} shown`,
      };
    }

    const bookmarkedIds = new Set<number>();
    if (user) {
      const bmRows = await db
        .select({ questionId: bookmarks.questionId })
        .from(bookmarks)
        .where(eq(bookmarks.userId, user.id));
      for (const b of bmRows) bookmarkedIds.add(b.questionId);
    }

    // Topic frequency heatmap across track
    const allTrackQuestions = await db
      .select({
        topicId: questions.topicId,
        topicName: topics.name,
        subjectName: subjects.name,
        frequencyCount: questions.frequencyCount,
      })
      .from(questions)
      .innerJoin(topics, eq(questions.topicId, topics.id))
      .innerJoin(subjects, eq(questions.subjectId, subjects.id))
      .where(and(eq(questions.trackId, track.id), eq(questions.isActive, true)));

    const topicMap = new Map<
      number,
      { topicId: number; topicName: string; subjectName: string; totalAppearances: number; questionCount: number }
    >();
    for (const q of allTrackQuestions) {
      const existing = topicMap.get(q.topicId) ?? {
        topicId: q.topicId,
        topicName: q.topicName,
        subjectName: q.subjectName,
        totalAppearances: 0,
        questionCount: 0,
      };
      existing.totalAppearances += q.frequencyCount;
      existing.questionCount += 1;
      topicMap.set(q.topicId, existing);
    }

    const topicHeatmap = Array.from(topicMap.values())
      .sort((a, b) => b.totalAppearances - a.totalAppearances)
      .map((item, idx) => ({
        ...item,
        highPriority: idx < 4 || item.totalAppearances >= 16,
      }));

    const rawTrackSubjects = await db
      .select()
      .from(subjects)
      .where(eq(subjects.trackId, track.id))
      .orderBy(asc(subjects.orderIndex));

    const canonicalNames =
      track.slug === "bcom"
        ? BCOM_FULL_SUBJECTS.map((s) => s.name)
        : track.slug === "bsc"
          ? BSC_FULL_SUBJECTS.map((s) => s.name)
          : track.slug === "cma"
            ? CMA_FULL_SUBJECTS.map((s) => s.name)
            : null;
    const canonicalSet = canonicalNames ? new Set(canonicalNames) : null;
    const matchedCanonical = canonicalSet
      ? rawTrackSubjects.filter((s) => canonicalSet.has(s.name))
      : [];
    const trackSubjects =
      canonicalNames && matchedCanonical.length > 0
        ? matchedCanonical.sort(
            (a, b) => canonicalNames.indexOf(a.name) - canonicalNames.indexOf(b.name)
          )
        : rawTrackSubjects;
    const allowedSubjectIds = new Set(trackSubjects.map((s) => s.id));

    const rawTrackTopics = await db
      .select({
        id: topics.id,
        subjectId: topics.subjectId,
        name: topics.name,
      })
      .from(topics)
      .innerJoin(subjects, eq(topics.subjectId, subjects.id))
      .where(eq(subjects.trackId, track.id))
      .orderBy(asc(topics.orderIndex));

    const trackTopics = rawTrackTopics.filter((t) => allowedSubjectIds.has(t.subjectId));

    return NextResponse.json({
      questions: resultRows.map((r) => {
        const perm = optionOrders[r.id];
        const hist = historyMap.get(r.id);
        return {
          id: r.id,
          text: r.text,
          options: perm ? perm.options : r.optionsJson,
          correctIndex: perm ? perm.correctIndex : r.correctIndex,
          explanation: r.explanation,
          difficulty: r.difficulty,
          questionType: r.questionType,
          yearTag: r.yearTag,
          frequencyCount: r.frequencyCount,
          sourceType: r.sourceType,
          topperTip: r.topperTip,
          sourceUrl: r.sourceUrl,
          sourceName: r.sourceName,
          asOfDate: r.asOfDate,
          effectiveDate: r.effectiveDate,
          isNewThisWeek: r.isNewThisWeek,
          reportCount: r.reportCount,
          updatedAt: r.updatedAt,
          subjectId: r.subjectId,
          subjectName: r.subjectName,
          topicId: r.topicId,
          topicName: r.topicName,
          stage: r.stage,
          paperCode: r.paperCode,
          chapter: r.chapter,
          tags: r.tagsJson,
          needsReview: r.needsReview,
          isBookmarked: bookmarkedIds.has(r.id),
          highPriority: r.frequencyCount >= 4,
          attemptState: hist ?? null,
        };
      }),
      topicHeatmap,
      subjects: trackSubjects,
      topics: trackTopics,
      progress,
      sessionSummary,
      cycleResetTriggered,
      historyMode,
      syllabus: trackSlug === "cma" ? CMA_SYLLABUS_2022 : [],
      page,
      hasMore:
        view === "no_repeat" || view === "revise_mistakes"
          ? filtered.length > resultRows.length
          : offset + resultRows.length < filtered.length,
    });
  } catch (err) {
    console.error("Questions GET error:", err);
    return NextResponse.json({ error: "Failed to load questions" }, { status: 500 });
  }
}
