import { Plus, Minus, Crosshair, RotateCcw, Ghost, Wifi } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/app/lib/utils";

interface MapControlButtonProps {
  label: string;
  Icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  onClick: () => void;
  active?: boolean;
  mode?: "ghost" | "nomad";
}

const MapControlButton = ({ label, Icon, onClick, active, mode }: MapControlButtonProps) => (
  <button
    type="button"
    aria-label={label}
    aria-pressed={active}
    onClick={onClick}
    className={cn(
      "relative grid h-[46px] w-[46px] min-h-[46px] min-w-[46px] shrink-0 place-items-center rounded-lg border border-transparent text-foreground transition-colors hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary motion-reduce:transition-none",
      active && mode === "ghost" && "border-purple-500/40 bg-purple-500/15 text-purple-700 dark:text-purple-300",
      active && mode === "nomad" && "border-primary/40 bg-primary/10 text-primary"
    )}
    title={label}
  >
    <Icon aria-hidden={true} className="h-[18px] w-[18px]" />
    {active && <span aria-hidden="true" className={cn("absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full", mode === "ghost" ? "bg-purple-500" : "bg-primary")} />}
  </button>
);

interface MapControlsProps {
  compact?: boolean;
  mobile?: boolean;
  showExplorationModes?: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onLocate: () => void;
  onRecenter: () => void;
  onToggleGhost: () => void;
  isGhostMode: boolean;
  onToggleNomad: () => void;
  isNomadMode: boolean;
}

const groupClass = "flex w-[58px] flex-col items-center gap-0.5 rounded-xl border border-border/80 bg-card p-1 shadow-sm";

export const MapControls = ({
  compact = false,
  mobile = false,
  showExplorationModes = true,
  onZoomIn,
  onZoomOut,
  onLocate,
  onRecenter,
  onToggleGhost,
  isGhostMode,
  onToggleNomad,
  isNomadMode,
}: MapControlsProps) => {
  const t = useTranslations("Map");
  const locale = useLocale();
  const horizontal = mobile ? "w-max flex-row pointer-events-auto" : "";
  return (
    <div data-map-controls className={cn("absolute left-3 z-[30] flex gap-2", mobile ? "bottom-10 flex-row items-end pointer-events-none" : "top-3 flex-col", compact && "right-3 pointer-events-none")}>
      <div role="group" aria-label="Zoom" className={cn(groupClass, horizontal, compact && "pointer-events-auto")}>
        <MapControlButton label={t("controls.zoomIn")} Icon={Plus} onClick={onZoomIn} />
        <div aria-hidden="true" className={cn("bg-border/70", mobile ? "h-6 w-px" : "h-px w-6")} />
        <MapControlButton label={t("controls.zoomOut")} Icon={Minus} onClick={onZoomOut} />
      </div>
      <div role="group" aria-label={locale === "es" ? "Ubicación y orientación" : "Location and orientation"} className={cn(groupClass, horizontal, compact && "pointer-events-auto")}>
        <MapControlButton label={t("controls.locate")} Icon={Crosshair} onClick={onLocate} />
        <MapControlButton label={t("controls.recenter")} Icon={RotateCcw} onClick={onRecenter} />
      </div>
      {showExplorationModes && <div role="group" aria-label={locale === "es" ? "Modos de exploración" : "Exploration modes"} className={cn(groupClass, horizontal, compact && "absolute right-0 top-0 pointer-events-auto", mobile && "absolute right-0 top-[60px]")}>
        <MapControlButton label={t("controls.ghostMode")} Icon={Ghost} onClick={onToggleGhost} active={isGhostMode} mode="ghost" />
        <MapControlButton label={t("controls.nomadMode")} Icon={Wifi} onClick={onToggleNomad} active={isNomadMode} mode="nomad" />
      </div>}
    </div>
  );
};
