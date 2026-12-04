import { and, desc, eq, gte, sql } from "drizzle-orm";
import {
  db,
  questions,
  subjects,
  topics,
  tracks,
  generatedQuestions,
  questionVersions,
  questionReports,
  reviewActions,
  contentJobs,
  contentSources,
  changeAlerts,
  attemptAnswers,
  testAttempts,
} from "@/db";
import { isWhitelistedSourceUrl } from "./sources";
import { generateOriginalQuestionFromSource, type TopperQuestionOutput } from "./generator";
import { verifyQuestionIndependently } from "./verifier";
import { findHighestSimilarity } from "./dedup";

const DAILY_SPEND_CAP_USD = Number(process.env.DAILY_AI_SPEND_CAP_USD || 2.0);

const HIGH_RISK_PATTERN =
  /\b(tax|gst|rate|section|act|limit|effective|date|amendment|circular|notification|budget|rbi|sebi|icmai|current affairs|assessment year)\b/i;

export function isHighRiskQuestion(item: TopperQuestionOutput): boolean {
  if (item.effective_date && item.effective_date.trim().length > 0) return true;
  const combined = `${item.subject} ${item.topic} ${item.question} ${item.explanation}`;
  return HIGH_RISK_PATTERN.test(combined);
}

export function canAutoPublish(
  item: TopperQuestionOutput,
  verifierPassed: boolean,
  isDuplicate: boolean
): { allowed: boolean; reason: string } {
  if (!verifierPassed) return { allowed: false, reason: "Failed verification pass" };
  if (isDuplicate) return { allowed: false, reason: "Duplicate detected" };
  if (!isWhitelistedSourceUrl(item.source_url)) {
    return { allowed: false, reason: "Source URL not whitelisted" };
  }
  if (item.confidence < 0.85 || item.explanation.toUpperCase().includes("NEEDS REVIEW")) {
    return { allowed: false, reason: "Confidence below auto-publish threshold or needs review" };
  }
  if (isHighRiskQuestion(item)) {
    return {
      allowed: false,
      reason: "Involves tax rates, law changes, dates, limits, or current affairs — requires human approval",
    };
  }
  return { allowed: true, reason: "Low-risk conceptual question passed both checks" };
}

export async function getTodayAiSpendUsd(): Promise<number> {
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);
  const [res] = await db
    .select({ total: sql<number>`coalesce(sum(${contentJobs.estimatedCostUsd}), 0)::float` })
    .from(contentJobs)
    .where(gte(contentJobs.startedAt, startOfDay));
  return res?.total ?? 0;
}

export async function publishGeneratedQuestionToBank(
  genId: number,
  adminUserId: number | null,
  autoPublished = false
) {
  const [gen] = await db
    .select()
    .from(generatedQuestions)
    .where(eq(generatedQuestions.id, genId))
    .limit(1);

  if (!gen) throw new Error("Generated question not found");

  const [track] = await db
    .select()
    .from(tracks)
    .where(eq(tracks.slug, gen.trackSlug))
    .limit(1);

  if (!track) throw new Error(`Track ${gen.trackSlug} not found`);

  const trackSubs = await db
    .select()
    .from(subjects)
    .where(eq(subjects.trackId, track.id));
  const sub =
    trackSubs.find((s) => s.name.toLowerCase().includes(gen.subjectName.toLowerCase())) ||
    trackSubs[0];

  const subTopics = sub
    ? await db.select().from(topics).where(eq(topics.subjectId, sub.id))
    : [];
  const topic =
    subTopics.find((t) => t.name.toLowerCase().includes(gen.topicName.toLowerCase())) ||
    subTopics[0];

  if (!sub || !topic) {
    throw new Error("Matching subject/topic not found for track");
  }

  let publishedId = gen.publishedQuestionId;
  if (!publishedId) {
    const [created] = await db
      .insert(questions)
      .values({
        trackId: track.id,
        subjectId: sub.id,
        topicId: topic.id,
        text: gen.questionText,
        optionsJson: gen.optionsJson,
        correctIndex: gen.correctIndex,
        explanation: gen.explanation,
        difficulty: gen.difficulty,
        yearTag: gen.asOfDate.slice(0, 4) || "2026",
        frequencyCount: gen.frequencyScore,
        sourceType: "live_engine",
        topperTip: gen.topperTip,
        commonMistake: gen.commonMistake,
        sourceUrl: gen.sourceUrl,
        sourceName: gen.sourceName,
        asOfDate: gen.asOfDate,
        effectiveDate: gen.effectiveDate || null,
        syllabusVersion: gen.syllabusVersion,
        isOutdated: false,
        isNewThisWeek: true,
        isActive: true,
      })
      .returning();
    publishedId = created.id;
  }

  await db
    .update(generatedQuestions)
    .set({
      status: "approved",
      autoPublished,
      publishedQuestionId: publishedId,
    })
    .where(eq(generatedQuestions.id, gen.id));

  await db.insert(questionVersions).values({
    generatedQuestionId: gen.id,
    questionId: publishedId,
    versionNumber: 1,
    snapshotJson: {
      question: gen.questionText,
      correctAnswer: gen.correctAnswer,
      asOfDate: gen.asOfDate,
      effectiveDate: gen.effectiveDate,
    },
    changeReason: autoPublished ? "Auto-published low-risk verified item" : "Admin approved",
  });

  await db.insert(reviewActions).values({
    generatedQuestionId: gen.id,
    questionId: publishedId,
    adminUserId,
    action: "approve",
    notes: autoPublished ? "Auto-published (low-risk)" : "Approved by admin",
  });

  return publishedId;
}

export async function runLiveGenerationPipeline({
  trackSlug,
  jobType,
  level,
  subject,
  topic,
  sourceFact,
  sourceUrl,
  sourceName,
  asOfDate,
  effectiveDate,
}: {
  trackSlug: "bcom" | "bsc" | "cma";
  jobType: "weekly_refresh" | "event_alert" | "daily_concept";
  level: string;
  subject: string;
  topic: string;
  sourceFact: string;
  sourceUrl: string;
  sourceName: string;
  asOfDate: string;
  effectiveDate?: string;
}) {
  const spendSoFar = await getTodayAiSpendUsd();
  if (spendSoFar >= DAILY_SPEND_CAP_USD) {
    const [failedJob] = await db
      .insert(contentJobs)
      .values({
        jobType,
        trackSlug,
        status: "failed",
        errorMessage: `Daily AI spend cap ($${DAILY_SPEND_CAP_USD}) reached ($${spendSoFar.toFixed(2)}).`,
        finishedAt: new Date(),
      })
      .returning();
    return { job: failedJob, generated: null, status: "spend_cap_reached" };
  }

  if (!isWhitelistedSourceUrl(sourceUrl)) {
    const [failedJob] = await db
      .insert(contentJobs)
      .values({
        jobType,
        trackSlug,
        status: "failed",
        errorMessage: `Rejected non-whitelisted source URL: ${sourceUrl}`,
        finishedAt: new Date(),
      })
      .returning();
    return { job: failedJob, generated: null, status: "source_rejected" };
  }

  const [job] = await db
    .insert(contentJobs)
    .values({ jobType, trackSlug, status: "running" })
    .returning();

  try {
    const genRes = await generateOriginalQuestionFromSource({
      trackSlug,
      level,
      subject,
      topic,
      sourceFact,
      sourceUrl,
      asOfDate,
      effectiveDate,
    });

    const item = genRes.item;
    const verification = await verifyQuestionIndependently(item);

    // Deduplicate against active questions & generated_questions
    const existingQs = await db.select({ text: questions.text }).from(questions);
    const existingGen = await db
      .select({ text: generatedQuestions.questionText })
      .from(generatedQuestions);

    const dedup = findHighestSimilarity(item.question, [
      ...existingQs.map((q) => q.text),
      ...existingGen.map((g) => g.text),
    ]);

    const correctIndex = Math.max(
      0,
      item.options.findIndex(
        (o) => o.trim().toLowerCase() === item.correct_answer.trim().toLowerCase()
      )
    );

    const autoCheck = canAutoPublish(item, verification.passed, dedup.isDuplicate);
    const initialStatus = dedup.isDuplicate ? "rejected" : "pending";

    const [savedGen] = await db
      .insert(generatedQuestions)
      .values({
        trackSlug,
        level: item.level,
        subjectName: item.subject,
        topicName: item.topic,
        subtopic: item.subtopic,
        questionType: item.question_type,
        questionText: item.question,
        optionsJson: item.options,
        correctAnswer: item.correct_answer,
        correctIndex,
        workedSolution: item.worked_solution,
        explanation: item.explanation,
        topperTip: item.topper_tip,
        commonMistake: item.common_mistake,
        difficulty: item.difficulty,
        estimatedTimeSeconds: item.estimated_time_seconds,
        examRelevance: item.exam_relevance,
        sourceUrl: item.source_url,
        sourceName,
        asOfDate: item.as_of_date,
        effectiveDate: item.effective_date || null,
        confidence: item.confidence,
        verifierPassed: verification.passed,
        verifierAnswer: verification.verifierAnswer,
        verifierNotes: verification.reasons.join("; ") || "Passed independent verification",
        numericalVerified: verification.numericalVerified,
        similarityScore: dedup.maxSimilarity,
        status: initialStatus,
        autoPublished: false,
      })
      .returning();

    let approved = 0;
    let rejected = dedup.isDuplicate ? 1 : 0;

    if (autoCheck.allowed && !dedup.isDuplicate) {
      await publishGeneratedQuestionToBank(savedGen.id, null, true);
      approved = 1;
    }

    const totalCost = genRes.estimatedCostUsd + verification.estimatedCostUsd;
    const [doneJob] = await db
      .update(contentJobs)
      .set({
        status: "completed",
        itemsGenerated: 1,
        itemsApproved: approved,
        itemsRejected: rejected,
        estimatedCostUsd: totalCost,
        finishedAt: new Date(),
      })
      .where(eq(contentJobs.id, job.id))
      .returning();

    return {
      job: doneJob,
      generated: savedGen,
      autoPublished: autoCheck.allowed && !dedup.isDuplicate,
      holdReason: autoCheck.reason,
      dedup,
      verification,
    };
  } catch (err) {
    await db
      .update(contentJobs)
      .set({
        status: "failed",
        errorMessage: err instanceof Error ? err.message : "Pipeline failed",
        finishedAt: new Date(),
      })
      .where(eq(contentJobs.id, job.id));
    throw err;
  }
}

export async function markQuestionsOutdatedByKeyword({
  trackSlug,
  keyword,
  reason,
  adminUserId,
}: {
  trackSlug: "bcom" | "bsc" | "cma";
  keyword: string;
  reason: string;
  adminUserId: number | null;
}): Promise<number> {
  const [track] = await db
    .select()
    .from(tracks)
    .where(eq(tracks.slug, trackSlug))
    .limit(1);
  if (!track) return 0;

  const trackQs = await db
    .select()
    .from(questions)
    .where(and(eq(questions.trackId, track.id), eq(questions.isOutdated, false)));

  const kw = keyword.toLowerCase().trim();
  const matching = trackQs.filter((q) => q.text.toLowerCase().includes(kw));

  for (const q of matching) {
    await db
      .update(questions)
      .set({ isOutdated: true, isActive: false, updatedAt: new Date() })
      .where(eq(questions.id, q.id));

    await db.insert(questionVersions).values({
      questionId: q.id,
      versionNumber: 1,
      snapshotJson: { text: q.text, options: q.optionsJson, asOfDate: q.asOfDate },
      changeReason: `Archived as Outdated: ${reason}`,
    });

    await db.insert(reviewActions).values({
      questionId: q.id,
      adminUserId,
      action: "mark_outdated",
      notes: reason,
    });
  }

  // Also mark matching generated_questions outdated
  const genMatches = await db
    .select()
    .from(generatedQuestions)
    .where(eq(generatedQuestions.trackSlug, trackSlug));

  for (const g of genMatches) {
    if (g.questionText.toLowerCase().includes(kw) && g.status !== "outdated") {
      await db
        .update(generatedQuestions)
        .set({ status: "outdated" })
        .where(eq(generatedQuestions.id, g.id));
    }
  }

  return matching.length;
}

export async function handleStudentQuestionReport({
  questionId,
  userId,
  reason,
  details,
}: {
  questionId: number;
  userId: number;
  reason: string;
  details?: string;
}): Promise<{ reportCount: number; hiddenForReview: boolean; disputeRate: number }> {
  const [q] = await db
    .select()
    .from(questions)
    .where(eq(questions.id, questionId))
    .limit(1);

  if (!q) throw new Error("Question not found");

  await db.insert(questionReports).values({
    questionId,
    userId,
    reason,
    details: details || "",
  });

  const nextReportCount = q.reportCount + 1;
  const attempts = Math.max(1, q.attemptCount);
  const disputeRate = Math.round((nextReportCount / attempts) * 1000) / 1000;
  const hiddenForReview = nextReportCount >= 3;

  await db
    .update(questions)
    .set({
      reportCount: nextReportCount,
      disputeRate,
      isActive: hiddenForReview ? false : q.isActive,
      updatedAt: new Date(),
    })
    .where(eq(questions.id, questionId));

  if (hiddenForReview) {
    // Move linked generated question back to pending or create a review entry
    await db
      .update(generatedQuestions)
      .set({ status: "pending", reportCount: nextReportCount, disputeRate })
      .where(eq(generatedQuestions.publishedQuestionId, questionId));

    await db.insert(reviewActions).values({
      questionId,
      action: "auto_hide_reports",
      notes: `Auto-hidden after ${nextReportCount} student reports (reason: ${reason})`,
    });
  }

  return { reportCount: nextReportCount, hiddenForReview, disputeRate };
}

/**
 * Adaptive difficulty calculation:
 * - Raises difficulty after 3 consecutive correct answers
 * - Lowers difficulty after 2 consecutive wrong answers
 */
export function computeAdaptiveTargetDifficulty(
  recentCorrectFlags: boolean[]
): "easy" | "medium" | "hard" {
  if (recentCorrectFlags.length >= 3 && recentCorrectFlags.slice(0, 3).every(Boolean)) {
    return "hard";
  }
  if (recentCorrectFlags.length >= 2 && recentCorrectFlags.slice(0, 2).every((v) => !v)) {
    return "easy";
  }
  return "medium";
}

export async function getUserAdaptiveTargetDifficulty(userId: number) {
  const recent = await db
    .select({ isCorrect: attemptAnswers.isCorrect })
    .from(attemptAnswers)
    .innerJoin(testAttempts, eq(attemptAnswers.attemptId, testAttempts.id))
    .where(eq(testAttempts.userId, userId))
    .orderBy(desc(attemptAnswers.answeredAt))
    .limit(5);

  const flags = recent
    .filter((r) => r.isCorrect !== null)
    .map((r) => Boolean(r.isCorrect));

  return computeAdaptiveTargetDifficulty(flags);
}

export async function seedLiveEngineDefaults() {
  const existingSources = await db
    .select({ id: contentSources.id })
    .from(contentSources)
    .limit(1);

  if (existingSources.length === 0) {
    await db.insert(contentSources).values([
      {
        name: "ICMAI Official Syllabus & Announcements",
        domain: "icmai.in",
        url: "https://icmai.in/students/Syllabus.php",
        trackSlug: "cma",
        category: "official",
        isWhitelisted: true,
      },
      {
        name: "CBIC GST Notifications & Circulars",
        domain: "cbic.gov.in",
        url: "https://cbic-gst.gov.in/",
        trackSlug: "bcom",
        category: "official",
        isWhitelisted: true,
      },
      {
        name: "Income Tax Department India",
        domain: "incometax.gov.in",
        url: "https://www.incometax.gov.in/iec/foportal/",
        trackSlug: "cma",
        category: "official",
        isWhitelisted: true,
      },
      {
        name: "UGC & Ministry of Education BSc Curriculum",
        domain: "ugc.gov.in",
        url: "https://www.ugc.gov.in/",
        trackSlug: "bsc",
        category: "official",
        isWhitelisted: true,
      },
      {
        name: "Press Information Bureau (PIB) Finance & Education",
        domain: "pib.gov.in",
        url: "https://pib.gov.in/",
        trackSlug: "all",
        category: "news",
        isWhitelisted: true,
      },
    ]);
  }

  const existingAlerts = await db
    .select({ id: changeAlerts.id })
    .from(changeAlerts)
    .limit(1);

  if (existingAlerts.length === 0) {
    const today = new Date().toISOString().slice(0, 10);
    await db.insert(changeAlerts).values([
      {
        trackSlug: "bcom",
        alertType: "daily_concept",
        title: "Today's Concept: GSTR-2B vs Purchase Register Match",
        summary:
          "Input Tax Credit can only be claimed for supplier invoices appearing in auto-drafted Form GSTR-2B u/s 16(2)(aa).",
        sourceUrl: "https://cbic-gst.gov.in/",
        sourceName: "CBIC GST Portal",
        asOfDate: today,
        effectiveDate: today,
        status: "published",
      },
      {
        trackSlug: "bsc",
        alertType: "daily_concept",
        title: "Today's Concept: Kelvin Scale Trap in Carnot Numericals",
        summary:
          "Always convert °C to Kelvin (T + 273.15) before applying eta = 1 - T_sink / T_source in BSc Thermodynamics.",
        sourceUrl: "https://www.ugc.gov.in/",
        sourceName: "UGC Physics Core Guidelines",
        asOfDate: today,
        status: "published",
      },
      {
        trackSlug: "cma",
        alertType: "exam_alert",
        title: "ICMAI Syllabus 2022 & Cost Audit (CRA-4) Reminder",
        summary:
          "Ensure Form CRA-4 is filed within 30 days of receiving CRA-3 from the Cost Auditor under Sec 148.",
        sourceUrl: "https://icmai.in/students/Syllabus.php",
        sourceName: "ICMAI Official",
        asOfDate: today,
        effectiveDate: today,
        status: "published",
      },
      {
        trackSlug: "cma",
        alertType: "daily_concept",
        title: "Today's Concept: Key Factor Ranking in Marginal Costing",
        summary:
          "When machine hours are scarce, rank products by Contribution per Machine Hour—never by selling price.",
        sourceUrl: "https://icmai.in/students/Syllabus.php",
        sourceName: "ICMAI Cost Accounting",
        asOfDate: today,
        status: "published",
      },
    ]);
  }

  // Seed 1 pending high-risk item in generated_questions so Admin Review Queue is immediately populated
  const existingGen = await db
    .select({ id: generatedQuestions.id })
    .from(generatedQuestions)
    .limit(1);

  if (existingGen.length === 0) {
    const today = new Date().toISOString().slice(0, 10);
    await db.insert(generatedQuestions).values({
      trackSlug: "cma",
      level: "Intermediate",
      subjectName: "Direct & Indirect Taxation (ICMAI)",
      topicName: "GST Time & Value of Supply",
      subtopic: "Invoice Matching (GSTR-2B)",
      questionType: "mcq",
      questionText:
        "Under Rule 36(4) & Section 16(2)(aa) of the CGST Act, what percentage of unmatched provisional ITC outside Form GSTR-2B is currently permitted?",
      optionsJson: ["20%", "10%", "5%", "0% (No provisional ITC outside GSTR-2B)"],
      correctAnswer: "0% (No provisional ITC outside GSTR-2B)",
      correctIndex: 3,
      workedSolution: "Sec 16(2)(aa) restricts ITC 100% to invoices communicated in Form GSTR-2B.",
      explanation:
        "Following notification of Section 16(2)(aa), provisional 5%/10%/20% tolerances were discontinued; only invoices reflected in Form GSTR-2B qualify.",
      topperTip: "Mention Section 16(2)(aa) in CMA descriptive answers for full marks!",
      commonMistake: "Using outdated 5% or 10% provisional ITC limits from older textbooks.",
      difficulty: "medium",
      estimatedTimeSeconds: 50,
      examRelevance: "high, frequently updated GST compliance rule",
      sourceUrl: "https://cbic-gst.gov.in/",
      sourceName: "CBIC Notification",
      asOfDate: today,
      effectiveDate: "2022-01-01",
      confidence: 0.92,
      verifierPassed: true,
      verifierAnswer: "0% (No provisional ITC outside GSTR-2B)",
      verifierNotes: "Passed verification; held in pending queue because it involves a GST rule/limit.",
      numericalVerified: true,
      similarityScore: 0.12,
      status: "pending",
      autoPublished: false,
    });
  }
}
