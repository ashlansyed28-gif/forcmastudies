import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, testAttempts } from "@/db";
import { getCurrentUser, readGuestToken } from "@/lib/auth/session";
import { getAttemptResultDetails } from "@/lib/test-engine";
import { AI_DISCLAIMER, callClaude, checkAiRateLimit } from "@/lib/ai/claude";

export interface ResultAnalysisJson {
  weakTopics: string[];
  carelessMistakes: string[];
  slowQuestions: string[];
  strengths: string[];
  actionPlan: [string, string, string];
  usedFallback?: boolean;
}

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    const guestToken = user ? null : await readGuestToken();
    const { attemptId } = (await req.json()) as { attemptId?: number };

    if (!attemptId) {
      return NextResponse.json({ error: "attemptId required" }, { status: 400 });
    }

    const [attempt] = await db
      .select()
      .from(testAttempts)
      .where(eq(testAttempts.id, Number(attemptId)))
      .limit(1);

    const authorized =
      attempt &&
      ((user && attempt.userId === user.id) ||
        (!user && guestToken && attempt.guestToken === guestToken));

    if (!attempt || !authorized) {
      return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
    }

    if (user) {
      const rate = checkAiRateLimit(user.id);
      if (!rate.allowed) {
        return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
      }
    }

    const details = await getAttemptResultDetails(attempt.id, user?.id ?? null);
    if (!details) {
      return NextResponse.json({ error: "Details not found" }, { status: 404 });
    }

    const fastWrong = details.items
      .filter((i) => i.isCorrect === false && i.timeTakenSec > 0 && i.timeTakenSec < 12)
      .map((i) => `${i.topicName}: "${i.text.slice(0, 70)}..." (${i.timeTakenSec}s)`);

    const slowQs = details.items
      .filter((i) => i.timeTakenSec >= 45)
      .map((i) => `${i.topicName}: "${i.text.slice(0, 70)}..." (${i.timeTakenSec}s)`);

    const weakTopics = details.topicBreakdown
      .filter((t) => t.accuracy < 70)
      .map((t) => `${t.topicName} (${t.accuracy}%)`);

    const strongTopics = details.topicBreakdown
      .filter((t) => t.accuracy >= 70)
      .map((t) => `${t.topicName} (${t.accuracy}%)`);

    const system =
      'You are SkillPrep Exam Analyst. Return strictly valid JSON with keys: "weakTopics" (string[]), "carelessMistakes" (string[]), "slowQuestions" (string[]), "strengths" (string[]), "actionPlan" (exactly 3 concise strings).';

    const aiRes = await callClaude({
      system,
      useCache: true,
      messages: [
        {
          role: "user",
          content: JSON.stringify({
            title: attempt.title,
            score: `${attempt.score}/${attempt.totalQuestions}`,
            accuracy: attempt.accuracy,
            avgTimeSec: details.avgTimePerQuestionSec,
            topicBreakdown: details.topicBreakdown,
            fastAndWrong: fastWrong,
            slowQuestions: slowQs,
          }),
        },
      ],
    });

    let analysis: ResultAnalysisJson;
    if (!aiRes.usedFallback) {
      try {
        const match = aiRes.text.match(/\{[\s\S]*\}/);
        analysis = JSON.parse(match ? match[0] : aiRes.text);
      } catch {
        analysis = {
          weakTopics: weakTopics.length ? weakTopics : ["None — solid score across topics!"],
          carelessMistakes: fastWrong.length ? fastWrong : ["No rushed wrong answers detected."],
          slowQuestions: slowQs.length ? slowQs : ["Good pacing across all questions."],
          strengths: strongTopics.length ? strongTopics : ["Completed the full timed test."],
          actionPlan: [
            weakTopics[0] ? `Revise ${weakTopics[0]} notes and solve 5 MCQs.` : "Take a harder mock test.",
            "Clear your Retry Wrong Answers queue tomorrow (1-day interval).",
            "Aim for 25–40 seconds per question to reduce rushed errors.",
          ],
          usedFallback: true,
        };
      }
    } else {
      analysis = {
        weakTopics: weakTopics.length ? weakTopics : ["No major weak topic in this test!"],
        carelessMistakes: fastWrong.length ? fastWrong : ["Zero fast-and-wrong mistakes (<12s)."],
        slowQuestions: slowQs.length ? slowQs : ["All questions answered within 45s."],
        strengths: strongTopics.length ? strongTopics : ["Consistent focus through the test."],
        actionPlan: [
          weakTopics[0]
            ? `Review ${weakTopics[0]} in the Question Bank`
            : "Challenge yourself with Hard difficulty questions",
          details.wrongQuestionIds.length > 0
            ? `Tap 'Retry ${details.wrongQuestionIds.length} Mistakes' to strengthen weak recall`
            : "Keep your daily streak alive with a 10-minute lesson",
          `Keep average pace around ${Math.min(40, Math.max(20, details.avgTimePerQuestionSec))}s per question`,
        ],
        usedFallback: true,
      };
    }

    return NextResponse.json({
      analysis,
      disclaimer: AI_DISCLAIMER,
    });
  } catch (err) {
    console.error("Result analysis error:", err);
    return NextResponse.json({ error: "Analysis unavailable right now" }, { status: 500 });
  }
}
