import { describe, expect, it } from 'vitest';
import records from '@/data/map/atitlan-reference-places.json';
import { mergeReferencePlaces } from './referencePlaces';
import { filterMapPoints, selectMapPoints } from './mapPoints';

const towns = ['panajachel', 'san-juan', 'san-marcos', 'santiago', 'santa-cruz'];

describe('Atitlán practical place references', () => {
    it('adds twenty distinct sourced reference locations with both essential categories for each new town', () => {
        const points = mergeReferencePlaces([]);
        expect(points).toHaveLength(20);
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
            expect(['2026-12-30','2027-01-01']).toContain(record.reviewedDate);
            expect(record.nameEn).not.toBe('');
        }
    });
    it('keeps existing database records and never adds a second matching dock', () => {
        const dock = mergeReferencePlaces([]).find(p => p.id === 'ref-san-juan-muelle')!;
        const db = { ...dock, id: 'db-dock', name: 'Muelle principal', townSlug: 'san-juan-la-laguna', lat: dock.lat + 0.00005 };
        const result = mergeReferencePlaces([db]);
        expect(result).toHaveLength(20);
        expect(result[0]).toEqual(db);
        expect(result.some(p => p.id === dock.id)).toBe(false);
    });
    it('keeps five publicly mapped healthcare references with bilingual uncertainty notes', () => {
        const points = mergeReferencePlaces([]).filter(p => p.category === 'salud');
        expect(points).toHaveLength(5);
        for (const point of points) {
            expect(point.isGhost).not.toBe(true);
            expect(point.accessNote?.es).toContain('no es información de urgencias en tiempo real');
            expect(point.accessNote?.en).toContain('not real-time emergency information');
        }
        expect(points.find(p => p.id === 'ref-santiago-hospitalito')?.accessNote?.es).toContain('privado sin fines de lucro');
        expect(selectMapPoints(points, 'solola', null)).toHaveLength(1);
    });
    it('retains different docks and distinct cash machines in the same town', () => {
        const pana = selectMapPoints(mergeReferencePlaces([]), 'panajachel', null);
        expect(pana.filter(p => p.category === 'puerto')).toHaveLength(2);
        expect(pana.filter(p => p.category === 'banco')).toHaveLength(2);
    });
    it('supports English and Spanish search terms and shows sourced healthcare even when primary data is unavailable', () => {
        const points = mergeReferencePlaces([]);
        expect(filterMapPoints(points, 'ATM')).toHaveLength(6);
        expect(filterMapPoints(points, 'Cajero')).toHaveLength(6);
        expect(selectMapPoints(points, 'san-pedro', null)).toHaveLength(1);
        expect(selectMapPoints(points, 'santa-cruz-la-laguna', null)).toHaveLength(3);
        expect(selectMapPoints(points, 'tzununa', null)).toHaveLength(1);
        const jaibalito = selectMapPoints(points, 'jaibalito', null);
        expect(jaibalito).toHaveLength(2);
        expect(jaibalito.find(p => p.name === 'Hotel La Casa del Mundo')).toMatchObject({ category: 'hospedaje', townSlug: 'jaibalito' });
    });
});
