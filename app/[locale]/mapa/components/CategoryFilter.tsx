"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { CATEGORIES, type CategoryKey } from "../constants";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/app/lib/utils";

interface CategoryFilterProps {
  activeCats: Set<CategoryKey>;
  onToggleCategory: (key: CategoryKey) => void;
  categoryCounts?: Partial<Record<CategoryKey, number>>;
  /** Explorer filters belong to the toolbar, including when the map is hidden. */
  toolbar?: boolean;
  leading?: ReactNode;
  trailing?: ReactNode;
  availableCategories?: readonly CategoryKey[];
}

export const CategoryFilter = ({
  activeCats,
  onToggleCategory,
  categoryCounts = {},
  toolbar = false,
  leading,
  trailing,
  availableCategories,
}: CategoryFilterProps) => {
  const t = useTranslations("Map");
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const categories = availableCategories ? CATEGORIES.filter(c => availableCategories.includes(c.key)) : CATEGORIES;
  const activeCount = categories.filter(c => activeCats.has(c.key)).length;
  const label = locale === "es" ? "Filtros" : "Filters";

  return (
    <div className={toolbar
      ? "flex min-w-0 flex-col gap-2 border-b border-border/60 px-2.5 py-1.5 sm:px-4"
      : "absolute right-3 top-3 z-[30] flex w-max max-w-[calc(100%-76px)] flex-col items-end gap-2"}
      onKeyDown={event => {
        if (event.key === "Escape" && open) {
          event.preventDefault();
          event.stopPropagation();
          setOpen(false);
          trigger.current?.focus();
        }
      }}>
      <div className={toolbar ? "flex min-w-0 flex-wrap items-center justify-between gap-1.5" : undefined}>
        {leading}
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen(value => !value)}
        className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-border/80 bg-card px-2.5 text-xs font-semibold text-foreground hover:border-primary/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:gap-2 sm:px-3.5 sm:text-sm"
      >
        <SlidersHorizontal aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />
        {label}
        <span className="rounded-full bg-muted px-2 py-0.5 text-xs tabular-nums text-muted-foreground">{activeCount}/{categories.length}</span>
        <ChevronDown aria-hidden="true" className={cn("h-4 w-4 shrink-0 transition-transform motion-reduce:transition-none", open && "rotate-180")} />
      </button>
      </div>
      {trailing}
      {open && (
        <div id={panelId} role="group" aria-label={t("legend.title")} className={toolbar
          ? "grid w-full grid-cols-1 gap-1 rounded-xl border border-border/80 bg-background/50 p-1.5 min-[375px]:grid-cols-2 lg:grid-cols-4"
          : "max-h-[min(240px,40vh)] w-[240px] max-w-full overflow-y-auto overscroll-contain rounded-2xl border border-border/80 bg-card p-2 shadow-lg"}>
          {categories.map(({ key, icon: Icon, color }) => {
            const active = activeCats.has(key);
            const count = categoryCounts[key] ?? 0;
            return (
              <button
                key={key}
                data-map-category={key}
                type="button"
                onClick={() => onToggleCategory(key)}
                aria-pressed={active}
                className={cn(
                  "flex min-h-[44px] w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary motion-reduce:transition-none",
                  active ? "bg-primary/10 text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: active ? color : "#64748b" }} />
                <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
                <span className="min-w-0 flex-1 break-words">{t(`categories.${key}`)}</span>
                <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{count}</span>
                <span aria-hidden="true" className={cn("h-3.5 w-3.5 shrink-0 rounded border", active ? "border-primary bg-primary" : "border-muted-foreground/50")} />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
