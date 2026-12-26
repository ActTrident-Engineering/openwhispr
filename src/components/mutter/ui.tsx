// Mutter building blocks. Rules (same as the phone app's ui/components.js):
// every button is a pill; lists are one rounded block with hairline rows; depth
// comes from surface steps, never shadows; orange only on the screen's one
// main action and on live state.
import React from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "../lib/utils";

type ButtonVariant = "primary" | "white" | "quiet" | "ghost" | "danger";
type ButtonSize = "lg" | "md" | "sm";

const BUTTON_SIZE: Record<ButtonSize, string> = {
  lg: "h-[52px] px-6 text-[15px] gap-2",
  md: "h-11 px-[18px] text-[14.5px] gap-2",
  sm: "h-9 px-3.5 text-[13.5px] gap-1.5",
};

const BUTTON_VARIANT: Record<ButtonVariant, string> = {
  primary:
    "bg-[#FF6B1A] text-black hover:bg-[#FF7A30] active:bg-[#E65F17] border border-transparent",
  white: "bg-white text-black hover:bg-[#E9E9E9] border border-transparent",
  quiet: "bg-[#151515] text-white border border-white/10 hover:bg-[#1C1C1C] hover:border-white/15",
  ghost:
    "bg-transparent text-[#A3A3A3] hover:text-white hover:bg-white/[0.06] border border-transparent",
  danger: "bg-[#FF4D4D]/10 text-[#FF6B6B] border border-[#FF4D4D]/25 hover:bg-[#FF4D4D]/15",
};

const ICON_SIZE: Record<ButtonSize, number> = { lg: 18, md: 17, sm: 15 };

export interface MButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: LucideIcon;
  iconRight?: LucideIcon;
  loading?: boolean;
  full?: boolean;
}

export const MButton = React.forwardRef<HTMLButtonElement, MButtonProps>(function MButton(
  {
    variant = "quiet",
    size = "md",
    icon: Icon,
    iconRight: IconRight,
    loading = false,
    full = false,
    className,
    children,
    disabled,
    type = "button",
    ...rest
  },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={cn(
        "mutter-press inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold tracking-[-0.01em] outline-none",
        "focus-visible:ring-2 focus-visible:ring-[#FF6B1A]/45 focus-visible:ring-offset-2 focus-visible:ring-offset-black",
        "disabled:cursor-not-allowed disabled:opacity-40",
        BUTTON_SIZE[size],
        BUTTON_VARIANT[variant],
        full && "w-full",
        className
      )}
      {...rest}
    >
      {loading ? (
        <span className="mutter-spinner size-4" aria-hidden="true" />
      ) : (
        Icon && <Icon size={ICON_SIZE[size]} strokeWidth={1.9} aria-hidden="true" />
      )}
      {children}
      {IconRight && !loading && (
        <IconRight size={ICON_SIZE[size]} strokeWidth={1.9} aria-hidden="true" />
      )}
    </button>
  );
});

export function IconButton({
  icon: Icon,
  label,
  size = 36,
  active = false,
  tone = "default",
  className,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: LucideIcon;
  label: string;
  size?: number;
  active?: boolean;
  tone?: "default" | "accent" | "danger";
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        "mutter-press inline-flex shrink-0 items-center justify-center rounded-full outline-none",
        "focus-visible:ring-2 focus-visible:ring-[#FF6B1A]/45",
        tone === "accent"
          ? "bg-[#FF6B1A] text-black hover:bg-[#FF7A30]"
          : tone === "danger"
            ? "text-[#8A8A8A] hover:bg-[#FF4D4D]/10 hover:text-[#FF6B6B]"
            : active
              ? "bg-[#1F1F1F] text-white"
              : "text-[#A3A3A3] hover:bg-white/[0.06] hover:text-white",
        "disabled:opacity-40",
        className
      )}
      style={{ width: size, height: size }}
      {...rest}
    >
      <Icon size={Math.round(size * 0.45)} strokeWidth={1.8} aria-hidden="true" />
    </button>
  );
}

/** Mono uppercase label (11px, tracked 1.6px), optionally with a hairline to the right. */
export function Kicker({
  children,
  rule = false,
  right,
  className,
}: {
  children: React.ReactNode;
  rule?: boolean;
  right?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <span className="mutter-kicker shrink-0">{children}</span>
      {rule && <span className="h-px flex-1 bg-white/[0.08]" aria-hidden="true" />}
      {right}
    </div>
  );
}

/** One rounded #111 block; children are rows separated by hairlines. */
export function ListBlock({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111111] divide-y divide-white/[0.07]",
        className
      )}
    >
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  right,
  kicker,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  right?: React.ReactNode;
  kicker?: React.ReactNode;
}) {
  return (
    <header className="mutter-fade flex items-end justify-between gap-6">
      <div className="min-w-0">
        {kicker && <div className="mutter-kicker mb-2.5">{kicker}</div>}
        <h1 className="mutter-title truncate text-[33px] leading-[1.05]">{title}</h1>
        {subtitle && <p className="mt-2 text-[14px] text-[#8A8A8A]">{subtitle}</p>}
      </div>
      {right && <div className="flex shrink-0 items-center gap-2">{right}</div>}
    </header>
  );
}

/** Hairline box; the active segment is filled white at 10%. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className,
  size = "md",
}: {
  options: { value: T; label: React.ReactNode; icon?: LucideIcon }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  size?: "md" | "lg";
}) {
  return (
    <div
      role="radiogroup"
      className={cn(
        "inline-flex rounded-[10px] border border-white/[0.14] bg-[#0A0A0A] p-[3px]",
        className
      )}
    >
      {options.map((option) => {
        const active = option.value === value;
        const Icon = option.icon;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.value)}
            className={cn(
              "mutter-press inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[7px] px-3 text-[13.5px] outline-none",
              size === "lg" ? "h-10 px-4 text-[14px]" : "h-[30px]",
              active
                ? "bg-white/10 font-semibold text-white"
                : "font-medium text-[#8A8A8A] hover:text-white"
            )}
          >
            {Icon && <Icon size={15} strokeWidth={1.8} aria-hidden="true" />}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/** Filter chips; the active chip is white with black text. */
export function Chips<T extends string>({
  options,
  value,
  onChange,
  className,
}: {
  options: { value: T; label: React.ReactNode; count?: number }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              "mutter-press inline-flex h-[34px] items-center gap-1.5 rounded-full border px-3.5 text-[13.5px] outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B1A]/45",
              active
                ? "border-white bg-white font-semibold text-black"
                : "border-white/[0.08] bg-[#111111] font-medium text-[#A3A3A3] hover:border-white/[0.14] hover:text-white"
            )}
          >
            {option.label}
            {option.count != null && (
              <span
                className={cn(
                  "mutter-mono text-[12px]",
                  active ? "text-black/60" : "text-[#737373]"
                )}
              >
                {option.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function MToggle({
  checked,
  onChange,
  disabled,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-[42px] shrink-0 items-center rounded-full p-[3px] outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-[#FF6B1A]/45 disabled:opacity-40",
        checked ? "bg-[#FF6B1A]" : "bg-[#1F1F1F]"
      )}
    >
      <span
        className="block size-[18px] rounded-full bg-white transition-transform duration-200"
        style={{
          transform: checked ? "translateX(18px)" : "none",
          transitionTimingFunction: "var(--mutter-ease)",
        }}
      />
    </button>
  );
}

/** A setting row inside a ListBlock: icon tile, title + subtitle, value or control. */
export function Row({
  icon: Icon,
  title,
  subtitle,
  right,
  onClick,
  className,
}: {
  icon?: LucideIcon;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  right?: React.ReactNode;
  onClick?: () => void;
  className?: string;
}) {
  const body = (
    <>
      {Icon && (
        <span className="flex size-8 shrink-0 items-center justify-center rounded-[10px] border border-white/[0.08] bg-[#181818] text-white">
          <Icon size={16} strokeWidth={1.8} aria-hidden="true" />
        </span>
      )}
      <span className="min-w-0 flex-1 text-start">
        <span className="block truncate text-[14.5px] font-medium text-white">{title}</span>
        {subtitle && <span className="mt-0.5 block text-[13px] text-[#8A8A8A]">{subtitle}</span>}
      </span>
      {right}
    </>
  );
  const rowClass = cn("flex min-h-[56px] w-full items-center gap-3 px-4 py-3", className);
  return onClick ? (
    <button
      type="button"
      onClick={onClick}
      className={cn(rowClass, "transition-colors duration-150 hover:bg-white/[0.03] outline-none")}
    >
      {body}
    </button>
  ) : (
    <div className={rowClass}>{body}</div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
}: {
  icon?: LucideIcon;
  title: React.ReactNode;
  body?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="mutter-rise flex flex-col items-center px-6 py-14 text-center">
      {Icon && (
        <span className="mb-4 flex size-[52px] items-center justify-center rounded-2xl border border-white/[0.08] bg-[#111111] text-white">
          <Icon size={22} strokeWidth={1.7} aria-hidden="true" />
        </span>
      )}
      <p className="text-[18px] font-semibold tracking-[-0.02em] text-white">{title}</p>
      {body && <p className="mt-1.5 max-w-[320px] text-[14px] text-[#A3A3A3]">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Keycap for shortcuts: flat surface, hairline, mono label. */
export function Keycap({
  children,
  active = false,
}: {
  children: React.ReactNode;
  active?: boolean;
}) {
  return (
    <kbd
      className={cn(
        "inline-flex h-11 min-w-11 items-center justify-center rounded-[10px] border bg-[#181818] px-3.5 font-mono text-[14px] font-medium text-white transition-[border-color,transform] duration-150",
        active ? "translate-y-[2px] border-[#FF6B1A]" : "border-white/[0.14]"
      )}
    >
      {children}
    </kbd>
  );
}
