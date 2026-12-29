import { describe, expect, it } from 'vitest';
import { expansionCatalog, expansionReviewRoutes, parseReviewPriceProposals } from './expansion-review';

describe('Shuttle expansion review', () => {
    it('has unique variant IDs and separates domestic and international variants', () => {
        expect(expansionCatalog).toHaveLength(65);
        expect(new Set(expansionCatalog.map(r => r.id)).size).toBe(expansionCatalog.length);
        expect(expansionReviewRoutes('es')).toHaveLength(48);
        expect(expansionReviewRoutes('es', true)).toHaveLength(17);
        expect(expansionCatalog.every(r => r.schedule.length > 0)).toBe(true);
    });
    it('withholds sale prices and supplier data in every candidate', () => {
        expect(expansionCatalog.some(r => 'supplierNetGTQ' in r)).toBe(false);
        const routes = expansionReviewRoutes('en');
        expect(routes.every(r => r.price === 0)).toBe(true);
        expect(routes.some(r => 'supplierNetGTQ' in r)).toBe(false);
    });
    it('retains distinct nocturnal and daytime options', () => {
        const routes = expansionReviewRoutes('es');
        expect(routes.find(r => r.id === 'review-sp-lanquin-night')?.schedule).toContain('20:00 → 06:30 (día siguiente)');
        expect(routes.filter(r => r.origin === 'San Pedro La Laguna' && r.destination === 'Lanquín (Semuc Champey)')).toHaveLength(3);
        expect(routes.find(r => r.id === 'review-sp-paredon-direct')?.schedule).toContain('13:30 → 18:00');
    });
    it('retains minimum passengers, restrictions and required verification', () => {
        expect(expansionCatalog.find(r => r.id === 'review-sp-monterrico')?.minimumPassengers).toBe(3);
        expect(expansionCatalog.find(r => r.id === 'review-sp-chichi')?.days).toBe('thu-sun');
        expect(expansionCatalog.find(r => r.id === 'review-pana-chichi')?.needsVerification).toBe(true);
    });
    it('only displays valid proposed domestic prices when supplied; does not expose supplier costs', () => {
        const parsed = parseReviewPriceProposals(JSON.stringify({
            'review-guatemala-sp': 123,
            'review-sp-antigua': -10,
            'review-pana-antigua': '500',
            'review-sp-belice-first': 999,
            'fake': 5
        }));
        expect(parsed).toEqual({'review-guatemala-sp':123});
        expect(parseReviewPriceProposals('invalid')).toEqual({});
        const domestic = expansionReviewRoutes('es', false, parsed);
        expect(domestic.find(r => r.id === 'review-guatemala-sp')?.price).toBe(123);
        expect(domestic.filter(r => r.price > 0)).toHaveLength(1);
        expect(expansionReviewRoutes('en', true, parsed).every(r => r.price === 0)).toBe(true);
    });
});
