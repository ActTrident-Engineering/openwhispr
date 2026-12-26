import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowRight, KeyRound, Mic } from "lucide-react";
import type { TranscriptionItem } from "../../types/electron";
import { useHotkey } from "../../hooks/useHotkey";
import { useSettingsStore } from "../../stores/settingsStore";
import { formatHotkeyListLabel } from "../../utils/hotkeys";
import { EmptyState, Keycap, Kicker, ListBlock, MButton } from "./ui";
import { HistoryRow, type HistoryRowHandlers } from "./HistoryRow";
import { computeStats, formatSaved, useAudioPlayback } from "./historyUtils";
import { useSpeechSetupNeeded } from "./useSpeechSetupNeeded";

/** Counts up once, 700ms ease-out (skipped under reduced motion). */
function useCountUp(target: number, duration = 700): number {
  const [value, setValue] = useState(target);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
      setValue(target);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      setValue(Math.round(target * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);
  return value;
}

function StatCard({
  label,
  value,
  unit,
  accent = false,
  hint,
  index,
}: {
  label: string;
  value: number;
  unit?: string;
  accent?: boolean;
  hint?: string;
  index: number;
}) {
  const shown = useCountUp(value);
  return (
    <div
      className="mutter-rise rounded-2xl border border-white/[0.08] bg-[#111111] px-5 pb-5 pt-4"
      style={{ ["--i" as string]: index }}
    >
      <Kicker>{label}</Kicker>
      <p
        className={`mt-5 text-[40px] font-semibold leading-none tracking-[-0.03em] tabular-nums ${
          accent ? "text-[#FF6B1A]" : "text-white"
        }`}
      >
        {shown.toLocaleString()}
        {unit && <span className="ms-0.5 text-[26px] tracking-[-0.02em]">{unit}</span>}
      </p>
      {hint && <p className="mt-2 text-[12.5px] text-[#737373]">{hint}</p>}
    </div>
  );
}

export default function HomeView({
  history,
  isLoading,
  handlers,
  onOpenHistory,
  onOpenSpeechSettings,
}: {
  history: TranscriptionItem[];
  isLoading: boolean;
  handlers: HistoryRowHandlers;
  onOpenHistory: () => void;
  onOpenSpeechSettings: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { hotkey } = useHotkey();
  const activationMode = useSettingsStore((s) => s.activationMode);
  const setup = useSpeechSetupNeeded();
  const playback = useAudioPlayback();
  const stats = useMemo(() => computeStats(history), [history]);
  const saved = formatSaved(stats.secondsSaved);
  const recent = history.slice(0, 5);

  const now = new Date();
  const hour = now.getHours();
  const greeting =
    hour < 5
      ? t("mutter.home.greetingNight")
      : hour < 12
        ? t("mutter.home.greetingMorning")
        : hour < 18
          ? t("mutter.home.greetingAfternoon")
          : t("mutter.home.greetingEvening");
  const dateLabel = now.toLocaleDateString(i18n.language, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const keys = formatHotkeyListLabel(hotkey)
    .split(" / ")[0]
    .split("+")
    .map((key) => key.trim())
    .filter(Boolean);

  return (
    <div className="mx-auto w-full max-w-[920px] px-11 pb-16 pt-9">
      <header className="mutter-fade">
        <div className="mutter-kicker mb-2.5">{dateLabel}</div>
        <h1 className="mutter-title text-[33px] leading-[1.05]">{greeting}</h1>
      </header>

      <div className="mt-8 grid grid-cols-3 gap-3">
        <StatCard index={1} label={t("mutter.home.wordsToday")} value={stats.wordsToday} />
        <StatCard
          index={2}
          label={t("mutter.home.timeSaved")}
          value={Number(saved.value) || 0}
          unit={saved.unit}
          accent
          hint={t("mutter.home.timeSavedHint")}
        />
        <StatCard
          index={3}
          label={t("mutter.home.streak")}
          value={stats.streakDays}
          hint={t("mutter.home.streakHint", { count: stats.streakDays })}
        />
      </div>

      {setup.needed ? (
        <div
          className="mutter-rise mt-3 flex items-center gap-4 rounded-2xl border border-white/[0.08] bg-[#111111] px-5 py-4"
          style={{ ["--i" as string]: 4 }}
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-[#181818] text-white">
            <KeyRound size={18} strokeWidth={1.8} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold tracking-[-0.01em] text-white">
              {t("mutter.home.setupTitle")}
            </p>
            <p className="mt-0.5 text-[13.5px] text-[#A3A3A3]">{t("mutter.home.setupBody")}</p>
          </div>
          <MButton
            variant="primary"
            size="md"
            iconRight={ArrowRight}
            onClick={onOpenSpeechSettings}
          >
            {t("mutter.home.setupAction")}
          </MButton>
        </div>
      ) : (
        <div
          className="mutter-rise mt-3 flex items-center gap-5 rounded-2xl border border-white/[0.08] bg-[#111111] px-5 py-4"
          style={{ ["--i" as string]: 4 }}
        >
          <div className="flex items-center gap-1.5">
            {keys.map((key, index) => (
              <span key={`${key}-${index}`} className="flex items-center gap-1.5">
                {index > 0 && <span className="text-[#737373]">+</span>}
                <Keycap>{key}</Keycap>
              </span>
            ))}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold tracking-[-0.01em] text-white">
              {activationMode === "push" ? t("mutter.home.howHold") : t("mutter.home.howTap")}
            </p>
            <p className="mt-0.5 text-[13.5px] text-[#A3A3A3]">{t("mutter.home.howBody")}</p>
          </div>
        </div>
      )}

      <section className="mutter-rise mt-10" style={{ ["--i" as string]: 5 }}>
        <Kicker
          rule
          className="mb-3"
          right={
            history.length > 0 ? (
              <MButton
                size="sm"
                variant="ghost"
                iconRight={ArrowRight}
                onClick={onOpenHistory}
                className="h-7 px-2.5 text-[13px]"
              >
                {t("mutter.home.viewAll")}
              </MButton>
            ) : undefined
          }
        >
          {t("mutter.home.recent")}
        </Kicker>
        {isLoading && history.length === 0 ? (
          <div className="h-[180px] animate-pulse rounded-2xl bg-[#111111]" />
        ) : recent.length === 0 ? (
          <ListBlock>
            <EmptyState
              icon={Mic}
              title={t("mutter.home.emptyTitle")}
              body={t("mutter.home.emptyBody")}
            />
          </ListBlock>
        ) : (
          <ListBlock>
            {recent.map((item) => (
              <HistoryRow
                key={item.id}
                item={item}
                playback={playback}
                handlers={handlers}
                compact
              />
            ))}
          </ListBlock>
        )}
      </section>
    </div>
  );
}
