import { supabaseAdmin } from './supabase/server';
import { getShuttleCatalog } from '@/app/[locale]/shuttles/lib/catalog';

/** Read only public URL keys; include inactive flags so that an explicitly
 * unpublished DB experience cannot be reintroduced by the local catalogue. */
export async function readSitemapPublicCatalog() {
    const [towns, tours, routes] = await Promise.all([
        supabaseAdmin.from('towns').select('slug').eq('is_active', true),
        supabaseAdmin.from('tours').select('slug,pueblo_slug,is_active'),
        getShuttleCatalog(),
    ]);
    // Do not cache an apparently complete sitemap based on a failed read.
    // An unsuccessful refresh leaves the last good cache entry untouched.
    if (towns.error || !towns.data || tours.error || !tours.data || routes === null) {
        throw new Error('Published sitemap catalog temporarily unavailable');
    }
    return { townSlugs: towns.data.map(town => town.slug), tours: tours.data, routes };
}
