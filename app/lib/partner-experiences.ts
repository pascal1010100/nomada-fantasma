/**
 * GuateRaw Travel partner catalog. Source: guaterawtravel.com and the
 * guateraw-travel repository (reviewed 2026-12-27).
 * These are selected inquiry-only experiences, not checkout offers.
 */
export type PartnerCategory = 'diving' | 'culture';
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
    slug: 'altitude-diver', category: 'diving', towns: ['san-pedro'],
    image: image('diving-atitlan.webp'), sourceUrl: source('scuba-diving/'),
    copy: {
      es: { title: 'Altitude Diver', location: 'San Pedro La Laguna · Atitlán', summary: 'Un paquete de buceo de altura para explorar el lago con tres inmersiones y alojamiento privado.', highlights: ['Tres inmersiones de altura.', 'Recogida en el muelle de San Pedro La Laguna.', 'Habitación privada en Mandalas Hideout.', 'Requiere certificación PADI Open Water o equivalente.'], check: 'Consulta el precio, fechas, duración, noches, equipo, comidas y requisitos de salud antes de reservar.' },
      en: { title: 'Altitude Diver', location: 'San Pedro La Laguna · Atitlán', summary: 'An altitude-diving stay for certified divers, combining three dives with private accommodation.', highlights: ['Three altitude dives.', 'Pickup at the San Pedro La Laguna dock.', 'Private room at Mandalas Hideout.', 'PADI Open Water or equivalent certification required.'], check: 'Confirm price, dates, duration, nights, equipment, meals and health requirements before booking.' }
    }
  },
  {
    slug: 'learn-to-dive', category: 'diving', towns: [],
    image: image('hero-lake-atitlan.webp'), sourceUrl: source('scuba-diving/'),
    copy: {
      es: { title: 'Aprende a bucear en Atitlán', location: 'Lago de Atitlán', summary: 'Una estancia de dos días con instructor certificado y dos inmersiones de altura.', highlights: ['Dos días y una noche en habitación privada.', 'Dos inmersiones con instructor certificado.', 'Equipo de buceo, transporte y recorridos en lancha.', 'El paquete contempla recogida en el aeropuerto o Antigua.'], check: 'Confirma si la experiencia admite principiantes sin certificación, los requisitos personales, el punto de recogida y el precio de tu grupo.' },
      en: { title: 'Learn to scuba dive in Atitlán', location: 'Lake Atitlán', summary: 'A two-day stay featuring a certified instructor and two altitude dives.', highlights: ['Two days and one night in a private room.', 'Two dives with a certified instructor.', 'Scuba equipment, transportation and boat rides.', 'The package lists pickup from the airport or Antigua.'], check: 'Confirm suitability for uncertified beginners, personal requirements, pickup point and the price for your group.' }
    }
  },
  {
    slug: 'santiago-adventure', category: 'culture', towns: ['santiago', 'san-pedro'],
    image: image('santiago-market.webp'), illustrative: true, sourceUrl: source('santiago-adventure/'),
    copy: {
      es: { title: 'Santiago Adventure · Rilaj Mam', location: 'San Pedro → Santiago Atitlán', summary: 'Una visita cultural privada para dos personas que explora la historia y las tradiciones de Santiago.', highlights: ['Visita centrada en Rilaj Mam y la cultura local.', 'Encuentro en el muelle de salida hacia Santiago, en San Pedro.', 'Visita opcional a Chuitinamit con lancha privada, bajo cotización.'], check: 'Confirma guía, itinerario, horario, duración, transporte y términos antes de pagar. El operador indica reprogramación, sin reembolso, si el clima impide realizar la visita.' },
      en: { title: 'Santiago Adventure · Rilaj Mam', location: 'San Pedro → Santiago Atitlán', summary: 'A private cultural visit for two exploring Santiago’s history and traditions.', highlights: ['A visit focused on Rilaj Mam and local culture.', 'Meet at the Santiago boat dock in San Pedro.', 'Optional private-boat visit to Chuitinamit, quoted separately.'], check: 'Confirm your guide, itinerary, schedule, duration, transport and terms before paying. The operator states that weather disruptions are rescheduled without a refund.' }
    }
  },

];

const categories: Record<PartnerCategory, Localized> = {
  diving: { es: 'Buceo', en: 'Diving' },
  culture: { es: 'Cultura', en: 'Culture' },
};
export function partnerLanguage(locale: string) { return locale === 'en' ? 'en' : 'es'; }
export function getPartnerCopy(experience: PartnerExperience, locale: string) { return experience.copy[partnerLanguage(locale)]; }
export function partnerStatusLabel(locale: string) { return partnerLanguage(locale) === 'es' ? 'Bajo consulta' : 'On request'; }
export function partnerCategoryLabel(category: PartnerCategory, locale: string) { return categories[category][partnerLanguage(locale)]; }
export function findPartnerExperience(slug: string) { return PARTNER_EXPERIENCES.find(experience => experience.slug === slug); }
export function partnerHref(experience: PartnerExperience, locale: string) { return '/' + partnerLanguage(locale) + PARTNER_PATH + '/' + experience.slug; }
const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export function selectPartnerExperiences({ town, query = '' }: { town?: string; query?: string } = {}) {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  return PARTNER_EXPERIENCES.filter(experience => {
    if (town && !experience.towns.includes(town)) return false;
    const search = normalize([experience.slug, PARTNER_NAME, experience.category, ...experience.towns, ...Object.values(experience.copy).flatMap(copy => [copy.title, copy.location, copy.summary, ...copy.highlights]), categories[experience.category].es, categories[experience.category].en].join(' '));
    return words.every(word => search.includes(word));
  });
}
export function partnerInquiryMessage(experience: PartnerExperience, locale: string): string {
  const title = getPartnerCopy(experience, locale).title;
  if (partnerLanguage(locale) === 'es') return 'Hola, Nómada Fantasma. Me interesa ' + title + ' de GuateRaw Travel. ¿Podrían confirmar disponibilidad, precio total y requisitos?\nFecha deseada: \nNúmero de viajeros: ';
  return 'Hi Nómada Fantasma! I’m interested in ' + title + ' by GuateRaw Travel. Could you confirm availability, total price and requirements?\nPreferred date: \nNumber of travellers: ';
}
