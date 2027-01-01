import ghostRecords from '@/data/map/atitlan-ghost-places.json';
import records from '@/data/map/atitlan-reference-places.json';
import type { Point } from '../points';
import { getCanonicalTownSlug } from '../../rutas-magicas/lib/townSlugs';

/** Curated public cartographic references; not an availability or field-survey guarantee. */
const referencePoints: readonly Point[] = records.map(record => ({
    id: record.id,
    townSlug: record.townSlug,
    category: record.category === 'puerto' ? 'puerto' : record.category === 'hospedaje' ? 'hospedaje' : record.category === 'salud' ? 'salud' : 'banco',
    name: record.name,
    nameEn: record.nameEn,
    lat: record.lat,
    lng: record.lng,
    sourceUrl: record.sourceUrl,
    accessNote: record.accessNote,
}));

const ghostPoints: readonly Point[] = ghostRecords.map(record => ({
    id: record.id, townSlug: record.townSlug, category: 'landmark',
    name: record.name, nameEn: record.nameEn, lat: record.lat, lng: record.lng,
    sourceUrl: record.sourceUrl, isGhost: true, referenceOnly: true, accessNote: record.accessNote,
}));

const normalizedName = (name: string) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// Keep canonical database records authoritative. Matching names, or very close
// pins in the same category and town, must not be shown twice after a DB import.
function sameLocation(a: Point, b: Point): boolean {
    if (a.id === b.id) return true;
    if (a.category !== b.category || getCanonicalTownSlug(a.townSlug ?? '') !== getCanonicalTownSlug(b.townSlug ?? '')) return false;
    const latMeters = (a.lat - b.lat) * 111_320;
    const lngMeters = (a.lng - b.lng) * 111_320 * Math.cos((a.lat + b.lat) * Math.PI / 360);
    return normalizedName(a.name) === normalizedName(b.name) || Math.hypot(latMeters, lngMeters) <= 20;
}

export function mergeReferencePlaces(databasePoints: readonly Point[]): Point[] {
    const result = [...databasePoints];
    for (const point of referencePoints) {
        if (!result.some(existing => sameLocation(existing, point))) result.push(point);
    }
    return result;
}

// Keep optional exploration references separate from practical places. They are
// hidden in the ordinary map and absent from the indexable schema directory.
export function mergeGhostPlaces(points: readonly Point[]): Point[] {
    const result = [...points];
    for (const point of ghostPoints) {
        if (!result.some(existing => sameLocation(existing, point))) result.push(point);
    }
    return result;
}
