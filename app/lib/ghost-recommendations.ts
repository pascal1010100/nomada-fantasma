import { LOCAL_EXPERIENCES, localExperienceHref, experienceLocale } from './local-experiences';
import { getEditorialRouteBySlug } from '@/app/[locale]/rutas-magicas/lib/editorialRoutes';
import { getDestinationPhoto } from '@/app/[locale]/shuttles/utils/destinationImages';
import { localizeShuttlePlace, shuttleRouteSlug } from '@/app/[locale]/shuttles/utils/routeSlugs';
import { prioritizeShuttles } from '@/app/[locale]/shuttles/lib/shuttle-priority';
import type { ShuttleRoute } from '@/types/shuttle';
import type { GhostGuidePageData, GuideContext } from './ghost-guide';

export type GuideInterest = 'water' | 'culture' | 'villages' | 'shuttles';
export const GUIDE_INTERESTS: GuideInterest[] = ['water', 'culture', 'villages', 'shuttles'];
export type GuideRecommendation = {
  interest: GuideInterest; title: string; description: string; href: string;
  image: string | null; alt?: string; illustrative?: boolean;
  credit?: { author: string; source: string; license: string; licenseUrl: string };
};

// Never display arbitrary remote photos or construct a photo for an unknown place.
function localPhoto(path?: string | null): string | null {
  return path && /^\/images\/[\w./-]+$/.test(path) && !path.includes('..') && path !== '/images/placeholder.svg' ? path : null;
}

export function shuttleGuideRecommendations(routes: readonly ShuttleRoute[], locale: string, detail = false): GuideRecommendation[] {
  const base = `/${experienceLocale(locale)}`;
  const groups = new Map<string, ShuttleRoute>();
  for (const route of prioritizeShuttles(routes)) {
    const slug = shuttleRouteSlug(route);
    if (!groups.has(slug)) groups.set(slug, route);
  }
  return [...groups.entries()].slice(0, 2).map(([slug, route]) => {
    const photo = getDestinationPhoto(route.destination);
    const from = localizeShuttlePlace(route.origin, locale);
    const to = localizeShuttlePlace(route.destination, locale);
    return {
      interest: 'shuttles', title: `${from} → ${to}`,
      description: locale === 'en' ? 'Check published departures and seats' : 'Consulta horarios publicados y cupos',
      href: `${base}/shuttles/${slug}${detail ? '#route-options' : ''}`,
      image: localPhoto(photo?.src), alt: photo?.alt[experienceLocale(locale)],
      ...(photo ? {credit: { author: photo.author, source: photo.source, license: photo.license, licenseUrl: photo.licenseUrl }} : {}),
    };
  });
}

export function townGuideRecommendations(towns: readonly { slug: string; title: string; summary: string; coverImage: string }[], locale: string): GuideRecommendation[] {
  return towns.filter(town => /^[a-z0-9-]+$/.test(town.slug)).slice(0, 2).map(town => ({
    interest: 'villages', title: town.title, description: town.summary,
    href: `/${experienceLocale(locale)}/rutas-magicas/lago-atitlan/${town.slug}`, image: localPhoto(town.coverImage),
  }));
}

/** Recommendations come from existing page data or the public editorial/experience catalog.
 * No inferred availability, prices or generated tours. Empty live data gets a clear fallback. */
export function ghostRecommendations(interest: GuideInterest, locale: string, page: GhostGuidePageData | null): GuideRecommendation[] {
  const lang=experienceLocale(locale);
  const scoped=page?.recommendations?.filter(item => item.interest === interest) ?? [];
  if (scoped.length) return scoped.slice(0,2);
  if (interest === 'water' || interest === 'culture') {
    const category = interest === 'water' ? 'diving' : 'culture';
    const town=page?.kind === 'town' ? page.townSlug : null;
    const entries=LOCAL_EXPERIENCES.filter(item=>item.category===category);
    const sorted=town ? [...entries].sort((a,b)=>Number(b.town===town)-Number(a.town===town)) : entries;
    return sorted.slice(0,2).map(item=>({
      interest, title:item.copy[lang].title, description:item.slug === "altitude-diver" ? (item.copy[lang].highlights.find(highlight=>/certificaci[oó]n|certification required/i.test(highlight)) ?? item.duration[lang]) : item.duration[lang],
      href:localExperienceHref(item,lang), image:localPhoto(item.image), illustrative:item.illustrative,
    }));
  }
  const lake=getEditorialRouteBySlug('lago-atitlan');
  if (interest==='villages' && lake && !lake.isComingSoon) return [{
    interest,title:lang==='en'?'Lake Atitlán':'Lago de Atitlán',
    description:lang==='en'?'Volcanoes and local villages · travel guide':'Volcanes y pueblos locales · guía de viaje',
    href:`/${lang}/rutas-magicas/${lake.slug}`,image:localPhoto(lake.coverImage),
  }];
  if (interest==='shuttles') return [{
    interest,title:lang==='en'?'Find your connection':'Encontrá tu conexión',
    description:lang==='en'?'See the currently published routes; choose origin and destination.':'Consulta rutas publicadas y elige origen y destino.',
    href:`/${lang}/shuttles`,image:null,
  }];
  return [];
}

/** One direct public suggestion. Detailed service actions already provide the
 * useful next step; never show an unrelated or duplicate link there. */
export function quickGhostSuggestion(context: GuideContext, locale: string, page: GhostGuidePageData | null): GuideRecommendation | null {
  if (context==='map'||context==='contact'||page?.kind==='route'||page?.kind==='tour') return null;
  const scoped=page?.recommendations?.find(item=>item.href.split('#')[0]!==page.pathname);
  if(scoped)return scoped;
  if(context==='home'||context==='destinations')return ghostRecommendations('villages',locale,null)[0]??null;
  return null;
}
