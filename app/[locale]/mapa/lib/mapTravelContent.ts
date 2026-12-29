import { SITE_URL } from '@/app/lib/seo';

export const townGuideLinks = [
    { slug: 'panajachel', name: 'Panajachel', es: 'Una base para organizar conexiones terrestres y en lancha hacia otros pueblos del lago.', en: 'A base for arranging ground and boat connections to other towns around the lake.' },
    { slug: 'san-pedro', name: 'San Pedro La Laguna', es: 'Aventura, café y vida local junto al volcán; consulta el mapa y las conexiones de shuttle.', en: 'Adventure, coffee and local life by the volcano; check the map and shuttle connections.' },
    { slug: 'san-juan', name: 'San Juan La Laguna', es: 'Talleres textiles, murales, café y visitas a iniciativas de la comunidad.', en: 'Weaving workshops, murals, coffee and visits to community initiatives.' },
    { slug: 'san-marcos', name: 'San Marcos La Laguna', es: 'Naturaleza y bienestar; planifica las caminatas y el acceso a la orilla.', en: 'Nature and wellness; plan your walks and access to the lakeshore.' },
    { slug: 'santa-cruz', name: 'Santa Cruz La Laguna', es: 'Descanso y paisaje; ten en cuenta la diferencia de acceso entre la orilla y el pueblo.', en: 'A quiet lakeside retreat; check the different access routes to the shore and upper village.' },
    { slug: 'santiago', name: 'Santiago Atitlán', es: 'Mercado, arte y tradiciones tz’utujiles; visita con respeto y contexto local.', en: 'Markets, art and Tz’utujil traditions; visit respectfully and with local context.' },
] as const;

export function mapPlanningContent(locale: string) {
    const en = locale === 'en';
    return en ? {
        title: 'Plan your trip around Lake Atitlán',
        intro: 'Nómada Fantasma brings together a local travel map, town guides and shuttle connections in Guatemala. Use the directory to find places by category and town, then check the route, access and meeting point before you travel.',
        questions: [
            { title: 'Where can I find Wi-Fi, cash and accommodation?', text: 'Filter the map by town and choose the relevant category: Wi-Fi, lodging, banks or ATMs. The pinned locations are useful references, not a guarantee of opening hours, internet speed or cash availability. Confirm what you need directly before setting out.' },
            { title: 'How do I get between the towns?', text: 'Plan the boat or ground connection separately from your stay. Check the correct dock, timetable and last departure, especially if you are travelling with luggage or returning later in the day.' },
            { title: 'How do I get to Atitlán from another destination?', text: 'Compare published shuttle connections to and from the lake, including Panajachel and San Pedro La Laguna. The selected route lists its price, departure options and arrival details. Request availability before paying or making onward plans.' },
        ],
        townsTitle: 'Travel guides for the towns of Atitlán',
        townsIntro: 'Choose a town to read about local experiences, places to explore and practical travel tips.',
        shuttlesLabel: 'Compare shuttles to and from Atitlán',
    } : {
        title: 'Planifica tu viaje por el Lago de Atitlán',
        intro: 'Nómada Fantasma reúne un mapa local, guías de pueblos y conexiones de shuttle en Guatemala. Usa el directorio para localizar lugares por categoría y pueblo, y confirma la ruta, el acceso y el punto de encuentro antes de viajar.',
        questions: [
            { title: '¿Dónde encontrar Wi-Fi, efectivo y hospedaje?', text: 'Filtra el mapa por pueblo y elige la categoría que necesitas: Wi-Fi, hospedaje, bancos o cajeros. Los puntos son referencias de ubicación; no garantizan horarios de apertura, velocidad de internet ni disponibilidad de efectivo. Confirma lo que necesitas antes de desplazarte.' },
            { title: '¿Cómo moverse entre los pueblos?', text: 'Organiza la conexión en lancha o por tierra por separado de tu alojamiento. Verifica el muelle correcto, los horarios y la última salida, especialmente si llevas equipaje o vuelves más tarde.' },
            { title: '¿Cómo llegar a Atitlán desde otro destino?', text: 'Compara las conexiones de shuttle publicadas hacia y desde el lago, incluidas Panajachel y San Pedro La Laguna. Cada trayecto muestra su precio, opciones de salida y llegada. Solicita disponibilidad antes de pagar o preparar otra conexión.' },
        ],
        townsTitle: 'Guías de viaje de los pueblos de Atitlán',
        townsIntro: 'Elige un pueblo para conocer experiencias locales, lugares que explorar y consejos prácticos para tu visita.',
        shuttlesLabel: 'Comparar shuttles hacia y desde Atitlán',
    };
}

// Semantic index of the visible, verified guide links. Do not claim verified opening hours,
// reviews or geographical accuracy for every map pin through structured data.
export function mapGuideStructuredData(locale: string) {
    const lang = locale === 'en' ? 'en' : 'es';
    const copy = mapPlanningContent(lang);
    const pageUrl = `${SITE_URL}/${lang}/mapa`;
    return {
        '@context': 'https://schema.org', '@type': 'CollectionPage', '@id': pageUrl,
        url: pageUrl, name: lang === 'en' ? 'Lake Atitlán travel map and town guides' : 'Mapa y guías de viaje del Lago de Atitlán',
        inLanguage: lang, description: copy.intro,
        mainEntity: {
            '@type': 'ItemList', name: copy.townsTitle, numberOfItems: townGuideLinks.length,
            itemListElement: townGuideLinks.map((town, i) => ({ '@type': 'ListItem', position: i + 1, name: town.name, url: `${SITE_URL}/${lang}/rutas-magicas/lago-atitlan/${town.slug}` })),
        },
    };
}
