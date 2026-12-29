import { describe, expect, it } from 'vitest';
import { checkCatalogTrip, isKnownCatalogRoute } from './catalog-activation';

describe('Domestic catalog rules', () => {
    it('only recognizes verified catalog variants', () => {
        expect(isKnownCatalogRoute('catalog-guatemala-sp')).toBe(true);
        expect(isKnownCatalogRoute('catalog-chichi-pana')).toBe(false);
        expect(isKnownCatalogRoute('review-guatemala-sp')).toBe(false);
        expect(checkCatalogTrip('catalog-unverified','2099-05-03',3)).toBe('unavailable');
    });
    it('enforces date and passenger requirements including current Chichi', () => {
        expect(checkCatalogTrip('san-pedro-chichi-market','2099-05-01',1)).toBe('date');
        expect(checkCatalogTrip('san-pedro-chichi-market','2099-05-03',1)).toBeNull();
        expect(checkCatalogTrip('catalog-sp-monterrico','2099-05-03',2)).toBe('passengers');
        expect(checkCatalogTrip('catalog-sp-monterrico','2099-05-03',3)).toBeNull();
        expect(checkCatalogTrip('catalog-sp-huehuetenango','2099-05-03',2)).toBe('date');
    });
});
