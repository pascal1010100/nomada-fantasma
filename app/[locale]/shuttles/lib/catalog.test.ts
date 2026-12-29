import { afterEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ createClient: vi.fn(), select: vi.fn(), order: vi.fn() }));
vi.mock('@supabase/supabase-js', () => ({ createClient: mocks.createClient }));
vi.mock('react', () => ({ cache: <T>(fn: T) => fn }));
import { getShuttleCatalog } from './catalog';
import { shuttleReleaseIds } from './catalog-activation';

afterEach(() => vi.unstubAllEnvs());

describe('published shuttle catalog', () => {
    it('returns exactly the 21 synchronized rows and excludes held historical variants on full cutover', async()=>{
        vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL','http://example.test'); vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY','fake-key');
        vi.stubEnv('SHUTTLE_FINAL_PRICE_CATALOG',JSON.stringify(Object.fromEntries(shuttleReleaseIds.map(id=>[id,123]))));
        const data=[...shuttleReleaseIds,'san-pedro-paredon','san-pedro-lanquin-stopover'].map(id=>({id,origin:'Test',destination:'Test 2',schedule:['05:00'],type:'shared',price:123}));
        mocks.order.mockReturnValueOnce({order:vi.fn().mockResolvedValue({data,error:null})});
        mocks.select.mockReturnValue({order:mocks.order});
        mocks.createClient.mockReturnValue({from:vi.fn().mockReturnValue({select:mocks.select})});
        const result=await getShuttleCatalog();
        expect(result?.map(r=>r.id)).toEqual(shuttleReleaseIds);
        expect(result?.every(r=>r.finalPrice)).toBe(true);
    });
    it('returns only synchronized new catalog routes, while preserving legacy prices', async () => {
        vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://example.test');
        vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'fake-key');
        vi.stubEnv('SHUTTLE_FINAL_PRICE_CATALOG', JSON.stringify({'catalog-guatemala-sp':123,'catalog-sp-monterrico':222,'catalog-chichi-pana':100}));
        const base = {origin:'Test', destination:'Test 2', schedule:['5:00 AM'], type:'shared'};
        const data = [
            {...base,id:'catalog-guatemala-sp',price:123},
            {...base,id:'catalog-sp-monterrico',price:999},
            {...base,id:'catalog-chichi-pana',price:100},
            {...base,id:'catalog-pana-antigua',price:111},
            {...base,id:'san-pedro-antigua',price:100},
        ];
        mocks.order.mockReturnValueOnce({order:vi.fn().mockResolvedValue({data,error:null})});
        mocks.select.mockReturnValue({order:mocks.order});
        mocks.createClient.mockReturnValue({from:vi.fn().mockReturnValue({select:mocks.select})});
        expect(await getShuttleCatalog()).toEqual([
            {...data[0],finalPrice:true},
            {...data[4],finalPrice:false},
        ]);
        expect(mocks.select.mock.calls[0][0]).not.toMatch(/agency|cost|\*/);
    });
});
