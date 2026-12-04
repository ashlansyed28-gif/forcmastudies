import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import {
  db,
  contentSources,
  changeAlerts,
  generatedQuestions,
  contentJobs,
  reviewActions,
  questions,
  topics,
} from "@/db";
import { AuthError, requireAdmin } from "@/lib/auth/session";
import {
  getTodayAiSpendUsd,
  markQuestionsOutdatedByKeyword,
  publishGeneratedQuestionToBank,
  runLiveGenerationPipeline,
} from "@/lib/live-engine/pipeline";
import { fetchWhitelistedSourceExcerpt, isWhitelistedSourceUrl } from "@/lib/live-engine/sources";
import { verifyQuestionIndependently } from "@/lib/live-engine/verifier";

const DAILY_SPEND_CAP_USD = Number(process.env.DAILY_AI_SPEND_CAP_USD || 2.0);

export async function GET() {
  try {
    await requireAdmin();

    const [
      reviewQueue,
      sources,
      alerts,
      jobs,
      actions,
      reportedQuestions,
      allTopics,
      todaySpendUsd,
    ] = await Promise.all([
      db.select().from(generatedQuestions).orderBy(desc(generatedQuestions.id)).limit(50),
      db.select().from(contentSources).orderBy(desc(contentSources.id)),
      db.select().from(changeAlerts).orderBy(desc(changeAlerts.createdAt)).limit(20),
      db.select().from(contentJobs).orderBy(desc(contentJobs.startedAt)).limit(25),
      db.select().from(reviewActions).orderBy(desc(reviewActions.createdAt)).limit(30),
      db
        .select()
        .from(questions)
        .orderBy(desc(questions.reportCount))
        .limit(15),
      db.select().from(topics),
      getTodayAiSpendUsd(),
    ]);

    return NextResponse.json({
      reviewQueue,
      sources,
      alerts,
      jobs,
      actions,
      reportedQuestions: reportedQuestions.filter((q) => q.reportCount > 0 || q.isOutdated),
      topics: allTopics,
      costStats: {
        todaySpendUsd: Math.round(todaySpendUsd * 1000) / 1000,
        dailyCapUsd: DAILY_SPEND_CAP_USD,
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load live engine admin" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const admin = await requireAdmin();
    const body = await req.json();
    const action = body.action as string;

    if (action === "run_job") {
      const trackSlug = (body.trackSlug || "cma") as "bcom" | "bsc" | "cma";
      const jobType = (body.jobType || "weekly_refresh") as
        | "weekly_refresh"
        | "event_alert"
        | "daily_concept";
      const sourceUrl = String(body.sourceUrl || "https://icmai.in/students/Syllabus.php");
      const sourceName = String(body.sourceName || "ICMAI Official");
      const asOfDate = String(body.asOfDate || new Date().toISOString().slice(0, 10));
      const effectiveDate = body.effectiveDate ? String(body.effectiveDate) : undefined;
      let sourceFact = String(body.sourceFact || "");

      if (!sourceFact && body.fetchLive) {
        const fetched = await fetchWhitelistedSourceExcerpt(sourceUrl);
        if (!fetched.ok) {
          return NextResponse.json(
            { error: `Source unreachable or blocked: ${fetched.error}` },
            { status: 400 }
          );
        }
        sourceFact = fetched.excerpt;
      }

      if (!sourceFact) {
        sourceFact =
          "Official syllabus update: verified rules and numerical standards for undergraduate & ICMAI preparation.";
      }

      const result = await runLiveGenerationPipeline({
        trackSlug,
        jobType,
        level: String(body.level || (trackSlug === "cma" ? "Intermediate" : "Semester 1")),
        subject: String(
          body.subject ||
            (trackSlug === "cma"
              ? "Cost & Management Accounting"
              : trackSlug === "bsc"
              ? "Physics: Mechanics & Waves"
              : "Business Law & GST Basics")
        ),
        topic: String(
          body.topic ||
            (trackSlug === "cma"
              ? "Material Control & EOQ"
              : trackSlug === "bsc"
              ? "Laws of Thermodynamics"
              : "GST Supply & CGST/SGST/IGST")
        ),
        sourceFact,
        sourceUrl,
        sourceName,
        asOfDate,
        effectiveDate,
      });

      if (jobType === "event_alert" || jobType === "daily_concept") {
        await db.insert(changeAlerts).values({
          trackSlug,
          alertType: jobType === "daily_concept" ? "daily_concept" : "rule_change",
          title: String(body.alertTitle || `${trackSlug.toUpperCase()} Official Update (${asOfDate})`),
          summary: sourceFact.slice(0, 220),
          sourceUrl,
          sourceName,
          asOfDate,
          effectiveDate: effectiveDate || null,
          status: "published",
        });
      }

      return NextResponse.json(result);
    }

    if (action === "approve") {
      const genId = Number(body.generatedQuestionId);
      const publishedId = await publishGeneratedQuestionToBank(genId, admin.id, false);
      return NextResponse.json({ ok: true, publishedId });
    }

    if (action === "edit_approve") {
      const genId = Number(body.generatedQuestionId);
      const [existing] = await db
        .select()
        .from(generatedQuestions)
        .where(eq(generatedQuestions.id, genId))
        .limit(1);
      if (!existing) {
        return NextResponse.json({ error: "Item not found" }, { status: 404 });
      }

      const nextText = String(body.questionText || existing.questionText);
      const nextExplanation = String(body.explanation || existing.explanation);
      const nextEffective = body.effectiveDate ?? existing.effectiveDate;

      await db
        .update(generatedQuestions)
        .set({
          questionText: nextText,
          explanation: nextExplanation,
          effectiveDate: nextEffective,
        })
        .where(eq(generatedQuestions.id, genId));

      await db.insert(reviewActions).values({
        generatedQuestionId: genId,
        adminUserId: admin.id,
        action: "edit",
        notes: "Edited before approval",
        diffJson: {
          before: { questionText: existing.questionText, effectiveDate: existing.effectiveDate },
          after: { questionText: nextText, effectiveDate: nextEffective },
        },
      });

      const publishedId = await publishGeneratedQuestionToBank(genId, admin.id, false);
      return NextResponse.json({ ok: true, publishedId });
    }

    if (action === "reject") {
      const genId = Number(body.generatedQuestionId);
      await db
        .update(generatedQuestions)
        .set({ status: "rejected" })
        .where(eq(generatedQuestions.id, genId));

      await db.insert(reviewActions).values({
        generatedQuestionId: genId,
        adminUserId: admin.id,
        action: "reject",
        notes: String(body.notes || "Rejected by admin"),
      });
      return NextResponse.json({ ok: true });
    }

    if (action === "mark_outdated") {
      const archivedCount = await markQuestionsOutdatedByKeyword({
        trackSlug: (body.trackSlug || "cma") as "bcom" | "bsc" | "cma",
        keyword: String(body.keyword || ""),
        reason: String(body.reason || "Rule updated by official notification"),
        adminUserId: admin.id,
      });
      return NextResponse.json({ ok: true, archivedCount });
    }

    if (action === "reverify_topic") {
      const topicId = Number(body.topicId);
      const topicQs = await db
        .select()
        .from(questions)
        .where(eq(questions.topicId, topicId))
        .limit(10);

      let flagged = 0;
      for (const q of topicQs) {
        const res = await verifyQuestionIndependently({
          track: "BCom",
          level: "Sem",
          subject: "",
          topic: "",
          subtopic: "",
          question_type: "mcq",
          question: q.text,
          options: q.optionsJson as [string, string, string, string],
          correct_answer: q.optionsJson[q.correctIndex] || "",
          worked_solution: q.explanation,
          explanation: q.explanation,
          topper_tip: q.topperTip || "",
          common_mistake: "",
          difficulty: (q.difficulty as "easy" | "medium" | "hard") || "medium",
          estimated_time_seconds: 60,
          exam_relevance: "high",
          source_url: q.sourceUrl || "https://ugc.gov.in/",
          as_of_date: q.asOfDate || "2026-01-01",
          effective_date: q.effectiveDate || "",
          confidence: 0.9,
        });
        if (!res.passed) flagged += 1;
      }

      await db.insert(contentJobs).values({
        jobType: "reverify_topic",
        trackSlug: "all",
        status: "completed",
        itemsGenerated: topicQs.length,
        itemsApproved: topicQs.length - flagged,
        itemsRejected: flagged,
        finishedAt: new Date(),
      });

      return NextResponse.json({ ok: true, checked: topicQs.length, flagged });
    }

    if (action === "add_source") {
      const url = String(body.url || "");
      if (!isWhitelistedSourceUrl(url)) {
        return NextResponse.json(
          { error: "Only whitelisted official (.gov.in, .ac.in, icmai.in, cbic.gov.in, etc.) URLs are allowed." },
          { status: 400 }
        );
      }
      const host = new URL(url).hostname;
      const [created] = await db
        .insert(contentSources)
        .values({
          name: String(body.name || host),
          domain: host,
          url,
          trackSlug: String(body.trackSlug || "all"),
          category: "official",
          isWhitelisted: true,
        })
        .returning();
      return NextResponse.json({ ok: true, source: created });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Admin live engine error:", err);
    return NextResponse.json({ error: "Live engine action failed" }, { status: 500 });
  }
}
