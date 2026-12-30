import { connection } from 'next/server';
import MapPageClient from './MapPageClient';
import { getPublicMapCatalog } from './lib/mapCatalog';
import { buildMapStructuredData, isFullMapView, serializeMapStructuredData } from './lib/mapSeo';

export default async function MapPage({ params, searchParams }: {
    params: Promise<{ locale: string }>;
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
    // The initial render includes the live public catalog and requested filters.
    // Only the browser-dependent map tiles remain dynamically imported.
    await connection();
    const [{ locale }, query, catalog] = await Promise.all([params, searchParams, getPublicMapCatalog()]);
    return <>
        {isFullMapView(query) && catalog.points.some(point => !point.isGhost) &&
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeMapStructuredData(buildMapStructuredData(catalog.points, locale)) }} />}
        <MapPageClient catalog={catalog} />
    </>;
}
