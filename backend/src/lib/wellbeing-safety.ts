export const TELE_MANAS_HELPLINE = "14416";
export const TELE_MANAS_ALT = "1-800-891-4416";

const CRISIS_PATTERNS: RegExp[] = [
  /\bkill\s*(my\s*self|myself)\b/i,
  /\bsuicid(e|al)\b/i,
  /\bend\s*(my\s*life|it\s*all)\b/i,
  /\bself[\s-]*harm\b/i,
  /\bhurt\s*myself\b/i,
  /\bcut\s*myself\b/i,
  /\bwant\s*to\s*die\b/i,
  /\bno\s*reason\s*to\s*live\b/i,
  /\bbetter\s*off\s*dead\b/i,
  /\boverdose\b/i,
];

/**
 * Checks if a wellbeing check-in note suggests serious distress or self-harm.
 * When true, normal AI coaching MUST stop and show India's Tele-MANAS helpline.
 */
export function detectCrisisDistress(text: string | null | undefined): boolean {
  if (!text) return false;
  const normalized = text.trim();
  if (!normalized) return false;
  return CRISIS_PATTERNS.some((pattern) => pattern.test(normalized));
}

export function getCrisisSupportMessage(): string {
  return [
    "It sounds like you're carrying a really heavy weight right now, and your safety matters more than any exam or study goal.",
    "Please reach out right now to someone you trust—a parent, friend, teacher, or college counsellor—so you don't have to face this alone.",
    `You can also call India's free, 24/7 confidential mental health helpline **Tele-MANAS** at **${TELE_MANAS_HELPLINE}** (or **${TELE_MANAS_ALT}**).`,
    "If you are in immediate danger, please contact local emergency services (112) or go to the nearest hospital.",
  ].join("\n\n");
}
