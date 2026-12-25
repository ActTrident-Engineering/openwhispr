import { cn } from "../lib/utils";

// The Mutter mark: a flat orange tile holding five black voice bars whose
// heights trace an "M". No gradient, no glow.
const BARS = [
  { x: 7.5, h: 17 },
  { x: 12.25, h: 11 },
  { x: 17, h: 6 },
  { x: 21.75, h: 11 },
  { x: 26.5, h: 17 },
];

export function MutterMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 34 34"
      className={cn("shrink-0", className)}
      aria-hidden="true"
      focusable="false"
    >
      <rect width="34" height="34" rx="10" fill="#FF6B1A" />
      {BARS.map((bar) => (
        <rect
          key={bar.x}
          x={bar.x - 1.6}
          y={17 - bar.h / 2}
          width="3.2"
          height={bar.h}
          rx="1.6"
          fill="#000"
        />
      ))}
    </svg>
  );
}

export function MutterWordmark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <MutterMark size={28} />
      <span className="text-[19px] font-semibold tracking-[-0.04em] text-white">Mutter</span>
    </span>
  );
}
