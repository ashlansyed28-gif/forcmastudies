import { and, eq, inArray, isNull, like, or } from "drizzle-orm";
import { db, lessons, questions, subjects, topics, tracks } from "../index";
import { CMA_SYLLABUS_2022 } from "@/lib/cma-syllabus-2022";
import { normalizeQuestionFingerprint } from "@/lib/no-repeat-engine";
import { ensureNoRepeatSchema } from "@/lib/question-history";
import { PAPER_1_QUESTIONS } from "./paper-01";
import { PAPER_2_QUESTIONS } from "./paper-02";
import { PAPER_3_QUESTIONS } from "./paper-03";
import { PAPER_4_QUESTIONS } from "./paper-04";
import { PAPER_05_QUESTIONS } from "./paper-05";
import { PAPER_06_QUESTIONS } from "./paper-06";
import { PAPER_07_QUESTIONS } from "./paper-07";
import { PAPER_08_QUESTIONS } from "./paper-08";
import { PAPER_09_QUESTIONS } from "./paper-09";
import { PAPER_10_QUESTIONS } from "./paper-10";
import { PAPER_11_QUESTIONS } from "./paper-11";
import { PAPER_12_QUESTIONS } from "./paper-12";
import { PAPER_13_QUESTIONS } from "./paper-13";
import { PAPER_14_QUESTIONS } from "./paper-14";
import { PAPER_15_QUESTIONS } from "./paper-15";
import { PAPER_16_QUESTIONS } from "./paper-16";
import { PAPER_17_QUESTIONS } from "./paper-17";
import { PAPER_18_QUESTIONS } from "./paper-18";
import { PAPER_19_QUESTIONS } from "./paper-19";
import { PAPER_20A_QUESTIONS } from "./paper-20a";
import { PAPER_20B_QUESTIONS } from "./paper-20b";
import { PAPER_20C_QUESTIONS } from "./paper-20c";
import type { StructuredCmaQuestion } from "./types";

export const ALL_STRUCTURED_CMA_QUESTIONS: StructuredCmaQuestion[] = [
  ...PAPER_1_QUESTIONS,
  ...PAPER_2_QUESTIONS,
  ...PAPER_3_QUESTIONS,
  ...PAPER_4_QUESTIONS,
  ...PAPER_05_QUESTIONS,
  ...PAPER_06_QUESTIONS,
  ...PAPER_07_QUESTIONS,
  ...PAPER_08_QUESTIONS,
  ...PAPER_09_QUESTIONS,
  ...PAPER_10_QUESTIONS,
  ...PAPER_11_QUESTIONS,
  ...PAPER_12_QUESTIONS,
  ...PAPER_13_QUESTIONS,
  ...PAPER_14_QUESTIONS,
  ...PAPER_15_QUESTIONS,
  ...PAPER_16_QUESTIONS,
  ...PAPER_17_QUESTIONS,
  ...PAPER_18_QUESTIONS,
  ...PAPER_19_QUESTIONS,
  ...PAPER_20A_QUESTIONS,
  ...PAPER_20B_QUESTIONS,
  ...PAPER_20C_QUESTIONS,
];

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

/**
 * Idempotently ensures every CMA Syllabus 2022 Paper subject and chapter topic exists,
 * and inserts expanded structured questions while avoiding exact/near duplicates.
 */
export async function seedCma2022Papers(
  bank: StructuredCmaQuestion[] = ALL_STRUCTURED_CMA_QUESTIONS
) {
  await ensureNoRepeatSchema();

  let [track] = await db.select().from(tracks).where(eq(tracks.slug, "cma")).limit(1);
  if (!track) {
    [track] = await db
      .insert(tracks)
      .values({
        slug: "cma",
        name: "CMA (ICMAI)",
        accentColor: "#7c3aed",
        description: "ICMAI Syllabus 2022 (Foundation, Intermediate & Final).",
      })
      .returning();
  }

  // Ensure all Syllabus 2022 papers exist as subjects and chapters exist as topics
  const subjectByPaperCode = new Map<string, number>();
  const topicByKey = new Map<string, number>();

  for (let pIdx = 0; pIdx < CMA_SYLLABUS_2022.length; pIdx++) {
    const paper = CMA_SYLLABUS_2022[pIdx];
    const subSlug = `cma-${slugify(paper.paperCode + "-" + paper.subjectName)}`.slice(0, 80);

    let [sub] = await db
      .select()
      .from(subjects)
      .where(and(eq(subjects.trackId, track.id), eq(subjects.name, paper.subjectName)))
      .limit(1);

    if (!sub) {
      [sub] = await db
        .insert(subjects)
        .values({
          trackId: track.id,
          semester: paper.semesterSlot,
          name: paper.subjectName,
          slug: subSlug,
          description: `ICMAI Syllabus 2022 — ${paper.group}: ${paper.name} (${paper.totalMarks} marks)`,
          syllabusSummary: paper.chapters
            .map((c) => `${c.name} (${c.weightagePct}%)`)
            .join(" • "),
          refreshCadence: "monthly",
          orderIndex: pIdx,
        })
        .onConflictDoNothing()
        .returning();

      if (!sub) {
        [sub] = await db
          .select()
          .from(subjects)
          .where(and(eq(subjects.trackId, track.id), eq(subjects.slug, subSlug)))
          .limit(1);
      }
    }

    if (!sub) continue;
    subjectByPaperCode.set(paper.paperCode, sub.id);

    for (let cIdx = 0; cIdx < paper.chapters.length; cIdx++) {
      const ch = paper.chapters[cIdx];
      let [top] = await db
        .select()
        .from(topics)
        .where(and(eq(topics.subjectId, sub.id), eq(topics.name, ch.name)))
        .limit(1);

      if (!top) {
        const tSlug = `${paper.paperCode.toLowerCase()}-${slugify(ch.slug)}`.slice(0, 80);
        [top] = await db
          .insert(topics)
          .values({
            subjectId: sub.id,
            name: ch.name,
            slug: tSlug,
            isImportant: ch.weightagePct >= 25,
            importanceScore: ch.weightagePct >= 40 ? 10 : ch.weightagePct >= 20 ? 9 : 8,
            frequencyScore: ch.weightagePct >= 30 ? 9 : 8,
            sourceUrlsJson: ["https://icmai.in/students/Syllabus.php"],
            orderIndex: cIdx,
          })
          .onConflictDoNothing()
          .returning();

        if (!top) {
          [top] = await db
            .select()
            .from(topics)
            .where(and(eq(topics.subjectId, sub.id), eq(topics.slug, tSlug)))
            .limit(1);
        }
      }

      if (top) {
        topicByKey.set(`${paper.paperCode}::${ch.name}`, top.id);
      }
    }

    // Consolidate/remove any legacy placeholder topics (<50 Qs) attached to this Syllabus 2022 subject
    const canonicalTopicIds = paper.chapters
      .map((ch) => topicByKey.get(`${paper.paperCode}::${ch.name}`))
      .filter((id): id is number => typeof id === "number");
    const primaryTopicId = canonicalTopicIds[0];
    const primaryChapterName = paper.chapters[0]?.name ?? paper.name;

    if (canonicalTopicIds.length > 0 && primaryTopicId) {
      const subjectTopics = await db
        .select({ id: topics.id })
        .from(topics)
        .where(eq(topics.subjectId, sub.id));
      const canonicalSet = new Set(canonicalTopicIds);
      const shadowTopicIds = subjectTopics
        .map((t) => t.id)
        .filter((id) => !canonicalSet.has(id));

      if (shadowTopicIds.length > 0) {
        // Remove trivial seed-all-subjects boilerplate starter questions on shadow topics
        await db
          .delete(questions)
          .where(
            and(
              inArray(questions.topicId, shadowTopicIds),
              isNull(questions.paperCode),
              or(
                like(questions.text, "Which best describes%"),
                like(questions.text, "In %which principle is central%"),
                like(questions.text, "Why is % tested frequently%")
              )
            )
          );

        // Migrate any remaining non-placeholder questions or lessons to the primary canonical chapter
        await db
          .update(lessons)
          .set({ topicId: primaryTopicId })
          .where(inArray(lessons.topicId, shadowTopicIds));

        await db
          .update(questions)
          .set({
            topicId: primaryTopicId,
            stage: paper.stage,
            paperCode: paper.paperCode,
            chapter: primaryChapterName,
          })
          .where(inArray(questions.topicId, shadowTopicIds));

        // Delete now-empty legacy shadow topics so no 0-1 Q topic appears in UI filters
        await db.delete(topics).where(inArray(topics.id, shadowTopicIds));
      }
    }
  }

  // Deduplicate against existing CMA questions in DB
  const existingRows = await db
    .select({ id: questions.id, text: questions.text })
    .from(questions)
    .where(eq(questions.trackId, track.id));

  const seenFingerprints = new Set(
    existingRows.map((r) => normalizeQuestionFingerprint(r.text))
  );

  let insertedCount = 0;
  let skippedDuplicates = 0;
  const today = new Date().toISOString().slice(0, 10);
  const rowsToInsert: Array<typeof questions.$inferInsert> = [];

  for (const q of bank) {
    const fp = normalizeQuestionFingerprint(q.question);
    if (!fp || seenFingerprints.has(fp)) {
      skippedDuplicates += 1;
      continue;
    }

    const subjectId = subjectByPaperCode.get(q.paper);
    if (!subjectId) continue;

    let topicId = topicByKey.get(`${q.paper}::${q.chapter}`);
    if (!topicId) {
      const [fallbackTopic] = await db
        .select({ id: topics.id })
        .from(topics)
        .where(eq(topics.subjectId, subjectId))
        .limit(1);
      topicId = fallbackTopic?.id;
    }
    if (!topicId) continue;

    rowsToInsert.push({
      trackId: track.id,
      subjectId,
      topicId,
      text: q.question,
      questionType: q.type,
      optionsJson: q.options,
      correctIndex: q.correctAnswer,
      explanation: q.explanation,
      difficulty: q.difficulty,
      yearTag: "2022",
      frequencyCount: q.difficulty === "medium" ? 5 : 4,
      sourceType: "original",
      verified: !q.needsReview,
      topperTip: q.tags.join(" • "),
      sourceUrl: "https://icmai.in/students/Syllabus.php",
      sourceName: "ICMAI Syllabus 2022",
      asOfDate: today,
      syllabusVersion: "Syllabus 2022",
      stage: q.stage,
      paperCode: q.paper,
      chapter: q.chapter,
      tagsJson: q.tags,
      needsReview: q.needsReview,
    });

    seenFingerprints.add(fp);
  }

  // Batch insert in chunks of 250 so remote Postgres/Supabase seeding finishes in ~1-2 seconds
  const BATCH_SIZE = 250;
  for (let i = 0; i < rowsToInsert.length; i += BATCH_SIZE) {
    const batch = rowsToInsert.slice(i, i + BATCH_SIZE);
    await db.insert(questions).values(batch);
    insertedCount += batch.length;
  }

  return {
    insertedCount,
    skippedDuplicates,
    totalPrepared: bank.length,
  };
}
