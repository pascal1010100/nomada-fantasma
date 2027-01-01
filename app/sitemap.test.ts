import { describe, expect, it, vi } from 'vitest';
import type { ShuttleRoute } from '@/types/shuttle';
const mocks=vi.hoisted(()=>({catalog:vi.fn()}));
vi.mock('@/app/lib/sitemap-public-catalog',()=>({readSitemapPublicCatalog:mocks.catalog}));
vi.mock('next/server',()=>({connection:vi.fn()}));
vi.mock('next/cache',()=>({unstable_cache:(read:()=>unknown)=>read}));
import sitemap from './sitemap';
const variant=(id:string):ShuttleRoute=>({id,origin:'San Pedro',destination:'Lanquín (Semuc Champey)',price:425,type:'shared',duration:'',schedule:[],image:''});
describe('public sitemap',()=>{
 it('uses the same homepage fallback as metadata without listing the redirect as canonical',async()=>{
   mocks.catalog.mockResolvedValue({routes:[],townSlugs:[],tours:[]});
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
   mocks.catalog.mockResolvedValue({routes:[variant('day'),variant('night')],townSlugs:[],tours:[]});
   const entries=(await sitemap()).filter(r=>r.url.includes('/shuttles/'));
   expect(entries).toHaveLength(2);
   expect(entries.map(e=>e.url)).toEqual(['https://nomadafantasma.com/es/shuttles/san-pedro-to-lanquin-semuc-champey','https://nomadafantasma.com/en/shuttles/san-pedro-to-lanquin-semuc-champey']);
   for(const e of entries) expect(e.alternates?.languages).toEqual({es:entries[0].url,en:entries[1].url});
 });
 it('indexes active relational and local experiences once in each locale, never draft, malformed or inactive-town entries',async()=>{
   const raw=(slug:string,pueblo_slug='san-pedro',is_active=true)=>({slug,pueblo_slug,is_active});
   mocks.catalog.mockResolvedValue({routes:[],townSlugs:['san-pedro','santiago','san-pedro','san-pedro-la-laguna'],tours:[
     raw('cabalgata-panoramica-san-pedro'),raw('amanecer-indian-nose-rostro-maya'),raw('altitude-diver'),
     raw('cabalgata-panoramica-san-pedro'),raw('draft','san-pedro',false),raw('elsewhere','inactive-town'),raw('../unsafe'),
   ]});
   const entries=await sitemap();
   const tours=entries.filter(e=>e.url.includes('/tours/'));
   expect(tours).toHaveLength(10);
   expect(new Set(entries.map(e=>e.url)).size).toBe(entries.length);
   for(const slug of ['cabalgata-panoramica-san-pedro','amanecer-indian-nose-rostro-maya','altitude-diver','learn-to-dive']){
     const pair=tours.filter(r=>r.url.endsWith('/san-pedro/tours/'+slug));
     expect(pair).toHaveLength(2);
     for(const e of pair)expect(e.alternates?.languages).toEqual({es:pair[0].url,en:pair[1].url});
   }
   expect(tours.filter(e=>e.url.endsWith('/santiago/tours/santiago-adventure'))).toHaveLength(2);
   expect(entries.some(e=>/\?|#|draft|unsafe|inactive-town|san-pedro-la-laguna/.test(e.url))).toBe(false);
 });
 it('does not resurrect a local experience disabled by a matching DB row',async()=>{
   mocks.catalog.mockResolvedValue({routes:[],townSlugs:['san-pedro'],tours:[{slug:'altitude-diver',pueblo_slug:'san-pedro',is_active:false}]});
   const entries=await sitemap();
   expect(entries.some(e=>e.url.endsWith('/altitude-diver'))).toBe(false);
   expect(entries.filter(e=>e.url.endsWith('/learn-to-dive'))).toHaveLength(2);
 });
 it('fails rather than caching an incomplete sitemap on a catalog outage',async()=>{
   mocks.catalog.mockRejectedValue(new Error('Published sitemap catalog temporarily unavailable'));
   await expect(sitemap()).rejects.toThrow('temporarily unavailable');
 });
});
