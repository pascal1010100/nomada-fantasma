import { describe, expect, it } from 'vitest';
import type { ShuttleRoute } from '@/types/shuttle';
import { priorityRouteCopy, priorityRouteLinks } from './priorityRouteSeo';
import { shuttleRouteSlug } from './routeSlugs';
const base: Pick<ShuttleRoute,'price'|'finalPrice'|'type'|'schedule'|'duration'|'image'> = {price:999,finalPrice:true,type:'shared',schedule:['20:00 → 06:30 (día siguiente)'],duration:'QA only',image:''};
const routes: ShuttleRoute[] = [
  {...base,id:'san-pedro-lanquin-night',origin:'San Pedro La Laguna',destination:'Lanquín (Semuc Champey)',description:'Diario. Salida Talanquera, sin recogida de hotel. Paso por Antigua sin cambio de unidad; llegada al estacionamiento de buses.'},
  {...base,id:'catalog-guatemala-sp',origin:'Ciudad de Guatemala / Aeropuerto',destination:'San Pedro La Laguna',description:'Vía Antigua · Diario. Recogida Camino Real zona 10, Café Bareto aeropuerto u hoteles cercanos a las zonas. Horas variables por tráfico.'},
  {...base,id:'san-pedro-antigua',origin:'San Pedro La Laguna',destination:'Antigua Guatemala',description:'Diario. Llegada al parqueo de 7.ª avenida norte #90; no se deja en hoteles. Estar 15 min antes. Consultar salida 07:00.'},
];
describe('priority public route SEO',()=>{
  it.each(['es','en'])('offers three different visible, localized answers only for current active single services in %s',locale=>{
    const copies=routes.map(r=>priorityRouteCopy(shuttleRouteSlug(r),[r],locale));
    expect(copies.every(Boolean)).toBe(true);
    expect(new Set(copies.map(c=>c?.description)).size).toBe(3);
    expect(copies[0]?.title).toContain(locale==='en'?'Overnight':'nocturno');
    expect(copies[0]?.questions[0].answer).toContain('Talanquera');
    expect(copies[1]?.questions[0].answer).toContain('Café Bareto');
    expect(copies[2]?.questions[0].answer).toContain('#90');
    expect(JSON.stringify(copies)).not.toContain('999');
    expect(priorityRouteLinks(routes,locale)).toHaveLength(3);
    expect(priorityRouteLinks([routes[1]],locale)).toEqual([{href:'/'+locale+'/shuttles/'+shuttleRouteSlug(routes[1]),title:copies[1]?.title}]);
    expect(priorityRouteLinks([],locale)).toEqual([]);
  });
  it('fails closed when published logistics, variant, final price or overnight schedule changes',()=>{
    const r=routes[0];const slug=shuttleRouteSlug(r);
    for (const changed of [{...r,description:'New pickup'},{...r,finalPrice:false},{...r,schedule:['10:00 → 18:00']},{...r,id:'san-pedro-lanquin-stopover'}]){
      expect(priorityRouteCopy(slug,[changed],'en')).toBeNull();
      expect(priorityRouteLinks([changed],'en')[0].title).not.toContain('Overnight');
    }
    expect(priorityRouteCopy(slug,[r,{...r,id:'second'}],'en')).toBeNull();
    expect(priorityRouteCopy(slug,[],'en')).toBeNull();
  });
});
