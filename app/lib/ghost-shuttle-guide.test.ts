import { describe,expect,it } from 'vitest';
import { matchingShuttles,shuttleDestinations,shuttleOrigins,shuttleJourneyIntent,townDepartureOrigins,townLocalExperiences } from './ghost-shuttle-guide';
import type { GhostSearchEntry } from './ghost-search';
const route=(origin:string,destination:string,href:string):GhostSearchEntry=>({kind:'shuttle',title:origin+' → '+destination,terms:'shuttle',href,origin,destination});
const lanquin=route('San Pedro La Laguna','Lanquín (Semuc Champey)','/es/shuttles/lanquin');
const flores=route('Panajachel (Atitlán)','Flores','/es/shuttles/flores');
const airport=route('Ciudad de Guatemala / Aeropuerto','San Pedro La Laguna','/es/shuttles/airport');
const entries=[lanquin,flores,{...flores,href:flores.href+'?variant=second'},airport,{...airport,kind:'town' as const},{kind:'shuttle' as const,title:'Invalid',terms:'',href:'/invalid'}];
describe('directional shuttle guide',()=>{
 it('inherits only departures with exact canonical town origin, not arriving or nearby services',()=>{
  expect(townDepartureOrigins(entries,'san-pedro','es')).toEqual([{key:'san-pedro-la-laguna',label:'San Pedro La Laguna'}]);
  expect(townDepartureOrigins(entries,'panajachel','en')).toEqual([{key:'panajachel-atitlan',label:'Panajachel (Atitlán)'}]);
  expect(townDepartureOrigins(entries,'san-marcos','es')).toEqual([]);
  expect(townDepartureOrigins(entries,'lanquin','es')).toEqual([]);
 });
 it('local experience fallback filters exact canonical town only',()=>{
  const experiences:GhostSearchEntry[]=[{kind:'experience',title:'Local',terms:'',href:'/a',townSlug:'san-pedro-la-laguna'},{kind:'experience',title:'Nearby',terms:'',href:'/b',townSlug:'san-juan'}];
  expect(townLocalExperiences(experiences,'san-pedro')).toEqual([experiences[0]]);
  expect(townLocalExperiences(experiences,'san-marcos')).toEqual([]);
 });

 it('derives only actual origins and localizes their display labels',()=>{
  expect(shuttleOrigins(entries,'en')).toEqual([{key:'ciudad-de-guatemala-aeropuerto',label:'Guatemala City / Airport'},{key:'panajachel-atitlan',label:'Panajachel (Atitlán)'},{key:'san-pedro-la-laguna',label:'San Pedro La Laguna'}]);
  expect(shuttleOrigins([],'es')).toEqual([]);
 });
 it('offers only actual outbound destinations from the exact selected origin',()=>{
  expect(shuttleDestinations(entries,'san-pedro-la-laguna','es')).toEqual([{key:'lanquin-semuc-champey',label:'Lanquín (Semuc Champey)'}]);
  expect(shuttleDestinations(entries,'lanquin-semuc-champey','es')).toEqual([]);
  expect(shuttleDestinations(entries,'panajachel-atitlan','es')).toHaveLength(1);
 });
 it('deduplicates public variant URLs and never manufactures reverse routes',()=>{
  expect(matchingShuttles(entries,'panajachel-atitlan','flores')).toEqual([flores]);
  expect(matchingShuttles(entries,'san-pedro-la-laguna','lanquin-semuc-champey')).toEqual([lanquin]);
  expect(matchingShuttles(entries,'lanquin-semuc-champey','san-pedro-la-laguna')).toEqual([]);
  expect(matchingShuttles(entries,'san-pedro-la-laguna','ciudad-de-guatemala-aeropuerto')).toEqual([]);
 });
 it('produces only the chosen, localized, directional intent (no inferred links for partial choices)',()=>{
  expect(shuttleJourneyIntent(entries,null,null,'es')).toEqual({kind:'shuttle',origin:null,destination:null,href:null});
  expect(shuttleJourneyIntent(entries,'ciudad-de-guatemala-aeropuerto',null,'en')).toEqual({kind:'shuttle',origin:'Guatemala City / Airport',destination:null,href:null});
  expect(shuttleJourneyIntent(entries,'panajachel-atitlan','flores','es')).toEqual({kind:'shuttle',origin:'Panajachel (Atitlán)',destination:'Flores',href:flores.href});
  expect(shuttleJourneyIntent(entries,'san-pedro-la-laguna','flores','es')).toEqual({kind:'shuttle',origin:'San Pedro La Laguna',destination:null,href:null});
  expect(shuttleJourneyIntent(entries,'lanquin-semuc-champey','san-pedro-la-laguna','es')).toEqual({kind:'shuttle',origin:null,destination:null,href:null});
 });
});
