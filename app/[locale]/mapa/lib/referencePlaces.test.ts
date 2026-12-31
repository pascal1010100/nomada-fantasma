import { describe, expect, it } from 'vitest';
import records from '@/data/map/atitlan-reference-places.json';
import { mergeReferencePlaces } from './referencePlaces';
import { filterMapPoints, selectMapPoints } from './mapPoints';

const towns = ['panajachel', 'san-juan', 'san-marcos', 'santiago', 'santa-cruz'];

describe('Atitlán practical place references', () => {
    it('adds sixteen distinct sourced reference locations with both essential categories for each new town', () => {
        const points = mergeReferencePlaces([]);
        expect(points).toHaveLength(16);
        expect(new Set(points.map(p => p.id)).size).toBe(points.length);
        for (const town of towns) {
            const townPoints = selectMapPoints(points, town, null);
            expect(townPoints.some(p => p.category === 'puerto')).toBe(true);
            expect(townPoints.some(p => p.category === 'banco')).toBe(true);
        }
        for (const record of records) {
            expect(record.lat).toBeGreaterThan(14.6);
            expect(record.lat).toBeLessThan(14.78);
            expect(record.lng).toBeGreaterThan(-91.32);
            expect(record.lng).toBeLessThan(-91.14);
            expect(record.sourceUrl).toMatch(/^https:\/\//);
            expect(record.corroboratingSources.length).toBeGreaterThan(0);
            expect(record.reviewedDate).toMatch(/^2026-12-3[01]$/);
            expect(record.nameEn).not.toBe('');
        }
    });
    it('keeps existing database records and never adds a second matching dock', () => {
        const dock = mergeReferencePlaces([]).find(p => p.id === 'ref-san-juan-muelle')!;
        const db = { ...dock, id: 'db-dock', name: 'Muelle principal', townSlug: 'san-juan-la-laguna', lat: dock.lat + 0.00005 };
        const result = mergeReferencePlaces([db]);
        expect(result).toHaveLength(16);
        expect(result[0]).toEqual(db);
        expect(result.some(p => p.id === dock.id)).toBe(false);
    });
    it('retains different docks and distinct cash machines in the same town', () => {
        const pana = selectMapPoints(mergeReferencePlaces([]), 'panajachel', null);
        expect(pana.filter(p => p.category === 'puerto')).toHaveLength(2);
        expect(pana.filter(p => p.category === 'banco')).toHaveLength(2);
    });
    it('supports English and Spanish search terms and retains the sourced San Pedro dock when primary data is unavailable', () => {
        const points = mergeReferencePlaces([]);
        expect(filterMapPoints(points, 'ATM')).toHaveLength(6);
        expect(filterMapPoints(points, 'Cajero')).toHaveLength(6);
        expect(selectMapPoints(points, 'san-pedro', null)).toEqual([expect.objectContaining({ id: 'ref-san-pedro-muelle-santiago', category: 'puerto', lat: 14.69246, lng: -91.26722 })]);
        expect(selectMapPoints(points, 'santa-cruz-la-laguna', null)).toHaveLength(2);
        expect(selectMapPoints(points, 'tzununa', null)).toHaveLength(1);
        const jaibalito = selectMapPoints(points, 'jaibalito', null);
        expect(jaibalito).toHaveLength(2);
        expect(jaibalito.find(p => p.name === 'Hotel La Casa del Mundo')).toMatchObject({ category: 'hospedaje', townSlug: 'jaibalito' });
    });
});
