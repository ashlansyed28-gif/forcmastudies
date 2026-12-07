import type { AttemptMode, BuiltQuestionSession } from "./no-repeat-engine";
import { buildSession } from "./no-repeat-engine";
import { loadUserQuestionHistory, type PersistedAttemptMode } from "./question-history";
import { queryFilteredQuestionPool, type PoolFilterParams } from "./question-pool-query";

export type FilteredPoolRow = Awaited<ReturnType<typeof queryFilteredQuestionPool>>["rows"][number];

export interface ServerSessionBuildResult {
  track: Awaited<ReturnType<typeof queryFilteredQuestionPool>>["track"];
  historyMode: PersistedAttemptMode;
  session: BuiltQuestionSession<FilteredPoolRow>;
}

export function resolveHistoryMode(mode: AttemptMode): PersistedAttemptMode {
  if (mode === "bank" || mode === "game" || mode === "chapter") return mode;
  return "mock";
}

/**
 * Server-side Single Source of Truth wrapping `buildSession()`.
 * Used identically by preview/progress endpoints, mock test creation, question bank, and game engines.
 */
export async function buildServerSession(params: {
  mode: AttemptMode;
  historyMode?: PersistedAttemptMode;
  filters: PoolFilterParams;
  requestedCount: number;
  userId?: number | null;
  guestToken?: string | null;
  seed: string | number;
  mistakeRatio?: number;
}): Promise<ServerSessionBuildResult> {
  const historyMode = params.historyMode ?? resolveHistoryMode(params.mode);
  const { track, rows } = await queryFilteredQuestionPool(params.filters);

  const historyByQuestionId = await loadUserQuestionHistory({
    userId: params.userId ?? null,
    guestToken: params.guestToken ?? null,
    mode: historyMode,
    questionIds: rows.map((r) => r.id),
  });

  const session = buildSession(params.mode, params.filters, params.requestedCount, {
    pool: rows,
    historyByQuestionId,
    seed: params.seed,
    mistakeRatio: params.mistakeRatio,
  });

  return { track, historyMode, session };
}
