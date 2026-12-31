import {describe,it,expect} from 'vitest';
import {cardGuideFact,routeGuideFacts,tourGuideFacts,townGuideFacts} from './ghost-public-facts';
import type {ShuttleRoute} from '@/types/shuttle';
const route=(data:Partial<ShuttleRoute>):ShuttleRoute=>({id:'san-pedro-antigua',origin:'San Pedro La Laguna',destination:'Antigua Guatemala',price:0,schedule:['05:00 → 08:30'],duration:'',image:'',type:'shared',description:'',...data});
describe('only published Ghost facts',()=>{
 it('keeps a complete single schedule and verified fixed pickup in either language',()=>{
  const night=route({id:'san-pedro-lanquin-night',schedule:['20:00 → 06:30 (día siguiente)'],description:'Diario. Salida Talanquera, sin recogida de hotel. Paso por Antigua sin cambio de unidad; llegada al estacionamiento de buses.'});
  expect(routeGuideFacts([night],'es')).toEqual([{kind:'schedule',value:'20:00 → 06:30 (día siguiente)'},{kind:'pickup',value:'Talanquera, San Pedro La Laguna'}]);
  expect(routeGuideFacts([night],'en')[0]).toEqual({kind:'schedule',value:'20:00 → 06:30 (next day)'});
  expect(routeGuideFacts([{...night,description:'Changed, no pickup evidence'}],'es')).toHaveLength(1);
 });
 it('counts variant schedules without implying a single shared pickup',()=>{
  const a=route({schedule:['05:00']}),b=route({schedule:['07:00','09:00']});
  expect(routeGuideFacts([a,b],'es')).toEqual([{kind:'departures',count:3}]);
  expect(routeGuideFacts([],'es')).toEqual([]);
 });
 it('prioritizes actual personal requirements, gear, known meeting and published duration',()=>{
  expect(tourGuideFacts({included:['Dos inmersiones con instructor certificado.','Requiere certificación PADI Open Water o equivalente.'],duration:'2 días'})).toEqual([{kind:'requirement',value:'Requiere certificación PADI Open Water o equivalente.'}]);
  expect(tourGuideFacts({included:['Two dives with a certified instructor.'],meeting:'Pickup to be confirmed',duration:'2 days / 1 night'})).toEqual([{kind:'duration',value:'2 days / 1 night'}]);
  expect(tourGuideFacts({whatToBring:['Linterna'],meeting:'Muelle'})).toEqual([{kind:'bring',value:'Linterna'}]);
  expect(tourGuideFacts({meeting:'Por confirmar',duration:'Por confirmar'})).toEqual([]);
 });
 it('uses a published practical town connection, not inferred transport service',()=>{
  expect(townGuideFacts([{route:'Lanchas a Panajachel',times:['Confirma el muelle, la tarifa y la última salida antes de viajar.']}],[])).toEqual([{kind:'connection',value:'Lanchas a Panajachel · Confirma el muelle, la tarifa y la última salida antes de viajar.'}]);
  expect(townGuideFacts([],['Arte local'])).toEqual([{kind:'activity',value:'Arte local'}]);
  expect(cardGuideFact([{kind:'schedule',value:'x'.repeat(100)}])).toBeUndefined();
 });
});
