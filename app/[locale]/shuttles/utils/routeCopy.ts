import type { ShuttleRoute } from '@/types/shuttle';
import { SITE_URL } from '@/app/lib/seo';

// Exact translation of verified public descriptions. Never associate stale translation with changed source text.
const englishDescriptions: Record<string, string> = {
  "Diario. Llegada al parqueo de 7.ª avenida norte #90; no se deja en hoteles. Estar 15 min antes. Consultar salida 07:00.": "Daily. Drop-off at 7th Avenue North #90 car park, not hotels. Arrive 15 min early. Check 07:00 departure.",
  "4 h en mercado. Solo transporte, no incluye guía. Regreso desde el punto de llegada. Punto de encuentro confirmado con la reserva.": "4 hours at the market. Transport only, no guide. Return from the drop-off location. Meeting point confirmed with your booking.",
  "4 h en mercado. Solo transporte, no incluye guía. Regreso desde el punto de llegada.": "4 hours at the market. Transport only, no guide. Return from drop-off location.",
  "Diario vía Antigua. Llegada zonas 1, 9, 10 y 13. Con mínimo 3 pasajeros cambio inmediato; con 10 directo, sujeto a confirmación.": "Daily via Antigua. Drop-off zones 1, 9, 10 and 13. Immediate transfer for at least 3 passengers; direct with 10, subject to confirmation.",
  "Diario; cambio de unidad en Antigua, mismo punto; llegada al estacionamiento de buses de Lanquín.": "Daily; transfer in Antigua at the same location; arrive at Lanquín bus parking lot.",
  "Diario; cambio de unidad en Los Encuentros, mismo punto; llegada al estacionamiento de buses.": "Daily; same-location transfer at Los Encuentros; arrive at bus parking lot.",
  "Diario. Cambio de unidad en Antigua o Los Encuentros en el mismo punto. Llegada al estacionamiento de buses de Lanquín.": "Daily. Transfer in Antigua or Los Encuentros at the same location. Drop-off at the Lanquín bus parking lot.",
  "Diario; hospedaje no incluido. Segundo tramo día siguiente 03:30→17:00; llegada isla de Flores, Yo Amo Petén.": "Daily; accommodation is not included. Second leg next day 03:30–17:00; arrive at Flores island, Yo Amo Petén.",
  "Diario; hospedaje en Antigua no incluido. Siguiente día 03:30 → 17:00; llegada isla de Flores, Yo Amo Petén.": "Daily; accommodation in Antigua is not included. Next day 03:30–17:00; arrive at Flores island, Yo Amo Petén.",
  "Diario. Salida Talanquera, sin recogida de hotel. Paso por Antigua sin cambio de unidad; llegada al estacionamiento de buses.": "Daily. Meet at Talanquera, no hotel pickup. Passes Antigua without changing vehicles; arrive at bus parking lot.",

  "Regular · Diario; punto de encuentro frente a Socialtel Atitlán. Llegada parque central. No incluye lancha; tomarla 90 min antes si aplica.": "Regular · Daily; meet opposite Socialtel Atitlán. Central park drop-off. Boat not included; allow 90 minutes if needed.",
  "Regular · Recogida en hoteles céntricos de Antigua. Zonas 1, 9, 10 y 13 de Guatemala, aeropuerto incluido.": "Regular · Pickup in central Antigua hotels. Drop-off in Guatemala City zones 1, 9, 10 and 13 including the airport.",
  "Vía Antigua · Diario vía Antigua. Salida frente a Socialtel Atitlán; llegada zonas 1, 9, 10 y 13.": "Via Antigua · Daily via Antigua. Meet opposite Socialtel Atitlán; drop-off in zones 1, 9, 10 and 13.",
  "Vía Antigua · Diario. Recogida Camino Real zona 10, Café Bareto aeropuerto u hoteles cercanos a las zonas. Horas variables por tráfico.": "Via Antigua · Daily. Pickup at Camino Real zone 10, Café Bareto airport or nearby hotels; departure may vary with traffic.",
  "Regular · Diario. Salida Socialtel Atitlán; llegada estacionamiento de buses de Lanquín. No incluye lancha.": "Regular · Daily. Meet at Socialtel Atitlán; arrive at Lanquín bus parking lot. Boat not included.",
  "Directo · Diario, salida frente a Socialtel Atitlán; llegada Super 24 El Paredón.": "Direct · Daily, meet opposite Socialtel Atitlán; drop-off at Super 24 El Paredón.",
  "Regular · Diario. Salida Super 24; llegada Socialtel Atitlán.": "Regular · Daily. Meet at Super 24; drop-off Socialtel Atitlán.",
  "Regular · Diario. Salida Super 24; llegada frente al complejo Don Pascual.": "Regular · Daily. Meet at Super 24; drop-off opposite Don Pascual complex.",
  "Vía Antigua · Diario, mínimo 3 personas. Llegada frente Hotel El Delfín; cambio en mismo punto de Antigua.": "Via Antigua · Daily, minimum 3 passengers. Drop-off opposite Hotel El Delfín; same-location transfer in Antigua.",
  "Vía Antigua y Guatemala · Diario; primera clase desde Guatemala. Si hay tráfico, bus alterno 13:00→20:30; llegada estación Litegua.": "Via Antigua y Guatemala · Daily; first class from Guatemala City. If delayed, alternate bus 13:00–20:30; arrive at Litegua station.",
  "Primera clase · Diario. Salida Socialtel; llegada estación FDN; bus alterno 22:00→07:00.": "First class · Daily. Meet Socialtel; arrive FDN station, alternate bus 22:00–07:00.",
  "Lujo · Diario. Salida Socialtel; llegada estación FDN; bus alterno 22:00→07:00.": "Luxury · Daily. Meet Socialtel; arrive FDN station, alternate bus 22:00–07:00.",
  "09:30 / 14:30 · Diario, mínimo 2 personas. Cambio en km 148; llegada parque central Xela.": "09:30 / 14:30 · Daily, minimum 2 passengers. Transfer at km 148; central park drop-off.",
  "Vía km 148 · Lunes a viernes; cambio en km 148. Llegada entrada de Huehuetenango.": "Via km 148 · Monday to Friday; transfer at km 148. Drop-off at the entrance to Huehuetenango.",
  "Solo ida desde mercado · Salida Hotel Santo Tomás; llegada parque central.": "One-way from the market · Meet Hotel Santo Tomás; drop-off central park.",
  "Solo ida desde mercado · Salida Hotel Santo Tomás; llegada parque central. Mínimo 2 personas.": "One-way from the market · Meet Hotel Santo Tomás; drop-off central park. Minimum 2 passengers.",

  'Todos los días. Recogemos en hoteles; llegada frente al parque o en hoteles cercanos al parque en Antigua. Si hay tráfico, puede tardar 30 minutos más.': 'Daily service with hotel pickup. Arrive in front of the park or at hotels near the park in Antigua. Traffic may add around 30 minutes.',
  'Servicio ida y vuelta para el mercado de Chichicastenango. Se recoge en hoteles.': 'Round-trip service for the Chichicastenango market with hotel pickup.',
  'Todos los días. Ruta con escala en Antigua (cambio de shuttle). La parada en Guatemala puede ser en zona 1, 9, 10 o 13; hoteles, estaciones de bus, aeropuertos, embajadas o centros comerciales.': 'Daily service with a shuttle transfer in Antigua. Guatemala City stops can be in zones 1, 9, 10 or 13 at hotels, bus stations, airports, embassies or shopping centers.',
  'Todos los días. Opciones con escala en Antigua (cambio de shuttle) y opción directa. Recogemos en hoteles. Cambio en Antigua en oficina (mismo lugar donde deja el shuttle). En El Paredón se deja en hoteles o en el centro. Paradas breves para baño, agua o snack.': 'Daily service with a direct option and options changing shuttles in Antigua. Hotel pickup; in Antigua the transfer is at the same office where the shuttle drops you off. Drop-off in El Paredón is at hotels or in the center. Brief stops for the restroom, water or snacks.',
  'Todos los días. Recogemos en hoteles. Se duerme una noche en Antigua. El costo no incluye hospedaje.': 'Daily service with hotel pickup and one overnight stop in Antigua. Accommodation is not included.',
  'Todos los días. Recogemos en hoteles. Cambio en Antigua o Los Encuentros en el mismo lugar donde deja el primer shuttle. En Lanquín se deja en el centro, frente al parque.': 'Daily service with hotel pickup. Transfer in Antigua or Los Encuentros at the same point where the first shuttle stops. Drop-off in Lanquín is in the center, by the park.',
  'Servicio nocturno directo. Usamos 2 tipos de vehículos según cantidad de personas (shuttle o coaster); asientos modificados. En ocasiones pasamos por Antigua a dejar/recoger personas.': 'Direct overnight service. Vehicle type depends on group size (shuttle or coaster), with modified seats. On some journeys there is a stop in Antigua for passenger pickup or drop-off.',
};

export function localizeShuttleDescription(description: string | undefined, locale: string): string | undefined {
  if (!description || !locale.startsWith('en')) return description;
  const marker = ' [QA-SYNTHETIC]';
  const source = description.trim();
  if (source.endsWith(marker)) {
    const text = source.slice(0, -marker.length).trim();
    return (englishDescriptions[text] ?? text) + marker;
  }
  return englishDescriptions[source] ?? description;
}

export function localizeShuttleSchedule(schedule: string, locale: string): string {
  if (!locale.startsWith('en')) return schedule;
  return schedule.replace(/^Opción\s*([A-Z0-9]+)/i,'Option $1')
    .replace(/^Directo\s*\(noche\):/i,'Direct (overnight):')
    .replace(/^Directo:/i,'Direct:')
    .replace(/\bpernocta en antigua\b/gi,'overnight in Antigua')
    .replace(/\b4h en mercado\b/gi,'4h at the market')
    .replace(/\b1h stop \+ cambio\b/gi,'1h stop + transfer')
    .replace(/\bdía siguiente\b/gi,'next day')
    .replace(/\bsolo jueves y domingos\b/gi,'Only Thu & Sun')
    .replace(/\bcambio\b/gi,'transfer')
    .replace(/\bescala\b/gi,'stopover')
    .replace(/\bregreso\b/gi,'return');
}

type Question = { question: string; answer: string };
export function routeQuestions(routes: ShuttleRoute[], locale: string): Question[] {
  const en = locale === 'en';
  const schedule = routes.flatMap(r=>r.schedule).join(' ').toLowerCase();
  const limited = /jueves|domingo|thursday|sunday/.test(schedule);
  const night = /noche|nigh[t]|pernocta|overnight|día siguiente/.test(schedule);
  const multiple = routes.length > 1;
  return [
    {question: en?'Is my seat confirmed when I request a booking?':'¿Mi asiento queda confirmado al solicitar la reserva?',
     answer: en?'No. We check availability for your date and service first. We send the final total and payment instructions; confirmation follows verified payment and secured seats.':'No. Comprobamos disponibilidad para tu fecha y servicio. Enviamos el importe final y las instrucciones de pago; después verificamos el pago y aseguramos los cupos.'},
    {question: en?'Where will I be picked up?':'¿Dónde me recogerán?',answer: en?'Check the pickup notes for your chosen service. We show the meeting point or ask for an address only when pickup is available. We confirm the details before payment.':'Revisa las indicaciones de recogida de tu servicio. Mostramos el punto de encuentro o pedimos una dirección solo si hay recogida disponible. Confirmamos los detalles antes del pago.'},
    ...(multiple || night || limited ? [{question:en?'How do I choose a departure?':'¿Cómo elijo una salida?',answer: en? `Choose the published itinerary for your travel date.${multiple?' Compare the service options above.':''}${night?' Overnight trips can arrive the next day.':''}${limited?' Check the listed operating days.':''}`:`Elige el itinerario publicado para tu fecha.${multiple?' Compara las opciones de servicio de arriba.':''}${night?' Los viajes nocturnos pueden llegar al día siguiente.':''}${limited?' Comprueba los días indicados.':''}`}] : []),
    {question: en?'What if I have special luggage or need another route?':'¿Qué pasa si llevo equipaje especial o necesito otro trayecto?',answer: en?'Contact our team before booking so we can check your requirements.':'Consúltanos antes de reservar para que podamos verificar los requisitos de tu viaje.'},
  ];
}

export function shuttleRouteStructuredData(locale: string, slug: string, title:string, questions: Question[]) {
  const base=SITE_URL+'/'+locale;
  return [
    {'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[
      {'@type':'ListItem',position:1,name:locale==='en'?'All shuttles':'Todos los shuttles',item:base+'/shuttles'},
      {'@type':'ListItem',position:2,name:title,item:base+'/shuttles/'+slug},
    ]},
    {'@context':'https://schema.org','@type':'FAQPage',mainEntity:questions.map(q=>({'@type':'Question',name:q.question,acceptedAnswer:{'@type':'Answer',text:q.answer}}))},
  ];
}
export function safeJsonLd(value: unknown) {
  return JSON.stringify(value).replace(/</g,'\\u003c');
}
