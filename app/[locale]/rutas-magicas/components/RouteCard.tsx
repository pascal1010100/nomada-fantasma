"use client";

import Image from "next/image";
import { useState } from "react";
import { cardAction, cardSurface } from "@/app/components/ui/cardStyles";
import Link from "next/link";
import { ArrowUpRight, CalendarDays, Compass, MapPin } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { Route } from "../lib/types";
import { cn } from "@/app/lib/utils";

interface RouteCardProps {
  route: Route;
  featured?: boolean;
}

export default function RouteCard({ route, featured = false }: RouteCardProps) {
  const locale = useLocale();
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const cover = route.coverImage?.trim() || '/images/placeholder.svg';
  const t = useTranslations("Routes");
  const td = useTranslations(`Data.routes.${route.slug}`);
  const title = td.has("title") ? td("title") : route.title;
  const summary = td.has("summary") ? td("summary") : route.summary;
  const vibe = route.vibe ? (td.has("vibe") ? td("vibe") : route.vibe) : undefined;
  const localizedHighlights = td.has("highlights") ? td.raw("highlights") : route.highlights;
  const highlights: string[] = Array.isArray(localizedHighlights) ? localizedHighlights : route.highlights;
  const href = route.entityType === "town"
    ? `/${locale}/rutas-magicas/lago-atitlan/${route.slug}`
    : `/${locale}/rutas-magicas/${route.slug}`;
  const soon = Boolean(route.isComingSoon);

  return (
    <article data-route-card={route.slug} className={cn(
      cardSurface,
      featured ? "border-primary/25 shadow-[0_10px_40px_-24px_hsl(var(--primary)/0.3)]" : "border-border/80",
      !soon && "transition-[border-color,box-shadow] duration-300 hover:border-primary/50 hover:shadow-[0_12px_40px_-22px_hsl(var(--primary)/0.28)] focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-primary/30 motion-reduce:transition-none"
    )}>
      <div className={cn("relative isolate overflow-hidden bg-muted", featured ? "aspect-[4/3] sm:aspect-[16/10] lg:aspect-auto lg:h-[clamp(240px,23vw,320px)]" : "aspect-[4/3] lg:aspect-auto lg:h-[clamp(220px,21vw,300px)]")}>
        <Image src={failedImage === cover ? "/images/placeholder.svg" : cover} onError={() => setFailedImage(cover)} alt="" fill
          sizes={featured ? "(min-width: 1280px) 538px, (min-width: 1024px) 42vw, (min-width: 768px) calc(100vw - 50px), (min-width: 640px) calc(100vw - 50px), calc(100vw - 34px)" : "(min-width: 1280px) 358px, (min-width: 1024px) 28vw, (min-width: 768px) 45vw, (min-width: 640px) calc(100vw - 50px), calc(100vw - 34px)"}
          className={cn("object-cover", !soon && "transition-transform duration-700 ease-out group-hover:scale-[1.035] group-focus-within:scale-[1.035] motion-reduce:transform-none motion-reduce:transition-none")}
        />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-black/15" />
        <div className="absolute inset-x-4 top-4 flex flex-wrap items-start justify-between gap-2">
          {route.entityType === "town" && <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/60 px-3 py-1.5 text-[11px] font-medium text-white">
            <MapPin aria-hidden="true" className="h-3.5 w-3.5" />{locale === "es" ? "Lago de Atitlán" : "Lake Atitlán"}
          </span>}
          {!soon && route.isRecommended && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/60 px-3 py-1.5 text-[11px] font-medium text-white">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#97e5ec]" />
              {t("recommended")}
            </span>
          )}
        </div>
        {vibe && <span className="absolute inset-x-5 bottom-4 text-xs font-medium tracking-wide text-white/95">{vibe}</span>}
      </div>

      <div className={cn("flex flex-1 flex-col gap-4 p-4 sm:p-6", featured && "lg:p-7")}>
        <div>
          <h3 className={cn("font-semibold leading-tight tracking-[-0.04em]", featured ? "text-2xl sm:text-4xl" : "text-xl sm:text-2xl")}>{title}</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">{summary}</p>
        </div>
        {highlights.length > 0 && (
          <ul className="space-y-2 text-sm leading-relaxed text-muted-foreground">
            {highlights.slice(0, 2).map((highlight, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <span aria-hidden="true" className="mt-[0.6em] h-1.5 w-1.5 shrink-0 rounded-full bg-primary/70" />
                <span>{highlight}</span>
              </li>
            ))}
          </ul>
        )}
        {route.entityType !== "town" && <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5"><Compass aria-hidden="true" className="h-4 w-4 text-primary" />{t(`regions.${route.region}`)}</span>
          {!vibe && <span className="inline-flex items-center gap-1.5"><CalendarDays aria-hidden="true" className="h-4 w-4 text-primary" />{route.durationDays} {route.durationDays === 1 ? t("day") : t("days")}</span>}
        </div>}
        {soon ? (
          <div className="mt-auto flex min-h-[44px] items-center gap-2 border-t border-border/70 pt-3 text-sm font-medium text-muted-foreground">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-muted-foreground/50" />
            {t("comingSoon")}
          </div>
        ) : (
          <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-4">
            <span className="text-xs text-muted-foreground">{route.entityType === "town" || vibe ? t("viewFullGuide") : <>{t("from")} <strong className="text-base font-semibold text-foreground">{Number.isFinite(route.price) && route.price > 0 ? `Q${route.price.toLocaleString(locale)}` : (locale === "es" ? "Consultar precio" : "Request a quote")}</strong></>}</span>
            <Link href={href} aria-label={t("viewDetailsOf", { title })} className={cn(cardAction, "border-primary/30 bg-primary/5 text-foreground", route.entityType !== "town" && "after:absolute after:inset-0 after:z-20 after:rounded-[24px] after:content-['']", "group-hover:border-primary/60 group-hover:bg-primary/10")}>
              {t("viewDestination")}<ArrowUpRight aria-hidden="true" className="h-4 w-4 text-primary transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-focus-within:-translate-y-0.5 group-focus-within:translate-x-0.5 motion-reduce:transform-none motion-reduce:transition-none" />
            </Link>
          </div>
        )}
        {!soon && route.entityType === "town" && <nav aria-label={locale === "es" ? "Explorar " + title : "Explore " + title} className="flex flex-wrap gap-2">
          <Link href={href + "?tab=experiences"} className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full border border-border px-3 text-xs font-medium hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-primary"><Compass aria-hidden="true" className="h-4 w-4 text-primary"/>{locale === "es" ? "Experiencias" : "Experiences"}</Link>
          <Link href={`/${locale}/mapa?town=${encodeURIComponent(route.slug)}`} className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full border border-border px-3 text-xs font-medium hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-primary"><MapPin aria-hidden="true" className="h-4 w-4 text-primary"/>{locale === "es" ? "Mapa" : "Map"}</Link>
        </nav>}
      </div>
    </article>
  );
}
