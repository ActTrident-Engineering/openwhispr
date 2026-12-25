import { useCallback, useEffect, useRef, useState } from "react";
import type { TranscriptionItem } from "../../types/electron";

// Rows store SQLite UTC timestamps without a zone ("2026-12-25 10:04:00").
export function itemDate(item: TranscriptionItem): Date {
  const raw = item.timestamp || item.created_at || "";
  const iso = raw.includes("T") ? raw : raw.replace(" ", "T");
  const date = new Date(/Z|[+-]\d\d:?\d\d$/.test(iso) ? iso : `${iso}Z`);
  return Number.isNaN(date.getTime()) ? new Date(0) : date;
}

export function countWords(text: string | null | undefined): number {
  if (!text) return 0;
  const trimmed = text.trim();
  if (!trimmed) return 0;
  // Scripts without spaces between words (Chinese, Japanese, Thai) count by character.
  const spaceless = trimmed.match(/[぀-ヿ㐀-鿿฀-๿]/g)?.length ?? 0;
  const spaced = trimmed
    .replace(/[぀-ヿ㐀-鿿฀-๿]/g, " ")
    .split(/\s+/)
    .filter(Boolean).length;
  return spaced + spaceless;
}

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

const TYPING_WPM = 40;

export interface DictationStats {
  wordsToday: number;
  /** Seconds saved against typing at 40 wpm, across the loaded history. */
  secondsSaved: number;
  streakDays: number;
  totalWords: number;
}

export function computeStats(items: TranscriptionItem[], now = new Date()): DictationStats {
  const today = dayKey(now);
  let wordsToday = 0;
  let secondsSaved = 0;
  let totalWords = 0;
  const activeDays = new Set<string>();
  for (const item of items) {
    if (item.status !== "completed") continue;
    const words = countWords(item.text);
    if (!words) continue;
    const date = itemDate(item);
    const key = dayKey(date);
    activeDays.add(key);
    totalWords += words;
    if (key === today) wordsToday += words;
    const typingSeconds = (words / TYPING_WPM) * 60;
    const speakingSeconds = (item.audio_duration_ms ?? 0) / 1000;
    secondsSaved += Math.max(0, typingSeconds - speakingSeconds);
  }
  // A streak counts back from today, or from yesterday when today has nothing yet.
  let streakDays = 0;
  const cursor = startOfDay(now);
  if (!activeDays.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (activeDays.has(dayKey(cursor))) {
    streakDays += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return { wordsToday, secondsSaved, streakDays, totalWords };
}

export function formatSaved(seconds: number): { value: string; unit: "m" | "h" } {
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return { value: String(minutes), unit: "m" };
  const hours = seconds / 3600;
  return { value: hours >= 10 ? String(Math.round(hours)) : hours.toFixed(1), unit: "h" };
}

export function formatDuration(ms: number | null | undefined): string {
  if (!ms || ms <= 0) return "0:00";
  const total = Math.round(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

export type DayBucket = "today" | "yesterday" | "earlier";

export function dayBucket(date: Date, now = new Date()): DayBucket {
  const start = startOfDay(now).getTime();
  const t = date.getTime();
  if (t >= start) return "today";
  if (t >= start - 86_400_000) return "yesterday";
  return "earlier";
}

export function groupByDay(items: TranscriptionItem[], now = new Date()) {
  const groups: { key: string; date: Date; bucket: DayBucket; items: TranscriptionItem[] }[] = [];
  const index = new Map<string, number>();
  for (const item of items) {
    const date = itemDate(item);
    const key = dayKey(date);
    let at = index.get(key);
    if (at === undefined) {
      at = groups.length;
      index.set(key, at);
      groups.push({ key, date, bucket: dayBucket(date, now), items: [] });
    }
    groups[at].items.push(item);
  }
  return groups;
}

/**
 * Plays a dictation's saved recording (the raw WebM kept in userData/audio).
 * One at a time; reports progress 0..1 for the playing row.
 */
export function useAudioPlayback() {
  const [playingId, setPlayingId] = useState<number | null>(null);
  const [loadingId, setLoadingId] = useState<number | null>(null);
  const [progress, setProgress] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlRef = useRef<string | null>(null);
  const frameRef = useRef(0);

  const stop = useCallback(() => {
    cancelAnimationFrame(frameRef.current);
    audioRef.current?.pause();
    audioRef.current = null;
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    setPlayingId(null);
    setProgress(0);
  }, []);

  useEffect(() => stop, [stop]);

  const toggle = useCallback(
    async (id: number) => {
      if (playingId === id) {
        stop();
        return;
      }
      stop();
      setLoadingId(id);
      try {
        const buffer = await window.electronAPI?.getAudioBuffer?.(id);
        if (!buffer) return false;
        const url = URL.createObjectURL(new Blob([buffer], { type: "audio/webm" }));
        urlRef.current = url;
        const audio = new Audio(url);
        audioRef.current = audio;
        audio.onended = () => stop();
        const tick = () => {
          if (audio.duration && Number.isFinite(audio.duration)) {
            setProgress(audio.currentTime / audio.duration);
          }
          frameRef.current = requestAnimationFrame(tick);
        };
        await audio.play();
        setPlayingId(id);
        frameRef.current = requestAnimationFrame(tick);
        return true;
      } catch {
        stop();
        return false;
      } finally {
        setLoadingId(null);
      }
    },
    [playingId, stop]
  );

  return { playingId, loadingId, progress, toggle, stop };
}
