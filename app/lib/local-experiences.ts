import type { Database } from '@/types/database.types';

// Selected Nómada Fantasma catalogue entries. Prices verified against the Recurrente store on 2026-12-27; availability and package quantity must be confirmed before payment.
export type ExperienceCategory = 'diving' | 'culture';
type DetailCopy = {
  title: string;
  location: string;
  summary: string;
  highlights: string[];
  check: string;
};
export interface LocalExperience {
  slug: string;
  category: ExperienceCategory;
  town: string;
  group: readonly [number, number];
  payment: { unitUsd: number; quantity: 'per_diver' | 'per_pair'; productId: string; productUrl: string };
  meeting: Record<'es' | 'en', string>;
  duration: Record<'es' | 'en', string>;
  hours: number | null;
  image: string;
  illustrative?: boolean;
  copy: Record<'es' | 'en', DetailCopy>;
}

const image = (name: string) => '/images/partners/guateraw/' + name;

export const LOCAL_EXPERIENCES: readonly LocalExperience[] = [
  {
    slug: 'altitude-diver', category: 'diving', town: 'san-pedro', group: [1, 10], payment: { unitUsd: 400, quantity: 'per_diver', productId: 'prod_ydmpkwxb', productUrl: 'https://app.recurrente.com/s/ac_ugu8pnjj/products/tour-altitude-diver-all-inclusive' }, meeting: { es: 'Recogida en aeropuerto o Antigua; coordinar punto', en: 'Airport or Antigua pickup; confirm meeting point' }, duration: { es: 'Tres inmersiones · duración por confirmar', en: 'Three dives · duration to be confirmed' }, hours: null,
    image: image('diving-atitlan.webp'),
    copy: {
      es: { title: 'Altitude Diver', location: 'San Pedro La Laguna · Atitlán', summary: 'Un paquete de buceo de altura para explorar el lago con tres inmersiones, equipo y traslados.', highlights: ['Tres inmersiones de altura.', 'Equipo, lanchas y traslados.', 'Recogida en aeropuerto o Antigua.', 'Divemaster PADI certificado; confirmar requisitos.'], check: 'Confirma fechas, requisitos de certificación y salud, y recogida antes de pagar.' },
      en: { title: 'Altitude Diver', location: 'San Pedro La Laguna · Atitlán', summary: 'An altitude-diving package with three dives, equipment and transport.', highlights: ['Three altitude dives.', 'Gear, boats and transport.', 'Airport or Antigua pickup.', 'Certified PADI divemaster; confirm eligibility.'], check: 'Confirm dates, certification and health requirements, and pickup before paying.' }
    }
  },
  {
    slug: 'learn-to-dive', category: 'diving', town: 'san-pedro', group: [1, 10], payment: { unitUsd: 400, quantity: 'per_diver', productId: 'prod_u5skuivu', productUrl: 'https://app.recurrente.com/s/ac_ugu8pnjj/products/atitlan-lake-scuba-adventure-gv4wyu' }, meeting: { es: 'Recogida y alojamiento por confirmar', en: 'Pickup and accommodation to be confirmed' }, duration: { es: '2 días / 1 noche', en: '2 days / 1 night' }, hours: null,
    image: image('hero-lake-atitlan.webp'),
    copy: {
      es: { title: 'Aprende a bucear en Atitlán', location: 'Lago de Atitlán · San Pedro La Laguna', summary: 'Una estancia de dos días con instructor certificado y dos inmersiones de altura.', highlights: ['Dos días y una noche en habitación privada.', 'Dos inmersiones con instructor certificado.', 'Equipo de buceo, transporte y recorridos en lancha.', 'El paquete contempla recogida en el aeropuerto o Antigua.'], check: 'Confirma si la experiencia admite principiantes sin certificación, los requisitos personales, y el punto de recogida.' },
      en: { title: 'Learn to scuba dive in Atitlán', location: 'Lake Atitlán · San Pedro La Laguna', summary: 'A two-day stay featuring a certified instructor and two altitude dives.', highlights: ['Two days and one night in a private room.', 'Two dives with a certified instructor.', 'Scuba equipment, transportation and boat rides.', 'The package lists pickup from the airport or Antigua.'], check: 'Confirm suitability for uncertified beginners, personal requirements, and pickup point.' }
    }
  },
  {
    slug: 'santiago-adventure', category: 'culture', town: 'santiago', group: [2, 2], payment: { unitUsd: 120, quantity: 'per_pair', productId: 'prod_tkaxrnkc', productUrl: 'https://app.recurrente.com/s/ac_ugu8pnjj/products/santiago-adventure-traditional-lunch' }, meeting: { es: '8:00 a. m. · muelle/café Rosetta, San Pedro', en: '8:00 AM · dock/Café Rosetta, San Pedro' }, duration: { es: '8:00 a. m. – aprox. 2:00 p. m.', en: '8:00 AM – approx. 2:00 PM' }, hours: 6,
    image: image('santiago-market.webp'), illustrative: true,
    copy: {
      es: { title: 'Santiago Adventure · Rilaj Mam', location: 'San Pedro → Santiago Atitlán', summary: 'Una visita cultural para dos personas a Santiago con guía local y almuerzo tradicional.', highlights: ['Visita centrada en Rilaj Mam y la cultura local.', 'Guía local en español o inglés.', 'Encuentro a las 8:00 a. m. en muelle/café Rosetta en San Pedro.', 'Almuerzo tradicional para dos y regreso alrededor de las 2:00 p. m.'], check: 'Confirma guía, itinerario, horario, duración, transporte y términos antes de pagar. Las condiciones de cambios por clima se confirmarán antes del pago.' },
      en: { title: 'Santiago Adventure · Rilaj Mam', location: 'San Pedro → Santiago Atitlán', summary: 'A cultural visit for two to Santiago with a local guide and traditional lunch.', highlights: ['A visit focused on Rilaj Mam and local culture.', 'Local English/Spanish guide.', 'Meet at 8:00 AM at the dock/Café Rosetta in San Pedro.', 'Traditional lunch for two and return around 2:00 PM.'], check: 'Confirm your guide, itinerary, schedule, duration, transport and terms before paying. Weather-related rescheduling terms will be confirmed before payment.' }
    }
  },

];


type TourRow = Database['public']['Tables']['tours']['Row'];
export function findLocalExperience(slug?: string, town?: string) {
  return LOCAL_EXPERIENCES.find(item => item.slug === slug && (!town || item.town === town));
}
export function experienceLocale(locale: string): 'es' | 'en' { return locale === 'en' ? 'en' : 'es'; }
export function localExperienceHref(item: LocalExperience, locale: string) {
  return '/' + experienceLocale(locale) + '/rutas-magicas/lago-atitlan/' + item.town + '/tours/' + item.slug;
}
// Compatible catalogue row while the production seed is awaiting database access.
// The slug is a catalogue key, never a foreign key; the reservation endpoint resolves any actual database ID.
export function localExperienceRow(item: LocalExperience): TourRow {
  return {
    id: item.slug, slug: item.slug, pueblo_slug: item.town, title: item.copy.es.title, title_en: item.copy.en.title,
    description: item.copy.es.summary, description_en: item.copy.en.summary,
    full_description: item.copy.es.summary + ' ' + item.copy.es.check,
    full_description_en: item.copy.en.summary + ' ' + item.copy.en.check,
    cover_image: item.image, cover_image_url: item.image, images: [item.image],
    is_active: true, is_featured: false, category: item.category, currency: 'USD',
    duration_hours: item.hours, duration_text: item.duration.es, min_guests: item.group[0], max_guests: item.group[1],
    meeting_point: item.meeting.es, available_days: [], start_times: [], pickup_time: null,
    created_at: '2026-12-27T00:00:00Z', price: null, price_min: null, price_max: null, child_price: null,
    highlights: item.copy.es.highlights, included: item.copy.es.highlights, not_included: [], what_to_bring: [],
    difficulty: null, rating: null, agency_id: null, faqs: [], itinerary: [],
  };
}
export function mergeLocalExperiences(rows: TourRow[], town?: string): TourRow[] {
  const existing = new Set(rows.map(row => row.slug));
  return [...rows.filter(row => row.is_active), ...LOCAL_EXPERIENCES.filter(item => (!town || item.town === town) && !existing.has(item.slug)).map(localExperienceRow)];
}

export function findLocalExperienceByName(name?: string | null) {
  return LOCAL_EXPERIENCES.find(item => name === item.copy.es.title || name === item.copy.en.title);
}

// Store prices are per published product. One diving package per diver; Santiago is one package for two.
export function getLocalExperiencePayment(item: LocalExperience | undefined, guests: number | null | undefined) {
  if (!item || typeof guests !== 'number' || !Number.isInteger(guests) || guests < item.group[0] || guests > item.group[1]) return null;
  const quantity = item.payment.quantity === 'per_pair' ? 1 : guests;
  const total = item.payment.unitUsd * quantity;
  return { base: total, fee: 0, total, currency: 'USD' as const, quantity, url: item.payment.productUrl, productId: item.payment.productId };
}
export function normalizeLocalExperienceProductUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  return LOCAL_EXPERIENCES.find(item => item.payment.productUrl === value.trim())?.payment.productUrl ?? null;
}
export function formatLocalExperienceUsd(amount: number) { return 'US$' + amount.toFixed(2); }
