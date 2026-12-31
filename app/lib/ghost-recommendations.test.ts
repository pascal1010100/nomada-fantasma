import { describe, expect, it } from 'vitest';
import { ghostRecommendations, quickGhostSuggestion, shuttleGuideRecommendations, townGuideRecommendations } from './ghost-recommendations';
import { LOCAL_EXPERIENCES } from './local-experiences';
import type { ShuttleRoute } from '@/types/shuttle';

const route = (id:string, destination:string): ShuttleRoute => ({id,origin:'Panajachel (Atitlán)',destination,price:999,schedule:['QA'],duration:'QA',image:'',type:'shared'});
describe('Ghost visual choices',()=>{
 it('uses the existing experience records and real local image paths',()=>{
  const water=ghostRecommendations('water','en',null);
  expect(water.map(item=>item.href)).toEqual(LOCAL_EXPERIENCES.filter(item=>item.category==='diving').map(item=>`/en/rutas-magicas/lago-atitlan/${item.town}/tours/${item.slug}`));
  expect(water.every(item=>item.image?.startsWith('/images/partners/guateraw/'))).toBe(true);
  expect(ghostRecommendations('culture','es',null)[0]).toMatchObject({illustrative:true,href:'/es/rutas-magicas/lago-atitlan/santiago/tours/santiago-adventure'});
 });
 it('groups only the routes already published in the caller catalog, omitting prices and schedules',()=>{
  const recs=shuttleGuideRecommendations([route('catalog-pana-flores-first','Flores'),route('catalog-pana-flores-luxury','Flores'),route('catalog-pana-lanquin','Lanquín (Semuc Champey)')],'es');
  expect(recs).toHaveLength(2);
  expect(new Set(recs.map(item=>item.href)).size).toBe(2);
  expect(recs.some(item=>item.href==='/es/shuttles/panajachel-atitlan-to-flores')).toBe(true);
  expect(recs.every(item=>item.credit?.author&&item.image)).toBe(true);
  expect(JSON.stringify(recs)).not.toContain('999');
  expect(ghostRecommendations('shuttles','es',{kind:'catalog',pathname:'/es/shuttles',recommendations:recs})).toEqual(recs);
  expect(ghostRecommendations('shuttles','en',null)).toEqual([expect.objectContaining({href:'/en/shuttles',image:null})]);
 });
 it('uses actual neighboring village links and omits unverified external imagery',()=>{
  const recs=townGuideRecommendations([{slug:'san-juan',title:'San Juan',summary:'Local guide',coverImage:'/images/rutas/san-juan.jpg'},{slug:'bad/slug',title:'Bad',summary:'',coverImage:'https://example.com/photo.jpg'},{slug:'san-marcos',title:'San Marcos',summary:'Local guide',coverImage:'https://example.com/photo.jpg'}],'en');
  expect(recs).toHaveLength(2);expect(recs[0]).toMatchObject({href:'/en/rutas-magicas/lago-atitlan/san-juan',image:'/images/rutas/san-juan.jpg'});expect(recs[1].image).toBeNull();
  expect(ghostRecommendations('villages','en',null)[0]).toMatchObject({href:'/en/rutas-magicas/lago-atitlan',image:'/images/rutas/atitlan.jpg'});
 });
});

describe('direct contextual suggestion',()=>{
 it('never repeats a route detail or map controls, suggests a real guide from home',()=>{
  expect(quickGhostSuggestion('home','es',null)?.href).toBe('/es/rutas-magicas/lago-atitlan');
  expect(quickGhostSuggestion('map','es',null)).toBeNull();
  expect(quickGhostSuggestion('shuttles','es',{kind:'route',pathname:'/es/shuttles/test',name:'Test',schedule:null,variants:1,departures:1})).toBeNull();
 });
});
