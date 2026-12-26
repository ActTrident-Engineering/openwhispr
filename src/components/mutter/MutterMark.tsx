import { cn } from "../lib/utils";

// The Mutter mark, shared with the phone app: a black squircle holding an
// orange dotted "mt". Dot centres and radii are measured from the phone's
// mutter-splash-mark.png on its 1024 px canvas. Flat: no gradient, no glow.
const DOTS: ReadonlyArray<readonly [number, number, number]> = [
  [753.0, 375.7, 29.9],
  [813.6, 439.5, 29.9],
  [874.0, 439.7, 29.9],
  [753.0, 439.9, 29.9],
  [693.1, 440.0, 29.9],
  [526.5, 440.1, 28.6],
  [474.5, 440.2, 28.6],
  [172.2, 440.3, 28.6],
  [326.6, 440.4, 28.6],
  [274.3, 440.5, 28.6],
  [429.8, 501.6, 28.6],
  [171.9, 501.7, 28.6],
  [227.0, 501.7, 28.6],
  [376.9, 501.9, 28.6],
  [577.5, 501.9, 28.6],
  [753.2, 502.2, 29.9],
  [377.3, 564.1, 28.6],
  [172.2, 564.3, 28.6],
  [577.5, 564.4, 28.6],
  [753.1, 564.5, 29.9],
  [577.6, 626.6, 28.6],
  [377.3, 626.7, 28.6],
  [172.2, 626.8, 28.6],
  [753.2, 627.0, 29.9],
  [577.7, 689.9, 28.6],
  [873.9, 689.9, 29.9],
  [377.5, 690.0, 28.6],
  [813.3, 690.0, 29.9],
  [172.2, 690.2, 28.6],
];

export function MutterMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 1024 1024"
      className={cn("shrink-0", className)}
      aria-hidden="true"
      focusable="false"
    >
      <rect
        x="0.5"
        y="0.5"
        width="1023"
        height="1023"
        rx="230"
        fill="#000"
        stroke="rgba(255,255,255,0.14)"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
      {DOTS.map(([cx, cy, r]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill="#FF6B1A" />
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
