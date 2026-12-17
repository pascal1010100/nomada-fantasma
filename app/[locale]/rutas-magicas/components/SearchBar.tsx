"use client";

import { Search, X } from "lucide-react";
import { useLocale } from "next-intl";
import { useRef } from "react";

interface SearchBarProps {
  onSearch: (query: string) => void;
  placeholder?: string;
  className?: string;
  value?: string;
}

export default function SearchBar({
  onSearch,
  placeholder = "Buscar rutas...",
  className = "",
  value = "",
}: SearchBarProps) {
  const locale = useLocale();
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className={className}>
      <div className="relative flex min-h-[56px] items-center rounded-full border border-foreground/15 bg-card/80 shadow-[0_8px_32px_-18px_hsl(var(--primary)/0.5)] backdrop-blur-md transition-colors focus-within:border-primary/70 focus-within:ring-2 focus-within:ring-primary/15 motion-reduce:transition-none">
        <Search aria-hidden="true" className="pointer-events-none absolute left-4 h-5 w-5 text-primary" />
        <input
          ref={inputRef}
          type="search"
          enterKeyHint="search"
          value={value}
          onChange={event => onSearch(event.target.value)}
          placeholder={locale === "es" ? "Busca tu próximo destino…" : "Find your next destination…"}
          aria-label={placeholder}
          autoComplete="off"
          onKeyDown={event => { if (event.key === "Escape") event.currentTarget.blur(); }}
          className="min-h-[56px] min-w-0 w-full rounded-full bg-transparent pl-12 pr-12 text-base text-foreground outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:appearance-none"
        />
        {value && (
          <button type="button" onClick={() => { onSearch(""); inputRef.current?.focus(); }}
            aria-label={locale === "es" ? "Limpiar búsqueda" : "Clear search"}
            className="absolute right-1.5 grid h-11 w-11 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        )}
      </div>
      <div aria-live="polite" className="mt-2 min-h-5 break-words text-center text-xs text-muted-foreground">
        {value && <>{locale === "es" ? "Buscando:" : "Searching:"} <span className="font-medium text-foreground">{value}</span></>}
      </div>
    </div>
  );
}
