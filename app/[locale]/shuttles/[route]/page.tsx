import Link from 'next/link';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { localizedMetadata } from '@/app/lib/seo';
import { getShuttleCatalog } from '../lib/catalog';
import { groupShuttleRoutes, localizeShuttlePlace } from '../utils/routeSlugs';
import RouteBookingOptions from './RouteBookingOptions';
import { localizeShuttleSchedule, routeQuestions, safeJsonLd, shuttleRouteStructuredData } from '../utils/routeCopy';
import { priorityRouteCopy } from '../utils/priorityRouteSeo';
import { archivedShuttleRoute } from '../lib/catalog-activation';
import { GhostGuidePageRegistration } from '@/app/components/GhostGuideContext';
import { routeGuideFacts } from '@/app/lib/ghost-public-facts';
import { routeGuideData } from '@/app/lib/ghost-guide';
import { shuttleGuideRecommendations } from '@/app/lib/ghost-recommendations';

type Params = { locale: string; route: string };
const readRoute = cache(async (slug: string) => {
    const catalog = await getShuttleCatalog();
    if (catalog === null) throw new Error('Shuttle catalog unavailable');
    return groupShuttleRoutes(catalog).get(slug) ?? (archivedShuttleRoute(slug) ? [] : notFound());
});
function routeCopy(params: Params, origin: string, destination: string) {
    const en = params.locale === 'en';
    const from = localizeShuttlePlace(origin, params.locale);
    const to = localizeShuttlePlace(destination, params.locale);
    const title = en ? `Shuttle from ${from} to ${to}` : `Shuttle de ${from} a ${to}`;
    const description = en
        ? `Check shuttle schedules, travel times and prices from ${from} to ${to}. Choose your service and request availability for your travel date.`
        : `Consulta horarios, duración y precios de shuttles de ${from} a ${to}. Elige el servicio y solicita disponibilidad para tu fecha de viaje.`;
    return { en, title, description, from, to };
}
export async function generateMetadata({ params }: { params: Promise<Params> }) {
    const p = await params;
    const routes = await readRoute(p.route);
    if (!routes.length) {
        const archive = archivedShuttleRoute(p.route);
        if (!archive) notFound();
        const {title,en} = routeCopy(p,archive.origin,archive.destination);
        return localizedMetadata(p.locale,`/shuttles/${p.route}`,`${title} | Nómada Fantasma`,en?'This specific service is currently unavailable. Explore available shuttles and request travel alternatives.':'Este servicio está temporalmente no disponible. Explora los shuttles disponibles y consulta alternativas.');
    }
    const generic = routeCopy(p, routes[0].origin, routes[0].destination);
    const { title, description } = priorityRouteCopy(p.route, routes, p.locale) ?? generic;
    return localizedMetadata(p.locale, `/shuttles/${p.route}`, `${title} | Nómada Fantasma`, description);
}
export default async function ShuttleRoutePage({ params }: { params: Promise<Params> }) {
    const p = await params;
    const routes = await readRoute(p.route);
    if (!routes.length) {
        const archive = archivedShuttleRoute(p.route);
        if (!archive) notFound();
        const {title,en} = routeCopy(p,archive.origin,archive.destination);
        return <main className="nf-page-safe-loose mx-auto max-w-3xl px-4 pb-16">
            <h1 className="text-3xl font-semibold">{title}</h1>
            <p className="mt-4 text-muted-foreground">{en?'This specific service is currently unavailable for new bookings. Explore the available routes or contact us about an alternative.':'Este servicio está temporalmente no disponible para nuevas reservas. Explora las rutas disponibles o consúltanos por una alternativa.'}</p>
            <Link className="mt-6 inline-flex min-h-11 items-center text-primary underline" href={`/${p.locale}/shuttles`}>{en?'View available shuttles':'Ver shuttles disponibles'}</Link>
            <Link className="mt-2 block text-primary underline" href={`/${p.locale}/contacto`}>{en?'Contact us':'Contáctanos'}</Link>
        </main>;
    }
    const { en, from, to, ...generic } = routeCopy(p, routes[0].origin, routes[0].destination);
    const priority = priorityRouteCopy(p.route, routes, p.locale);
    const { title, description } = priority ?? generic;
    const pilot = p.route === "san-pedro-la-laguna-to-lanquin-semuc-champey" && routes.some(route => route.id === "san-pedro-lanquin-night");
    const listing = `/${p.locale}/shuttles`;
    const questions = [...(priority?.questions ?? []), ...routeQuestions(routes, p.locale)];
    const structuredData = shuttleRouteStructuredData(p.locale, p.route, `${from} – ${to}`, questions);
    return (
        <div className="nf-page-safe-loose mx-auto max-w-[1440px] px-4 pb-16 sm:px-6 lg:px-8">
            <GhostGuidePageRegistration data={{...routeGuideData(`/${p.locale}/shuttles/${p.route}`, `${from} → ${to}`, routes.map(route => route.schedule.map(schedule => localizeShuttleSchedule(schedule, p.locale)))), facts:routeGuideFacts(routes,p.locale),recommendations:shuttleGuideRecommendations(routes,p.locale,true)}} />
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(structuredData) }} />
            <nav aria-label={en ? 'Breadcrumb' : 'Ruta de navegación'} className={`${pilot ? "mb-3" : "mb-7"} flex flex-wrap items-center gap-2 text-sm text-muted-foreground`}>
                <Link href={listing} className="inline-flex min-h-11 items-center gap-2 text-primary hover:underline">
                    <ArrowLeft aria-hidden="true" size={16} />{en ? 'All shuttles' : 'Todos los shuttles'}
                </Link>
                <span aria-hidden="true">/</span><span>{from} – {to}</span>
            </nav>
            <header className={`${pilot ? "mb-5" : "mb-10"} max-w-3xl`}>
                <h1 className={`${pilot ? "text-[clamp(1.75rem,4vw,3.3rem)]" : "text-[clamp(2.3rem,5vw,4.5rem)]"} font-semibold leading-[1.08] tracking-[-0.045em]`}>{title}</h1>
                <p className={`${pilot ? "mt-2 text-sm" : "mt-4 text-base sm:text-lg"} leading-relaxed text-muted-foreground`}>{description}</p>
            </header>
            <section aria-labelledby="route-options" className={`${pilot ? "pt-4" : "pt-7"} border-t border-border/70`}>
                <h2 id="route-options" tabIndex={-1} className={`${pilot ? "mb-3 text-lg" : "mb-6 text-2xl"} font-semibold tracking-tight`}>{en ? 'Schedules and booking options' : 'Horarios y opciones de reserva'}</h2>
                <RouteBookingOptions routes={routes} pathname={`/${p.locale}/shuttles/${p.route}`} />
            </section>
            <section aria-labelledby="route-questions" className="mt-12 max-w-3xl space-y-5">
                <h2 id="route-questions" className="text-2xl font-semibold tracking-tight">{en ? 'Before you travel' : 'Antes de viajar'}</h2>
                {questions.map(q => <div key={q.question} className="border-t border-border/70 pt-4">
                    <h3 className="font-semibold">{q.question}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{q.answer}</p>
                </div>)}
                <Link href={`/${p.locale}/contacto`} className="inline-flex min-h-11 items-center gap-2 text-primary hover:underline">
                    {en ? 'Contact us' : 'Contáctanos'}<ArrowRight aria-hidden="true" size={16} />
                </Link>
            </section>
        </div>
    );
}
