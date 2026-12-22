import type { MetadataRoute } from 'next';
import { getActiveTownsFromDB } from '@/app/lib/supabase/towns';
import { getShuttleCatalog } from './[locale]/shuttles/lib/catalog';
import { groupShuttleRoutes } from './[locale]/shuttles/utils/routeSlugs';
import { SITE_URL } from '@/app/lib/seo';

export const revalidate = 3600;
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const [towns, shuttles] = await Promise.all([getActiveTownsFromDB(), getShuttleCatalog()]);
    const paths = [
        '', '/rutas-magicas', '/rutas-magicas/lago-atitlan', '/shuttles', '/mapa', '/contacto', '/sobre-nosotros',
        ...towns.map(t => '/rutas-magicas/lago-atitlan/' + encodeURIComponent(t.slug)),
        ...Array.from(groupShuttleRoutes(shuttles ?? []).keys(), slug => '/shuttles/' + slug),
    ];
    return paths.flatMap(path => ['es', 'en'].map(locale => ({
        url: SITE_URL + '/' + locale + path,
        alternates: { languages: { es: SITE_URL + '/es' + path, en: SITE_URL + '/en' + path } },
    })));
}
