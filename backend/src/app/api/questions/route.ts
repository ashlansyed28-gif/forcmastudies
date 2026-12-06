import { NextResponse } from "next/server";
import { and, asc, desc, eq, ilike, or } from "drizzle-orm";
import { db, questions, subjects, topics, tracks, bookmarks } from "@/db";
import { getCurrentUser } from "@/lib/auth/session";
import { resolveStrictCourse } from "@/lib/course-scope";

export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    const url = new URL(req.url);
    const strictCourse = await resolveStrictCourse(user, url.searchParams.get("track"));
    const trackSlug = strictCourse?.trackSlug || "bcom";
    const subjectId = url.searchParams.get("subjectId");
    const topicId = url.searchParams.get("topicId");
    const difficulty = url.searchParams.get("difficulty");
    const questionType = url.searchParams.get("type");
    const yearTag = url.searchParams.get("year");
    const qSearch = url.searchParams.get("q")?.trim();
    const view = url.searchParams.get("view") || "all"; // "all" | "repeated"
    const page = Math.max(1, Number(url.searchParams.get("page") || 1));
    const limit = 15;
    const offset = (page - 1) * limit;

    const [track] = await db
      .select()
      .from(tracks)
      .where(eq(tracks.slug, trackSlug))
      .limit(1);

    if (!track) {
      return NextResponse.json({ questions: [], subjects: [], topics: [], topicHeatmap: [] });
    }

    const conditions = [
      eq(questions.trackId, track.id),
      eq(questions.isActive, true),
      eq(questions.isOutdated, false),
    ];
    if (subjectId && subjectId !== "all") conditions.push(eq(questions.subjectId, Number(subjectId)));
    if (topicId && topicId !== "all") conditions.push(eq(questions.topicId, Number(topicId)));
    if (difficulty && difficulty !== "all") conditions.push(eq(questions.difficulty, difficulty));
    if (questionType && questionType !== "all") conditions.push(eq(questions.questionType, questionType));
    if (yearTag && yearTag !== "all") conditions.push(eq(questions.yearTag, yearTag));
    if (qSearch) {
      conditions.push(or(ilike(questions.text, `%${qSearch}%`), ilike(questions.explanation, `%${qSearch}%`))!);
    }

    if (view === "updated") {
      conditions.push(eq(questions.isNewThisWeek, true));
    }

    const orderBy =
      view === "repeated"
        ? [desc(questions.frequencyCount), desc(questions.id)]
        : view === "updated"
          ? [desc(questions.updatedAt), desc(questions.id)]
          : [asc(questions.id)];

    const rows = await db
      .select({
        id: questions.id,
        text: questions.text,
        options: questions.optionsJson,
        correctIndex: questions.correctIndex,
        explanation: questions.explanation,
        difficulty: questions.difficulty,
        yearTag: questions.yearTag,
        frequencyCount: questions.frequencyCount,
        sourceType: questions.sourceType,
        topperTip: questions.topperTip,
        sourceUrl: questions.sourceUrl,
        sourceName: questions.sourceName,
        asOfDate: questions.asOfDate,
        effectiveDate: questions.effectiveDate,
        isNewThisWeek: questions.isNewThisWeek,
        reportCount: questions.reportCount,
        updatedAt: questions.updatedAt,
        subjectId: questions.subjectId,
        subjectName: subjects.name,
        topicId: questions.topicId,
        topicName: topics.name,
      })
      .from(questions)
      .innerJoin(subjects, eq(questions.subjectId, subjects.id))
      .innerJoin(topics, eq(questions.topicId, topics.id))
      .where(and(...conditions))
      .orderBy(...orderBy)
      .limit(limit)
      .offset(offset);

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

    const trackSubjects = await db
      .select()
      .from(subjects)
      .where(eq(subjects.trackId, track.id))
      .orderBy(asc(subjects.orderIndex));

    const trackTopics = await db
      .select({
        id: topics.id,
        subjectId: topics.subjectId,
        name: topics.name,
      })
      .from(topics)
      .innerJoin(subjects, eq(topics.subjectId, subjects.id))
      .where(eq(subjects.trackId, track.id))
      .orderBy(asc(topics.orderIndex));

    return NextResponse.json({
      questions: rows.map((r) => ({
        ...r,
        isBookmarked: bookmarkedIds.has(r.id),
        highPriority: r.frequencyCount >= 4,
      })),
      topicHeatmap,
      subjects: trackSubjects,
      topics: trackTopics,
      page,
      hasMore: rows.length === limit,
    });
  } catch (err) {
    console.error("Questions GET error:", err);
    return NextResponse.json({ error: "Failed to load questions" }, { status: 500 });
  }
}
