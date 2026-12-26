import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Copy,
  FolderOpen,
  MicOff,
  MoreHorizontal,
  Pause,
  Play,
  RotateCcw,
  Trash2,
} from "lucide-react";
import type { TranscriptionItem } from "../../types/electron";
import { cn } from "../lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { getCachedPlatform, showInFolderLabelKey } from "../../utils/platform";
import { countWords, formatDuration, itemDate } from "./historyUtils";
import { IconButton, Kicker, MButton } from "./ui";

const platform = getCachedPlatform();

export interface HistoryRowHandlers {
  onCopy: (text: string) => void;
  onDelete: (id: number) => void;
  onShowAudioInFolder?: (id: number) => void;
  onRetry?: (id: number, options?: { isRecover?: boolean }) => Promise<void>;
}

export interface PlaybackState {
  playingId: number | null;
  loadingId: number | null;
  progress: number;
  toggle: (id: number) => void;
}

/** Words fade in one by one (rise 5px, grey → white). Long texts cap the stagger. */
export function WordReveal({ text, className }: { text: string; className?: string }) {
  const words = text.split(/(\s+)/);
  let index = 0;
  return (
    <p className={cn("whitespace-pre-wrap wrap-break-word", className)}>
      {words.map((part, i) => {
        if (/^\s+$/.test(part) || part === "") return part;
        const w = Math.min(index++, 36);
        return (
          <span key={i} className="mutter-word" style={{ ["--w" as string]: w }}>
            {part}
          </span>
        );
      })}
    </p>
  );
}

export function HistoryRow({
  item,
  playback,
  handlers,
  compact = false,
}: {
  item: TranscriptionItem;
  playback: PlaybackState;
  handlers: HistoryRowHandlers;
  compact?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const [retrying, setRetrying] = useState(false);

  const isFailed = item.status === "failed";
  const isDiscarded = item.status === "discarded";
  const hasAudio = item.has_audio === 1;
  const text = item.text?.trim() ?? "";
  const raw = item.raw_text?.trim() ?? "";
  const showRaw = raw !== "" && raw !== text;
  const words = countWords(text);
  const time = itemDate(item).toLocaleTimeString(i18n.language, {
    hour: "numeric",
    minute: "2-digit",
  });
  const playing = playback.playingId === item.id;
  const loading = playback.loadingId === item.id;

  const retry = async () => {
    if (!handlers.onRetry || retrying) return;
    setRetrying(true);
    try {
      await handlers.onRetry(item.id, { isRecover: isDiscarded });
    } finally {
      setRetrying(false);
    }
  };

  const title = text
    ? text
    : isFailed
      ? t("mutter.history.failedTitle")
      : isDiscarded
        ? t("mutter.history.discardedTitle")
        : t("mutter.history.emptyTitle");

  return (
    <div
      className={cn(
        "group/row relative transition-colors duration-150",
        expanded ? "bg-[#1F1F1F]" : "hover:bg-white/[0.025]"
      )}
    >
      <div className={cn("flex items-center gap-3.5 px-4", compact ? "py-2.5" : "py-3")}>
        <button
          type="button"
          onClick={() => hasAudio && playback.toggle(item.id)}
          disabled={!hasAudio}
          aria-label={
            hasAudio
              ? playing
                ? t("mutter.history.pause")
                : t("mutter.history.play")
              : t("mutter.history.noAudio")
          }
          title={hasAudio ? undefined : t("mutter.history.noAudio")}
          className={cn(
            "mutter-press relative flex size-10 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B1A]/45",
            playing
              ? "bg-[#FF6B1A] text-black"
              : hasAudio
                ? "bg-[#1C1C1C] text-white hover:bg-[#262626]"
                : "bg-[#151515] text-[#5A5A5A]"
          )}
        >
          {loading ? (
            <span className="mutter-spinner size-4" aria-hidden="true" />
          ) : playing ? (
            <Pause size={15} fill="currentColor" strokeWidth={0} aria-hidden="true" />
          ) : hasAudio ? (
            <Play
              size={15}
              fill="currentColor"
              strokeWidth={0}
              className="ms-0.5"
              aria-hidden="true"
            />
          ) : (
            <MicOff size={15} strokeWidth={1.8} aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setExpanded((open) => !open)}
          aria-expanded={expanded}
          className="min-w-0 flex-1 text-start outline-none"
        >
          <span
            className={cn(
              "block truncate text-[15px] font-medium tracking-[-0.01em]",
              text ? "text-white" : isFailed ? "text-[#FF7B7B]" : "text-[#A3A3A3]"
            )}
          >
            {title}
          </span>
          <span className="mt-0.5 flex items-center gap-1.5 text-[13px] text-[#8A8A8A]">
            {isFailed && !text ? (
              <span className="truncate">
                {item.error_message || t("mutter.history.failedHint")}
              </span>
            ) : (
              <span className="mutter-mono text-[12px]">
                {t("mutter.history.words", { count: words })}
              </span>
            )}
            {item.audio_duration_ms ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="mutter-mono text-[12px]">
                  {formatDuration(item.audio_duration_ms)}
                </span>
              </>
            ) : null}
            {item.route_kind === "translation" && (
              <>
                <span aria-hidden="true">·</span>
                <span>{t("mutter.history.translated")}</span>
              </>
            )}
          </span>
        </button>

        <span className="mutter-mono hidden shrink-0 text-[12px] text-[#737373] sm:block">
          {time}
        </span>

        <div className="flex shrink-0 items-center gap-1">
          {hasAudio && handlers.onRetry && (
            <MButton
              size="sm"
              variant="quiet"
              icon={RotateCcw}
              loading={retrying}
              onClick={retry}
              className={cn(
                "h-8 px-3 text-[13px]",
                // Failed rows always show it; on others it appears with the row.
                !isFailed &&
                  compact &&
                  "opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100"
              )}
              aria-label={t("mutter.history.retryLabel")}
            >
              {isDiscarded ? t("mutter.history.recover") : t("mutter.history.retry")}
            </MButton>
          )}
          {text && (
            <IconButton
              icon={Copy}
              label={t("mutter.history.copy")}
              size={32}
              onClick={() => handlers.onCopy(item.text)}
            />
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={t("mutter.history.more")}
                className="mutter-press flex size-8 items-center justify-center rounded-full text-[#A3A3A3] outline-none hover:bg-white/[0.06] hover:text-white data-[state=open]:bg-white/[0.06]"
              >
                <MoreHorizontal size={16} strokeWidth={1.8} aria-hidden="true" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-[200px]">
              {showRaw && (
                <DropdownMenuItem onSelect={() => handlers.onCopy(raw)}>
                  <Copy size={14} className="me-2" aria-hidden="true" />
                  {t("mutter.history.copyRaw")}
                </DropdownMenuItem>
              )}
              {hasAudio && handlers.onShowAudioInFolder && (
                <DropdownMenuItem onSelect={() => handlers.onShowAudioInFolder?.(item.id)}>
                  <FolderOpen size={14} className="me-2" aria-hidden="true" />
                  {t(showInFolderLabelKey(platform))}
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                onSelect={() => handlers.onDelete(item.id)}
                className="text-[#FF6B6B] focus:text-[#FF6B6B]"
              >
                <Trash2 size={14} className="me-2" aria-hidden="true" />
                {t("mutter.history.delete")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {playing && (
        <div className="absolute inset-x-4 bottom-0 h-[2px] overflow-hidden rounded-full bg-white/[0.06]">
          <div
            className="h-full rounded-full bg-[#FF6B1A]"
            style={{ width: `${Math.round(playback.progress * 1000) / 10}%` }}
          />
        </div>
      )}

      {expanded && (
        <div className="mutter-fade space-y-4 px-4 pb-5 ps-[70px]">
          {text ? (
            <WordReveal text={text} className="text-[15.5px] leading-[1.65] text-[#EDEDED]" />
          ) : (
            <p className="text-[14px] text-[#A3A3A3]">
              {isFailed
                ? item.error_message || t("mutter.history.failedHint")
                : t("mutter.history.emptyTitle")}
            </p>
          )}
          {showRaw && (
            <div className="border-s border-white/[0.14] ps-4">
              <Kicker className="mb-2">{t("mutter.history.whatYouSaid")}</Kicker>
              <p className="whitespace-pre-wrap wrap-break-word text-[14px] leading-[1.6] text-[#8A8A8A]">
                {raw}
              </p>
            </div>
          )}
          <div className="mutter-mono text-[11.5px] text-[#737373]">
            {[item.provider, item.model].filter(Boolean).join(" · ")}
          </div>
        </div>
      )}
    </div>
  );
}
