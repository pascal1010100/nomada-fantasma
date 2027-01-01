import type { ShuttleRoute } from '@/types/shuttle';
import { groupShuttleRoutes } from './routeSlugs';

type Copy = { title: string; description: string; questions: {question: string; answer: string}[] };
type Priority = { slug: string; id: string; source: string; es: Copy; en: Copy };

// Match the published operational wording. If the catalog changes, retain the
// generic route copy rather than quietly advertising stale pickup details.
const priorities: Priority[] = [
  {
    slug: 'san-pedro-la-laguna-to-lanquin-semuc-champey',
    id: 'san-pedro-lanquin-night',
    source: 'Diario. Salida Talanquera, sin recogida de hotel. Paso por Antigua sin cambio de unidad; llegada al estacionamiento de buses.',
    es: {
      title: 'Shuttle nocturno de San Pedro La Laguna a Lanquín (Semuc Champey)',
      description: 'Viaja desde el Lago de Atitlán a Lanquín, puerta de entrada a Semuc Champey. Salida nocturna desde Talanquera. Consulta precio final, horario y disponibilidad.',
      questions: [
        { question: '¿Dónde sale el shuttle nocturno a Lanquín?', answer: 'El punto de encuentro publicado es Talanquera, San Pedro La Laguna. Este servicio no incluye recogida en hotel.' },
        { question: '¿Hay que cambiar de shuttle en Antigua?', answer: 'El servicio nocturno publicado pasa por Antigua sin cambio de unidad y llega al estacionamiento de buses de Lanquín al día siguiente.' },
      ],
    },
    en: {
      title: 'Overnight shuttle from San Pedro La Laguna to Lanquín (Semuc Champey)',
      description: 'Travel from Lake Atitlán to Lanquín, the gateway to Semuc Champey. Overnight departure from Talanquera. Check the final price, schedule and availability.',
      questions: [
        { question: 'Where does the overnight shuttle to Lanquín depart?', answer: 'The published meeting point is Talanquera, San Pedro La Laguna. Hotel pickup is not included with this service.' },
        { question: 'Do I change shuttles in Antigua?', answer: 'The published overnight service passes through Antigua without changing vehicles and arrives at the Lanquín bus parking lot the next day.' },
      ],
    },
  },
  {
    slug: 'ciudad-de-guatemala-aeropuerto-to-san-pedro-la-laguna',
    id: 'catalog-guatemala-sp',
    source: 'Vía Antigua · Diario. Recogida Camino Real zona 10, Café Bareto aeropuerto u hoteles cercanos a las zonas. Horas variables por tráfico.',
    es: {
      title: 'Shuttle del aeropuerto de Guatemala a San Pedro La Laguna',
      description: 'Llega al Lago de Atitlán desde Ciudad de Guatemala o el aeropuerto, vía Antigua. Consulta las salidas, el punto de recogida y el precio final antes de reservar.',
      questions: [
        { question: '¿Dónde puedo encontrar el shuttle en el aeropuerto?', answer: 'La recogida publicada en el aeropuerto es Café Bareto. También se indican opciones en Camino Real, zona 10, u hoteles cercanos a las zonas. Confirma el punto de encuentro antes del pago.' },
        { question: '¿El trayecto a San Pedro pasa por Antigua?', answer: 'Sí, la ruta publicada pasa por Antigua. Comprueba ambos tramos del horario elegido y ten en cuenta que los tiempos pueden variar por tráfico.' },
      ],
    },
    en: {
      title: 'Guatemala City airport shuttle to San Pedro La Laguna',
      description: 'Travel to Lake Atitlán from Guatemala City or the airport via Antigua. Check departure options, pickup details and the final price before requesting your seat.',
      questions: [
        { question: 'Where can I meet the shuttle at the airport?', answer: 'The published airport pickup point is Café Bareto. Pickup options also include Camino Real in zone 10 or nearby hotels. Confirm your meeting point before payment.' },
        { question: 'Does the route to San Pedro go through Antigua?', answer: 'Yes, the published route goes via Antigua. Check both legs of your chosen schedule and allow for possible traffic delays.' },
      ],
    },
  },
  {
    slug: 'san-pedro-la-laguna-to-antigua-guatemala',
    id: 'san-pedro-antigua',
    source: 'Diario. Llegada al parqueo de 7.ª avenida norte #90; no se deja en hoteles. Estar 15 min antes. Consultar salida 07:00.',
    es: {
      title: 'Shuttle de San Pedro La Laguna a Antigua Guatemala',
      description: 'Conecta el Lago de Atitlán con Antigua Guatemala en shuttle compartido. Consulta las salidas, el punto de llegada y el precio final para solicitar tu reserva.',
      questions: [
        { question: '¿Dónde llega el shuttle en Antigua Guatemala?', answer: 'La llegada publicada es al parqueo de 7.ª avenida norte #90. Este servicio no incluye dejar a los pasajeros en hoteles.' },
        { question: '¿Con cuánta anticipación debo llegar al punto de salida?', answer: 'La indicación publicada es estar 15 minutos antes de la salida. Confirma el punto de encuentro al solicitar disponibilidad.' },
      ],
    },
    en: {
      title: 'Shuttle from San Pedro La Laguna to Antigua Guatemala',
      description: 'Connect Lake Atitlán with Antigua Guatemala by shared shuttle. Check departure choices, the drop-off point and the final price before requesting your seat.',
      questions: [
        { question: 'Where does the shuttle arrive in Antigua Guatemala?', answer: 'The published drop-off is the car park at 7th Avenue North #90. This service does not include hotel drop-off.' },
        { question: 'How early should I arrive at the departure point?', answer: 'The published instruction is to arrive 15 minutes before departure. Confirm your meeting point when requesting availability.' },
      ],
    },
  },
];

export function priorityRouteCopy(slug: string, routes: ShuttleRoute[], locale: string): Copy | null {
  const match = priorities.find(p => p.slug === slug);
  // Only describe one specific active service; never generalize pickup details
  // to other variants or imply that a held variant is currently purchasable.
  if (!match || routes.length !== 1 || routes[0].id !== match.id || routes[0].description?.trim() !== match.source ||
      routes[0].type !== 'shared' || routes[0].finalPrice !== true) return null;
  if (match.id === 'san-pedro-lanquin-night' && !routes[0].schedule.some(s => /día siguiente|next day|overnight/i.test(s))) return null;
  return locale === 'en' ? match.en : match.es;
}

export function priorityRouteLinks(catalog: ShuttleRoute[], locale: string) {
  const groups = groupShuttleRoutes(catalog);
  return priorities.flatMap(p => {
    const routes = groups.get(p.slug);
    if (!routes?.length) return [];
    const copy = priorityRouteCopy(p.slug, routes, locale);
    // A recognized route may still have a changed service description. Keep
    // the link accurate and neutral without relying on any old logistics.
    const title = copy?.title ?? (locale === 'en' ?
      p.en.title.replace(/^Overnight shuttle/, 'Shuttle') : p.es.title.replace(/^Shuttle nocturno/, 'Shuttle'));
    return [{ href: '/' + locale + '/shuttles/' + p.slug, title }];
  });
}
