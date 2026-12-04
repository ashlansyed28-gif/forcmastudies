import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import {
  db,
  badges,
  levelPlayTokens,
  levels,
  questions,
  subjects,
  topics,
  userBadges,
  userGameWallets,
  userLevelProgress,
  worlds,
} from "@/db";
import { AuthError, requireUser } from "@/lib/auth/session";
import { assertSameCourse } from "@/lib/course-scope";
import {
  calculateLevelStars,
  isLevelSequentiallyUnlocked,
} from "@/lib/games/levels-config";
import {
  buildServerLevelDeck,
  sanitizeDeckForClient,
  type LevelChallengeItem,
} from "@/lib/games/level-challenge-builder";
import { getOrRefreshGameWallet } from "@/lib/games/wallet";
import { createFlashcardIfMissing } from "@/lib/flashcards-sm2";
import {
  applyQualifyingActionForStreak,
  awardXp,
  logStudentActivity,
} from "@/lib/activity-logger";

async function awardAchievementIfEligible(
  userId: number,
  slug: string,
  name: string,
  description: string
) {
  let [badge] = await db.select().from(badges).where(eq(badges.slug, slug)).limit(1);
  if (!badge) {
    const [inserted] = await db
      .insert(badges)
      .values({ slug, name, description, icon: "award" })
      .returning();
    badge = inserted;
  }
  const [already] = await db
    .select()
    .from(userBadges)
    .where(and(eq(userBadges.userId, userId), eq(userBadges.badgeId, badge.id)))
    .limit(1);
  if (!already) {
    await db.insert(userBadges).values({ userId, badgeId: badge.id });
    return { slug, name };
  }
  return null;
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ levelId: string }> }
) {
  try {
    const user = await requireUser();
    const activeTrackId = user.trackId || 1;
    const { levelId: rawId } = await context.params;
    const levelId = Number(rawId);
    if (!Number.isFinite(levelId)) {
      return NextResponse.json({ error: "Invalid levelId" }, { status: 400 });
    }

    const [row] = await db
      .select({ level: levels, world: worlds, subjectName: subjects.name })
      .from(levels)
      .innerJoin(worlds, eq(levels.worldId, worlds.id))
      .innerJoin(subjects, eq(worlds.subjectId, subjects.id))
      .where(eq(levels.id, levelId))
      .limit(1);

    if (!row) return NextResponse.json({ error: "Level not found" }, { status: 404 });
    assertSameCourse(activeTrackId, row.level.trackId);

    // Check lives
    const walletInfo = await getOrRefreshGameWallet(user.id);
    if (walletInfo.lives <= 0) {
      return NextResponse.json(
        {
          error: "Out of lives! Wait for regeneration or refill with coins/XP.",
          outOfLives: true,
          nextLifeInSeconds: walletInfo.nextLifeInSeconds,
        },
        { status: 403 }
      );
    }

    // Check sequential unlock
    const progRows = await db
      .select({ levelNumber: levels.levelNumber, bestStars: userLevelProgress.bestStars })
      .from(userLevelProgress)
      .innerJoin(levels, eq(userLevelProgress.levelId, levels.id))
      .where(
        and(
          eq(userLevelProgress.userId, user.id),
          eq(userLevelProgress.worldId, row.world.id)
        )
      );
    const completedNums = new Set(
      progRows.filter((p) => p.bestStars >= 1).map((p) => p.levelNumber)
    );
    if (!isLevelSequentiallyUnlocked(row.level.levelNumber, completedNums)) {
      return NextResponse.json(
        { error: "Complete the previous level first to unlock this level!" },
        { status: 403 }
      );
    }

    // Query subject questions for this world
    const dbQRows = await db
      .select({
        id: questions.id,
        topicId: questions.topicId,
        topicName: topics.name,
        subjectName: subjects.name,
        text: questions.text,
        options: questions.optionsJson,
        correctIndex: questions.correctIndex,
        explanation: questions.explanation,
        topperTip: questions.topperTip,
        sourceUrl: questions.sourceUrl,
      })
      .from(questions)
      .innerJoin(subjects, eq(questions.subjectId, subjects.id))
      .innerJoin(topics, eq(questions.topicId, topics.id))
      .where(
        and(
          eq(questions.trackId, activeTrackId),
          eq(questions.subjectId, row.world.subjectId),
          eq(questions.isActive, true)
        )
      )
      .orderBy(desc(questions.frequencyCount))
      .limit(20);

    const deck = buildServerLevelDeck({
      trackSlug: user.trackSlug || "bcom",
      subjectName: row.subjectName,
      mode: row.level.mode,
      config: row.level.configJson,
      dbQuestions: dbQRows,
      topicId: row.level.topicId,
    });

    const playToken = crypto.randomBytes(18).toString("hex");
    await db.insert(levelPlayTokens).values({
      token: playToken,
      userId: user.id,
      levelId: row.level.id,
      trackId: activeTrackId,
      payloadJson: {
        items: deck,
        config: row.level.configJson,
      },
    });

    return NextResponse.json({
      playToken,
      level: row.level,
      world: row.world,
      items: sanitizeDeckForClient(deck),
      wallet: {
        lives: walletInfo.lives,
        maxLives: walletInfo.maxLives,
        coins: walletInfo.coins,
        boosters: walletInfo.boosters,
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Level GET error:", err);
    return NextResponse.json({ error: "Failed to start level" }, { status: 500 });
  }
}

const submitLevelSchema = z.object({
  playToken: z.string().min(10),
  timeRemainingSec: z.coerce.number().int().min(0).max(300),
  boostersUsed: z
    .object({
      fiftyFifty: z.number().int().min(0).max(5).default(0),
      extraTime: z.number().int().min(0).max(5).default(0),
      skip: z.number().int().min(0).max(5).default(0),
      hint: z.number().int().min(0).max(5).default(0),
    })
    .default({ fiftyFifty: 0, extraTime: 0, skip: 0, hint: 0 }),
  submissions: z.array(
    z.object({
      itemIndex: z.number().int().min(0),
      answer: z.string(),
      skippedWithBooster: z.boolean().optional(),
    })
  ),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ levelId: string }> }
) {
  try {
    const user = await requireUser();
    const activeTrackId = user.trackId || 1;
    const { levelId: rawId } = await context.params;
    const levelId = Number(rawId);

    const body = await req.json();
    const parsed = submitLevelSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid level submission" }, { status: 400 });
    }

    const [tokenRow] = await db
      .select()
      .from(levelPlayTokens)
      .where(
        and(
          eq(levelPlayTokens.token, parsed.data.playToken),
          eq(levelPlayTokens.userId, user.id),
          eq(levelPlayTokens.levelId, levelId)
        )
      )
      .limit(1);

    if (!tokenRow || tokenRow.consumedAt) {
      return NextResponse.json(
        { error: "Play session already submitted or expired." },
        { status: 400 }
      );
    }

    assertSameCourse(activeTrackId, tokenRow.trackId);

    const [levelRow] = await db
      .select({ level: levels, world: worlds })
      .from(levels)
      .innerJoin(worlds, eq(levels.worldId, worlds.id))
      .where(eq(levels.id, levelId))
      .limit(1);
    if (!levelRow) return NextResponse.json({ error: "Level missing" }, { status: 404 });

    const payload = tokenRow.payloadJson as unknown as {
      items: LevelChallengeItem[];
    };
    const items = payload.items || [];
    const subMap = new Map(parsed.data.submissions.map((s) => [s.itemIndex, s]));

    // Server-side authoritative grading & combo scoring
    let correctCount = 0;
    let combo = 0;
    let serverScore = 0;
    const reviewItems: Array<{
      itemIndex: number;
      prompt: string;
      isCorrect: boolean;
      userAnswerDisplay: string;
      correctAnswerDisplay: string;
      explanation: string;
      sourceUrl: string | null;
      topicId: number | null;
    }> = [];

    for (const item of items) {
      const sub = subMap.get(item.itemIndex);
      const rawAns = (sub?.answer ?? "").trim();
      let isCorrect = Boolean(sub?.skippedWithBooster);
      let userAnswerDisplay = rawAns || "No response";
      let correctAnswerDisplay = item.correctAnswer;

      if (!sub?.skippedWithBooster) {
        if (item.kind === "quick_quiz") {
          isCorrect = rawAns === item.correctAnswer;
          const uIdx = Number(rawAns);
          const cIdx = Number(item.correctAnswer);
          userAnswerDisplay =
            Number.isFinite(uIdx) && item.options[uIdx] ? item.options[uIdx] : "Not answered";
          correctAnswerDisplay = item.options[cIdx] || item.correctAnswer;
        } else if (item.kind === "match_pair") {
          try {
            const submittedObj = JSON.parse(rawAns || "{}") as Record<string, string>;
            isCorrect = item.pairs.every((p) => submittedObj[p.id] === p.id);
            correctAnswerDisplay = item.pairs.map((p) => `${p.left} -> ${p.right}`).join(" | ");
            userAnswerDisplay = isCorrect ? "All pairs matched" : "Some pairs mismatched";
          } catch {
            isCorrect = false;
          }
        } else if (item.kind === "drag_sort") {
          try {
            const submittedArr = JSON.parse(rawAns || "[]") as string[];
            isCorrect =
              submittedArr.length === item.correctOrder.length &&
              item.correctOrder.every((step, idx) => submittedArr[idx] === step);
            correctAnswerDisplay = item.correctOrder.join(" -> ");
            userAnswerDisplay = Array.isArray(submittedArr)
              ? submittedArr.join(" -> ")
              : "Unordered";
          } catch {
            isCorrect = false;
          }
        } else if (item.kind === "number_crunch") {
          const norm = rawAns.toLowerCase().replace(/,/g, "").trim();
          isCorrect = item.acceptableAnswers.some(
            (a) => a.toLowerCase().replace(/,/g, "").trim() === norm
          );
          correctAnswerDisplay = `${item.correctAnswer} ${item.unitLabel}`.trim();
        }
      } else {
        userAnswerDisplay = "Skipped using Skip Booster";
      }

      if (isCorrect) {
        correctCount += 1;
        combo = Math.min(levelRow.level.configJson.comboMultiplierCap, combo + 1);
        serverScore += 100 + (combo - 1) * 25;
      } else {
        combo = 0;
        // Learning Layer Hook: Auto-create SM-2 flashcard on wrong answers!
        await createFlashcardIfMissing({
          userId: user.id,
          trackId: activeTrackId,
          subjectId: levelRow.world.subjectId,
          topicId: item.topicId ?? levelRow.level.topicId ?? null,
          questionId: item.kind === "quick_quiz" ? item.questionId ?? null : null,
          front: item.prompt,
          back: `${correctAnswerDisplay}\n\n${item.explanation}`,
          hint: item.hint,
          sourceUrl: item.sourceUrl,
          sourceKind: "level_mistake",
        });
      }

      reviewItems.push({
        itemIndex: item.itemIndex,
        prompt: item.prompt,
        isCorrect,
        userAnswerDisplay,
        correctAnswerDisplay,
        explanation: item.explanation,
        sourceUrl: item.sourceUrl,
        topicId: item.topicId ?? levelRow.level.topicId ?? null,
      });
    }

    const timeBonus = parsed.data.timeRemainingSec >= 5 ? parsed.data.timeRemainingSec * 2 : 0;
    const totalScore = serverScore + (correctCount > 0 ? timeBonus : 0);

    const { stars, accuracyPct } = calculateLevelStars({
      score: totalScore,
      targetScore: levelRow.level.configJson.targetScore,
      correctCount,
      totalItems: items.length,
      timeRemainingSec: parsed.data.timeRemainingSec,
    });

    // Mark token consumed
    await db
      .update(levelPlayTokens)
      .set({ consumedAt: new Date() })
      .where(eq(levelPlayTokens.id, tokenRow.id));

    // Update Wallet: deduct boosters used, deduct 1 life if 0 stars, else award coins!
    const walletInfo = await getOrRefreshGameWallet(user.id);
    const bu = parsed.data.boostersUsed;
    const nextBoosters = {
      fiftyFifty: Math.max(0, walletInfo.boosters.fiftyFifty - bu.fiftyFifty),
      extraTime: Math.max(0, walletInfo.boosters.extraTime - bu.extraTime),
      skip: Math.max(0, walletInfo.boosters.skip - bu.skip),
      hint: Math.max(0, walletInfo.boosters.hint - bu.hint),
    };

    const coinsEarned = stars >= 1 ? levelRow.level.configJson.rewardCoins + (stars - 1) * 10 : 5;
    const xpEarned = stars >= 1 ? levelRow.level.configJson.rewardXp + (stars - 1) * 15 : 10;
    const nextLives = stars >= 1 ? walletInfo.lives : Math.max(0, walletInfo.lives - 1);

    await db
      .update(userGameWallets)
      .set({
        lives: nextLives,
        livesUpdatedAt: stars >= 1 ? walletInfo.wallet.livesUpdatedAt : new Date(),
        coins: walletInfo.coins + coinsEarned,
        boostersJson: nextBoosters,
        updatedAt: new Date(),
      })
      .where(eq(userGameWallets.userId, user.id));

    // Upsert userLevelProgress keeping best star count & best score
    const [existingProg] = await db
      .select()
      .from(userLevelProgress)
      .where(
        and(
          eq(userLevelProgress.userId, user.id),
          eq(userLevelProgress.levelId, levelId)
        )
      )
      .limit(1);

    if (existingProg) {
      await db
        .update(userLevelProgress)
        .set({
          bestScore: Math.max(existingProg.bestScore, totalScore),
          bestStars: Math.max(existingProg.bestStars, stars),
          bestAccuracy: Math.max(existingProg.bestAccuracy, accuracyPct),
          attempts: existingProg.attempts + 1,
          completedAt: stars >= 1 ? existingProg.completedAt ?? new Date() : existingProg.completedAt,
          updatedAt: new Date(),
        })
        .where(eq(userLevelProgress.id, existingProg.id));
    } else {
      await db.insert(userLevelProgress).values({
        userId: user.id,
        trackId: activeTrackId,
        worldId: levelRow.world.id,
        levelId,
        bestScore: totalScore,
        bestStars: stars,
        bestAccuracy: accuracyPct,
        attempts: 1,
        completedAt: stars >= 1 ? new Date() : null,
      });
    }

    await awardXp(user.id, "level_completed", xpEarned, String(levelId));
    await logStudentActivity(user.id, "level_completed", String(levelId), {
      worldId: levelRow.world.id,
      stars,
      score: totalScore,
      accuracyPct,
    });
    const streakResult = await applyQualifyingActionForStreak(
      user.id,
      "game_played",
      user.timezone
    );

    // Achievement / Badge checks
    const unlockedBadges: Array<{ slug: string; name: string }> = [];
    if (stars === 3) {
      const b = await awardAchievementIfEligible(
        user.id,
        "first-3-star",
        "Perfectionist",
        "Scored 3 stars on a syllabus level!"
      );
      if (b) unlockedBadges.push(b);
    }
    if ((levelRow.level.isBoss || levelRow.level.isMiniBoss) && stars >= 1) {
      const b = await awardAchievementIfEligible(
        user.id,
        "boss-defeated",
        "Boss Slayer",
        "Defeated a Mini-Boss or World Boss level!"
      );
      if (b) unlockedBadges.push(b);
    }
    if (levelRow.level.levelNumber === 20 && stars >= 1) {
      const b = await awardAchievementIfEligible(
        user.id,
        "world-cleared",
        "World Conqueror",
        "Cleared Level 20 of a subject world!"
      );
      if (b) unlockedBadges.push(b);
    }

    return NextResponse.json({
      ok: true,
      passed: stars >= 1,
      stars,
      score: totalScore,
      correctCount,
      totalItems: items.length,
      accuracyPct,
      coinsEarned,
      xpEarned,
      livesRemaining: nextLives,
      streakResult,
      unlockedBadges,
      reviewItems,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Level POST error:", err);
    return NextResponse.json({ error: "Failed to grade level" }, { status: 500 });
  }
}
