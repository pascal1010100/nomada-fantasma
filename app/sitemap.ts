import type { MetadataRoute } from 'next';
import { connection } from 'next/server';
import { unstable_cache } from 'next/cache';
import { readSitemapPublicCatalog } from '@/app/lib/sitemap-public-catalog';
import { publicTownPath, publishedExperiencePaths } from '@/app/lib/public-experience-paths';
import { groupShuttleRoutes } from './[locale]/shuttles/utils/routeSlugs';
import { SITE_URL, localizedLanguages } from '@/app/lib/seo';

// Resolve at request time so CI/builds without DB access cannot cache an
// incomplete sitemap. Retain a one-hour cache of successful reads only.
const readSitemap = unstable_cache(async (): Promise<MetadataRoute.Sitemap> => {
    const { townSlugs, tours, routes } = await readSitemapPublicCatalog();
    const towns = townSlugs.filter((slug): slug is string => Boolean(publicTownPath(slug)));
    const paths = new Set([
        '', '/rutas-magicas', '/rutas-magicas/lago-atitlan', '/shuttles', '/mapa', '/contacto', '/sobre-nosotros',
        ...publishedExperiencePaths(tours, towns),
        ...towns.map(slug => publicTownPath(slug)!),
        ...Array.from(groupShuttleRoutes(routes).keys(), slug => '/shuttles/' + slug),
    ]);
    return [...paths].flatMap(path => ['es', 'en'].map(locale => ({
        url: SITE_URL + '/' + locale + path,
        alternates: { languages: localizedLanguages(path) },
    })));
}, ['nf-published-sitemap-v2'], { revalidate: 3600 });

export default async function sitemap() {
    await connection();
    return readSitemap();
}
