import { describe, expect, it, vi } from 'vitest';
import { checkCatalogTrip, isKnownCatalogRoute, shuttleReleaseIds, archivedShuttleRoute } from './catalog-activation';

describe('Domestic catalog rules', () => {
    it('only recognizes verified catalog variants', () => {
        expect(isKnownCatalogRoute('catalog-guatemala-sp')).toBe(true);
        expect(isKnownCatalogRoute('catalog-chichi-pana')).toBe(false);
        expect(isKnownCatalogRoute('review-guatemala-sp')).toBe(false);
        expect(checkCatalogTrip('catalog-unverified','2099-05-03',3)).toBe('unavailable');
    });
    it('holds legacy split variants only after 21 confirmed prices are configured',()=>{
        vi.stubEnv('SHUTTLE_FINAL_PRICE_CATALOG','{}');
        try {
            expect(isKnownCatalogRoute('san-pedro-paredon')).toBe(true);
            expect(archivedShuttleRoute('san-pedro-la-laguna-to-el-paredon-playa')).toBeUndefined();
            expect(shuttleReleaseIds).toHaveLength(21);
            vi.stubEnv('SHUTTLE_FINAL_PRICE_CATALOG', JSON.stringify(Object.fromEntries(shuttleReleaseIds.map(id=>[id,123]))));
            for(const id of ['san-pedro-paredon','san-pedro-lanquin-stopover']) {
                expect(isKnownCatalogRoute(id)).toBe(false);
                expect(checkCatalogTrip(id,'2099-05-03',1)).toBe('unavailable');
            }
            expect(archivedShuttleRoute('san-pedro-la-laguna-to-el-paredon-playa')).toMatchObject({destination:'El Paredón (Playa)'});
            expect(checkCatalogTrip('san-pedro-lanquin-night','2099-05-03',1)).toBeNull();
        } finally { vi.unstubAllEnvs(); }
    });
    it('enforces date and passenger requirements including current Chichi', () => {
        expect(checkCatalogTrip('san-pedro-chichi-market','2099-05-01',1)).toBe('date');
        expect(checkCatalogTrip('san-pedro-chichi-market','2099-05-03',1)).toBeNull();
        expect(checkCatalogTrip('catalog-sp-monterrico','2099-05-03',2)).toBe('passengers');
        expect(checkCatalogTrip('catalog-sp-monterrico','2099-05-03',3)).toBeNull();
        expect(checkCatalogTrip('catalog-sp-huehuetenango','2099-05-03',2)).toBe('date');
    });
});
