import { SITE_URL } from '@/app/lib/seo';
import type { Point } from '../points';
import type { CategoryKey } from '../constants';
import { atitlanTowns } from '../../rutas-magicas/lago-atitlan/data';
import { getCanonicalTownSlug } from '../../rutas-magicas/lib/townSlugs';

const categoryNames: Record<CategoryKey, readonly [string, string]> = {
    wifi: ['Wi-Fi', 'Wi-Fi'], hospedaje: ['Hospedaje', 'Accommodation'],
    cowork: ['Coworking', 'Coworking'], banco: ['Banco/ATM', 'Bank/ATM'],
    puerto: ['Muelle', 'Dock'], landmark: ['Lugar de interés', 'Landmark'],
    activity: ['Actividad', 'Activity'],
};

export function mapNavigationUrl(point: Pick<Point, 'lat' | 'lng'>) {
    return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(`${point.lat},${point.lng}`);
}

type MapParams = Record<string, string | string[] | undefined>;

// Filter URLs are navigation views, not independently indexable directories.
// Keep the same canonical page and omit the full-directory markup on those views.
export function isFullMapView(params: MapParams) {
    return ['town', 'route', 'microRoute', 'cats'].every(key => params[key] === undefined);
}

export function buildMapStructuredData(points: readonly Point[], locale: string) {
    const en = locale === 'en';
    const lang = en ? 'en' : 'es';
    const url = `${SITE_URL}/${lang}/mapa`;
    const publicPoints = points.filter(point => !point.isGhost);
    return {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        '@id': url + '#map',
        url,
        inLanguage: lang,
        name: en ? 'Lake Atitlán map' : 'Mapa del Lago de Atitlán',
        about: { '@type': 'Place', name: en ? 'Lake Atitlán' : 'Lago de Atitlán', containedInPlace: { '@type': 'Country', name: 'Guatemala' } },
        mainEntity: {
            '@type': 'ItemList',
            numberOfItems: publicPoints.length,
            itemListOrder: 'https://schema.org/ItemListUnordered',
            itemListElement: publicPoints.map((point, index) => {
                const slug = getCanonicalTownSlug(point.townSlug ?? '');
                const townName = atitlanTowns.find(t => t.slug === slug)?.title ?? (slug === 'santa-cruz' ? 'Santa Cruz La Laguna' : undefined);
                return {
                    '@type': 'ListItem',
                    position: index + 1,
                    item: {
                        '@type': 'Place',
                        name: en ? point.nameEn || point.name : point.name,
                        description: [categoryNames[point.category][en ? 1 : 0], townName].filter(Boolean).join(' · '),
                        geo: { '@type': 'GeoCoordinates', latitude: point.lat, longitude: point.lng },
                        hasMap: mapNavigationUrl(point),
                        ...(townName ? { containedInPlace: { '@type': 'Place', name: townName, address: { '@type': 'PostalAddress', addressCountry: 'GT' } } } : {}),
                        ...(point.sourceUrl ? { subjectOf: { '@type': 'CreativeWork', url: point.sourceUrl } } : {}),
                    },
                };
            }),
        },
    };
}

export function serializeMapStructuredData(value: unknown) {
    return JSON.stringify(value).replace(/</g, '\\u003c');
}
