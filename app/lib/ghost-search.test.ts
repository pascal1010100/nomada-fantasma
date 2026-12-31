import {describe,expect,it} from 'vitest';
import {availableGhostInterests, excludeCurrentGhostEntry, ghostResultGroup, inferExperienceInterests, relatedGhostRecommendations, rankedGhostInterestEntries, searchGhostIndex, type GhostSearchEntry} from './ghost-search';
const records:GhostSearchEntry[]=[
  {kind:'shuttle',title:'San Pedro La Laguna → Lanquín (Semuc Champey)',href:'/es/shuttles/san-pedro-to-lanquin',terms:'shuttle traslado'},
  {kind:'experience',title:'Aprende a bucear en Atitlán',href:'/es/rutas-magicas/lago-atitlan/san-pedro/tours/learn-to-dive',terms:'scuba diving San Pedro experiencia buceo'},
  {kind:'town',title:'San Pedro La Laguna',href:'/es/rutas-magicas/lago-atitlan/san-pedro',terms:'village guías pueblo'},
  {kind:'shuttle',title:'Panajachel → Flores',href:'/es/shuttles/panajachel-to-flores',terms:'shuttle traslado'},
];
describe('ghost public search',()=>{
  it('normalizes accents and bilingual route connectors',()=>{
    expect(searchGhostIndex(records,'desde san pedro a lanquin')).toEqual([records[0]]);
    expect(searchGhostIndex(records,'Panajachel to Flores')).toEqual([records[3]]);
  });
  it('finds experiences across languages without inferred inventory',()=>{
    expect(searchGhostIndex(records,'scuba')).toEqual([records[1]]);
    expect(searchGhostIndex(records,'buceo')).toEqual([records[1]]);
    expect(searchGhostIndex(records,'misterioso')).toEqual([]);
  });
  it('ranks exact names and returns no results for empty or connector-only terms',()=>{
    expect(searchGhostIndex(records,'San Pedro La Laguna')[0]).toEqual(records[2]);
    expect(searchGhostIndex(records,'  ')).toEqual([]);
    expect(searchGhostIndex(records,'de a')).toEqual([]);
  });
});

describe('published categories',()=>{
 it('derives distinct sunrise, horse-riding and other interests from actual entries, never a fixed generic menu',()=>{
  expect(inferExperienceInterests('amanecer-indian-nose-rostro-maya adventure')).toEqual(['sunrise']);
  expect(inferExperienceInterests('Free Riders horseback trail adventure')).toEqual(['horseback']);
  expect(inferExperienceInterests('Santiago Adventure culture')).toEqual(['culture']);
  expect(availableGhostInterests(records)).toEqual(new Set(['shuttles','experiences','diving','villages']));
  const horse:GhostSearchEntry={kind:'experience',title:'Free Riders Horseback Trail',href:'/es/tours/horse',terms:'cabalgata',interests:['horseback']};
  expect(searchGhostIndex([horse],'caballos')).toEqual([horse]);
  expect(searchGhostIndex([horse],'riding')).toEqual([horse]);
  expect(searchGhostIndex([horse],'yoga')).toEqual([]);
 });
});

describe('direct service navigation from a detail',()=>{
 const horse:GhostSearchEntry={kind:'experience',title:'Horseback San Pedro',href:'/es/rutas-magicas/lago-atitlan/san-pedro/tours/horse',terms:'cabalgata San Pedro tours',townSlug:'san-pedro',interests:['horseback']};
 const sunrise:GhostSearchEntry={kind:'experience',title:'Indian Nose Sunrise',href:'/es/rutas-magicas/lago-atitlan/san-pedro/tours/sunrise',terms:'amanecer San Pedro tours',townSlug:'san-pedro',interests:['sunrise']};
 const town:GhostSearchEntry={...records[2],townSlug:'san-pedro',terms:'San Pedro pueblo tours shuttle sunrise'};
 const shuttle:GhostSearchEntry={...records[0],origin:'San Pedro La Laguna',destination:'Lanquín (Semuc Champey)'};
 const other:GhostSearchEntry={kind:'shuttle',title:'San Pedro → Antigua',href:'/es/shuttles/san-pedro-to-antigua',terms:'San Pedro shuttle',origin:'San Pedro La Laguna',destination:'Antigua Guatemala'};
 const unrelated:GhostSearchEntry={...records[1],townSlug:'another-town'};
 const list=[horse,sunrise,town,shuttle,other,unrelated];
 it('removes the current entity even with hash, query or trailing slash',()=>{
   expect(excludeCurrentGhostEntry(list,horse.href+'/?x=1#top')).not.toContain(horse);
   expect(relatedGhostRecommendations(list,horse.href)).toEqual([{entry:sunrise,relation:"sameTownActivity"}]);
   expect(relatedGhostRecommendations(list,town.href)).toEqual([{entry:horse,relation:"sameTownActivity"},{entry:sunrise,relation:"sameTownActivity"}]);
   const dive={...records[1],townSlug:'san-pedro'},otherDive:GhostSearchEntry={...dive,title:'Altitude Diver',href:'/es/tours/altitude-diver'};
   expect(relatedGhostRecommendations([horse,dive,otherDive,shuttle],dive.href)).toEqual([{entry:otherDive,relation:"sameInterest"},{entry:horse,relation:"sameTownActivity"}]);
   expect(relatedGhostRecommendations(list,shuttle.href)).toEqual([]);
 });
 it('never mixes towns into an explicit tour or shuttle search',()=>{
   expect(searchGhostIndex(list,'San Pedro tours').every(item=>item.kind==='experience')).toBe(true);
   expect(searchGhostIndex(list,'San Pedro shuttle').every(item=>item.kind==='shuttle')).toBe(true);
   expect(searchGhostIndex(list,'sunrise')).toEqual([sunrise]);
   expect(ghostResultGroup(town)).toBe('guides');
 });
});


describe('directional, stable contextual recommendation policy',()=>{
 const route=(origin:string,destination:string,slug:string):GhostSearchEntry=>({kind:'shuttle',title:origin+' → '+destination,terms:'shuttle',href:'/es/shuttles/'+slug,origin,destination});
 const toAntigua=route('San Pedro La Laguna','Antigua Guatemala','san-pedro-to-antigua');
 const reverse=route('Antigua Guatemala','San Pedro La Laguna','antigua-to-san-pedro');
 const onward=route('Antigua Guatemala','El Paredón (Playa)','antigua-to-paredon');
 const sameOrigin=route('San Pedro La Laguna','Lanquín (Semuc Champey)','san-pedro-to-lanquin');
 const toLake=route('Antigua Guatemala','Panajachel (Atitlán)','antigua-to-pana');
 const fromLake=route('Panajachel','Flores','pana-to-flores');
 const town:GhostSearchEntry={kind:'town',title:'Panajachel',href:'/es/rutas-magicas/lago-atitlan/panajachel',terms:'pueblo',townSlug:'panajachel'};
 const sparse:GhostSearchEntry={...town,title:'San Marcos',href:'/es/rutas-magicas/lago-atitlan/san-marcos',townSlug:'san-marcos'};
 const local:GhostSearchEntry={kind:'experience',title:'Amanecer en Panajachel',href:'/es/tours/pana-sunrise',terms:'amanecer',townSlug:'panajachel',interests:['sunrise']};
 const elsewhere:GhostSearchEntry={...local,title:'Amanecer San Marcos',href:'/es/tours/san-marcos-sunrise',townSlug:'san-marcos'};
 const entries=[sameOrigin,reverse,onward,toAntigua,toLake,fromLake,town,local,sparse];
 it('recommends actual onward routes from arrival, not a return, another departure or unsourced transfer',()=>{
  expect(relatedGhostRecommendations(entries,toAntigua.href)).toEqual([{entry:onward,relation:'onward'},{entry:toLake,relation:'onward'}].sort((a,b)=>a.entry.href.localeCompare(b.entry.href)));
  expect(relatedGhostRecommendations(entries,reverse.href)).toEqual([{entry:sameOrigin,relation:'onward'}]);
  expect(relatedGhostRecommendations(entries,sameOrigin.href)).toEqual([]);
 });
 it('prioritizes actual arrival guide and local experience, allowing only established town aliases',()=>{
  expect(relatedGhostRecommendations(entries,toLake.href)).toEqual([{entry:town,relation:'arrivalGuide'},{entry:local,relation:'arrivalActivity'},{entry:fromLake,relation:'onward'}]);
 });
 it('stays local and directionally labels exact town transport; sparse town stays sparse',()=>{
  expect(relatedGhostRecommendations(entries,town.href)).toEqual([{entry:local,relation:'sameTownActivity'},{entry:fromLake,relation:'departTown'},{entry:toLake,relation:'arriveTown'}]);
  expect(relatedGhostRecommendations(entries,sparse.href)).toEqual([]);
  expect(relatedGhostRecommendations([...entries,elsewhere],sparse.href)).toEqual([{entry:elsewhere,relation:'sameTownActivity'}]);
 });
 it('does not select an arbitrary destination when several exact town departures exist',()=>{
  const more=route('Panajachel','El Paredón','pana-to-paredon');
  expect(relatedGhostRecommendations([...entries,more],town.href).map(item=>item.relation)).toEqual(['sameTownActivity','arriveTown']);
 });
 it('is independent of DB order and adapts explicitly selected activity results to arrival context',()=>{
  expect(relatedGhostRecommendations([...entries].reverse(),toAntigua.href)).toEqual(relatedGhostRecommendations(entries,toAntigua.href));
  expect(rankedGhostInterestEntries([...entries,elsewhere],toLake.href,'sunrise')).toEqual([local,elsewhere]);
  expect(rankedGhostInterestEntries([...entries,elsewhere].reverse(),toLake.href,'sunrise')).toEqual([local,elsewhere]);
 });
});
