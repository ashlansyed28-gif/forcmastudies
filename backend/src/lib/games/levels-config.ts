import type { LevelConfigJson, LevelGameMode } from "@/db/schema/levels";

export const LEVEL_ECONOMY_DEFAULTS = {
  maxLives: 5,
  lifeRegenMinutes: 20,
  lifeRefillCoinCost: 60,
  lifeRefillXpCost: 50,
  boosterCostsCoins: {
    fiftyFifty: 30,
    extraTime: 25,
    skip: 40,
    hint: 20,
  },
  dailyChestBaseCoins: 45,
  dailyChestBaseXp: 25,
  worldUnlockStarsStep: 18, // stars needed in world N to unlock world N+1
  worldSkipXpCost: 120,
};

export const WORLD_THEMES = [
  { gradient: "from-[#7C6CF6] via-[#9D8DFB] to-[#EAE5FF]", accent: "#FF6B2C" },
  { gradient: "from-[#0EA5E9] via-[#60A5FA] to-[#E0F2FE]", accent: "#F59E0B" },
  { gradient: "from-[#10B981] via-[#34D399] to-[#DCFCE7]", accent: "#7C3AED" },
  { gradient: "from-[#EC4899] via-[#F472B6] to-[#FCE7F3]", accent: "#2563EB" },
  { gradient: "from-[#F97316] via-[#FB923C] to-[#FFEDD5]", accent: "#4F46E5" },
];

export function buildLevelConfig(levelNumber: number): {
  mode: LevelGameMode;
  isMiniBoss: boolean;
  isBoss: boolean;
  config: LevelConfigJson;
} {
  const isBoss = levelNumber === 10 || levelNumber === 20;
  const isMiniBoss = !isBoss && (levelNumber === 5 || levelNumber === 15);

  const modes: LevelGameMode[] = [
    "quick_quiz",
    "match_pair",
    "drag_sort",
    "number_crunch",
  ];
  const mode: LevelGameMode = isBoss || isMiniBoss
    ? "quick_quiz"
    : modes[(levelNumber - 1) % modes.length];

  const difficulty: "easy" | "medium" | "hard" =
    levelNumber <= 6 ? "easy" : levelNumber <= 14 ? "medium" : "hard";

  // Ramps gradually up from 4 items -> 7 items on bosses
  const questionCount = isBoss ? 7 : isMiniBoss ? 6 : levelNumber <= 7 ? 4 : 5;
  // Slightly tighter per-question pace as levels advance
  const baseSec = isBoss ? 110 : isMiniBoss ? 90 : difficulty === "easy" ? 75 : difficulty === "medium" ? 70 : 65;
  const minCorrectForOneStar = Math.max(2, Math.ceil(questionCount * 0.6));
  const targetScore = minCorrectForOneStar * 100;

  return {
    mode,
    isMiniBoss,
    isBoss,
    config: {
      questionCount,
      timeLimitSec: baseSec,
      targetScore,
      minCorrectForOneStar,
      difficulty,
      comboMultiplierCap: isBoss ? 4 : 3,
      rewardCoins: isBoss ? 80 : isMiniBoss ? 50 : 25 + levelNumber * 2,
      rewardXp: isBoss ? 70 : isMiniBoss ? 45 : 20 + levelNumber * 2,
    },
  };
}

/**
 * Computes 0-3 stars strictly server-side:
 * - 1 star: goal met (score >= targetScore & correctCount >= minCorrect)
 * - 2 stars: goal met + accuracy >= 80%
 * - 3 stars: goal met + accuracy >= 95% + timeBonusSec >= 5
 */
export function calculateLevelStars(params: {
  score: number;
  targetScore: number;
  correctCount: number;
  totalItems: number;
  timeRemainingSec: number;
}): { stars: number; accuracyPct: number } {
  const accuracyPct =
    params.totalItems > 0
      ? Math.round((params.correctCount / params.totalItems) * 100)
      : 0;

  const minGoalMet =
    params.score >= params.targetScore && accuracyPct >= 50 && params.correctCount > 0;
  if (!minGoalMet) {
    return { stars: 0, accuracyPct };
  }
  if (accuracyPct >= 95 && params.timeRemainingSec >= 5) {
    return { stars: 3, accuracyPct };
  }
  if (accuracyPct >= 80) {
    return { stars: 2, accuracyPct };
  }
  return { stars: 1, accuracyPct };
}

/**
 * Lazy life regeneration: +1 life every 20 minutes up to maxLives.
 */
export function computeRegeneratedLives(
  currentLives: number,
  maxLives: number,
  livesUpdatedAt: Date,
  now: Date = new Date()
): { lives: number; nextLifeInSeconds: number; newLivesUpdatedAt: Date } {
  if (currentLives >= maxLives) {
    return { lives: maxLives, nextLifeInSeconds: 0, newLivesUpdatedAt: now };
  }

  const intervalMs = LEVEL_ECONOMY_DEFAULTS.lifeRegenMinutes * 60 * 1000;
  const elapsedMs = Math.max(0, now.getTime() - livesUpdatedAt.getTime());
  const gained = Math.floor(elapsedMs / intervalMs);

  const lives = Math.min(maxLives, currentLives + gained);
  if (lives >= maxLives) {
    return { lives: maxLives, nextLifeInSeconds: 0, newLivesUpdatedAt: now };
  }

  const remainderMs = elapsedMs % intervalMs;
  const nextLifeInSeconds = Math.ceil((intervalMs - remainderMs) / 1000);
  const newLivesUpdatedAt = new Date(livesUpdatedAt.getTime() + gained * intervalMs);
  return { lives, nextLifeInSeconds, newLivesUpdatedAt };
}

/**
 * Sequential unlock guard: level 1 is always unlocked; level N requires level N-1 completed (>= 1 star).
 */
export function isLevelSequentiallyUnlocked(
  levelNumber: number,
  completedLevelNumbers: Set<number>
): boolean {
  if (levelNumber <= 1) return true;
  return completedLevelNumbers.has(levelNumber - 1);
}

export function isWorldUnlocked(
  worldOrderIndex: number,
  previousWorldTotalStars: number,
  unlockMinStars: number,
  explicitlyUnlocked: boolean
): boolean {
  if (worldOrderIndex <= 1 || explicitlyUnlocked) return true;
  return previousWorldTotalStars >= unlockMinStars;
}
