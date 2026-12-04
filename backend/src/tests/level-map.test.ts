import { describe, expect, it } from "vitest";
import {
  buildLevelConfig,
  calculateLevelStars,
  computeRegeneratedLives,
  isLevelSequentiallyUnlocked,
  isWorldUnlocked,
} from "../lib/games/levels-config";

describe("Candy-Crush Level Map Progression & Economy", () => {
  it("unlocks levels strictly in sequential order", () => {
    const completed = new Set<number>([1, 2]);
    expect(isLevelSequentiallyUnlocked(1, new Set())).toBe(true);
    expect(isLevelSequentiallyUnlocked(2, completed)).toBe(true);
    expect(isLevelSequentiallyUnlocked(3, completed)).toBe(true);
    expect(isLevelSequentiallyUnlocked(4, completed)).toBe(false);
  });

  it("enforces world unlock star requirements or explicit XP unlock", () => {
    expect(isWorldUnlocked(1, 0, 0, false)).toBe(true);
    expect(isWorldUnlocked(2, 10, 18, false)).toBe(false);
    expect(isWorldUnlocked(2, 18, 18, false)).toBe(true);
    expect(isWorldUnlocked(2, 0, 18, true)).toBe(true);
  });

  it("calculates 0 to 3 stars server-side based on goal, accuracy & time bonus", () => {
    expect(
      calculateLevelStars({
        score: 200,
        targetScore: 300,
        correctCount: 2,
        totalItems: 4,
        timeRemainingSec: 15,
      }).stars
    ).toBe(0);

    expect(
      calculateLevelStars({
        score: 350,
        targetScore: 300,
        correctCount: 3,
        totalItems: 4,
        timeRemainingSec: 2,
      }).stars
    ).toBe(1);

    expect(
      calculateLevelStars({
        score: 410,
        targetScore: 300,
        correctCount: 4,
        totalItems: 5,
        timeRemainingSec: 10,
      }).stars
    ).toBe(2);

    expect(
      calculateLevelStars({
        score: 520,
        targetScore: 300,
        correctCount: 5,
        totalItems: 5,
        timeRemainingSec: 12,
      }).stars
    ).toBe(3);
  });

  it("regenerates 1 life per 20 minutes up to max 5 lives with accurate countdown", () => {
    const base = new Date("2026-11-29T10:00:00Z");
    const after45Mins = new Date(base.getTime() + 45 * 60_000);
    const regen = computeRegeneratedLives(1, 5, base, after45Mins);
    expect(regen.lives).toBe(3);
    expect(regen.nextLifeInSeconds).toBe(15 * 60);

    const afterHours = new Date(base.getTime() + 200 * 60_000);
    const capped = computeRegeneratedLives(1, 5, base, afterHours);
    expect(capped.lives).toBe(5);
    expect(capped.nextLifeInSeconds).toBe(0);
  });

  it("flags mini-bosses at 5/15 and bosses at 10/20", () => {
    expect(buildLevelConfig(5).isMiniBoss).toBe(true);
    expect(buildLevelConfig(15).isMiniBoss).toBe(true);
    expect(buildLevelConfig(10).isBoss).toBe(true);
    expect(buildLevelConfig(20).isBoss).toBe(true);
  });
});
