import { describe, expect, it } from 'vitest';
import { checkCatalogTrip, prepareCatalogRoute } from './catalog-activation';

describe('Staging domestic shuttles', () => {
    it('prepares an inbound route only with an explicitly approved price', () => {
        const route = prepareCatalogRoute({candidateId:'review-guatemala-sp', approvedPrice:123, agencyId:'test-provider'});
        expect(route).toMatchObject({id:'catalog-guatemala-sp', origin:'Ciudad de Guatemala / Aeropuerto', destination:'San Pedro La Laguna', price:123, agency_id:'test-provider'});
        expect(route.schedule).toHaveLength(3);
        expect(() => prepareCatalogRoute({candidateId:'review-guatemala-sp', approvedPrice:0, agencyId:'test-provider'})).toThrow();
    });
    it('does not activate an unverified variant or international route', () => {
        for (const candidateId of ['review-antigua-sp', 'review-monterrico-antigua', 'review-sp-belice-first']) {
            expect(() => prepareCatalogRoute({candidateId, approvedPrice:123, agencyId:'test-provider'})).toThrow();
        }
    });
    it('enforces market days and minimum passengers', () => {
        expect(checkCatalogTrip('catalog-sp-chichi','2099-05-01',1)).toBe('date'); // Friday
        expect(checkCatalogTrip('catalog-sp-chichi','2099-05-03',1)).toBeNull(); // Sunday
        expect(checkCatalogTrip('catalog-sp-monterrico','2099-05-03',2)).toBe('passengers');
        expect(checkCatalogTrip('catalog-sp-monterrico','2099-05-03',3)).toBeNull();
        expect(checkCatalogTrip('review-guatemala-sp','2099-05-03',3)).toBe('unavailable');
    });
});
