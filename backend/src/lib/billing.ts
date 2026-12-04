export const FREE_DAILY_TEST_LIMIT: number | null = null;
export const FREE_DAILY_AI_LIMIT: number | null = null;

export async function getUserPlan(_userId: number): Promise<{
  plan: "unlimited";
  status: string;
  currentPeriodEnd: Date | null;
}> {
  return {
    plan: "unlimited",
    status: "active",
    currentPeriodEnd: null,
  };
}

export async function checkDailyUsageQuota(
  _userId: number,
  _kind: "test" | "ai",
  _timeZone = "Asia/Kolkata"
): Promise<{
  plan: "unlimited";
  allowed: boolean;
  usedToday: number;
  limit: number | null;
}> {
  return {
    plan: "unlimited",
    allowed: true,
    usedToday: 0,
    limit: null,
  };
}
