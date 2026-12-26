import { useShallow } from "zustand/react/shallow";
import { useSettingsStore } from "../../stores/settingsStore";

const KEY_FIELD: Record<string, string> = {
  zoom: "zoomScribeApiKey",
  custom: "customTranscriptionApiKey",
};

/** True while dictation has nowhere to send audio: no key for the chosen provider. */
export function useSpeechSetupNeeded(): { needed: boolean; provider: string } {
  return useSettingsStore(
    useShallow((s) => {
      const state = s as unknown as Record<string, unknown>;
      const provider = String(state.cloudTranscriptionProvider || "groq");
      if (s.transcriptionMode === "local" || s.transcriptionMode === "self-hosted") {
        return { needed: false, provider };
      }
      if (s.transcriptionMode === "openwhispr") return { needed: true, provider };
      const field = KEY_FIELD[provider] ?? `${provider}ApiKey`;
      const key = state[field];
      return { needed: typeof key === "string" ? key.trim() === "" : false, provider };
    })
  );
}
