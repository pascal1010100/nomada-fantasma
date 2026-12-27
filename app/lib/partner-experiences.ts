/**
 * GuateRaw Travel partner catalog. Source: guaterawtravel.com and the
 * guateraw-travel repository (reviewed 2026-12-27).
 * These are inquiries / guide links, NOT inventory or checkout offers.
 */
export type PartnerStatus = 'inquiry' | 'planned' | 'guide';
export type PartnerCategory = 'diving' | 'culture' | 'retreat' | 'walking' | 'transfer';
type Localized = { es: string; en: string };
type DetailCopy = {
  title: string;
  location: string;
  summary: string;
  highlights: string[];
  check: string;
};
export interface PartnerExperience {
  slug: string;
  category: PartnerCategory;
  status: PartnerStatus;
  towns: readonly string[];
  image: string;
  illustrative?: boolean;
  sourceUrl: string;
  copy: Record<'es' | 'en', DetailCopy>;
}

const image = (name: string) => '/images/partners/guateraw/' + name;
const source = (path: string) => 'https://guaterawtravel.com/' + path;
export const PARTNER_NAME = 'GuateRaw Travel';
export const PARTNER_PATH = '/rutas-magicas/experiencias-aliadas';

export const PARTNER_EXPERIENCES: readonly PartnerExperience[] = [
  {
    slug: 'altitude-diver', category: 'diving', status: 'inquiry', towns: ['san-pedro'],
    image: image('diving-atitlan.webp'), sourceUrl: source('scuba-diving/'),
    copy: {
      es: { title: 'Altitude Diver', location: 'San Pedro La Laguna · Atitlán', summary: 'Un paquete de buceo de altura para explorar el lago con tres inmersiones y alojamiento privado.', highlights: ['Tres inmersiones de altura.', 'Recogida en el muelle de San Pedro La Laguna.', 'Habitación privada en Mandalas Hideout.', 'Requiere certificación PADI Open Water o equivalente.'], check: 'Consulta el precio, fechas, duración, noches, equipo, comidas y requisitos de salud antes de reservar.' },
      en: { title: 'Altitude Diver', location: 'San Pedro La Laguna · Atitlán', summary: 'An altitude-diving stay for certified divers, combining three dives with private accommodation.', highlights: ['Three altitude dives.', 'Pickup at the San Pedro La Laguna dock.', 'Private room at Mandalas Hideout.', 'PADI Open Water or equivalent certification required.'], check: 'Confirm price, dates, duration, nights, equipment, meals and health requirements before booking.' }
    }
  },
  {
    slug: 'learn-to-dive', category: 'diving', status: 'inquiry', towns: [],
    image: image('hero-lake-atitlan.webp'), sourceUrl: source('scuba-diving/'),
    copy: {
      es: { title: 'Aprende a bucear en Atitlán', location: 'Lago de Atitlán', summary: 'Una estancia de dos días con instructor certificado y dos inmersiones de altura.', highlights: ['Dos días y una noche en habitación privada.', 'Dos inmersiones con instructor certificado.', 'Equipo de buceo, transporte y recorridos en lancha.', 'El paquete contempla recogida en el aeropuerto o Antigua.'], check: 'Confirma si la experiencia admite principiantes sin certificación, los requisitos personales, el punto de recogida y el precio de tu grupo.' },
      en: { title: 'Learn to scuba dive in Atitlán', location: 'Lake Atitlán', summary: 'A two-day stay featuring a certified instructor and two altitude dives.', highlights: ['Two days and one night in a private room.', 'Two dives with a certified instructor.', 'Scuba equipment, transportation and boat rides.', 'The package lists pickup from the airport or Antigua.'], check: 'Confirm suitability for uncertified beginners, personal requirements, pickup point and the price for your group.' }
    }
  },
  {
    slug: 'santiago-adventure', category: 'culture', status: 'inquiry', towns: ['santiago', 'san-pedro'],
    image: image('santiago-market.webp'), illustrative: true, sourceUrl: source('santiago-adventure/'),
    copy: {
      es: { title: 'Santiago Adventure · Rilaj Mam', location: 'San Pedro → Santiago Atitlán', summary: 'Una visita cultural privada para dos personas que explora la historia y las tradiciones de Santiago.', highlights: ['Visita centrada en Rilaj Mam y la cultura local.', 'Encuentro en el muelle de salida hacia Santiago, en San Pedro.', 'Visita opcional a Chuitinamit con lancha privada, bajo cotización.'], check: 'Confirma guía, itinerario, horario, duración, transporte y términos antes de pagar. El operador indica reprogramación, sin reembolso, si el clima impide realizar la visita.' },
      en: { title: 'Santiago Adventure · Rilaj Mam', location: 'San Pedro → Santiago Atitlán', summary: 'A private cultural visit for two exploring Santiago’s history and traditions.', highlights: ['A visit focused on Rilaj Mam and local culture.', 'Meet at the Santiago boat dock in San Pedro.', 'Optional private-boat visit to Chuitinamit, quoted separately.'], check: 'Confirm your guide, itinerary, schedule, duration, transport and terms before paying. The operator states that weather disruptions are rescheduled without a refund.' }
    }
  },
  {
    slug: 'together', category: 'retreat', status: 'planned', towns: [],
    image: image('signature-together-v2.webp'), illustrative: true, sourceUrl: source('together/'),
    copy: {
      es: { title: 'Together · Retiro de luna llena', location: 'Atitlán · sede por definir', summary: 'Un concepto de retiro de dos días pensado para parejas, con tiempo compartido y conexión con el lago.', highlights: ['Formato propuesto de dos días y una noche.', 'Habitación doble privada para dos adultos.', 'Cacao, encuentro alrededor del fuego y comidas propuestos.', 'Sede considerada: San Marcos o San Pedro La Laguna.'], check: 'No está disponible para reservar. GuateRaw aún debe confirmar fechas, sede, proveedores, permisos, programa, costos y condiciones.' },
      en: { title: 'Together · Full moon retreat', location: 'Atitlán · venue pending', summary: 'A two-day retreat concept for couples, built around shared time and connection with the lake.', highlights: ['Proposed two-day, one-night format.', 'Private double room for two adults.', 'Proposed cacao, fire gathering and meals.', 'San Marcos or San Pedro La Laguna are being considered.'], check: 'Not available to book. GuateRaw is still confirming dates, venue, providers, permissions, programme, costs and terms.' }
    }
  },
  {
    slug: 'within', category: 'retreat', status: 'planned', towns: [],
    image: image('signature-within-v2.webp'), illustrative: true, sourceUrl: source('within/'),
    copy: {
      es: { title: 'Within · Retiro de luna llena', location: 'Atitlán · sede por definir', summary: 'Una propuesta para viajeros en solitario, con espacio de contemplación y encuentros opcionales.', highlights: ['Formato propuesto de dos días y una noche.', 'Habitación privada para cada viajero.', 'Cacao, encuentro alrededor del fuego y comidas propuestos.', 'Inicio tentativo: febrero de 2027.'], check: 'No está disponible para reservar. La fecha, sede, programa, proveedores, costos y condiciones siguen pendientes.' },
      en: { title: 'Within · Full moon retreat', location: 'Atitlán · venue pending', summary: 'A retreat concept for solo travellers, with room for contemplation and optional social time.', highlights: ['Proposed two-day, one-night format.', 'Private room for each traveller.', 'Proposed cacao, fire gathering and meals.', 'Tentative start: February 2027.'], check: 'Not available to book. Exact dates, venue, programme, providers, costs and terms are still pending.' }
    }
  },
  {
    slug: 'san-pedro-walk', category: 'walking', status: 'guide', towns: ['san-pedro'],
    image: image('hero-lake-atitlan.webp'), sourceUrl: source('sanpedrowalk'),
    copy: {
      es: { title: 'San Pedro La Laguna Walk', location: 'San Pedro La Laguna', summary: 'Una guía digital para recorrer el pueblo a pie a tu ritmo y conocer su historia, cultura y vida local.', highlights: ['Recorrido autoguiado.', 'Descubre San Pedro y su contexto local.', 'Acceso a través de la guía digital de GuateRaw.'], check: 'La guía se abre en la plataforma de GuateRaw; comprueba allí sus idiomas y condiciones de acceso.' },
      en: { title: 'San Pedro La Laguna Walk', location: 'San Pedro La Laguna', summary: 'A digital walking guide for exploring the village at your own pace and learning about its history, culture and local life.', highlights: ['Self-guided walk.', 'Discover San Pedro and its local context.', 'Access through GuateRaw’s digital guide.'], check: 'The guide opens on GuateRaw’s platform; check languages and access conditions there.' }
    }
  },
  {
    slug: 'antigua-a-pie', category: 'walking', status: 'guide', towns: [],
    image: image('antiguawalk-social.jpg'), sourceUrl: source('antiguawalk'),
    copy: {
      es: { title: 'Antigua a Pie', location: 'Antigua Guatemala', summary: 'Una audioguía autoguiada de diez paradas históricas para recorrer Antigua a tu propio ritmo.', highlights: ['Diez paradas históricas.', 'Español, inglés y francés.', 'La guía anuncia disponibilidad sin conexión.'], check: 'Abre la guía de GuateRaw para conocer sus condiciones de acceso y preparar el recorrido.' },
      en: { title: 'Antigua Walking Audio Guide', location: 'Antigua Guatemala', summary: 'A self-guided audio tour of ten historical stops for exploring Antigua at your own pace.', highlights: ['Ten historic stops.', 'Spanish, English and French.', 'The guide advertises offline access.'], check: 'Open GuateRaw’s guide to check access conditions and prepare your walk.' }
    }
  },
  {
    slug: 'private-airport-transfer', category: 'transfer', status: 'inquiry', towns: [],
    image: image('private-transfer.webp'), sourceUrl: source('airport-transfers/'),
    copy: {
      es: { title: 'Traslado privado aeropuerto ↔ Atitlán', location: 'La Aurora ↔ Lago de Atitlán', summary: 'Transporte privado en ambas direcciones para uno a tres pasajeros por vehículo.', highlights: ['Servicio privado en cualquiera de las dos direcciones.', 'Hasta dos paradas en el trayecto.', 'Hasta dos maletas por persona.'], check: 'Confirma cobertura, precio total, fecha, datos del vuelo, equipaje, espera y condiciones de cancelación.' },
      en: { title: 'Private airport transfer ↔ Atitlán', location: 'La Aurora ↔ Lake Atitlán', summary: 'Private transport in either direction for one to three passengers per vehicle.', highlights: ['Private ride in either direction.', 'Up to two stops en route.', 'Up to two suitcases per person.'], check: 'Confirm coverage, total price, travel date, flight details, luggage, waiting and cancellation terms.' }
    }
  }
];

const labels: Record<PartnerStatus, Localized> = {
  inquiry: { es: 'Bajo consulta', en: 'On request' },
  planned: { es: 'En desarrollo', en: 'In development' },
  guide: { es: 'Guía autoguiada', en: 'Self-guided' }
};
const categories: Record<PartnerCategory, Localized> = {
  diving: { es: 'Buceo', en: 'Diving' },
  culture: { es: 'Cultura', en: 'Culture' },
  retreat: { es: 'Retiro', en: 'Retreat' },
  walking: { es: 'A pie', en: 'Walking' },
  transfer: { es: 'Traslado privado', en: 'Private transfer' }
};
export function partnerLanguage(locale: string) { return locale === 'en' ? 'en' : 'es'; }
export function getPartnerCopy(experience: PartnerExperience, locale: string) { return experience.copy[partnerLanguage(locale)]; }
export function partnerStatusLabel(status: PartnerStatus, locale: string) { return labels[status][partnerLanguage(locale)]; }
export function partnerCategoryLabel(category: PartnerCategory, locale: string) { return categories[category][partnerLanguage(locale)]; }
export function findPartnerExperience(slug: string) { return PARTNER_EXPERIENCES.find(experience => experience.slug === slug); }
export function partnerHref(experience: PartnerExperience, locale: string) { return '/' + partnerLanguage(locale) + PARTNER_PATH + '/' + experience.slug; }
const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export function selectPartnerExperiences({ town, query = '', includeTransfer = false, lakeOnly = false }: { town?: string; query?: string; includeTransfer?: boolean; lakeOnly?: boolean } = {}) {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  return PARTNER_EXPERIENCES.filter(experience => {
    if (!includeTransfer && experience.category === 'transfer') return false;
    if (lakeOnly && experience.slug === 'antigua-a-pie') return false;
    if (town && !experience.towns.includes(town)) return false;
    const search = normalize([experience.slug, PARTNER_NAME, experience.category, ...experience.towns, ...Object.values(experience.copy).flatMap(copy => [copy.title, copy.location, copy.summary, ...copy.highlights]), categories[experience.category].es, categories[experience.category].en].join(' '));
    return words.every(word => search.includes(word));
  });
}
export function partnerInquiryMessage(experience: PartnerExperience, locale: string): string | null {
  if (experience.status !== 'inquiry') return null;
  const title = getPartnerCopy(experience, locale).title;
  if (partnerLanguage(locale) === 'es') return 'Hola, Nómada Fantasma. Me interesa ' + title + ' de GuateRaw Travel. ¿Podrían confirmar disponibilidad, precio total y requisitos?\nFecha deseada: \nNúmero de viajeros: ';
  return 'Hi Nómada Fantasma! I’m interested in ' + title + ' by GuateRaw Travel. Could you confirm availability, total price and requirements?\nPreferred date: \nNumber of travellers: ';
}
