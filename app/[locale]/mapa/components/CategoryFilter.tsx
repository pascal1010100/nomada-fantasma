"use client";

import { useRef, useState } from "react";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { CATEGORIES, type CategoryKey } from "../constants";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/app/lib/utils";

interface CategoryFilterProps {
  activeCats: Set<CategoryKey>;
  onToggleCategory: (key: CategoryKey) => void;
  categoryCounts?: Partial<Record<CategoryKey, number>>;
}

export const CategoryFilter = ({
  activeCats,
  onToggleCategory,
  categoryCounts = {},
}: CategoryFilterProps) => {
  const t = useTranslations("Map");
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const label = locale === "es" ? "Filtros" : "Filters";

  return (
    <div className="absolute right-3 top-3 z-[30] flex w-max max-w-[calc(100%-76px)] flex-col items-end gap-2"
      onKeyDown={event => {
        if (event.key === "Escape" && open) {
          event.stopPropagation();
          setOpen(false);
          trigger.current?.focus();
        }
      }}>
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(value => !value)}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-border/80 bg-card px-3.5 text-sm font-semibold text-foreground shadow-sm hover:border-primary/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <SlidersHorizontal aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />
        {label}
        <span className="rounded-full bg-muted px-2 py-0.5 text-xs tabular-nums text-muted-foreground">{activeCats.size}/{CATEGORIES.length}</span>
        <ChevronDown aria-hidden="true" className={cn("h-4 w-4 shrink-0 transition-transform motion-reduce:transition-none", open && "rotate-180")} />
      </button>
      {open && (
        <div role="group" aria-label={t("legend.title")} className="max-h-[min(240px,40vh)] w-[240px] max-w-full overflow-y-auto overscroll-contain rounded-2xl border border-border/80 bg-card p-2 shadow-lg">
          {CATEGORIES.map(({ key, icon: Icon, color }) => {
            const active = activeCats.has(key);
            const count = categoryCounts[key] ?? 0;
            return (
              <button
                key={key}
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
