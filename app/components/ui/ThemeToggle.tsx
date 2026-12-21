"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { useLocale } from "next-intl";

type Theme = "light" | "dark";
const THEME_EVENT = "nf-theme-change";

function getTheme(): Theme {
  const saved = localStorage.getItem("nf-theme");
  if (saved === "light" || saved === "dark") return saved;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

const getServerTheme = (): Theme => "dark";

function subscribe(listener: () => void) {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  window.addEventListener("storage", listener);
  window.addEventListener(THEME_EVENT, listener);
  media.addEventListener("change", listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(THEME_EVENT, listener);
    media.removeEventListener("change", listener);
  };
}

function selectTheme(next: Theme) {
  localStorage.setItem("nf-theme", next);
  document.documentElement.classList.toggle("dark", next === "dark");
  window.dispatchEvent(new Event(THEME_EVENT));
}

export default function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const locale = useLocale();
  const lightLabel = locale === "es" ? "Tema claro" : "Light theme";
  const darkLabel = locale === "es" ? "Tema oscuro" : "Dark theme";
  const theme = useSyncExternalStore(subscribe, getTheme, getServerTheme);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  if (compact) {
    const next = theme === "dark" ? "light" : "dark";
    const label = next === "light" ? lightLabel : darkLabel;
    const Icon = next === "light" ? Sun : Moon;
    return (
      <button
        type="button"
        aria-label={label}
        title={label}
        onClick={() => selectTheme(next)}
        className="grid h-11 w-11 shrink-0 place-items-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded-xl border border-border bg-card/80 text-foreground transition-colors hover:border-primary/50 hover:bg-muted dark:border-white/10 dark:bg-white/5 motion-reduce:transition-none"
      >
        <Icon aria-hidden="true" className="h-[18px] w-[18px]" />
      </button>
    );
  }

  return (
    <div className="inline-flex items-center gap-1 rounded-2xl border border-border bg-card/50 px-1 py-1">
      <button type="button" aria-label={lightLabel} aria-pressed={theme === "light"}
        onClick={() => selectTheme("light")}
        className={`grid min-h-8 min-w-8 place-items-center rounded-xl transition-colors motion-reduce:transition-none ${theme === "light" ? "bg-muted text-foreground" : "opacity-75 hover:opacity-100"}`}>
        <Sun aria-hidden="true" className="h-4 w-4" />
      </button>
      <button type="button" aria-label={darkLabel} aria-pressed={theme === "dark"}
        onClick={() => selectTheme("dark")}
        className={`grid min-h-8 min-w-8 place-items-center rounded-xl transition-colors motion-reduce:transition-none ${theme === "dark" ? "bg-muted text-foreground" : "opacity-75 hover:opacity-100"}`}>
        <Moon aria-hidden="true" className="h-4 w-4" />
      </button>
    </div>
  );
}
