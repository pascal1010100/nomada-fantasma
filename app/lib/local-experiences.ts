import type { Database } from '@/types/database.types';

// Selected Nómada Fantasma catalogue entries. Dates, capacity and GTQ price must be approved before payment.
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
    slug: 'altitude-diver', category: 'diving', town: 'san-pedro', group: [1, 10], meeting: { es: 'Muelle de San Pedro La Laguna', en: 'San Pedro La Laguna dock' }, duration: { es: 'Tres inmersiones · duración por confirmar', en: 'Three dives · duration to be confirmed' }, hours: null,
    image: image('diving-atitlan.webp'),
    copy: {
      es: { title: 'Altitude Diver', location: 'San Pedro La Laguna · Atitlán', summary: 'Un paquete de buceo de altura para explorar el lago con tres inmersiones y alojamiento privado.', highlights: ['Tres inmersiones de altura.', 'Recogida en el muelle de San Pedro La Laguna.', 'Habitación privada en Mandalas Hideout.', 'Requiere certificación PADI Open Water o equivalente.'], check: 'Consulta el precio, fechas, duración, noches, equipo, comidas y requisitos de salud antes de reservar.' },
      en: { title: 'Altitude Diver', location: 'San Pedro La Laguna · Atitlán', summary: 'An altitude-diving stay for certified divers, combining three dives with private accommodation.', highlights: ['Three altitude dives.', 'Pickup at the San Pedro La Laguna dock.', 'Private room at Mandalas Hideout.', 'PADI Open Water or equivalent certification required.'], check: 'Confirm price, dates, duration, nights, equipment, meals and health requirements before booking.' }
    }
  },
  {
    slug: 'learn-to-dive', category: 'diving', town: 'san-pedro', group: [1, 10], meeting: { es: 'Recogida y alojamiento por confirmar', en: 'Pickup and accommodation to be confirmed' }, duration: { es: '2 días / 1 noche', en: '2 days / 1 night' }, hours: null,
    image: image('hero-lake-atitlan.webp'),
    copy: {
      es: { title: 'Aprende a bucear en Atitlán', location: 'Lago de Atitlán · San Pedro La Laguna', summary: 'Una estancia de dos días con instructor certificado y dos inmersiones de altura.', highlights: ['Dos días y una noche en habitación privada.', 'Dos inmersiones con instructor certificado.', 'Equipo de buceo, transporte y recorridos en lancha.', 'El paquete contempla recogida en el aeropuerto o Antigua.'], check: 'Confirma si la experiencia admite principiantes sin certificación, los requisitos personales, el punto de recogida y el precio de tu grupo.' },
      en: { title: 'Learn to scuba dive in Atitlán', location: 'Lake Atitlán · San Pedro La Laguna', summary: 'A two-day stay featuring a certified instructor and two altitude dives.', highlights: ['Two days and one night in a private room.', 'Two dives with a certified instructor.', 'Scuba equipment, transportation and boat rides.', 'The package lists pickup from the airport or Antigua.'], check: 'Confirm suitability for uncertified beginners, personal requirements, pickup point and the price for your group.' }
    }
  },
  {
    slug: 'santiago-adventure', category: 'culture', town: 'santiago', group: [2, 2], meeting: { es: 'Muelle de San Pedro, salida hacia Santiago', en: 'San Pedro dock, departure to Santiago' }, duration: { es: 'Duración por confirmar', en: 'Duration to be confirmed' }, hours: null,
    image: image('santiago-market.webp'), illustrative: true,
    copy: {
      es: { title: 'Santiago Adventure · Rilaj Mam', location: 'San Pedro → Santiago Atitlán', summary: 'Una visita cultural privada para dos personas que explora la historia y las tradiciones de Santiago.', highlights: ['Visita centrada en Rilaj Mam y la cultura local.', 'Encuentro en el muelle de salida hacia Santiago, en San Pedro.', 'Visita opcional a Chuitinamit con lancha privada, bajo cotización.'], check: 'Confirma guía, itinerario, horario, duración, transporte y términos antes de pagar. Las condiciones de cambios por clima se confirmarán antes del pago.' },
      en: { title: 'Santiago Adventure · Rilaj Mam', location: 'San Pedro → Santiago Atitlán', summary: 'A private cultural visit for two exploring Santiago’s history and traditions.', highlights: ['A visit focused on Rilaj Mam and local culture.', 'Meet at the Santiago boat dock in San Pedro.', 'Optional private-boat visit to Chuitinamit, quoted separately.'], check: 'Confirm your guide, itinerary, schedule, duration, transport and terms before paying. Weather-related rescheduling terms will be confirmed before payment.' }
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
    is_active: true, is_featured: false, category: item.category, currency: 'GTQ',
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
