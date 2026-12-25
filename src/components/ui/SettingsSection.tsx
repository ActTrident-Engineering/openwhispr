import React from "react";
import { useTranslation } from "react-i18next";
import { useSettingsLayout } from "./useSettingsLayout";
import type { InferenceMode } from "../../types/electron";

export const SETTINGS_SELECT_CLASS =
  "h-9 rounded-full border border-white/[0.10] bg-[#151515] px-3.5 text-[13px] font-medium text-white hover:border-white/[0.18] hover:bg-[#1A1A1A] focus:outline-none focus:border-white/40 disabled:cursor-not-allowed disabled:opacity-50 transition-colors duration-150";

interface SettingsSectionProps {
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}

export const SettingsSection: React.FC<SettingsSectionProps> = ({
  title,
  description,
  children,
  className = "",
}) => {
  return (
    <div className={`space-y-3 ${className}`}>
      <div>
        <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-white">{title}</h3>
        {description && (
          <p className="mt-1 text-[13px] leading-relaxed text-[#A3A3A3]">{description}</p>
        )}
      </div>
      {children}
    </div>
  );
};

interface SettingsGroupProps {
  title?: string;
  children: React.ReactNode;
  variant?: "default" | "highlighted";
  className?: string;
}

export const SettingsGroup: React.FC<SettingsGroupProps> = ({
  title,
  children,
  variant = "default",
  className = "",
}) => {
  const baseClasses = "space-y-3 p-4 rounded-2xl border";
  const variantClasses = {
    default: "bg-[#111111] border-white/[0.08]",
    highlighted: "bg-[#151515] border-white/[0.14]",
  };

  return (
    <div className={`${baseClasses} ${variantClasses[variant]} ${className}`}>
      {title && <h4 className="text-[13.5px] font-medium text-white">{title}</h4>}
      {children}
    </div>
  );
};

interface SettingsRowProps {
  label: string;
  labelId?: string;
  htmlFor?: string;
  description?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export const SettingsRow: React.FC<SettingsRowProps> = ({
  label,
  labelId,
  htmlFor,
  description,
  children,
  className = "",
}) => {
  const { isCompact } = useSettingsLayout();

  return (
    <div
      className={`flex ${
        isCompact ? "flex-col items-start gap-2" : "items-center justify-between gap-4"
      } ${className}`}
    >
      <div className="min-w-0 flex-1">
        {htmlFor ? (
          <label id={labelId} htmlFor={htmlFor} className="block text-[14px] font-medium text-white">
            {label}
          </label>
        ) : (
          <p id={labelId} className="text-[14px] font-medium text-white">
            {label}
          </p>
        )}
        {description && (
          <p className="mt-0.5 text-[12.5px] leading-relaxed text-[#8A8A8A]">{description}</p>
        )}
      </div>
      <div className={isCompact ? "" : "shrink-0"}>{children}</div>
    </div>
  );
};

export function SettingsPanel({
  children,
  className = "",
  ...props
}: React.HTMLAttributes<HTMLDivElement> & {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      {...props}
      className={`rounded-2xl border border-white/[0.08] bg-[#111111] divide-y divide-white/[0.08] ${className}`}
    >
      {children}
    </div>
  );
}

export function SettingsPanelRow({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const { isCompact } = useSettingsLayout();

  return (
    <div className={`${isCompact ? "px-3.5 py-3" : "px-4 py-3.5"} ${className}`}>{children}</div>
  );
}

export function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="mutter-kicker mb-2 ps-1">
      {children}
    </div>
  );
}

export function SectionHeader({
  title,
  description,
  note,
}: {
  title: string;
  description?: string;
  note?: string;
}) {
  return (
    <div className="mb-3.5">
      <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-white">{title}</h3>
      {description && (
        <p className="mt-1 text-[13px] leading-relaxed text-[#A3A3A3]">{description}</p>
      )}
      {note && <p className="mt-1 text-[13px] leading-relaxed text-[#A3A3A3]">{note}</p>}
    </div>
  );
}

export interface InferenceModeOption {
  id: InferenceMode;
  disabled?: boolean;
  badge?: string;
  /** Clicking the tile asks the user to sign in, so it reads as an action, not as disabled. */
  signInRequired?: boolean;
  label: string;
  description: string;
  icon: React.ReactNode;
}

export function InferenceModeSelector({
  modes,
  activeMode,
  onSelect,
  selectedLabel,
}: {
  selectedLabel?: string;
  modes: InferenceModeOption[];
  activeMode: InferenceMode | null;
  onSelect: (mode: InferenceMode) => void;
}) {
  const { t } = useTranslation();

  return (
    <SettingsPanel className="overflow-hidden">
      {modes.map((mode) => {
        const isActive = activeMode === mode.id;
        const isDisabled = !!mode.disabled;
        const isDimmed = isDisabled && !mode.signInRequired;
        return (
          <SettingsPanelRow
            key={mode.id}
            className={`transition-colors ${isDimmed ? "" : "hover:bg-text-primary/3"}`}
          >
            <button
              onClick={() => onSelect(mode.id)}
              className={`w-full flex items-center gap-3 text-start cursor-pointer group ${
                isDimmed ? "opacity-60" : ""
              }`}
            >
              <div
                className={`w-8 h-8 rounded-md flex items-center justify-center shrink-0 transition-colors ${
                  isActive
                    ? "bg-brand-solid/10 dark:bg-brand-solid/15"
                    : "bg-surface-secondary/60 dark:bg-surface-tertiary group-hover:bg-surface-secondary"
                }`}
              >
                <div
                  className={`transition-colors ${isActive ? "text-brand-solid" : "text-secondary"}`}
                >
                  {mode.icon}
                </div>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-primary">{mode.label}</span>
                  {isActive && !isDisabled && (
                    <span className="text-xs font-medium text-brand-solid bg-brand-solid/10 dark:bg-brand-solid/15 px-1.5 py-px rounded-sm">
                      {selectedLabel ?? t("common.active")}
                    </span>
                  )}
                  {mode.signInRequired && (
                    <span className="text-xs font-medium text-brand-solid bg-brand-solid/10 dark:bg-brand-solid/15 px-1.5 py-px rounded-sm group-hover:underline">
                      {t("common.signInRequired")}
                    </span>
                  )}
                  {isDisabled && mode.badge && (
                    <span className="text-xs font-medium text-secondary bg-surface-secondary/80 dark:bg-surface-tertiary px-1.5 py-px rounded-sm">
                      {mode.badge}
                    </span>
                  )}
                </div>
                <p className="text-xs text-secondary/80 mt-0.5">{mode.description}</p>
              </div>
              <div
                className={`w-4 h-4 rounded-full border-2 shrink-0 transition-colors ${
                  isActive
                    ? "border-brand-solid bg-brand-solid"
                    : "border-hover dark:border-default"
                }`}
              >
                {isActive && (
                  <div className="w-full h-full flex items-center justify-center">
                    <div className="w-1.5 h-1.5 rounded-full bg-text-on-solid" />
                  </div>
                )}
              </div>
            </button>
          </SettingsPanelRow>
        );
      })}
    </SettingsPanel>
  );
}
