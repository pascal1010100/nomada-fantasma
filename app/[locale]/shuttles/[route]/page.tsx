import Link from 'next/link';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { localizedMetadata } from '@/app/lib/seo';
import { getShuttleCatalog } from '../lib/catalog';
import { groupShuttleRoutes, localizeShuttlePlace } from '../utils/routeSlugs';
import RouteBookingOptions from './RouteBookingOptions';

type Params = { locale: string; route: string };
const readRoute = cache(async (slug: string) => {
    const catalog = await getShuttleCatalog();
    if (catalog === null) throw new Error('Shuttle catalog unavailable');
    return groupShuttleRoutes(catalog).get(slug) ?? notFound();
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
    const { title, description } = routeCopy(p, routes[0].origin, routes[0].destination);
    return localizedMetadata(p.locale, `/shuttles/${p.route}`, `${title} | Nómada Fantasma`, description);
}
export default async function ShuttleRoutePage({ params }: { params: Promise<Params> }) {
    const p = await params;
    const routes = await readRoute(p.route);
    const { en, title, description, from, to } = routeCopy(p, routes[0].origin, routes[0].destination);
    const listing = `/${p.locale}/shuttles`;
    return (
        <div className="nf-page-safe-loose mx-auto max-w-[1440px] px-4 pb-16 sm:px-6 lg:px-8">
            <nav aria-label={en ? 'Breadcrumb' : 'Ruta de navegación'} className="mb-7 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <Link href={listing} className="inline-flex min-h-11 items-center gap-2 text-primary hover:underline">
                    <ArrowLeft aria-hidden="true" size={16} />{en ? 'All shuttles' : 'Todos los shuttles'}
                </Link>
                <span aria-hidden="true">/</span><span>{from} – {to}</span>
            </nav>
            <header className="mb-10 max-w-3xl">
                <h1 className="text-[clamp(2.3rem,5vw,4.5rem)] font-semibold leading-[1.08] tracking-[-0.045em]">{title}</h1>
                <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">{description}</p>
            </header>
            <section aria-labelledby="route-options" className="border-t border-border/70 pt-7">
                <h2 id="route-options" className="mb-6 text-2xl font-semibold tracking-tight">{en ? 'Schedules and booking options' : 'Horarios y opciones de reserva'}</h2>
                <RouteBookingOptions routes={routes} />
            </section>
            <section aria-labelledby="route-questions" className="mt-12 max-w-3xl space-y-5">
                <h2 id="route-questions" className="text-2xl font-semibold tracking-tight">{en ? 'Before you travel' : 'Antes de viajar'}</h2>
                <div className="border-t border-border/70 pt-4">
                    <h3 className="font-semibold">{en ? 'Is my seat confirmed when I request a booking?' : '¿Mi asiento queda confirmado al solicitar la reserva?'}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{en ? 'No. We check availability for your selected date and service before confirming your reservation.' : 'No. Comprobamos la disponibilidad para tu fecha y servicio antes de confirmar la reserva.'}</p>
                </div>
                <div className="border-t border-border/70 pt-4">
                    <h3 className="font-semibold">{en ? 'Where will I be picked up?' : '¿Dónde me recogerán?'}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{en ? 'Check the pickup notes for your chosen service above and provide your pickup location when requesting a booking.' : 'Revisa las indicaciones del servicio elegido e indica tu punto de recogida al solicitar la reserva.'}</p>
                </div>
                <div className="border-t border-border/70 pt-4">
                    <h3 className="font-semibold">{en ? 'What if I have special luggage or need another route?' : '¿Qué pasa si llevo equipaje especial o necesito otro trayecto?'}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{en ? 'Ask us before booking so we can check your requirements with the transport provider.' : 'Consúltanos antes de reservar para comprobar las condiciones con el proveedor de transporte.'}</p>
                </div>
                <Link href={`/${p.locale}/contacto`} className="inline-flex min-h-11 items-center gap-2 text-primary hover:underline">
                    {en ? 'Contact us' : 'Contáctanos'}<ArrowRight aria-hidden="true" size={16} />
                </Link>
            </section>
        </div>
    );
}
