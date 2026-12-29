import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { townTravelLogistics } from '../lib/townTravelLogistics';

const guides: Record<string, string[][]> = {
  "san-pedro": [
    [
      "Aventura y vida local",
      "Dedica dos o tres días si quieres combinar el volcán, café y visitas a otros pueblos. Para caminar en el volcán, consulta condiciones y contrata un guía local.",
      "Adventure and local life",
      "Allow two or three days to combine the volcano, coffee and visits to other towns. Check hiking conditions and arrange a local guide."
    ],
    [
      "¿Dónde alojarse?",
      "La zona cercana al lago facilita las conexiones; la parte alta ofrece otra perspectiva de la vida cotidiana. Consulta el ruido y el acceso antes de elegir.",
      "Where to stay?",
      "The lakeside area makes connections easier; the upper town offers another perspective on daily life. Check noise and access before choosing."
    ]
  ],
  "san-juan": [
    [
      "Arte y comunidad",
      "Dedica medio día o un día a los talleres textiles, murales y café. Pregunta antes de fotografiar a artesanos y compra directamente cuando sea posible.",
      "Art and community",
      "Allow half a day or a full day for weaving workshops, murals and coffee. Ask before photographing artisans and buy directly when possible."
    ],
    [
      "¿Cómo combinar la visita?",
      "San Pedro es una buena opción para combinar con San Juan. Confirma el transporte de regreso antes de salir.",
      "How to combine your visit?",
      "San Pedro pairs well with San Juan. Confirm your return transport before leaving."
    ]
  ],
  "san-marcos": [
    [
      "Bienestar y naturaleza",
      "Dedica uno o dos días a descansar, explorar la orilla y elegir actividades de bienestar según tus intereses. Consulta la formación de los facilitadores.",
      "Wellness and nature",
      "Allow one or two days to rest, explore the shore and choose wellness activities that suit your interests. Check facilitators’ qualifications."
    ],
    [
      "¿Qué preparar?",
      "Lleva calzado adecuado y consulta las condiciones del agua y senderos antes de nadar o caminar.",
      "What to prepare?",
      "Bring suitable footwear and check water and trail conditions before swimming or walking."
    ]
  ],
  "santa-cruz": [
    [
      "Descanso junto al lago",
      "Dedica uno o dos días a disfrutar el paisaje y explorar el pueblo. La zona alta y la orilla tienen accesos distintos; consulta con tu alojamiento.",
      "Lakeside retreat",
      "Allow one or two days to enjoy the landscape and explore the village. The upper town and shore have different access routes; check with your accommodation."
    ],
    [
      "¿Cómo organizar la llegada?",
      "Confirma la última lancha y el acceso con equipaje. Lleva efectivo suficiente y consulta las condiciones de los senderos.",
      "How to plan your arrival?",
      "Confirm the last boat and luggage access. Bring enough cash and check trail conditions."
    ]
  ],
  "panajachel": [
    [
      "Una base para explorar",
      "Dedica un día a conocer el pueblo y organizar conexiones, o úsalo como base para excursiones por el lago.",
      "A base for exploring",
      "Allow a day to explore town and arrange connections, or use it as a base for lake excursions."
    ],
    [
      "¿Cómo continuar el viaje?",
      "Comprueba el muelle correspondiente a tu destino y reserva el transporte terrestre con tiempo cuando tengas una conexión importante.",
      "How to continue your trip?",
      "Check which dock serves your destination and arrange onward ground transport ahead of important connections."
    ]
  ],
  "santiago": [
    [
      "Patrimonio y cultura",
      "Dedica medio día o un día al mercado, la iglesia y las tradiciones tz’utujiles. Un guía local puede aportar contexto cultural.",
      "Heritage and culture",
      "Allow half a day or a full day for the market, church and Tz’utujil traditions. A local guide can provide cultural context."
    ],
    [
      "¿Cómo visitar con respeto?",
      "Pregunta antes de fotografiar personas o ceremonias y respeta las indicaciones de las comunidades y cofradías.",
      "How to visit respectfully?",
      "Ask before photographing people or ceremonies and respect guidance from communities and religious brotherhoods."
    ]
  ]
};
export function TownTravelGuide({ slug, locale }: { slug: string; locale: string }) {
    const entries = guides[slug];
    const logistics = townTravelLogistics(slug, locale);
    if (!entries || !logistics) return null;
    const en = locale === 'en';
    return (
        <section className="mt-8 border-t border-border/70 pt-8" aria-labelledby="travel-guide">
            <h2 id="travel-guide" className="text-2xl font-semibold tracking-tight">{en ? 'Plan your visit' : 'Planifica tu visita'}</h2>
            <div className="mt-5 grid gap-5 md:grid-cols-2">{entries.map((entry, index) => <article key={index} className="rounded-[24px] border border-border/70 bg-card p-5 sm:p-6"><h3 className="text-lg font-semibold">{entry[en ? 2 : 0]}</h3><p className="mt-3 text-sm leading-7 text-muted-foreground">{entry[en ? 3 : 1]}</p></article>)}</div>
            <article className="mt-5 rounded-[24px] border border-border/70 bg-card p-5 sm:p-6">
                <h3 className="text-lg font-semibold">{en ? 'Arriving and getting around' : 'Cómo llegar y moverse'}</h3>
                <p className="mt-3 max-w-3xl text-sm leading-7 text-muted-foreground">{logistics.text}</p>
                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1">
                    <Link href={logistics.mapHref} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary hover:underline">{en ? 'Open the town map' : 'Ver mapa del pueblo'}<ArrowUpRight aria-hidden="true" className="h-4 w-4" /></Link>
                    {logistics.routes.map(route => <Link key={route.href} href={route.href} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary hover:underline">{route.label}<ArrowUpRight aria-hidden="true" className="h-4 w-4" /></Link>)}
                    <Link href={logistics.shuttleHref} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary hover:underline">{en ? 'Compare all shuttle routes' : 'Comparar todos los shuttles'}<ArrowUpRight aria-hidden="true" className="h-4 w-4" /></Link>
                </div>
            </article>
        </section>
    );
}
