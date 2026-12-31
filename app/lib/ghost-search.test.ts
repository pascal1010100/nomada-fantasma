import {describe,expect,it} from 'vitest';
import {availableGhostInterests, inferExperienceInterests, searchGhostIndex, type GhostSearchEntry} from './ghost-search';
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
  expect(availableGhostInterests(records)).toEqual(new Set(['shuttles','diving','villages']));
  const horse:GhostSearchEntry={kind:'experience',title:'Free Riders Horseback Trail',href:'/es/tours/horse',terms:'cabalgata',interests:['horseback']};
  expect(searchGhostIndex([horse],'caballos')).toEqual([horse]);
  expect(searchGhostIndex([horse],'riding')).toEqual([horse]);
  expect(searchGhostIndex([horse],'yoga')).toEqual([]);
 });
});
