import { SITE_URL } from '@/app/lib/seo';

type RouteLink = { route: string; es: string; en: string };
type TownLogistics = { es: string; en: string; routes?: RouteLink[] };
const logistics: Readonly<Record<string, TownLogistics>> = {
    'san-pedro': {
        es: 'Para llegar desde Ciudad de Guatemala o el aeropuerto, consulta la conexión publicada hacia San Pedro. Si viajas hacia Lanquín, existe una opción nocturna; revisa el punto de salida y la llegada del día siguiente. Para continuar a otros pueblos del lago, confirma la conexión local y la última salida por separado.',
        en: 'For travel from Guatemala City or the airport, check the published connection to San Pedro. If you are heading to Lanquín, an overnight option is listed; check the meeting point and next-day arrival. For onward travel to other lake towns, confirm the local connection and last departure separately.',
        routes: [{route:'ciudad-de-guatemala-aeropuerto-to-san-pedro-la-laguna',es:'Guatemala / Aeropuerto → San Pedro',en:'Guatemala City / Airport → San Pedro'},{route:'san-pedro-la-laguna-to-lanquin-semuc-champey',es:'San Pedro → Lanquín',en:'San Pedro → Lanquín'}],
    },
    'panajachel': {
        es: 'Panajachel es una base útil para combinar conexiones terrestres y visitas por el lago. Antes de reservar un shuttle, revisa dónde sale el servicio: no todas las rutas ofrecen recogida en el alojamiento ni incluyen la lancha. Si tu siguiente parada es el aeropuerto, deja tiempo suficiente para el traslado y cualquier cambio de unidad.',
        en: 'Panajachel is a useful base for combining ground connections with lake visits. Check where your shuttle departs before requesting a seat: not every route includes hotel pickup or a boat ticket. For an airport connection, allow enough time for the trip and any vehicle changes.',
        routes: [{route:'panajachel-atitlan-to-ciudad-de-guatemala-aeropuerto',es:'Panajachel → Guatemala / Aeropuerto',en:'Panajachel → Guatemala City / Airport'},{route:'panajachel-atitlan-to-lanquin-semuc-champey',es:'Panajachel → Lanquín',en:'Panajachel → Lanquín'}],
    },
    'san-juan': {es:'Si llegas al lago por San Pedro o Panajachel, confirma cómo completar el traslado hasta San Juan; la conexión local no debe darse por incluida en el shuttle. Organiza tu punto de llegada y el regreso antes de visitar los talleres, especialmente si llevas equipaje.',en:'If you enter the lake region via San Pedro or Panajachel, confirm how to complete your journey to San Juan; do not assume the local connection is included in your shuttle. Arrange your arrival and return before visiting workshops, especially with luggage.'},
    'san-marcos': {es:'Consulta dónde te deja el transporte y cómo llegar desde allí a tu alojamiento. Si combinas San Marcos con un retiro u otra actividad, deja margen entre conexiones y confirma el acceso al sitio; no asumas que el shuttle incluye el tramo local en lancha o por tierra.',en:'Check where your transport drops you off and how to reach your accommodation. If you are combining San Marcos with a retreat or another activity, allow time between connections and confirm site access; do not assume the shuttle includes the local boat or ground leg.'},
    'santa-cruz': {es:'Pregunta a tu alojamiento cuál es la mejor llegada para su ubicación en la orilla o en la parte alta del pueblo. Si tu shuttle termina en otro punto del lago, organiza la conexión hasta Santa Cruz por separado y verifica la última salida antes de emprender el viaje.',en:'Ask your accommodation about the best arrival point for its location by the shore or in the upper village. If your shuttle ends elsewhere around the lake, arrange the onward connection to Santa Cruz separately and confirm the last departure before travelling.'},
    'santiago': {es:'Antes de salir hacia Santiago, confirma el muelle o punto de encuentro de tu conexión local. Si llegas a otro pueblo del lago mediante un shuttle, verifica por separado el traslado hasta Santiago. Para una visita de un día, comprueba también el regreso antes de empezar a explorar.',en:'Before setting off for Santiago, confirm the dock or meeting point for your local connection. If your shuttle arrives in another lake town, check onward transport to Santiago separately. On a day trip, verify your return before you start exploring.'},
};

export function townTravelLogistics(slug: string, locale: string) {
    const town = Object.hasOwn(logistics, slug) ? logistics[slug] : undefined;
    if (!town) return null;
    const lang = locale === 'en' ? 'en' : 'es';
    return { text: town[lang], routes: (town.routes ?? []).map(route => ({ href: `/${lang}/shuttles/${route.route}`, label: route[lang] })), mapHref: `/${lang}/mapa?town=${encodeURIComponent(slug)}`, shuttleHref: `/${lang}/shuttles` };
}

export function townBreadcrumbStructuredData(slug: string, locale: string, townName: string, lakeName: string) {
    const lang = locale === 'en' ? 'en' : 'es';
    const base = `${SITE_URL}/${lang}/rutas-magicas`;
    return {'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[
        {'@type':'ListItem',position:1,name:lang === 'en' ? 'Destinations' : 'Destinos',item:base},
        {'@type':'ListItem',position:2,name:lakeName,item:base+'/lago-atitlan'},
        {'@type':'ListItem',position:3,name:townName,item:base+'/lago-atitlan/'+encodeURIComponent(slug)},
    ]};
}
