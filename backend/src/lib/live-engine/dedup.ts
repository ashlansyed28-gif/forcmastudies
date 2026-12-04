const STOPWORDS = new Set([
  "the", "is", "are", "was", "were", "a", "an", "of", "in", "on", "to", "for",
  "and", "or", "which", "what", "when", "where", "how", "following", "under", "with",
]);

const ABBREVIATIONS: Record<string, string> = {
  sec: "section",
  dept: "department",
  govt: "government",
  mgmt: "management",
  acct: "accounting",
  qty: "quantity",
  amt: "amount",
};

export function tokenizeNormalized(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .map((w) => ABBREVIATIONS[w] ?? w)
    .filter((w) => w.length > 1 && !STOPWORDS.has(w));
}

export function computeTextSimilarity(a: string, b: string): number {
  const tokensA = new Set(tokenizeNormalized(a));
  const tokensB = new Set(tokenizeNormalized(b));
  if (tokensA.size === 0 || tokensB.size === 0) return 0;

  let intersection = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) intersection += 1;
  }

  const total = tokensA.size + tokensB.size;
  return total === 0 ? 0 : (2 * intersection) / total;
}

export function findHighestSimilarity(
  candidateText: string,
  existingTexts: string[]
): { maxSimilarity: number; isDuplicate: boolean } {
  let maxSimilarity = 0;
  for (const existing of existingTexts) {
    const sim = computeTextSimilarity(candidateText, existing);
    if (sim > maxSimilarity) maxSimilarity = sim;
  }
  return {
    maxSimilarity: Math.round(maxSimilarity * 100) / 100,
    isDuplicate: maxSimilarity >= 0.72,
  };
}
