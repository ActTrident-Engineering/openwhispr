import { AUDIO_RETENTION_FOREVER_DAYS } from "./retention";

/**
 * Mutter's first-run choices, written to localStorage once, before the
 * settings store reads it (main.jsx imports this module first). Only keys the
 * profile has never stored are written, so nothing a user picked is replaced,
 * and the store's own defaults (and the migrations that read these keys) stay
 * as upstream wrote them.
 *
 * - Speech: bring-your-own-key Groq Whisper, not OpenWhispr Cloud.
 * - Clean-up: the same Groq key.
 * - Recordings: kept forever.
 * - Dark only.
 */
export const MUTTER_FIRST_RUN_DEFAULTS: Readonly<Record<string, string>> = {
  cloudTranscriptionMode: "byok",
  cloudTranscriptionProvider: "groq",
  cloudTranscriptionModel: "whisper-large-v3-turbo",
  transcriptionMode: "providers",
  cloudReasoningMode: "byok",
  cleanupCloudMode: "byok",
  cleanupMode: "providers",
  cleanupProvider: "groq",
  cleanupModel: "openai/gpt-oss-120b",
  audioRetentionDays: String(AUDIO_RETENTION_FOREVER_DAYS),
  theme: "dark",
};

export const MUTTER_DEFAULTS_APPLIED_KEY = "mutterDefaultsApplied";

type KeyValueStorage = Pick<Storage, "getItem" | "setItem">;

export function applyMutterFirstRunDefaults(storage: KeyValueStorage): boolean {
  if (storage.getItem(MUTTER_DEFAULTS_APPLIED_KEY) === "1") return false;
  for (const [key, value] of Object.entries(MUTTER_FIRST_RUN_DEFAULTS)) {
    if (storage.getItem(key) === null) storage.setItem(key, value);
  }
  storage.setItem(MUTTER_DEFAULTS_APPLIED_KEY, "1");
  return true;
}

try {
  if (typeof window !== "undefined" && typeof localStorage !== "undefined") {
    applyMutterFirstRunDefaults(localStorage);
  }
} catch {
  // Storage unavailable (private profile, tests): the store keeps its own defaults.
}
