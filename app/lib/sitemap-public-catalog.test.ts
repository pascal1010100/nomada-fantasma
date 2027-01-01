import { describe, expect, it, vi } from 'vitest';
const mocks=vi.hoisted(()=>({from:vi.fn(),routes:vi.fn()}));
vi.mock('./supabase/server',()=>({supabaseAdmin:{from:mocks.from}}));
vi.mock('@/app/[locale]/shuttles/lib/catalog',()=>({getShuttleCatalog:mocks.routes}));
import { readSitemapPublicCatalog } from './sitemap-public-catalog';

describe('strict public sitemap lookup',()=>{
 const townResult={data:[{slug:'san-pedro'}],error:null};
 const tourResult={data:[{slug:'cabalgata',pueblo_slug:'san-pedro',is_active:true}],error:null};
 const mock=(towns:unknown,tours:unknown,routes:unknown)=>{
   mocks.from.mockImplementation((table:string)=>({select:()=>table==='towns'?{eq:()=>Promise.resolve(towns)}:Promise.resolve(tours)}));
   mocks.routes.mockResolvedValue(routes);
 };
 it('loads only a successful public-key snapshot',async()=>{
   mock(townResult,tourResult,[]);
   expect(await readSitemapPublicCatalog()).toEqual({townSlugs:['san-pedro'],tours:tourResult.data,routes:[]});
 });
 it('rejects an outage in any of the three data sources instead of silently caching fewer URLs',async()=>{
   for(const [towns,tours,routes] of [[{data:null,error:{code:'QA'}},tourResult,[]],[townResult,{data:null,error:{code:'QA'}},[]],[townResult,tourResult,null]]){
     mock(towns,tours,routes);
     await expect(readSitemapPublicCatalog()).rejects.toThrow('temporarily unavailable');
   }
 });
});
