import { forwardRef, useEffect, useRef, useState, type HTMLAttributes } from "react";
import { useTranslation } from "react-i18next";
import { ChevronUp, Mic, MicOff } from "lucide-react";
import { cn } from "../lib/utils";
import { createWaveformLevelTracker } from "../dictation/waveformMath";
import type { VoicePillState } from "../dictation/VoicePill";
import { MUTTER_PILL_FOOTPRINT } from "../../helpers/voicePillPresentation";

interface MutterPillProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  variant: "floating" | "panel";
  state: VoicePillState;
  getAudioLevel: () => number | null;
  expanded?: boolean;
  collapseToLogo?: boolean;
  waveformVisible?: boolean;
  waveformOnlyWhileRecording?: boolean;
  integratedWithPanel?: boolean;
  showExpandChevron?: boolean;
  isDragging?: boolean;
  horizontalDirection?: "left" | "right";
}

const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const MORPH = `250ms ${EASE}`;

const BAR_COUNT = 12;
const BAR_WIDTH = 3;
const BAR_GAP = 3;
const BAR_MIN = 3;
const BAR_MAX = 22;
// Centre-weighted so the bars read as a voice, not a meter.
const BAR_WEIGHT = Array.from({ length: BAR_COUNT }, (_, i) => {
  const x = (i + 0.5) / BAR_COUNT - 0.5;
  return 0.45 + 0.55 * Math.cos(x * Math.PI);
});

/** Live orange bars driven by the recorder's input level. */
function MutterWaveform({
  getLevel,
  active,
}: {
  getLevel: () => number | null;
  active: boolean;
}) {
  const barRefs = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    const bars = barRefs.current;
    if (!active) {
      for (const bar of bars) if (bar) bar.style.height = `${BAR_MIN}px`;
      return undefined;
    }
    const tracker = createWaveformLevelTracker(1);
    const reduced = Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
    const heights = new Array(BAR_COUNT).fill(BAR_MIN);
    let frame = 0;
    let last = 0;
    let lastPaint = 0;
    const paint = (now: number) => {
      const dt = last === 0 ? 1 / 60 : Math.min(0.25, (now - last) / 1000);
      last = now;
      const level = tracker.next(getLevel(), dt).normalized;
      // Reduced motion: repaint four times a second, no per-bar wobble.
      if (!reduced || now - lastPaint > 250) {
        lastPaint = now;
        for (let i = 0; i < BAR_COUNT; i += 1) {
          const wobble = reduced ? 1 : 0.72 + 0.28 * Math.sin(now / 140 + i * 1.7);
          const target = BAR_MIN + level * BAR_WEIGHT[i] * wobble * (BAR_MAX - BAR_MIN);
          const k = target > heights[i] ? 0.55 : 0.18; // fast attack, slow release
          heights[i] += (target - heights[i]) * (reduced ? 1 : k);
          const bar = bars[i];
          if (bar) bar.style.height = `${heights[i].toFixed(1)}px`;
        }
      }
      frame = requestAnimationFrame(paint);
    };
    frame = requestAnimationFrame(paint);
    return () => cancelAnimationFrame(frame);
  }, [active, getLevel]);

  return (
    <span
      className="flex h-full items-center justify-center"
      style={{ gap: BAR_GAP }}
      aria-hidden="true"
    >
      {Array.from({ length: BAR_COUNT }, (_, i) => (
        <span
          key={i}
          ref={(el) => {
            barRefs.current[i] = el;
          }}
          className="shrink-0 rounded-full bg-[#FF6B1A]"
          style={{ width: BAR_WIDTH, height: BAR_MIN }}
        />
      ))}
    </span>
  );
}

/** m:ss since recording started; resets each time recording begins. */
function useRecordingClock(recording: boolean): string {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!recording) return undefined;
    const start = Date.now();
    setSeconds(0);
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - start) / 1000)), 250);
    return () => clearInterval(timer);
  }, [recording]);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/**
 * The dictation pill. Idle it is a small handle; while recording it opens into
 * a capsule with an orange mic, live orange bars and a timer; while the text is
 * being prepared it reads "One second…". Same props as dictation/VoicePill so
 * App.jsx keeps every behaviour (drag, click, keyboard, menu, window shape).
 */
export const MutterPill = forwardRef<HTMLDivElement, MutterPillProps>(function MutterPill(
  {
    variant,
    state,
    getAudioLevel,
    expanded = false,
    collapseToLogo: _collapseToLogo = false,
    waveformVisible = true,
    waveformOnlyWhileRecording: _waveformOnlyWhileRecording = false,
    integratedWithPanel = false,
    showExpandChevron = false,
    isDragging = false,
    horizontalDirection = "right",
    className,
    style,
    ...props
  },
  ref
) {
  const { t } = useTranslation();
  const isRecording = state === "recording";
  const isUnavailable = state === "unavailable";
  const isBusy = state === "processing" || state === "thinking";
  const isHover = state === "hover";
  const open = isRecording || isUnavailable || isBusy || expanded || variant === "panel";
  const clock = useRecordingClock(isRecording || isUnavailable);
  const footprint = open
    ? MUTTER_PILL_FOOTPRINT.recording
    : isHover
      ? MUTTER_PILL_FOOTPRINT.hover
      : MUTTER_PILL_FOOTPRINT.idle;
  const headless = integratedWithPanel;

  return (
    <div
      ref={ref}
      className={cn("mutter-pill voice-pill-control relative shrink-0", className)}
      data-state={state}
      data-open={open || undefined}
      data-horizontal-direction={horizontalDirection}
      data-integrated-with-panel={integratedWithPanel || undefined}
      style={{
        width: footprint.width,
        height: footprint.height,
        cursor: isBusy ? "progress" : isDragging ? "grabbing" : "pointer",
        transition: `width ${MORPH}, height ${MORPH}`,
        ...style,
      }}
      {...props}
    >
      {/* Larger hit area around the small idle handle (still measured for the
          Windows click-through shape, so hover and drag work around it). */}
      {!open && <span aria-hidden="true" className="absolute -inset-x-3 -inset-y-2.5" />}
      <div
        className={cn(
          "absolute inset-0 flex items-center overflow-hidden rounded-full",
          headless ? "border border-transparent bg-transparent" : "border"
        )}
        style={{
          backgroundColor: headless
            ? "transparent"
            : open
              ? "#111111"
              : isHover
                ? "rgba(255,255,255,0.62)"
                : "rgba(255,255,255,0.30)",
          borderColor: headless || !open ? "transparent" : "rgba(255,255,255,0.14)",
          transition: `background-color ${MORPH}, border-color ${MORPH}`,
        }}
      >
        <div
          className="flex h-full w-full items-center gap-2.5 ps-2 pe-3.5"
          style={{
            opacity: open ? 1 : 0,
            transition: `opacity ${open ? "200ms 90ms" : "120ms"} ${EASE}`,
          }}
          aria-hidden={!open || undefined}
        >
          <span
            className={cn(
              "relative flex size-[30px] shrink-0 items-center justify-center rounded-full",
              isBusy || isUnavailable ? "bg-[#1F1F1F] text-[#A3A3A3]" : "bg-[#FF6B1A] text-black"
            )}
            style={{ transition: `background-color ${MORPH}, color ${MORPH}` }}
          >
            {showExpandChevron ? (
              <ChevronUp size={16} strokeWidth={2.4} />
            ) : isBusy ? (
              <span className="mutter-spinner size-3.5" />
            ) : isUnavailable ? (
              <MicOff size={15} strokeWidth={2.2} />
            ) : (
              <Mic size={15} strokeWidth={2.4} />
            )}
          </span>

          {isBusy ? (
            <span className="mutter-shimmer min-w-0 flex-1 truncate text-[13.5px] font-medium">
              {t("mutter.pill.processing")}
            </span>
          ) : isUnavailable ? (
            <span className="min-w-0 flex-1 truncate text-[13px] text-[#A3A3A3]">
              {t("mutter.pill.waitingForMic")}
            </span>
          ) : (
            <span className="flex h-full min-w-0 flex-1 items-center justify-center">
              <span
                className="h-full"
                style={{
                  opacity: waveformVisible ? 1 : 0,
                  transition: `opacity 150ms ${EASE}`,
                }}
              >
                <MutterWaveform getLevel={getAudioLevel} active={isRecording} />
              </span>
            </span>
          )}

          {isRecording && (
            <span className="mutter-mono w-[34px] shrink-0 text-end text-[12px] tabular-nums text-[#A3A3A3]">
              {clock}
            </span>
          )}
        </div>
      </div>
    </div>
  );
});
