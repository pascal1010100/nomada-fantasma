import Link from 'next/link';
import { ArrowUpRight, Compass } from 'lucide-react';
import { mapGuideStructuredData, mapPlanningContent, townGuideLinks } from '../lib/mapTravelContent';

export function MapTravelGuide({ locale }: { locale: string }) {
    const lang = locale === 'en' ? 'en' : 'es';
    const copy = mapPlanningContent(lang);
    return (
        <section id="map-travel-guide" aria-labelledby="map-travel-heading" className="mx-auto max-w-[1440px] border-t border-border/70 px-4 pb-16 pt-10 sm:px-6 lg:px-8">
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(mapGuideStructuredData(lang)).replace(/</g, '\\u003c') }} />
            <div className="max-w-3xl">
                <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.16em] text-primary"><Compass aria-hidden="true" className="h-4 w-4" />{lang === 'en' ? 'Local travel guide' : 'Guía de viaje local'}</p>
                <h2 id="map-travel-heading" className="mt-3 text-[clamp(1.75rem,3vw,2.75rem)] font-semibold leading-tight tracking-[-0.045em] text-foreground">{copy.title}</h2>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">{copy.intro}</p>
            </div>
            <div className="mt-6 grid gap-3 md:grid-cols-3">{copy.questions.map(q => <article key={q.title} className="rounded-2xl border border-border/70 bg-card p-5"><h3 className="font-semibold text-foreground">{q.title}</h3><p className="mt-3 text-sm leading-relaxed text-muted-foreground">{q.text}</p></article>)}</div>
            <Link href={`/${lang}/shuttles`} className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">{copy.shuttlesLabel}<ArrowUpRight aria-hidden="true" className="h-4 w-4" /></Link>
            <div className="mt-9 border-t border-border/70 pt-7">
                <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">{copy.townsTitle}</h2>
                <p className="mt-2 text-sm text-muted-foreground">{copy.townsIntro}</p>
                <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{townGuideLinks.map(town => <li key={town.slug}><Link href={`/${lang}/rutas-magicas/lago-atitlan/${town.slug}`} className="flex h-full flex-col gap-2 rounded-xl border border-border/70 bg-card p-4 hover:border-primary/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><span className="flex items-center justify-between gap-2 text-base font-semibold text-foreground">{town.name}<ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" /></span><span className="text-sm leading-relaxed text-muted-foreground">{town[lang]}</span></Link></li>)}</ul>
            </div>
        </section>
    );
}
