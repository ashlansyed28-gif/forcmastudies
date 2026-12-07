export type AttemptMode = "mock" | "bank" | "game" | "chapter" | "revise_mistakes";

export interface QuestionAttemptState {
  seen: boolean;
  correct: number;
  wrong: number;
  attemptCount: number;
  lastAttemptedAt: string | Date | null;
  needsRevision?: boolean;
}

export interface SelectableQuestionBase {
  id: number;
  text?: string;
  prompt?: string;
  options?: string[];
  optionsJson?: string[];
  correctIndex?: number;
  correctAnswer?: number;
}

export interface SessionFiltersSummary {
  trackSlug?: string;
  stage?: string | null;
  paperCode?: string | null;
  chapter?: string | null;
  subjectId?: number | null;
  topicId?: number | null;
  difficulty?: string | null;
  questionType?: string | null;
}

export interface BuiltQuestionSession<T extends SelectableQuestionBase> {
  mode: AttemptMode;
  filters: SessionFiltersSummary;
  requestedCount: number;
  actualCount: number;
  questions: T[];
  selected: T[];
  selectedIds: number[];
  newCountInSession: number;
  revisionCountInSession: number;
  fallbackCountInSession: number;
  newCountInPool: number;
  revisionCountInPool: number;
  masteredCountInPool: number;
  totalUniquePool: number;
  invalidSkippedCount: number;
  cycleResetTriggered: boolean;
  /** IDs whose `seen` flag should be reset for the new cycle (previously correct, excluding mistakes) */
  cycleResetIds: number[];
  /** Per-question option permutation keyed by question ID */
  optionOrders: Record<number, ShuffledOptionsResult>;
  /** Non-null when pool is smaller than requestedCount so UI never silently truncates */
  shortfallReason: string | null;
  /** Human-readable count breakdown synced with the exact built session */
  summaryLabel: string;
}

export interface ShuffledOptionsResult {
  options: string[];
  correctIndex: number;
  /** Maps displayed option index -> original option index */
  order: number[];
}

export interface NoRepeatSelectionResult<T extends SelectableQuestionBase> {
  selected: T[];
  selectedIds: number[];
  newCountInPool: number;
  revisionCountInPool: number;
  totalUniquePool: number;
  cycleResetTriggered: boolean;
  /** IDs whose `seen` flag should be reset for the new cycle (previously correct, excluding mistakes) */
  cycleResetIds: number[];
  /** Per-question option permutation keyed by question ID */
  optionOrders: Record<number, ShuffledOptionsResult>;
}

/**
 * Deterministic 32-bit FNV-1a hash so attempt IDs/strings map cleanly to PRNG seeds.
 */
export function hashSeedToInt(seed: string | number): number {
  const str = String(seed);
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0 || 1;
}

/**
 * Mulberry32 seeded PRNG returning values in [0, 1).
 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Unbiased Fisher-Yates shuffle driven deterministically by `seed`.
 */
export function seededFisherYatesShuffle<T>(items: readonly T[], seed: string | number): T[] {
  const arr = [...items];
  const rand = mulberry32(hashSeedToInt(seed));
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Normalizes question text for exact and near-duplicate detection.
 */
export function normalizeQuestionFingerprint(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/^\[[^\]]+\]\s*/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Removes exact and near-duplicate questions (preserving first occurrence).
 */
export function deduplicateQuestionItems<T extends { id?: number; text?: string; prompt?: string }>(
  items: readonly T[]
): T[] {
  const seenIds = new Set<number>();
  const seenFingerprints = new Set<string>();
  const unique: T[] = [];

  for (const item of items) {
    if (typeof item.id === "number" && seenIds.has(item.id)) continue;
    const rawText = (item.text ?? item.prompt ?? "").trim();
    const fp = normalizeQuestionFingerprint(rawText);
    if (!fp || seenFingerprints.has(fp)) continue;

    if (typeof item.id === "number") seenIds.add(item.id);
    seenFingerprints.add(fp);
    unique.push(item);
  }

  return unique;
}

/**
 * Shuffles options deterministically with Fisher-Yates and updates `correctIndex`.
 */
export function shuffleOptionsWithCorrectIndex(
  options: readonly string[],
  correctIndex: number,
  seed: string | number
): ShuffledOptionsResult {
  if (!Array.isArray(options) || options.length === 0) {
    return { options: [], correctIndex: 0, order: [] };
  }
  const indices = options.map((_, i) => i);
  const shuffledOrder = seededFisherYatesShuffle(indices, seed);
  const newOptions = shuffledOrder.map((origIdx) => options[origIdx]);
  const mappedCorrect = shuffledOrder.indexOf(correctIndex);

  return {
    options: newOptions,
    correctIndex: mappedCorrect >= 0 ? mappedCorrect : 0,
    order: shuffledOrder,
  };
}

/**
 * Applies a previously persisted option permutation (if present) without losing original alignment.
 */
export function applyOptionOrder(
  options: readonly string[],
  correctIndex: number,
  order?: readonly number[] | null
): { options: string[]; correctIndex: number } {
  if (
    !order ||
    order.length !== options.length ||
    order.some((idx) => idx < 0 || idx >= options.length)
  ) {
    return { options: [...options], correctIndex };
  }
  const reordered = order.map((origIdx) => options[origIdx]);
  const mappedCorrect = order.indexOf(correctIndex);
  return {
    options: reordered,
    correctIndex: mappedCorrect >= 0 ? mappedCorrect : correctIndex,
  };
}

export function isMistakenQuestion(state: QuestionAttemptState | undefined): boolean {
  if (!state) return false;
  if (typeof state.needsRevision === "boolean") return state.needsRevision;
  return state.wrong > 0 && state.wrong >= state.correct;
}

/**
 * Validates that a loaded question has a positive ID, non-empty prompt text,
 * at least 2 non-empty options, and a valid integer correctIndex within bounds.
 */
export function validateSessionQuestion<T extends SelectableQuestionBase>(
  item: T | null | undefined
): { valid: boolean; reason?: string; resolvedCorrectIndex: number; resolvedOptions: string[] } {
  if (!item || typeof item !== "object") {
    return { valid: false, reason: "Missing question object", resolvedCorrectIndex: 0, resolvedOptions: [] };
  }
  if (typeof item.id !== "number" || !Number.isInteger(item.id) || item.id <= 0) {
    return { valid: false, reason: "Invalid or missing positive question id", resolvedCorrectIndex: 0, resolvedOptions: [] };
  }
  const rawText = (item.text ?? item.prompt ?? "").trim();
  if (!rawText) {
    return { valid: false, reason: "Empty question text", resolvedCorrectIndex: 0, resolvedOptions: [] };
  }
  const rawOpts = item.options ?? item.optionsJson;
  if (!Array.isArray(rawOpts) || rawOpts.length < 2) {
    return { valid: false, reason: "Question needs at least 2 options", resolvedCorrectIndex: 0, resolvedOptions: [] };
  }
  const cleanOpts = rawOpts.map((opt) => (typeof opt === "string" ? opt.trim() : ""));
  if (cleanOpts.some((opt) => !opt)) {
    return { valid: false, reason: "Question contains empty option text", resolvedCorrectIndex: 0, resolvedOptions: [] };
  }
  const rawCorrect =
    typeof item.correctIndex === "number"
      ? item.correctIndex
      : typeof item.correctAnswer === "number"
        ? item.correctAnswer
        : -1;
  if (!Number.isInteger(rawCorrect) || rawCorrect < 0 || rawCorrect >= cleanOpts.length) {
    return {
      valid: false,
      reason: `Out-of-range correctAnswer index (${String(rawCorrect)}) for ${cleanOpts.length} options`,
      resolvedCorrectIndex: 0,
      resolvedOptions: cleanOpts,
    };
  }
  return {
    valid: true,
    resolvedCorrectIndex: rawCorrect,
    resolvedOptions: cleanOpts,
  };
}

/**
 * Filters a raw question array to valid items, logging a warning for malformed entries instead of crashing.
 */
export function filterValidQuestions<T extends SelectableQuestionBase>(
  items: readonly T[],
  contextLabel = "question-loader"
): { validItems: T[]; skippedCount: number } {
  const validItems: T[] = [];
  let skippedCount = 0;
  for (const item of items) {
    const check = validateSessionQuestion(item);
    if (!check.valid) {
      skippedCount += 1;
      console.warn(`[${contextLabel}] Skipping invalid question`, {
        id: item?.id ?? null,
        reason: check.reason,
      });
      continue;
    }
    validItems.push(item);
  }
  return { validItems, skippedCount };
}

function getAttemptTimestampMs(state: QuestionAttemptState | undefined): number {
  if (!state || !state.lastAttemptedAt) return 0;
  const t =
    state.lastAttemptedAt instanceof Date
      ? state.lastAttemptedAt.getTime()
      : new Date(state.lastAttemptedAt).getTime();
  return Number.isFinite(t) ? t : 0;
}

/**
 * Sorts previously correctly-answered questions oldest-attempted-first for spaced repetition fallback,
 * breaking timestamp ties deterministically using a seeded shuffle.
 */
export function sortOldestAttemptedFirst<T extends SelectableQuestionBase>(
  items: readonly T[],
  historyByQuestionId: Map<number, QuestionAttemptState>,
  seed: string | number
): T[] {
  const tieBroken = seededFisherYatesShuffle(items, `${seed}:oldest-tie`);
  const rankMap = new Map<number, number>(tieBroken.map((item, idx) => [item.id, idx]));
  return [...tieBroken].sort((a, b) => {
    const timeDiff =
      getAttemptTimestampMs(historyByQuestionId.get(a.id)) -
      getAttemptTimestampMs(historyByQuestionId.get(b.id));
    if (timeDiff !== 0) return timeDiff;
    return (rankMap.get(a.id) ?? 0) - (rankMap.get(b.id) ?? 0);
  });
}

/**
 * Computes "X new / Y revision" pool counts for UI preview before starting a session.
 */
export function computePoolProgressCounts<T extends { id: number }>(
  pool: readonly T[],
  historyByQuestionId: Map<number, QuestionAttemptState>
): {
  totalUniquePool: number;
  newCount: number;
  revisionCount: number;
  masteredCount: number;
} {
  let newCount = 0;
  let revisionCount = 0;
  let masteredCount = 0;

  for (const item of pool) {
    const h = historyByQuestionId.get(item.id);
    if (isMistakenQuestion(h)) {
      revisionCount += 1;
    } else if (!h || !h.seen) {
      newCount += 1;
    } else {
      masteredCount += 1;
    }
  }

  return {
    totalUniquePool: pool.length,
    newCount,
    revisionCount,
    masteredCount,
  };
}

/**
 * Single Source of Truth Session Builder:
 * Builds the exact final question list for preview cards, start screens, quizzes, banks, and games.
 *
 * Priority fill order (zero intra-session repeats):
 * 1. Unseen questions (with ~20-30% mistaken questions mixed in for revision).
 * 2. Previously mistaken questions (tops up any unseen shortfall).
 * 3. Oldest-attempted correct questions (spaced-repetition fallback + cycle reset).
 * 4. If the valid deduplicated pool is still smaller than `requestedCount`, sets
 *    `actualCount = uniquePool.length` and attaches an explicit `shortfallReason`.
 */
export function buildSession<T extends SelectableQuestionBase>(
  mode: AttemptMode,
  filters: SessionFiltersSummary,
  requestedCount: number,
  context: {
    pool: readonly T[];
    historyByQuestionId: Map<number, QuestionAttemptState>;
    seed: string | number;
    mistakeRatio?: number;
  }
): BuiltQuestionSession<T> {
  const normalizedRequested = Math.max(1, Math.floor(Number.isFinite(requestedCount) ? requestedCount : 1));
  const { validItems, skippedCount } = filterValidQuestions(context.pool, `buildSession:${mode}`);
  const uniquePool = deduplicateQuestionItems(validItems);
  const ratio = Math.min(0.3, Math.max(0.2, context.mistakeRatio ?? 0.25));

  const unseen: T[] = [];
  const mistakes: T[] = [];
  const correctSeen: T[] = [];

  for (const q of uniquePool) {
    const h = context.historyByQuestionId.get(q.id);
    if (isMistakenQuestion(h)) {
      mistakes.push(q);
    } else if (!h || !h.seen) {
      unseen.push(q);
    } else {
      correctSeen.push(q);
    }
  }

  const newCountInPool = unseen.length;
  const revisionCountInPool = mistakes.length;
  const masteredCountInPool = correctSeen.length;

  const targetCount = Math.min(normalizedRequested, uniquePool.length);

  let cycleResetTriggered = false;
  let cycleResetIds: number[] = [];
  let newCountInSession = 0;
  let revisionCountInSession = 0;
  let fallbackCountInSession = 0;

  const picked: T[] = [];
  const pickedIds = new Set<number>();

  const pushUniqueWithTag = (
    list: readonly T[],
    limit: number,
    bucket: "new" | "revision" | "fallback"
  ) => {
    for (const q of list) {
      if (picked.length >= limit) break;
      if (pickedIds.has(q.id)) continue;
      pickedIds.add(q.id);
      picked.push(q);
      if (bucket === "new") newCountInSession += 1;
      else if (bucket === "revision") revisionCountInSession += 1;
      else fallbackCountInSession += 1;
    }
  };

  if (targetCount > 0 && uniquePool.length > 0) {
    const shuffledUnseen = seededFisherYatesShuffle(unseen, `${context.seed}:unseen`);
    const shuffledMistakes = seededFisherYatesShuffle(mistakes, `${context.seed}:mistakes`);
    const orderedCorrectOldestFirst = sortOldestAttemptedFirst(
      correctSeen,
      context.historyByQuestionId,
      context.seed
    );

    if (mode === "revise_mistakes") {
      const unseenMistakes = seededFisherYatesShuffle(
        mistakes.filter((m) => !context.historyByQuestionId.get(m.id)?.seen),
        `${context.seed}:umistakes`
      );
      const seenMistakes = sortOldestAttemptedFirst(
        mistakes.filter((m) => Boolean(context.historyByQuestionId.get(m.id)?.seen)),
        context.historyByQuestionId,
        `${context.seed}:smistakes`
      );
      pushUniqueWithTag(unseenMistakes, targetCount, "revision");
      pushUniqueWithTag(seenMistakes, targetCount, "revision");
    } else {
      // Reserve ~20-30% for mistaken items when mistakes exist
      const desiredMistakeSlots =
        shuffledMistakes.length > 0
          ? Math.min(
              shuffledMistakes.length,
              targetCount >= 4 ? Math.max(1, Math.round(targetCount * ratio)) : Math.min(1, targetCount)
            )
          : 0;

      // 1. Prioritize unseen questions first
      const primaryUnseenLimit = Math.max(0, targetCount - desiredMistakeSlots);
      pushUniqueWithTag(shuffledUnseen, primaryUnseenLimit, "new");

      // 2. Mix in ~20-30% previously mistaken questions
      pushUniqueWithTag(shuffledMistakes, picked.length + desiredMistakeSlots, "revision");

      // 3. Top up any remaining slots: (a) remaining unseen, (b) remaining mistakes, (c) oldest correct
      pushUniqueWithTag(shuffledUnseen, targetCount, "new");
      pushUniqueWithTag(shuffledMistakes, targetCount, "revision");

      if (picked.length < targetCount && orderedCorrectOldestFirst.length > 0) {
        cycleResetTriggered = true;
        cycleResetIds = correctSeen.map((q) => q.id);
        pushUniqueWithTag(orderedCorrectOldestFirst, targetCount, "fallback");
      }
    }
  }

  // Final deterministic shuffle across selected questions + options
  const finalSelected = seededFisherYatesShuffle(picked, `${context.seed}:final`);
  const optionOrders: Record<number, ShuffledOptionsResult> = {};

  for (const q of finalSelected) {
    const check = validateSessionQuestion(q);
    if (check.resolvedOptions.length >= 2) {
      optionOrders[q.id] = shuffleOptionsWithCorrectIndex(
        check.resolvedOptions,
        check.resolvedCorrectIndex,
        `${context.seed}:opts:${q.id}`
      );
    }
  }

  const actualCount = finalSelected.length;
  let shortfallReason: string | null = null;
  if (mode === "revise_mistakes") {
    if (actualCount === 0) {
      shortfallReason = "No mistaken questions to revise for this selection yet.";
    } else if (actualCount < normalizedRequested) {
      shortfallReason = `Only ${actualCount} mistake question${actualCount === 1 ? "" : "s"} need revision for this selection.`;
    }
  } else if (actualCount === 0) {
    shortfallReason = "No questions available for the selected filters yet.";
  } else if (actualCount < normalizedRequested) {
    shortfallReason = `Only ${actualCount} question${actualCount === 1 ? "" : "s"} available for this selection.`;
  }

  const parts: string[] = [];
  if (newCountInSession > 0) parts.push(`${newCountInSession} new`);
  if (revisionCountInSession > 0) parts.push(`${revisionCountInSession} revision`);
  if (fallbackCountInSession > 0) parts.push(`${fallbackCountInSession} spaced review`);
  const breakdown = parts.length > 0 ? ` (${parts.join(" + ")})` : "";
  const summaryLabel = `${actualCount} question${actualCount === 1 ? "" : "s"}${breakdown}`;

  return {
    mode,
    filters,
    requestedCount: normalizedRequested,
    actualCount,
    questions: finalSelected,
    selected: finalSelected,
    selectedIds: finalSelected.map((q) => q.id),
    newCountInSession,
    revisionCountInSession,
    fallbackCountInSession,
    newCountInPool,
    revisionCountInPool,
    masteredCountInPool,
    totalUniquePool: uniquePool.length,
    invalidSkippedCount: skippedCount,
    cycleResetTriggered,
    cycleResetIds,
    optionOrders,
    shortfallReason,
    summaryLabel,
  };
}

/**
 * Compatibility wrapper around `buildSession` for existing callers.
 */
export function selectQuestionsWithHistory<T extends SelectableQuestionBase>(params: {
  pool: readonly T[];
  historyByQuestionId: Map<number, QuestionAttemptState>;
  count: number;
  mode: AttemptMode;
  seed: string | number;
  mistakeRatio?: number;
  filters?: SessionFiltersSummary;
}): NoRepeatSelectionResult<T> {
  const session = buildSession(params.mode, params.filters ?? {}, params.count, {
    pool: params.pool,
    historyByQuestionId: params.historyByQuestionId,
    seed: params.seed,
    mistakeRatio: params.mistakeRatio,
  });

  return {
    selected: session.selected,
    selectedIds: session.selectedIds,
    newCountInPool: session.newCountInPool,
    revisionCountInPool: session.revisionCountInPool,
    totalUniquePool: session.totalUniquePool,
    cycleResetTriggered: session.cycleResetTriggered,
    cycleResetIds: session.cycleResetIds,
    optionOrders: session.optionOrders,
  };
}
