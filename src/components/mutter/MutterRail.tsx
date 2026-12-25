import type React from "react";
import { useTranslation } from "react-i18next";
import { BookA, History, House, Settings, type LucideIcon } from "lucide-react";
import { cn } from "../lib/utils";
import { getCachedPlatform } from "../../utils/platform";
import { MutterMark } from "./MutterMark";

const platform = getCachedPlatform();
const noDrag = { WebkitAppRegion: "no-drag" } as React.CSSProperties;

export type MutterView = "home" | "history" | "dictionary";

interface RailItem {
  id: MutterView;
  label: string;
  icon: LucideIcon;
}

function RailButton({
  label,
  icon: Icon,
  active = false,
  onClick,
}: {
  label: string;
  icon: LucideIcon;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-current={active ? "page" : undefined}
      data-no-window-drag=""
      style={noDrag}
      className={cn(
        "mutter-press group relative flex size-11 items-center justify-center rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B1A]/45",
        active ? "bg-[#181818] text-white" : "text-[#737373] hover:bg-white/[0.05] hover:text-white"
      )}
    >
      <Icon size={19} strokeWidth={1.75} aria-hidden="true" />
      {/* Label slides out to the right on hover, like a tooltip. */}
      <span
        role="presentation"
        className="pointer-events-none absolute start-[calc(100%+10px)] top-1/2 z-50 -translate-y-1/2 translate-x-[-4px] whitespace-nowrap rounded-lg border border-white/[0.08] bg-[#181818] px-2.5 py-1 text-[12.5px] font-medium text-white opacity-0 transition-[opacity,transform] duration-150 group-hover:translate-x-0 group-hover:opacity-100"
      >
        {label}
      </span>
    </button>
  );
}

export default function MutterRail({
  activeView,
  onViewChange,
  onOpenSettings,
}: {
  activeView: MutterView;
  onViewChange: (view: MutterView) => void;
  onOpenSettings: () => void;
}) {
  const { t } = useTranslation();
  const items: RailItem[] = [
    { id: "home", label: t("mutter.nav.home"), icon: House },
    { id: "history", label: t("mutter.nav.history"), icon: History },
    { id: "dictionary", label: t("mutter.nav.dictionary"), icon: BookA },
  ];

  return (
    <aside
      className="flex w-16 shrink-0 flex-col items-center bg-black pb-3"
      style={{ WebkitAppRegion: "drag" } as React.CSSProperties}
      data-window-drag-zone=""
    >
      {/* macOS draws its traffic lights over the top of the rail. */}
      <div className={platform === "darwin" ? "h-11" : "h-3.5"} />
      <MutterMark size={30} />
      <nav className="mt-10 flex flex-col items-center gap-1.5" aria-label={t("mutter.nav.label")}>
        {items.map((item) => (
          <RailButton
            key={item.id}
            label={item.label}
            icon={item.icon}
            active={activeView === item.id}
            onClick={() => onViewChange(item.id)}
          />
        ))}
      </nav>
      <div className="flex-1" />
      <div className="mb-2 h-px w-8 bg-white/[0.08]" aria-hidden="true" />
      <RailButton label={t("mutter.nav.settings")} icon={Settings} onClick={onOpenSettings} />
    </aside>
  );
}
