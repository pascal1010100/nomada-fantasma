import { connection } from 'next/server';
import MapPageClient from './MapPageClient';
import { getPublicMapCatalog } from './lib/mapCatalog';

export default async function MapPage() {
    // The initial render includes the live public catalog and the requested URL filters.
    // Only the browser-dependent map tiles remain dynamically imported.
    await connection();
    const catalog = await getPublicMapCatalog();
    return <MapPageClient catalog={catalog} />;
}
