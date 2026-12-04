import { and, desc, eq } from "drizzle-orm";
import {
  db,
  users,
  tracks,
  activityLog,
  testAttempts,
  attemptAnswers,
  questions,
  subjects,
  topics,
  workSubmissions,
  changeAlerts,
  userLevelProgress,
  levels,
} from "@/db";

export interface StudentStudyContext {
  weakTopics: Array<{ topicName: string; accuracy: number }>;
  subjectPerformance: Array<{ subjectName: string; accuracy: number; totalMinutes: number }>;
  recentScores: Array<{ title: string; accuracy: number }>;
  recentWorkNotes: string[];
  summaryText: string;
}

export async function getStudentStudyContext(userId: number): Promise<StudentStudyContext> {
  const [userRow] = await db
    .select({ trackId: users.trackId, trackSlug: tracks.slug })
    .from(users)
    .leftJoin(tracks, eq(users.trackId, tracks.id))
    .where(eq(users.id, userId))
    .limit(1);
  const activeTrackId = userRow?.trackId || 1;
  const activeTrackSlug = userRow?.trackSlug || "bcom";

  const recentTests = await db
    .select({
      title: testAttempts.title,
      accuracy: testAttempts.accuracy,
      status: testAttempts.status,
    })
    .from(testAttempts)
    .where(and(eq(testAttempts.userId, userId), eq(testAttempts.trackId, activeTrackId)))
    .orderBy(desc(testAttempts.startedAt))
    .limit(5);

  const answerRows = await db
    .select({
      subjectName: subjects.name,
      topicName: topics.name,
      isCorrect: attemptAnswers.isCorrect,
      timeTakenSec: attemptAnswers.timeTakenSec,
    })
    .from(attemptAnswers)
    .innerJoin(testAttempts, eq(attemptAnswers.attemptId, testAttempts.id))
    .innerJoin(questions, eq(attemptAnswers.questionId, questions.id))
    .innerJoin(subjects, eq(questions.subjectId, subjects.id))
    .innerJoin(topics, eq(questions.topicId, topics.id))
    .where(and(eq(testAttempts.userId, userId), eq(questions.trackId, activeTrackId)))
    .limit(150);

  const topicMap = new Map<string, { correct: number; total: number }>();
  const subjectMap = new Map<string, { correct: number; total: number; timeSec: number }>();

  for (const row of answerRows) {
    if (row.isCorrect === null) continue;
    const item = topicMap.get(row.topicName) ?? { correct: 0, total: 0 };
    item.total += 1;
    if (row.isCorrect) item.correct += 1;
    topicMap.set(row.topicName, item);

    const subItem = subjectMap.get(row.subjectName) ?? { correct: 0, total: 0, timeSec: 0 };
    subItem.total += 1;
    subItem.timeSec += row.timeTakenSec;
    if (row.isCorrect) subItem.correct += 1;
    subjectMap.set(row.subjectName, subItem);
  }

  const weakTopics = Array.from(topicMap.entries())
    .map(([topicName, stat]) => ({
      topicName,
      accuracy: Math.round((stat.correct / stat.total) * 100),
    }))
    .filter((t) => t.accuracy < 75)
    .sort((a, b) => a.accuracy - b.accuracy)
    .slice(0, 4);

  const subjectPerformance = Array.from(subjectMap.entries())
    .map(([subjectName, s]) => ({
      subjectName,
      accuracy: Math.round((s.correct / s.total) * 100),
      totalMinutes: Math.round(s.timeSec / 60),
    }))
    .sort((a, b) => a.accuracy - b.accuracy);

  const recentResearchedTopics = await db
    .select({
      topicName: topics.name,
      importanceScore: topics.importanceScore,
      subjectName: subjects.name,
    })
    .from(topics)
    .innerJoin(subjects, eq(topics.subjectId, subjects.id))
    .where(eq(subjects.trackId, activeTrackId))
    .orderBy(desc(topics.lastUpdatedAt), desc(topics.importanceScore))
    .limit(6);

  const recentWork = await db
    .select({ title: workSubmissions.title, aiFeedbackJson: workSubmissions.aiFeedbackJson })
    .from(workSubmissions)
    .where(and(eq(workSubmissions.userId, userId), eq(workSubmissions.trackId, activeTrackId)))
    .orderBy(desc(workSubmissions.createdAt))
    .limit(3);

  const levelProgressRows = await db
    .select({
      levelTitle: levels.title,
      bestStars: userLevelProgress.bestStars,
      bestAccuracy: userLevelProgress.bestAccuracy,
    })
    .from(userLevelProgress)
    .innerJoin(levels, eq(userLevelProgress.levelId, levels.id))
    .where(
      and(
        eq(userLevelProgress.userId, userId),
        eq(userLevelProgress.trackId, activeTrackId)
      )
    )
    .orderBy(desc(userLevelProgress.updatedAt))
    .limit(5);

  const recentActivityCount = await db
    .select({ id: activityLog.id })
    .from(activityLog)
    .where(eq(activityLog.userId, userId))
    .limit(20);

  const recentScores = recentTests
    .filter((t) => t.status !== "in_progress")
    .map((t) => ({ title: t.title, accuracy: t.accuracy }));

  const recentWorkNotes = recentWork.map((w) => w.title);

  const summaryParts: string[] = [];
  if (subjectPerformance.length > 0) {
    summaryParts.push(
      `Per-subject results & time: ${subjectPerformance
        .map((s) => `${s.subjectName}: ${s.accuracy}% (${s.totalMinutes} min spent)`)
        .join("; ")}`
    );
  }
  if (weakTopics.length > 0) {
    summaryParts.push(
      `Weak topics: ${weakTopics.map((w) => `${w.topicName} (${w.accuracy}%)`).join(", ")}`
    );
  }
  if (recentScores.length > 0) {
    summaryParts.push(
      `Recent mock tests: ${recentScores.map((s) => `${s.title}: ${s.accuracy}%`).join("; ")}`
    );
  }
  if (recentResearchedTopics.length > 0) {
    summaryParts.push(
      `Latest high-importance researched topics: ${recentResearchedTopics
        .map((t) => `${t.subjectName} > ${t.topicName} (imp ${t.importanceScore}/10)`)
        .join("; ")}`
    );
  }
  if (recentWorkNotes.length > 0) {
    summaryParts.push(`Submitted work reviewed: ${recentWorkNotes.join(", ")}`);
  }
  if (levelProgressRows.length > 0) {
    summaryParts.push(
      `Recent game level runs: ${levelProgressRows
        .map((l) => `${l.levelTitle} (${l.bestStars}★, ${l.bestAccuracy}%)`)
        .join("; ")}`
    );
  }
  const recentAlerts = await db
    .select({ title: changeAlerts.title, asOfDate: changeAlerts.asOfDate })
    .from(changeAlerts)
    .where(
      and(
        eq(changeAlerts.status, "published"),
        eq(changeAlerts.trackSlug, activeTrackSlug)
      )
    )
    .orderBy(desc(changeAlerts.createdAt))
    .limit(4);

  if (recentAlerts.length > 0) {
    summaryParts.push(
      `Latest verified updates: ${recentAlerts.map((a) => `${a.title} (as of ${a.asOfDate})`).join("; ")}`
    );
  }
  summaryParts.push(`Recent logged study events: ${recentActivityCount.length}`);

  return {
    weakTopics,
    subjectPerformance,
    recentScores,
    recentWorkNotes,
    summaryText: summaryParts.join("\n"),
  };
}
