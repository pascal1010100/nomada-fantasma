import Link from 'next/link';
import { ArrowUpRight, Compass } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import type { Tour } from '@/app/lib/types';
import { experienceLocale, findLocalExperience } from '@/app/lib/local-experiences';
import { publicExperiencePath } from '@/app/lib/public-experience-paths';

/** A lightweight editorial directory in Discover. The Experiences tab still
 * owns the full cards and booking information; no duplicate cards or new data. */
export default async function TownExperienceLinks({ locale, townSlug, tours }: {
    locale: string; townSlug: string; tours: readonly Tour[];
}) {
    const lang = experienceLocale(locale);
    const t = await getTranslations({ locale, namespace: 'Data.tours' });
    const links = new Map<string, string>();
    for (const tour of tours) {
        if (!tour.is_active || tour.pueblo_slug !== townSlug || !tour.slug) continue;
        // The UI can fall back to a database UUID for legacy tours; only
        // canonical named catalogue routes belong in the editorial directory.
        if (tour.slug === tour.id && /^[0-9a-f-]{36}$/i.test(tour.slug)) continue;
        const path = publicExperiencePath(townSlug, tour.slug);
        if (!path) continue;
        const local = findLocalExperience(tour.slug, townSlug);
        const title = local?.copy[lang].title ?? (t.has(tour.slug + '.title') ? t(tour.slug + '.title') : tour.title || tour.name);
        if (title?.trim() && !links.has(path)) links.set(path, title.trim());
    }
    if (links.size === 0) return null;
    return (
        <section aria-labelledby="town-experience-links-title" data-town-experience-links className="mt-8 border-t border-border/70 pt-6 sm:mt-10 sm:pt-8">
            <h2 id="town-experience-links-title" className="flex items-center gap-2.5 text-xl font-semibold tracking-tight text-foreground">
                <Compass aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" />
                {lang === 'en' ? 'Explore local experiences' : 'Explora experiencias locales'}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {lang === 'en' ? 'Find details and request availability for your travel date.' : 'Consulta los detalles y solicita disponibilidad para tu fecha de viaje.'}
            </p>
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                {[...links].map(([path, title]) => (
                    <li key={path}>
                        <Link href={'/' + lang + path} prefetch={false} className="group flex min-h-11 items-center justify-between gap-3 rounded-xl border border-border/70 bg-card px-3 py-2.5 text-sm font-medium text-foreground hover:border-primary/45 hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary motion-safe:transition-colors">
                            <span className="min-w-0">{title}</span>
                            <ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />
                        </Link>
                    </li>
                ))}
            </ul>
        </section>
    );
}
