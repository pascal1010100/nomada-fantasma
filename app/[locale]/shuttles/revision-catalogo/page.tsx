import Link from 'next/link';
import { notFound } from 'next/navigation';
import ShuttlesClient from '../ShuttlesClient';
import { expansionReviewRoutes, parseReviewPriceProposals } from '../lib/expansion-review';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Nómada Fantasma · Catálogo de revisión', robots: { index: false, follow: false } };

export default async function ExpansionReviewPage({ params, searchParams }: {
    params: Promise<{ locale: string }>;
    searchParams: Promise<{ scope?: string }>;
}) {
    // No review data or provisional price is served by the production alias.
    if (process.env.NODE_ENV === 'production' && (process.env.VERCEL_ENV !== 'preview'
        || process.env.VERCEL_GIT_COMMIT_REF !== 'dot/shuttle-catalog-review')) notFound();
    const { locale } = await params;
    const { scope } = await searchParams;
    const en = locale.startsWith('en');
    const international = scope === 'international';
    const url = `/${locale}/shuttles/revision-catalogo`;
    const proposals = parseReviewPriceProposals(process.env.SHUTTLE_REVIEW_PRICE_PROPOSALS);
    const routes = expansionReviewRoutes(locale, international, proposals);
    const priced = routes.filter(route => route.price > 0).length;
    return <>
        <section className="mx-auto mt-24 max-w-5xl px-4">
            <div className="rounded-2xl border border-primary/40 bg-card p-5">
                <p className="font-semibold">{en ? 'Catalog review · No live bookings' : 'Catálogo de revisión · Sin reservas reales'}</p>
                <p className="text-sm text-muted-foreground mt-2">{en ? 'Proposed final prices per passenger, based on estimated fees. For review only; no real payments or bookings. The live catalog remains unchanged.' : 'Precios finales propuestos por pasajero, con comisiones estimadas. Solo revisión; sin reservas ni cobros reales. El catálogo publicado permanece intacto.'}</p>
                <p className="mt-2 text-sm font-medium">{en ? `${priced} proposed prices · ${routes.length - priced} awaiting price` : `${priced} precios propuestos · ${routes.length - priced} por confirmar`}</p>
                <nav aria-label={en ? 'Catalog scope' : 'Alcance del catálogo'} className="mt-4 flex flex-wrap gap-4 text-sm">
                    <Link className="text-primary underline" aria-current={!international ? 'page' : undefined} href={url}>{en ? 'National' : 'Nacionales'} ({expansionReviewRoutes(locale).length})</Link>
                    <Link className="text-primary underline" aria-current={international ? 'page' : undefined} href={url + '?scope=international'}>{en ? 'International · later phase' : 'Internacionales · fase posterior'} ({expansionReviewRoutes(locale, true).length})</Link>
                </nav>
            </div>
        </section>
        <ShuttlesClient initialShuttles={routes} reviewMode />
    </>;
}
