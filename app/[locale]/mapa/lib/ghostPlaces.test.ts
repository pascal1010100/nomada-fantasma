import { describe, expect, it } from 'vitest';
import { mergeGhostPlaces, mergeReferencePlaces } from './referencePlaces';
import { buildMapStructuredData } from './mapSeo';
import { CATEGORIES, type CategoryKey } from '../constants';
import { filterMapVisibility, selectMapPoints } from './mapPoints';

describe('sourced optional exploration places', () => {
    const practical = mergeReferencePlaces([]);
    const points = mergeGhostPlaces(practical);
    const categories = new Set<CategoryKey>(CATEGORIES.map(category => category.key));

    it('keeps practical places unchanged and only reveals three new references in Ghost Mode', () => {
        expect(points).toHaveLength(practical.length + 3);
        expect(filterMapVisibility(points, categories, false, false)).toEqual(practical);
        const revealed = filterMapVisibility(points, categories, true, false);
        expect(revealed).toHaveLength(practical.length + 3);
        expect(revealed.filter(p => p.isGhost)).toHaveLength(3);
        expect(mergeGhostPlaces(points)).toEqual(points);
    });
    it('requires source and bilingual access cautions and never offers unverified routes', () => {
        for (const point of points.filter(p => p.isGhost)) {
            expect(point.referenceOnly).toBe(true);
            expect(point.sourceUrl).toMatch(/^https:\/\//);
            expect(point.accessNote?.es).toBeTruthy();
            expect(point.accessNote?.en).toBeTruthy();
            expect(point.lat).toBeGreaterThan(14.59);
            expect(point.lat).toBeLessThan(14.78);
            expect(point.lng).toBeGreaterThan(-91.32);
            expect(point.lng).toBeLessThan(-91.14);
        }
        expect(points.find(p => p.id === 'ghost-santiago-isla-gatos')).toBeUndefined();
        expect(points.find(p => p.id === 'ghost-san-pedro-playa-la-finca')).toBeUndefined();
        expect(points.find(p => p.id === 'ghost-santiago-rey-tepepul')?.accessNote?.es).toContain('guía local');
        expect(selectMapPoints(points, 'tzununa', null).filter(p => p.isGhost)).toHaveLength(1);
        expect(selectMapPoints(points, 'santa-cruz', null).filter(p => p.isGhost)).toHaveLength(0);
        expect(selectMapPoints(points, 'san-pedro', null).filter(p => p.isGhost)).toHaveLength(1);
    });
    it('does not include optional reference points in the canonical public directory schema', () => {
        for (const locale of ['es','en']) {
            const seo = buildMapStructuredData(points, locale);
            expect(seo.mainEntity.numberOfItems).toBe(practical.length);
            expect(JSON.stringify(seo)).not.toContain('Mirador Rey Tepepul');
            expect(JSON.stringify(seo)).not.toContain('Cascada de Tzununá');
        }
    });
});
