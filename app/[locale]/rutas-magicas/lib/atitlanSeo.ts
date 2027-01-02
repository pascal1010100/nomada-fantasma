import { SITE_URL } from '@/app/lib/seo';

type LocalizedCopy = { name: string; title: string; description: string };
type DestinationCopy = { es: LocalizedCopy; en: LocalizedCopy };

const destinations: Record<string, DestinationCopy> = {
  'lago-atitlan': {
    es: { name: 'Lago de Atitlán', title: 'Lago de Atitlán: qué hacer, pueblos y cómo llegar', description: 'Planea tu viaje al Lago de Atitlán, Guatemala: descubre seis pueblos, ideas de itinerario, conexiones en lancha y shuttle, muelles, cajeros y consejos prácticos.' },
    en: { name: 'Lake Atitlán', title: 'Lake Atitlán travel guide: towns, things to do & transport', description: 'Plan a trip to Lake Atitlán, Guatemala: discover six towns, itinerary ideas, boat and shuttle connections, docks, ATMs and practical travel tips.' },
  },
  'san-pedro': {
    es: { name: 'San Pedro La Laguna', title: 'San Pedro La Laguna: volcán, café y cómo llegar', description: 'Descubre el volcán San Pedro, el mercado y los cafés de San Pedro La Laguna. Organiza tus conexiones por tierra y lancha y consulta información práctica de Atitlán.' },
    en: { name: 'San Pedro La Laguna', title: 'San Pedro La Laguna: volcano, coffee & travel guide', description: 'Explore San Pedro Volcano, the market and local cafés in San Pedro La Laguna. Plan road and boat connections with practical Lake Atitlán travel tips.' },
  },
  'san-juan': {
    es: { name: 'San Juan La Laguna', title: 'San Juan La Laguna: arte, textiles y miradores', description: 'Conoce los talleres de textiles, murales, café y miradores de San Juan La Laguna. Descubre qué hacer y cómo organizar tu visita al Lago de Atitlán.' },
    en: { name: 'San Juan La Laguna', title: 'San Juan La Laguna: art, textiles & viewpoints', description: 'Discover textile workshops, murals, coffee and viewpoints in San Juan La Laguna. Find things to do and practical tips for visiting Lake Atitlán.' },
  },
  'san-marcos': {
    es: { name: 'San Marcos La Laguna', title: 'San Marcos La Laguna: naturaleza, yoga y cómo llegar', description: 'Explora Cerro Tzankujil, yoga y vistas del lago en San Marcos La Laguna. Planifica tus conexiones y consulta consejos prácticos antes de visitar.' },
    en: { name: 'San Marcos La Laguna', title: 'San Marcos La Laguna: nature, yoga & travel guide', description: 'Discover Cerro Tzankujil, yoga and lakeside views in San Marcos La Laguna. Plan your transport connections and find practical tips before visiting.' },
  },
  'santa-cruz': {
    es: { name: 'Santa Cruz La Laguna', title: 'Santa Cruz La Laguna: vistas, cultura y lanchas', description: 'Descubre Santa Cruz La Laguna, su orilla, cultura local y la caminata hacia Jaibalito. Conoce consejos sobre muelles, senderos y cómo moverte por Atitlán.' },
    en: { name: 'Santa Cruz La Laguna', title: 'Santa Cruz La Laguna: lake views, culture & boats', description: 'Explore Santa Cruz La Laguna, the lakefront, local culture and the trail towards Jaibalito. Find practical advice on docks, trails and getting around Atitlán.' },
  },
  panajachel: {
    es: { name: 'Panajachel', title: 'Panajachel: qué hacer y transporte en Atitlán', description: 'Descubre la Calle Santander y Reserva Natural Atitlán en Panajachel. Organiza conexiones en shuttle y lancha, muelles, efectivo y tu visita al lago.' },
    en: { name: 'Panajachel', title: 'Panajachel: things to do & Lake Atitlán transport', description: 'Discover Santander Street and Atitlán Nature Reserve in Panajachel. Plan shuttle and boat connections, docks, cash and your visit to the lake.' },
  },
  santiago: {
    es: { name: 'Santiago Atitlán', title: 'Santiago Atitlán: cultura, mercado y naturaleza', description: 'Descubre la cultura tz’utujil, el mercado y las tradiciones de Santiago Atitlán. Consulta consejos para visitar Rey Tepepul y organizar tus conexiones.' },
    en: { name: 'Santiago Atitlán', title: 'Santiago Atitlán: culture, market & nature', description: 'Explore Tz’utujil culture, the market and traditions of Santiago Atitlán. Find practical tips for Rey Tepepul and onward travel connections.' },
  },
};

const lakePath = '/rutas-magicas/lago-atitlan';

export function atitlanSeo(slug: string, locale: string) {
  if (!Object.hasOwn(destinations, slug)) return null;
  const language: 'es' | 'en' = locale === 'en' ? 'en' : 'es';
  const copy = destinations[slug][language];
  const path = slug === 'lago-atitlan' ? lakePath : `${lakePath}/${slug}`;
  return { ...copy, title: `${copy.title} | Nómada Fantasma`, language, path };
}

/** Only editorial facts present on the public guide. No offers, ratings or live availability. */
export function atitlanDestinationGraph(slug: string, locale: string) {
  const seo = atitlanSeo(slug, locale);
  if (!seo) return null;
  const root = `${SITE_URL}/${seo.language}`;
  const url = root + seo.path;
  const destinationId = `${SITE_URL}/es${seo.path}#destination`;
  const breadcrumbId = url + '#breadcrumb';
  const ancestors = [{ name: seo.language === 'es' ? 'Destinos' : 'Destinations', item: root + '/rutas-magicas' }];
  if (slug !== 'lago-atitlan') {
    ancestors.push({ name: destinations['lago-atitlan'][seo.language].name, item: root + lakePath });
  }
  const items = [...ancestors, { name: seo.name, item: url }];
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebPage', '@id': url + '#webpage', url, name: seo.title, description: seo.description, inLanguage: seo.language, mainEntity: { '@id': destinationId }, breadcrumb: { '@id': breadcrumbId } },
      { '@type': 'TouristDestination', '@id': destinationId, name: seo.name, description: seo.description, url, containedInPlace: { '@type': 'Country', name: 'Guatemala' } },
      { '@type': 'BreadcrumbList', '@id': breadcrumbId, itemListElement: items.map((item, index) => ({ '@type': 'ListItem', position: index + 1, ...item })) },
    ],
  };
}

export function destinationJsonLd(slug: string, locale: string): string | null {
  const graph = atitlanDestinationGraph(slug, locale);
  return graph ? JSON.stringify(graph).replace(/</g, '\\u003c') : null;
}
