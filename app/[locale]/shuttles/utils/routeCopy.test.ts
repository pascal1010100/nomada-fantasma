import { describe, expect, it } from 'vitest';
import type { ShuttleRoute } from '@/types/shuttle';
import { routeQuestions, localizeShuttleDescription, localizeShuttleSchedule, shuttleRouteStructuredData, safeJsonLd } from './routeCopy';
const route:ShuttleRoute={id:'night',origin:'San Pedro',destination:'Lanquín',price:425,type:'shared',duration:'10 horas',image:'',schedule:['Directo (noche): 8:00 PM → 6:30 AM (día siguiente)']};
describe('public route content',()=>{
  it('translates exact published schedule and description without changing source trip',()=>{
    const source=route.schedule[0];
    expect(localizeShuttleSchedule(source,'en')).toBe('Direct (overnight): 8:00 PM → 6:30 AM (next day)');
    expect(localizeShuttleSchedule(source,'es')).toBe(source);
    expect(localizeShuttleDescription('Servicio ida y vuelta para el mercado de Chichicastenango. Se recoge en hoteles.','en')).toContain('Round-trip');
    expect(localizeShuttleDescription('Solo ida desde mercado · Salida Hotel Santo Tomás; llegada parque central.','en')).toContain('One-way from the market');
    expect(localizeShuttleDescription('Diario; hospedaje en Antigua no incluido. Siguiente día 03:30 → 17:00; llegada isla de Flores, Yo Amo Petén.','en')).toContain('accommodation in Antigua is not included');
    expect(localizeShuttleSchedule('Solo jueves y domingos: 07:30 → 09:45 | regreso 14:00 → 16:00','en')).toBe('Only Thu & Sun: 07:30 → 09:45 | return 14:00 → 16:00');
    expect(localizeShuttleDescription('Servicio ida y vuelta para el mercado de Chichicastenango. Se recoge en hoteles. [QA-SYNTHETIC]','en')).toBe('Round-trip service for the Chichicastenango market with hotel pickup. [QA-SYNTHETIC]');
    expect(localizeShuttleDescription('Changed supplier description','en')).toBe('Changed supplier description');
  });
  it.each(['es','en'])('uses visible matching questions and breadcrumbs for %s without unverifiable prices',locale=>{
    const qs=routeQuestions([route],locale);
    expect(qs.length).toBe(4);
    const data=shuttleRouteStructuredData(locale,'san-pedro-to-lanquin','San Pedro – Lanquín',qs);
    expect(data[0]).toMatchObject({itemListElement:[{item:'https://nomadafantasma.com/'+locale+'/shuttles'},{name:'San Pedro – Lanquín',item:'https://nomadafantasma.com/'+locale+'/shuttles/san-pedro-to-lanquin'}]});
    expect(data[1]).toMatchObject({mainEntity:qs.map(q=>({name:q.question,acceptedAnswer:{text:q.answer}}))});
    const json=safeJsonLd(data);
    expect(json).not.toMatch(/"price"|"availability"|"Offer"|425/);
    expect(JSON.parse(json)).toEqual(data);
    expect(safeJsonLd({text:'</script>'})).not.toContain('</script>');
  });
});
