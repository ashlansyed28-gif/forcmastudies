import { and, eq, inArray } from "drizzle-orm";
import { db, questions, subjects, topics, tracks } from "@/db";
import { findCmaPaperByCodeOrSubject } from "./cma-syllabus-2022";

export interface PoolFilterParams {
  trackSlug: string;
  stage?: string | null;
  paperCode?: string | null;
  chapter?: string | null;
  subjectId?: number | null;
  topicId?: number | null;
  difficulty?: string | null;
  questionType?: string | null;
}

export async function queryFilteredQuestionPool(filters: PoolFilterParams) {
  const [track] = await db
    .select()
    .from(tracks)
    .where(eq(tracks.slug, filters.trackSlug))
    .limit(1);

  if (!track) {
    return { track: null, rows: [] };
  }

  const conditions = [
    eq(questions.trackId, track.id),
    eq(questions.isActive, true),
    eq(questions.isOutdated, false),
  ];

  const hasSpecificPaper = Boolean(filters.paperCode && filters.paperCode !== "all");
  const hasSpecificChapter = Boolean(filters.chapter && filters.chapter !== "all");

  // Avoid conflicting double-filters when an explicit paperCode/chapter filter is active
  if (!hasSpecificPaper && filters.subjectId && Number.isFinite(filters.subjectId)) {
    conditions.push(eq(questions.subjectId, filters.subjectId));
  }
  if (!hasSpecificChapter && filters.topicId && Number.isFinite(filters.topicId)) {
    conditions.push(eq(questions.topicId, filters.topicId));
  }
  if (filters.difficulty && filters.difficulty !== "all") {
    conditions.push(eq(questions.difficulty, filters.difficulty));
  }
  if (filters.questionType && filters.questionType !== "all") {
    conditions.push(eq(questions.questionType, filters.questionType));
  }

  // Stage / Paper / Chapter support: filter directly via new columns OR fallback via subject/topic match
  const rawRows = await db
    .select({
      id: questions.id,
      trackId: questions.trackId,
      subjectId: questions.subjectId,
      topicId: questions.topicId,
      text: questions.text,
      questionType: questions.questionType,
      optionsJson: questions.optionsJson,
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
      stage: questions.stage,
      paperCode: questions.paperCode,
      chapter: questions.chapter,
      tagsJson: questions.tagsJson,
      needsReview: questions.needsReview,
      subjectName: subjects.name,
      subjectSemester: subjects.semester,
      topicName: topics.name,
      topicSlug: topics.slug,
    })
    .from(questions)
    .innerJoin(subjects, eq(questions.subjectId, subjects.id))
    .innerJoin(topics, eq(questions.topicId, topics.id))
    .where(and(...conditions));

  const stageFilter = filters.stage && filters.stage !== "all" ? filters.stage.toLowerCase() : null;
  const paperFilter = filters.paperCode && filters.paperCode !== "all" ? filters.paperCode.toUpperCase() : null;
  const chapterFilter = filters.chapter && filters.chapter !== "all" ? filters.chapter.toLowerCase().trim() : null;

  const filtered = rawRows.filter((row) => {
    const inferredPaper = findCmaPaperByCodeOrSubject(row.paperCode, row.subjectName);
    const effectiveStage = (row.stage || inferredPaper?.stage || "").toLowerCase();
    const effectivePaperCode = (row.paperCode || inferredPaper?.paperCode || "").toUpperCase();
    const effectiveChapter = (row.chapter || row.topicName || "").toLowerCase();

    if (stageFilter && effectiveStage !== stageFilter) return false;
    if (paperFilter && effectivePaperCode !== paperFilter) return false;
    if (chapterFilter) {
      const tagHit = Array.isArray(row.tagsJson)
        ? row.tagsJson.some((t) => t.toLowerCase().includes(chapterFilter))
        : false;
      if (
        !effectiveChapter.includes(chapterFilter) &&
        !row.topicSlug.toLowerCase().includes(chapterFilter) &&
        !tagHit
      ) {
        return false;
      }
    }
    return true;
  });

  return { track, rows: filtered, inArray };
}
