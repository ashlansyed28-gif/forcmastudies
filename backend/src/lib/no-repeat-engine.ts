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
 * Core No-Repeat Question Engine:
 * 1. Deduplicates pool.
 * 2. Separates Unseen, Mistaken (~20-30% revision mix), and Correct-Seen items.
 * 3. Prioritizes unseen questions first + ~25% mistaken questions for spaced reinforcement.
 * 4. Triggers a cycle reset only once unseen items are exhausted (resetting `seen` for
 *    correctly answered questions while keeping mistaken questions as priority).
 * 5. Never repeats a question within the same session and shuffles both questions and options
 *    with a seeded Fisher-Yates shuffle.
 */
export function selectQuestionsWithHistory<T extends SelectableQuestionBase>(params: {
  pool: readonly T[];
  historyByQuestionId: Map<number, QuestionAttemptState>;
  count: number;
  mode: AttemptMode;
  seed: string | number;
  mistakeRatio?: number;
}): NoRepeatSelectionResult<T> {
  const uniquePool = deduplicateQuestionItems(params.pool);
  const count = Math.max(0, Math.min(params.count, uniquePool.length));
  const ratio = Math.min(0.3, Math.max(0.2, params.mistakeRatio ?? 0.25));

  const unseen: T[] = [];
  const mistakes: T[] = [];
  const correctSeen: T[] = [];

  for (const q of uniquePool) {
    const h = params.historyByQuestionId.get(q.id);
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

  let cycleResetTriggered = false;
  let cycleResetIds: number[] = [];

  const picked: T[] = [];
  const pickedIds = new Set<number>();

  const pushUnique = (list: T[], limit: number) => {
    for (const q of list) {
      if (picked.length >= limit) break;
      if (pickedIds.has(q.id)) continue;
      pickedIds.add(q.id);
      picked.push(q);
    }
  };

  if (count > 0 && uniquePool.length > 0) {
    if (params.mode === "revise_mistakes") {
      const unseenMistakes = seededFisherYatesShuffle(
        mistakes.filter((m) => !params.historyByQuestionId.get(m.id)?.seen),
        `${params.seed}:umistakes`
      );
      const seenMistakes = seededFisherYatesShuffle(
        mistakes.filter((m) => Boolean(params.historyByQuestionId.get(m.id)?.seen)),
        `${params.seed}:smistakes`
      );
      pushUnique(unseenMistakes, count);
      pushUnique(seenMistakes, count);
    } else {
      const shuffledMistakes = seededFisherYatesShuffle(mistakes, `${params.seed}:mistakes`);
      let workingUnseen = seededFisherYatesShuffle(unseen, `${params.seed}:unseen`);

      // When the unseen pool is exhausted, reset seen status for correctly answered questions
      if (workingUnseen.length === 0 && correctSeen.length > 0) {
        cycleResetTriggered = true;
        cycleResetIds = correctSeen.map((q) => q.id);
        workingUnseen = seededFisherYatesShuffle(correctSeen, `${params.seed}:cycle-reset`);
      }

      // Target 20-30% previously mistaken questions (only when mistakes exist)
      const desiredMistakeSlots =
        shuffledMistakes.length > 0
          ? Math.min(
              shuffledMistakes.length,
              count >= 4 ? Math.max(1, Math.round(count * ratio)) : Math.min(1, count)
            )
          : 0;

      // Reserve slots: first take up to (count - desiredMistakeSlots) unseen so unseen stay primary
      const primaryUnseenLimit = Math.max(0, count - desiredMistakeSlots);
      pushUnique(workingUnseen, primaryUnseenLimit);
      pushUnique(shuffledMistakes, picked.length + desiredMistakeSlots);

      // If mistakes or unseen fell short of count, fill remaining slots cleanly without duplicates
      pushUnique(workingUnseen, count);

      if (picked.length < count && !cycleResetTriggered && correctSeen.length > 0) {
        cycleResetTriggered = true;
        cycleResetIds = correctSeen.map((q) => q.id);
        const resetShuffled = seededFisherYatesShuffle(correctSeen, `${params.seed}:overflow-reset`);
        pushUnique(resetShuffled, count);
      }

      if (picked.length < count) {
        pushUnique(shuffledMistakes, count);
      }
    }
  }

  // Final deterministic shuffle of selected questions so mistakes are naturally mixed in
  const finalSelected = seededFisherYatesShuffle(picked, `${params.seed}:final`);
  const optionOrders: Record<number, ShuffledOptionsResult> = {};

  for (const q of finalSelected) {
    const rawOpts = q.options ?? q.optionsJson;
    if (Array.isArray(rawOpts) && rawOpts.length > 1) {
      optionOrders[q.id] = shuffleOptionsWithCorrectIndex(
        rawOpts,
        q.correctIndex ?? 0,
        `${params.seed}:opts:${q.id}`
      );
    }
  }

  return {
    selected: finalSelected,
    selectedIds: finalSelected.map((q) => q.id),
    newCountInPool,
    revisionCountInPool,
    totalUniquePool: uniquePool.length,
    cycleResetTriggered,
    cycleResetIds,
    optionOrders,
  };
}
