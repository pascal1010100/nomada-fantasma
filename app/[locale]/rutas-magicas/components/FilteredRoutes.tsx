"use client"

import RouteCard from "./RouteCard"
import type { Region, Route } from "../lib/types"
import { Compass, ArrowRight } from "lucide-react"
import { useLocale, useTranslations } from "next-intl"

interface FilteredRoutesProps {
  routes: Route[]
  region?: Region
  searchQuery?: string
  onClearSearch?: () => void
  hasPartnerMatches?: boolean
}
export default function FilteredRoutes({ routes, region, searchQuery = "", onClearSearch, hasPartnerMatches = false }: FilteredRoutesProps) {
  const t = useTranslations("Routes")
  const locale = useLocale();
  const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const td = useTranslations('Data.routes');

  const filteredRoutes = routes.filter((route: Route) => {
    const matchesRegion = !region || route.region === region
    const isMainRoute = !route.isSubRoute

    const query = normalize(searchQuery);
    const translated = ['title','summary','vibe','fullDescription','highlights','activities'].flatMap(key => {
      const k = `${route.slug}.${key}`;
      if (!td.has(k)) return [];
      const value = td.raw(k);
      return typeof value === 'string' ? [value] : Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
    });
    const haystack = normalize([route.title,route.summary,route.slug,route.vibe ?? '',...route.highlights,...(route.tags ?? []),...translated].join(' '));
    const matchesSearch = !query || query.split(/\s+/).every(word => haystack.includes(word));
    return matchesRegion && matchesSearch && (isMainRoute || Boolean(query));
  })

  if (searchQuery.trim() && filteredRoutes.length === 0 && hasPartnerMatches) {
    return <p className="text-center text-sm text-muted-foreground">{locale === 'es' ? 'Sin destinos coincidentes. Revisa las experiencias aliadas debajo.' : 'No matching destinations. See partner experiences below.'}</p>;
  }

  return (
    <div className="relative">
      {searchQuery.trim() && <p role="status" className="mb-4 text-sm text-muted-foreground">{filteredRoutes.length} {locale === "es" ? "resultados" : "results"}</p>}
      {filteredRoutes.length === 0 ? (
        <div className="rounded-[24px] border border-border/80 bg-card/60 px-5 py-12 text-center">
          <div className="mx-auto w-16 h-16 bg-gradient-to-br from-electricBlue/10 to-cyberPurple/10 dark:from-electricBlue/5 dark:to-cyberPurple/5 rounded-full flex items-center justify-center mb-4">
            <Compass className="w-8 h-8 text-cyberPurple" />
          </div>
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
            {searchQuery ? t("noResults") : t("noRoutes")}
          </h3>
          <p className="text-gray-500 dark:text-gray-400 max-w-md mx-auto">
            {searchQuery ? t("noResultsDesc") : t("noRoutesDesc")}
          </p>
          {searchQuery && (
            <button
              onClick={onClearSearch}
              className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-full border border-primary/30 bg-primary/5 px-5 text-sm font-semibold text-foreground hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
            >
              {t("clearSearch")}
              <ArrowRight className="ml-2 -mr-1 h-4 w-4" />
            </button>
          )}
        </div>
      ) : (
        <div className={filteredRoutes.length === 3 && filteredRoutes[0].isRecommended && !filteredRoutes[0].isComingSoon ? "grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-[1.45fr_1fr_1fr] lg:gap-6" : "grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3 lg:gap-6"}>
          {filteredRoutes.map((route) => {
            const featured = route.isRecommended && !route.isComingSoon && filteredRoutes.length >= 3
            return (
              <div key={route.id} className={featured ? "min-w-0 md:col-span-2 lg:col-span-1" : "min-w-0"}>
                <RouteCard route={route} featured={featured} />
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
