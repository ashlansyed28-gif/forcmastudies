"use client";

const MIGRATION_FLAG_KEY = "skillprep_progress_migration_v2";
const LEGACY_KEYS_TO_CLEAR = [
  "skillprep_seen_questions",
  "skillprep_quiz_seen",
  "skillprep_seen_map",
  "skillprep_attempt_seen_ids",
  "skillprep_bank_seen",
  "skillprep_mock_seen",
];

/**
 * One-time client migration clearing stale localStorage "seen" caches from earlier versions
 * while keeping auth, theme, and track preferences intact.
 */
export function runOneTimeClientProgressMigration(): void {
  if (typeof window === "undefined") return;
  try {
    if (window.localStorage.getItem(MIGRATION_FLAG_KEY) === "done") return;

    for (const key of LEGACY_KEYS_TO_CLEAR) {
      window.localStorage.removeItem(key);
    }

    // Clear any prefixed legacy seen keys without touching current settings
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && /^skillprep_.*_seen(_v1)?$/i.test(k)) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      window.localStorage.removeItem(k);
    }

    window.localStorage.setItem(MIGRATION_FLAG_KEY, "done");
  } catch {
    // Ignore storage access errors in restricted private browsing modes
  }
}
