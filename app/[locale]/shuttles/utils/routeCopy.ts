import type { ShuttleRoute } from '@/types/shuttle';
import { SITE_URL } from '@/app/lib/seo';

// Exact translation of verified public descriptions. Never associate stale translation with changed source text.
const englishDescriptions: Record<string, string> = {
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
  return englishDescriptions[description.trim()] ?? description;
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
    .replace(/\bescala\b/gi,'stopover');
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
    {question: en?'Where will I be picked up?':'¿Dónde me recogerán?',answer: en?'Read the pickup notes for your chosen service and provide your pickup location when requesting. We confirm the details before payment.':'Revisa las indicaciones de recogida de tu servicio e indica tu ubicación al solicitarlo. Confirmamos los detalles antes del pago.'},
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
