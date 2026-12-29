import { connection } from 'next/server';
import MapPageClient from './MapPageClient';
import { getPublicMapCatalog } from './lib/mapCatalog';
import { MapTravelGuide } from './components/MapTravelGuide';

export default async function MapPage({ params }: { params: Promise<{ locale: string }> }) {
    // The initial render includes the live public catalog and the requested URL filters.
    // Only the browser-dependent map tiles remain dynamically imported.
    await connection();
    const [{ locale }, catalog] = await Promise.all([params, getPublicMapCatalog()]);
    return <><MapPageClient catalog={catalog} /><MapTravelGuide locale={locale} /></>;
}
