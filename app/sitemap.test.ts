import { describe, expect, it, vi } from 'vitest';
import type { ShuttleRoute } from '@/types/shuttle';
const mocks=vi.hoisted(()=>({catalog:vi.fn(),towns:vi.fn()}));
vi.mock('./[locale]/shuttles/lib/catalog',()=>({getShuttleCatalog:mocks.catalog}));
vi.mock('@/app/lib/supabase/towns',()=>({getActiveTownsFromDB:mocks.towns}));
import sitemap from './sitemap';
const variant=(id:string):ShuttleRoute=>({id,origin:'San Pedro',destination:'Lanquín (Semuc Champey)',price:425,type:'shared',duration:'',schedule:[],image:''});
describe('shuttle sitemap',()=>{
 it('uses the same homepage fallback as metadata without listing the redirect as canonical',async()=>{
   mocks.catalog.mockResolvedValue([]);
   mocks.towns.mockResolvedValue([]);
   const entries=await sitemap();
   const home=entries.filter(r=>/^https:\/\/nomadafantasma\.com\/(es|en)$/.test(r.url));
   expect(home).toHaveLength(2);
   expect(entries.some(r=>r.url==='https://nomadafantasma.com/')).toBe(false);
   for(const entry of home) expect(entry.alternates?.languages).toEqual({
     es:'https://nomadafantasma.com/es',
     en:'https://nomadafantasma.com/en',
     'x-default':'https://nomadafantasma.com/',
   });
 });
 it('indexes paired locale URLs exactly once for multiple variants from catalog',async()=>{
   mocks.catalog.mockResolvedValue([variant('day'),variant('night')]);
   mocks.towns.mockResolvedValue([]);
   const entries=(await sitemap()).filter(r=>r.url.includes('/shuttles/'));
   expect(entries).toHaveLength(2);
   expect(entries.map(e=>e.url)).toEqual(['https://nomadafantasma.com/es/shuttles/san-pedro-to-lanquin-semuc-champey','https://nomadafantasma.com/en/shuttles/san-pedro-to-lanquin-semuc-champey']);
   for(const e of entries) expect(e.alternates?.languages).toEqual({es:entries[0].url,en:entries[1].url});
 });
});
