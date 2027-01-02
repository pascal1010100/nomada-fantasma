import { atitlanTowns } from '../../rutas-magicas/lago-atitlan/data';
import { getCanonicalTownSlug } from '../../rutas-magicas/lib/townSlugs';

// Map localities can exist before a corresponding editorial guide is published.
const extraMapTownNames: Record<string, string> = {
    'santa-cruz': 'Santa Cruz La Laguna',
    'tzununa': 'Tzununá',
    'jaibalito': 'Jaibalito',
    'solola': 'Sololá',
};

export function getMapTownName(value: string): string | undefined {
    const slug = getCanonicalTownSlug(value);
    return extraMapTownNames[slug] ?? atitlanTowns.find(town => town.slug === slug)?.title;
}

export function hasMapTownGuide(value: string): boolean {
    const slug = getCanonicalTownSlug(value);
    return slug === 'santa-cruz' || atitlanTowns.some(town => town.slug === slug);
}
