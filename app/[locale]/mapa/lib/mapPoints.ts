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
// Temporary, exact-match reconciliation of the public 2026-12-23 data audit.
// Supabase remains the primary catalog. An updated row automatically supersedes
// the corresponding repair; never apply by name alone or to another record.
// See docs/map-coordinate-audit.md for sources and the DB reconciliation plan.
type AuditEntry = { from: readonly [number, number]; patch: Partial<Pick<PlaceRow, 'name' | 'lat' | 'lng' | 'town_slug'>> | null };
const legacyPlaceAudit: Record<string, AuditEntry> = {
    '56d2fd11-cff6-407d-b711-637f59ddfe76': { from: [14.692, -91.271], patch: { lat: 14.6911125, lng: -91.271359375 } },
    '75788065-cff2-45c8-a22e-a6f90a41daaf': { from: [14.69503445, -91.27404193], patch: { name: 'Muelle San Pedro (Panajachel)' } },
    '81751b91-c900-404a-9ce4-999f09bc0904': { from: [14.6922, -91.2705], patch: { lat: 14.69419, lng: -91.27402 } },
    '0ff4ad03-65c2-4e22-b2d8-2d66f9867fcc': { from: [14.691, -91.2698], patch: { name: 'Socialtel Atitlán', town_slug: 'panajachel', lat: 14.74255, lng: -91.16125 } },
    '7cc212a3-c1f6-445f-ae9a-e69f4eaa0f5c': { from: [14.6917, -91.2714], patch: { lat: 14.69576, lng: -91.27074 } },
    // No reliable access coordinate available: suppress only the audited stale row.
    '08e62051-0d50-41b8-8ed2-7ac468a011ac': { from: [14.6885, -91.279], patch: null },
    '35d85366-a282-49a4-8130-3ff1a3ca7dbe': { from: [14.7005, -91.275], patch: null },
};

function reconcileAuditedPlace(row: PlaceRow): PlaceRow | null {
    const audit = legacyPlaceAudit[row.id];
    if (!audit || getCanonicalTownSlug(row.town_slug) !== 'san-pedro'
        || Math.abs(row.lat - audit.from[0]) > 1e-8 || Math.abs(row.lng - audit.from[1]) > 1e-8) return row;
    return audit.patch ? { ...row, ...audit.patch } : null;
}

export function mapPlaceRows(rows: PlaceRow[]): Point[] {
    return rows.flatMap(original => {
        if (original.is_active !== true || !original.name.trim() || !isCategory(original.category)
            || !validCoordinates(original.lat, original.lng)) return [];
        const row = reconcileAuditedPlace(original);
        return row ? [{
            id: row.id, name: row.name, category: row.category as CategoryKey, lat: row.lat, lng: row.lng,
            townSlug: townSlug(row.town_slug),
        }] : [];
    });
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
    return query ? points.filter(point => normalize(point.name).includes(query) || normalize(point.nameEn ?? '').includes(query)) : points;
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
