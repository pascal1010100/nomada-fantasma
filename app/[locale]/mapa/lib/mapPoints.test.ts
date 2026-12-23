import { describe, expect, it } from 'vitest';
import { filterMapPoints, filterMapVisibility, groupMapPoints, mapAccommodationRows, mapPlaceRows, selectMapPoints } from './mapPoints';
import { atitlanTowns } from '../../rutas-magicas/lago-atitlan/data';

const row = { id: '1', name: 'Café local', category: 'wifi', lat: 14.69, lng: -91.27, town_slug: 'san-pedro-la-laguna', is_active: true };

describe('public map catalog', () => {
    it('includes only active records with valid coordinates and category', () => {
        const result = mapPlaceRows([
            row,
            { ...row, id: '2', is_active: false },
            { ...row, id: '3', lat: NaN },
            { ...row, id: '4', category: 'unknown' },
            { ...row, id: '5', name: ' ' },
        ]);
        expect(result).toHaveLength(1);
        expect(result[0]).toMatchObject({ id: '1', townSlug: 'san-pedro', category: 'wifi' });
    });
    it('repairs only exact legacy catalog rows and suppresses unverified access pins', () => {
        const stale = { ...row, id: '0ff4ad03-65c2-4e22-b2d8-2d66f9867fcc', name: 'Selina Atitlan (SP area)', category: 'hospedaje', lat: 14.691, lng: -91.2698 };
        expect(mapPlaceRows([stale])[0]).toMatchObject({ name: 'Socialtel Atitlán', townSlug: 'panajachel', lat: 14.74255, lng: -91.16125 });
        expect(mapPlaceRows([{ ...stale, lat: 14.6908 }])[0].lat).toBe(14.6908);
        expect(mapPlaceRows([{ ...stale, is_active: false }])).toEqual([]);
        expect(mapPlaceRows([{ ...row, id: '08e62051-0d50-41b8-8ed2-7ac468a011ac', lat: 14.6885, lng: -91.279, category: 'activity' }])).toEqual([]);
        expect(mapPlaceRows([{ ...row, lat: 14.6885, lng: -91.279 }])).toHaveLength(1);
    });
    it('preserves the previous accommodations fallback category', () => {
        const points = mapAccommodationRows([{ id: 'accommodation', name: 'Local hotel', lat: 14.69, lng: -91.27, pueblo_slug: 'pana', type: 'hostel', amenities: ['Wi-Fi'], is_active: true }]);
        expect(points[0]).toMatchObject({ category: 'wifi', townSlug: 'panajachel' });
    });
    it('filters the same data used for the map and directory with canonical town slugs', () => {
        const points = mapPlaceRows([row, { ...row, id: '2', name: 'Otro lugar', town_slug: 'panajachel' }]);
        expect(selectMapPoints(points, 'san-pedro', null)).toHaveLength(1);
        expect(filterMapPoints(points, 'cafe')).toEqual([points[0]]);
        expect(groupMapPoints(points).get('san-pedro')?.get('wifi')).toEqual([points[0]]);
    });
    it('shares category, nomad and ghost visibility across map and directory', () => {
        const points = mapPlaceRows([row, { ...row, id: 'dock', category: 'puerto' }, { ...row, id: 'hidden' }]);
        points[2].isGhost = true;
        const categories = new Set(['wifi', 'puerto'] as const);
        expect(filterMapVisibility(points, categories, false, false).map(point => point.id)).toEqual(['1', 'dock']);
        expect(filterMapVisibility(points, categories, true, true).map(point => point.id)).toEqual(['1', 'hidden']);
        expect(filterMapVisibility(points, new Set(), true, false)).toEqual([]);
    });
    it('retains editorial micro routes and does not mix them with catalog places', () => {
        const town = atitlanTowns.find(t => t.microRoutes.length > 0)!;
        const route = town.microRoutes[0];
        const points = selectMapPoints(mapPlaceRows([row]), town.slug, route.id);
        expect(points.map(p => p.id)).toEqual(route.points.map(p => p.id));
        expect(points.every(p => p.townSlug === town.slug)).toBe(true);
    });
});
