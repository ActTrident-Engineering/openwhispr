import { useCallback, useEffect, useState } from "react";
import { MutterPill } from "./MutterPill";
import { LiquidCancelButton } from "../dictation/LiquidCancelButton";
import { MUTTER_PILL_FOOTPRINT } from "../../helpers/voicePillPresentation";
import type { VoicePillState } from "../dictation/VoicePill";

/**
 * DEV-ONLY preview of every dictation pill state, for screenshots in a plain
 * browser (`npm run dev:renderer`, then `/?pill-preview=1`, optionally
 * `&state=recording`). AppRouter only reaches this behind import.meta.env.DEV,
 * so production builds never include it.
 */
const STATES: Array<{ state: VoicePillState; label: string; cancel?: boolean }> = [
  { state: "idle", label: "Idle" },
  { state: "hover", label: "Hover" },
  { state: "recording", label: "Recording", cancel: true },
  { state: "processing", label: "Processing", cancel: true },
  { state: "unavailable", label: "Waiting for mic" },
];

export default function PillPreview() {
  const only = new URLSearchParams(window.location.search).get("state");
  const [t0] = useState(() => performance.now());
  // A fake voice: syllable-like bursts so the bars move as they would.
  const getAudioLevel = useCallback(() => {
    const s = (performance.now() - t0) / 1000;
    const syllable = Math.max(0, Math.sin(s * 7.3)) * (0.6 + 0.4 * Math.sin(s * 1.9));
    return 0.004 + 0.07 * syllable;
  }, [t0]);
  const [, force] = useState(0);
  useEffect(() => {
    document.documentElement.classList.add("dark");
    const id = setInterval(() => force((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const shown = only ? STATES.filter((item) => item.state === only) : STATES;
  return (
    <div className="min-h-screen bg-[#0B0B0B] p-10 text-white">
      <div className="flex flex-col gap-9">
        {shown.map(({ state, label, cancel }) => (
          <div key={state} className="flex items-center gap-8">
            <span className="mutter-kicker w-40 shrink-0">{label}</span>
            <div className="flex h-[60px] items-center">
              <div className="relative flex items-center">
                <MutterPill variant="floating" state={state} getAudioLevel={getAudioLevel} />
                {cancel && (
                  <LiquidCancelButton
                    visible
                    fused={false}
                    pillWidth={MUTTER_PILL_FOOTPRINT.recording.width}
                    pillHeight={MUTTER_PILL_FOOTPRINT.recording.height}
                    pillState={state}
                    ariaLabel="Cancel"
                    onCancel={() => {}}
                  />
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
