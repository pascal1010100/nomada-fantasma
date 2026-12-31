import { LOCAL_EXPERIENCES } from './local-experiences';
import { getCanonicalTownSlug } from '@/app/[locale]/rutas-magicas/lib/townSlugs';

const validSlug = (slug: unknown): slug is string => typeof slug === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
export function publicTownPath(slug: unknown): string | null {
    return validSlug(slug) && getCanonicalTownSlug(slug) === slug ? '/rutas-magicas/lago-atitlan/' + slug : null;
}
export function publicExperiencePath(town: unknown, slug: unknown): string | null {
    const prefix = publicTownPath(town);
    return prefix && validSlug(slug) ? prefix + '/tours/' + slug : null;
}

type PublishedTourKey = { slug: string | null; pueblo_slug: string | null; is_active: boolean | null };
/** A DB row overrides the static local entry only for the same town and slug,
 * even when inactive. This matches the public detail resolver, which rejects
 * an explicitly inactive record. No URLs for arbitrary IDs or draft rows. */
export function publishedExperiencePaths(rows: readonly PublishedTourKey[], activeTowns: readonly string[]): string[] {
    const keys = new Map<string, boolean>();
    const towns = new Set(activeTowns.filter(slug => publicTownPath(slug)));
    for (const row of rows) {
        const path = publicExperiencePath(row.pueblo_slug, row.slug);
        if (!path || !row.pueblo_slug || !towns.has(row.pueblo_slug)) continue;
        // Fail closed on conflicting duplicate publication records.
        keys.set(path, row.is_active === true && keys.get(path) !== false);
    }
    for (const item of LOCAL_EXPERIENCES) {
        const path = publicExperiencePath(item.town, item.slug);
        if (path && towns.has(item.town) && !keys.has(path)) keys.set(path, true);
    }
    return [...keys].filter(([, active]) => active).map(([path]) => path).sort();
}
