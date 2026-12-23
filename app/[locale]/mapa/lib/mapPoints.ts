import type { Point } from '../points';
import { CATEGORIES, type CategoryKey } from '../constants';
import { getCanonicalTownSlug } from '../../rutas-magicas/lib/townSlugs';
import { atitlanTowns } from '../../rutas-magicas/lago-atitlan/data';

export type MapCatalog = { status: 'ready' | 'unavailable'; points: Point[] };
type PlaceRow = { id: string; name: string; category: string; lat: number; lng: number; town_slug: string; is_active: boolean | null };
type AccommodationRow = { id: string; name: string; lat: number | null; lng: number | null; pueblo_slug: string; type: string | null; amenities: string[] | null; is_active: boolean | null };

function isCategory(value: string): value is CategoryKey {
    return CATEGORIES.some(category => category.key === value);
}
function validCoordinates(lat: number | null, lng: number | null): boolean {
    return typeof lat === 'number' && Number.isFinite(lat) && lat >= -90 && lat <= 90
        && typeof lng === 'number' && Number.isFinite(lng) && lng >= -180 && lng <= 180;
}
function townSlug(value: string) {
    return getCanonicalTownSlug(value) || undefined;
}
export function mapPlaceRows(rows: PlaceRow[]): Point[] {
    return rows.flatMap(row => row.is_active === true && row.name.trim() && isCategory(row.category)
        && validCoordinates(row.lat, row.lng) ? [{
        id: row.id, name: row.name, category: row.category, lat: row.lat, lng: row.lng,
        townSlug: townSlug(row.town_slug),
    }] : []);
}
function accommodationCategory(typeValue: string, amenities: string[]): CategoryKey {
    const merged = [typeValue, ...amenities].join(' ').toLowerCase();
    const includesAny = (terms: string[]) => terms.some(term => merged.includes(term));
    if (includesAny(['cowork', 'co-work', 'co work'])) return 'cowork';
    if (includesAny(['banco', 'atm', 'bank'])) return 'banco';
    if (includesAny(['puerto', 'muelle', 'dock', 'port'])) return 'puerto';
    if (includesAny(['actividad', 'activity', 'tour', 'adventure', 'hike', 'kayak'])) return 'activity';
    if (includesAny(['mirador', 'landmark', 'viewpoint', 'monument'])) return 'landmark';
    if (includesAny(['wifi', 'wi-fi', 'internet', 'fiber', 'fibre', 'starlink', 'cafe', 'coffee'])) return 'wifi';
    return 'hospedaje';
}
export function mapAccommodationRows(rows: AccommodationRow[]): Point[] {
    return rows.flatMap(row => row.is_active === true && row.name.trim() && validCoordinates(row.lat, row.lng) ? [{
        id: row.id, name: row.name, category: accommodationCategory(row.type ?? '', row.amenities ?? []),
        lat: row.lat as number, lng: row.lng as number, townSlug: townSlug(row.pueblo_slug),
    }] : []);
}

export function selectMapPoints(points: Point[], town: string, microRoute: string | null): Point[] {
    const canonicalTown = getCanonicalTownSlug(town);
    if (microRoute) {
        const selectedTown = atitlanTowns.find(candidate => candidate.slug === canonicalTown && candidate.microRoutes.some(route => route.id === microRoute))
            ?? atitlanTowns.find(candidate => candidate.microRoutes.some(route => route.id === microRoute));
        const route = selectedTown?.microRoutes.find(candidate => candidate.id === microRoute);
        if (selectedTown && route) return route.points.map(point => ({
            id: point.id, name: point.title,
            category: point.type === 'activity' ? 'activity' : point.type === 'food' ? 'wifi' : 'landmark',
            lat: point.lat, lng: point.lng, townSlug: selectedTown.slug,
        }));
    }
    return canonicalTown ? points.filter(point => point.townSlug && getCanonicalTownSlug(point.townSlug) === canonicalTown) : points;
}
function normalize(value: string): string {
    return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}
export function filterMapPoints(points: Point[], searchQuery: string): Point[] {
    const query = normalize(searchQuery);
    return query ? points.filter(point => normalize(point.name).includes(query)) : points;
}
export function groupMapPoints(points: Point[]): Map<string, Map<CategoryKey, Point[]>> {
    const groups = new Map<string, Map<CategoryKey, Point[]>>();
    for (const point of points) {
        const slug = point.townSlug ? getCanonicalTownSlug(point.townSlug) : '';
        if (!groups.has(slug)) groups.set(slug, new Map());
        const categories = groups.get(slug)!;
        const group = categories.get(point.category);
        if (group) group.push(point);
        else categories.set(point.category, [point]);
    }
    return groups;
}

/** Shared by the map renderer and the server-rendered directory. */
export function filterMapVisibility(points: Point[], categories: ReadonlySet<CategoryKey>, ghost: boolean, nomad: boolean): Point[] {
    return points.filter(point => categories.has(point.category)
        && (!point.isGhost || ghost)
        && (!nomad || point.category === 'wifi' || point.category === 'cowork'));
}
