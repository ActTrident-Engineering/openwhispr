import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { History as HistoryIcon, Search, Trash2, X } from "lucide-react";
import type { TranscriptionItem } from "../../types/electron";
import { Chips, EmptyState, Kicker, ListBlock, MButton, PageHeader } from "./ui";
import { HistoryRow, type HistoryRowHandlers } from "./HistoryRow";
import { dayBucket, groupByDay, itemDate, useAudioPlayback } from "./historyUtils";

type Filter = "all" | "today" | "week" | "failed";

export default function HistoryPage({
  history,
  isLoading,
  handlers,
  onClearAll,
}: {
  history: TranscriptionItem[];
  isLoading: boolean;
  handlers: HistoryRowHandlers;
  onClearAll: () => void;
}) {
  const { t, i18n } = useTranslation();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const playback = useAudioPlayback();

  const now = useMemo(() => new Date(), []);
  const weekAgo = now.getTime() - 7 * 86_400_000;
  const counts = useMemo(
    () => ({
      all: history.length,
      today: history.filter((item) => dayBucket(itemDate(item), now) === "today").length,
      week: history.filter((item) => itemDate(item).getTime() >= weekAgo).length,
      failed: history.filter((item) => item.status === "failed").length,
    }),
    [history, now, weekAgo]
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return history.filter((item) => {
      if (filter === "today" && dayBucket(itemDate(item), now) !== "today") return false;
      if (filter === "week" && itemDate(item).getTime() < weekAgo) return false;
      if (filter === "failed" && item.status !== "failed") return false;
      if (!needle) return true;
      return (
        item.text?.toLocaleLowerCase().includes(needle) ||
        item.raw_text?.toLocaleLowerCase().includes(needle)
      );
    });
  }, [history, query, filter, now, weekAgo]);

  const groups = useMemo(() => groupByDay(filtered, now), [filtered, now]);

  const dayLabel = (bucket: string, date: Date) =>
    bucket === "today"
      ? t("mutter.history.today")
      : bucket === "yesterday"
        ? t("mutter.history.yesterday")
        : date.toLocaleDateString(i18n.language, {
            weekday: "long",
            day: "numeric",
            month: "long",
          });

  return (
    <div className="mx-auto w-full max-w-[920px] px-11 pb-16 pt-9">
      <PageHeader
        title={t("mutter.history.title")}
        subtitle={t("mutter.history.subtitle")}
        right={
          history.length > 0 ? (
            <MButton size="sm" variant="ghost" icon={Trash2} onClick={onClearAll}>
              {t("mutter.history.clearAll")}
            </MButton>
          ) : undefined
        }
      />

      <div
        className="mutter-rise mt-7 flex flex-wrap items-center gap-3"
        style={{ ["--i" as string]: 1 }}
      >
        <label className="relative flex h-10 min-w-[240px] flex-1 items-center rounded-full border border-white/[0.08] bg-[#111111] transition-colors focus-within:border-white/[0.2]">
          <Search
            size={15}
            strokeWidth={1.8}
            className="ms-4 shrink-0 text-[#737373]"
            aria-hidden="true"
          />
          <input
            dir="auto"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("mutter.history.searchPlaceholder")}
            aria-label={t("mutter.history.searchPlaceholder")}
            className="input-inline h-full min-w-0 flex-1 bg-transparent px-3 text-[14px] text-white placeholder:text-[#737373] outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label={t("mutter.history.clearSearch")}
              className="me-2 flex size-7 items-center justify-center rounded-full text-[#8A8A8A] hover:bg-white/[0.06] hover:text-white"
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
        </label>
        <Chips<Filter>
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: t("mutter.history.filters.all"), count: counts.all },
            { value: "today", label: t("mutter.history.filters.today"), count: counts.today },
            { value: "week", label: t("mutter.history.filters.week"), count: counts.week },
            { value: "failed", label: t("mutter.history.filters.failed"), count: counts.failed },
          ]}
        />
      </div>

      <div className="mt-8 space-y-8">
        {isLoading && history.length === 0 ? (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-[64px] animate-pulse rounded-2xl bg-[#111111]" />
            ))}
          </div>
        ) : groups.length === 0 ? (
          <EmptyState
            icon={HistoryIcon}
            title={
              query || filter !== "all"
                ? t("mutter.history.noMatches")
                : t("mutter.history.emptyTitle")
            }
            body={
              query || filter !== "all"
                ? t("mutter.history.noMatchesBody")
                : t("mutter.history.emptyBody")
            }
          />
        ) : (
          groups.map((group, index) => (
            <section
              key={group.key}
              className="mutter-rise"
              style={{ ["--i" as string]: Math.min(index + 2, 6) }}
            >
              <Kicker
                rule
                className="mb-3"
                right={
                  <span className="mutter-mono text-[11px] text-[#737373]">
                    {group.items.length}
                  </span>
                }
              >
                {dayLabel(group.bucket, group.date)}
              </Kicker>
              <ListBlock>
                {group.items.map((item) => (
                  <HistoryRow key={item.id} item={item} playback={playback} handlers={handlers} />
                ))}
              </ListBlock>
            </section>
          ))
        )}
      </div>
    </div>
  );
}
