import Link from 'next/link';
import Image from 'next/image';
import { useState } from 'react';
import { ArrowRight, Banknote, Backpack, Bus, CalendarDays, CloudSun, Compass, HeartPulse, MapPin, Mountain, ShipWheel } from 'lucide-react';
import { GuideSources } from './GuideSources';

const townInterests:Record<string,string[]> = {
  panajachel:['connections','nature'], 'san-pedro':['nature','culture','connections'], 'san-juan':['culture','nature'],
  'san-marcos':['rest','nature'], 'santa-cruz':['rest','nature'], santiago:['culture','connections'],
};
const townChoices = [
  {slug:'panajachel',name:'Panajachel',es:'Llegadas y conexiones',en:'Arrivals & connections',esBody:'Compras, provisiones y enlaces por tierra y lancha.',enBody:'Shopping, supplies and road or boat connections.'},
  {slug:'san-pedro',name:'San Pedro La Laguna',es:'Aventura y vida local',en:'Adventure & local life',esBody:'Volcán, cafés, mercado y una base para seguir explorando.',enBody:'Volcano, cafés, market and a base for further exploration.'},
  {slug:'san-juan',name:'San Juan La Laguna',es:'Arte y cultura',en:'Art & culture',esBody:'Textiles, murales, café y miradores.',enBody:'Textiles, murals, coffee and viewpoints.'},
  {slug:'san-marcos',name:'San Marcos La Laguna',es:'Naturaleza y bienestar',en:'Nature & wellness',esBody:'Yoga, cafés tranquilos y vistas desde la orilla.',enBody:'Yoga, quiet cafés and lakeside views.'},
  {slug:'santa-cruz',name:'Santa Cruz La Laguna',es:'Pausa y paisaje',en:'Rest & scenery',esBody:'Vistas amplias, vida de pueblo y acceso principalmente por lancha.',enBody:'Wide views, village life and mainly boat access.'},
  {slug:'santiago',name:'Santiago Atitlán',es:'Historia y tradiciones',en:'History & traditions',esBody:'Mercado, iglesia y cultura tz’utujil viva.',enBody:'Market, church and living Tz’utujil culture.'},
];

function TownThumbnail({cover}:{cover:string}) {
  const [failed,setFailed]=useState(false);
  return <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-primary/10 sm:h-20 sm:w-20">
    {cover?.trim()&&!failed?<Image src={cover.trim()} alt="" fill sizes="(min-width: 640px) 80px, 64px" className="object-cover" onError={()=>setFailed(true)}/>:<MapPin aria-hidden="true" className="absolute inset-0 m-auto h-5 w-5 text-primary"/>}
  </span>;
}

export function LakePracticalGuide({locale,mapHref,towns}:{locale:string;mapHref:string;towns:{slug:string;coverImage:string}[]}) {
  const es = locale === 'es';
  const [interest,setInterest]=useState('all');
  const [days,setDays]=useState('all');
  const interests=[
    {id:'all',label:es?'Todos':'All'},
    {id:'nature',label:es?'Aventura y naturaleza':'Adventure & nature'},
    {id:'culture',label:es?'Arte y cultura':'Art & culture'},
    {id:'rest',label:es?'Relax y bienestar':'Rest & wellness'},
    {id:'connections',label:es?'Conexiones':'Connections'},
  ];
  const availableTowns = townChoices.flatMap(town=>{const route=towns.find(route=>route.slug===town.slug);return route?[{...town,coverImage:route.coverImage}]:[];});
  const visibleTowns=availableTowns.filter(town=>interest==='all'||townInterests[town.slug]?.includes(interest));
  const practicalLinks=[
    {Icon:Bus,label:es?'Encontrar transporte':'Find transport',href:`/${locale}/shuttles`,detail:es?'Consulta tus conexiones':'Plan your connections'},
    {Icon:ShipWheel,label:es?'Localizar muelles':'Find docks',href:`/${locale}/mapa?cats=puerto`,detail:es?'Referencias en el mapa':'Map references'},
    {Icon:Banknote,label:es?'Encontrar cajeros':'Find ATMs',href:`/${locale}/mapa?cats=banco`,detail:es?'Ubicaciones de referencia':'Reference locations'},
  ];
  const sections = [
    {id:'lake-pueblos',label:es?'Elige tu pueblo':'Choose your town'},
    {id:'lake-tiempo',label:es?'Tu tiempo':'Your time'},
    {id:'lake-movilidad',label:es?'Cómo moverte':'Getting around'},
    {id:'lake-preparacion',label:es?'Antes de salir':'Before you go'},
  ];
  const itineraries = [
    {id:'one',n:es?'1 día':'1 day',title:es?'Una primera mirada':'A first look',body:es?'Elige una base y un pueblo cercano, por ejemplo San Pedro y San Juan. Revisa el regreso antes de cruzar el lago.':'Choose a base and a nearby village, for example San Pedro and San Juan. Check your return before crossing the lake.'},
    {id:'short',n:es?'2–3 días':'2–3 days',title:es?'Explora sin prisas':'Explore at your pace',body:es?'Combina talleres de San Juan, una pausa en San Marcos y naturaleza o cultura según tus intereses.':'Combine San Juan workshops, a pause in San Marcos and nature or culture according to your interests.'},
    {id:'long',n:es?'4+ días':'4+ days',title:es?'Quédate un poco más':'Stay a little longer',body:es?'Añade Santiago, Santa Cruz o una actividad guiada. Reserva tiempo libre para el clima, los trayectos y la vida local.':'Add Santiago, Santa Cruz or a guided activity. Leave time for weather, travel and local life.'},
  ];
  const preparation = [
    {icon:Banknote,title:es?'Efectivo y servicios':'Cash & essentials',body:es?'Lleva quetzales para lanchas, tuk-tuks y compras pequeñas. Retira efectivo y consigue provisiones antes de ir a poblados pequeños; los cajeros pueden no tener efectivo.':'Carry quetzales for boats, tuk-tuks and small purchases. Withdraw cash and get supplies before smaller villages; ATMs may run out of cash.'},
    {icon:CloudSun,title:es?'Clima y agua':'Weather & water',body:es?'La época seca suele ser de noviembre a abril; de mayo a octubre hay más lluvia. El viento y el oleaje pueden cambiar en el día. Consulta condiciones locales y publicaciones de AMSCLAE.':'The dry season generally runs November–April; rain is more frequent May–October. Wind and waves can change during the day. Check local conditions and AMSCLAE publications.'},
    {icon:Backpack,title:es?'Qué llevar':'What to pack',body:es?'Calzado adecuado, capa de lluvia, abrigo ligero, protección solar y agua potable. Para el agua, usa chaleco salvavidas en lancha; no bebas agua del lago sin tratamiento y no nades si hay floraciones, contaminación o condiciones adversas.':'Suitable shoes, rain layer, light warm clothing, sun protection and safe drinking water. Wear a life jacket on boats; do not drink untreated lake water or swim during blooms, contamination or adverse conditions.'},
    {icon:HeartPulse,title:es?'Salud y apoyo':'Health & assistance',body:es?'ASISTUR de INGUAT, 1500, ofrece orientación turística; no sustituye atención médica. Consulta con tu alojamiento cuál es el centro de salud accesible y sus horarios.':'INGUAT ASISTUR, 1500, offers tourist guidance; it is not medical care. Ask your accommodation which health center is accessible and about its hours.'},
  ];
  return (
    <section id="lake-practical" data-lake-practical aria-labelledby="lake-practical-title" className="nf-scroll-mt-nav mx-auto max-w-[1440px] space-y-8 px-4 pb-12 sm:px-6 sm:space-y-10 lg:px-8">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.15em] text-primary">{es?'Explora a tu ritmo':'Explore at your pace'}</p>
        <h2 id="lake-practical-title" className="mt-2 text-[clamp(1.8rem,3.5vw,3rem)] font-semibold tracking-tight">{es?'Tu guía del Lago de Atitlán':'Your Lake Atitlán guide'}</h2>
        <p className="mt-2 max-w-[65ch] text-sm leading-6 text-muted-foreground">{es?'Encuentra el pueblo que encaja contigo, organiza tus conexiones y prepara tu visita.':'Find the village that suits you, plan your connections and prepare for your visit.'}</p>
        <nav aria-label={es?'Secciones de la guía':'Guide sections'} className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          {sections.filter(section=>section.id !== 'lake-pueblos' || availableTowns.length > 0).map(({id,label})=><a key={id} href={'#'+id} className="inline-flex min-h-11 items-center justify-center rounded-full border border-border bg-card px-3 text-center text-xs font-semibold text-foreground hover:border-primary/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary sm:px-5 sm:text-sm">{label}</a>)}
        </nav>
        <div data-lake-practical-actions className="mt-5 grid gap-2 sm:grid-cols-3">
          {practicalLinks.map(({Icon,label,href,detail})=><Link key={href} href={href} className="group flex min-w-0 items-center gap-3 rounded-xl border border-primary/20 bg-primary/[0.04] px-3 py-3 transition-colors hover:border-primary/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><Icon aria-hidden="true" className="h-5 w-5"/></span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{label}</span><span className="mt-0.5 block text-xs text-muted-foreground">{detail}</span></span><ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0 text-primary"/>
          </Link>)}
        </div>
      </header>
      <section aria-labelledby="lake-story-title" className="rounded-[24px] border border-border/80 bg-card p-5 sm:p-7">
        <div className="flex items-start gap-3">
          <Mountain aria-hidden="true" className="mt-1 h-5 w-5 shrink-0 text-primary"/>
          <div>
            <h3 id="lake-story-title" className="text-xl font-semibold tracking-tight">{es?'Un paisaje de origen volcánico':'A volcanic landscape'}</h3>
            <p className="mt-2 max-w-[68ch] text-sm leading-6 text-muted-foreground">{es?'Atitlán ocupa una antigua caldera del altiplano de Sololá, formada hace aproximadamente 84 mil años. Los volcanes San Pedro, Tolimán y Atitlán enmarcan el lago. Las comunidades mayas tz’utujil y kaqchikel mantienen idiomas, arte y tradiciones propias.':'Atitlán occupies an ancient caldera in the Sololá highlands, formed roughly 84,000 years ago. San Pedro, Tolimán and Atitlán volcanoes frame the lake. Tz’utujil and Kaqchikel Maya communities maintain distinct languages, art and traditions.'}</p>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-background/60 p-4"><span className="block text-2xl font-semibold tracking-tight">1,562 m</span><span className="text-xs text-muted-foreground">{es?'Altitud aprox.':'Approx. elevation'}</span></div>
          <div className="rounded-xl bg-background/60 p-4"><span className="block text-2xl font-semibold tracking-tight">328 m</span><span className="text-xs text-muted-foreground">{es?'Profundidad máxima aprox.':'Approx. maximum depth'}</span></div>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">{es?'Referencias técnicas de AMSCLAE: batimetría e informe litoral 2025; no nivel del agua en tiempo real.':'Technical references from AMSCLAE: bathymetry and 2025 shoreline report; not a live water level.'}</p>
      </section>
      {availableTowns.length > 0 && <section id="lake-pueblos" className="nf-scroll-mt-nav space-y-4" aria-labelledby="lake-pueblos-title">
        <div><h3 id="lake-pueblos-title" className="text-2xl font-semibold tracking-tight">{es?'¿Qué pueblo encaja contigo?':'Which village suits you?'}</h3><p className="mt-1 text-sm text-muted-foreground">{es?'Selecciona una de nuestras guías de pueblos y descubre sus actividades e información práctica.':'Choose one of our village guides for activities and practical information.'}</p></div>
        <div data-lake-town-filters role="group" aria-label={es?'Intereses del viaje':'Travel interests'} className="flex flex-wrap gap-2">
          {interests.filter(option=>option.id==='all'||availableTowns.some(town=>townInterests[town.slug]?.includes(option.id))).map(option=><button type="button" key={option.id} aria-pressed={interest===option.id} onClick={()=>setInterest(option.id)} className={`min-h-11 rounded-full border px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${interest===option.id?'border-primary bg-primary text-primary-foreground':'border-border bg-card text-foreground hover:border-primary/50'}`}>{option.label}</button>)}
        </div>
        <p aria-live="polite" className="text-xs text-muted-foreground">{es?`${visibleTowns.length} pueblos para explorar`:`${visibleTowns.length} villages to explore`}</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visibleTowns.map(town=><Link key={town.slug} data-lake-town-choice href={`/${locale}/rutas-magicas/lago-atitlan/${town.slug}`} className="group flex min-w-0 items-start gap-3 rounded-2xl border border-border/80 bg-card p-4 hover:border-primary/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary sm:p-5">
            <TownThumbnail key={town.coverImage} cover={town.coverImage}/>
            <span className="min-w-0 flex-1"><span className="block text-xs font-semibold text-primary">{es?town.es:town.en}</span><span className="mt-1 block font-semibold">{town.name}</span><span className="mt-1 block text-sm leading-6 text-muted-foreground">{es?town.esBody:town.enBody}</span></span>
            <ArrowRight aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 text-primary"/>
          </Link>)}
        </div>
      </section>}
      <section id="lake-tiempo" className="nf-scroll-mt-nav space-y-4" aria-labelledby="lake-tiempo-title">
        <div><h3 id="lake-tiempo-title" className="text-2xl font-semibold tracking-tight">{es?'¿Cuánto tiempo tienes?':'How much time do you have?'}</h3><p className="mt-1 text-sm text-muted-foreground">{es?'Ideas flexibles, no itinerarios con cupos o conexiones garantizadas.':'Flexible ideas, not guaranteed itineraries or connections.'}</p></div>
        <div data-lake-time-filters role="group" aria-label={es?'Duración de tu visita':'Length of your visit'} className="flex flex-wrap gap-2">
          {[{id:'all',n:es?'Todas las ideas':'All ideas'},...itineraries].map(item=><button key={item.id} type="button" aria-pressed={days===item.id} onClick={()=>setDays(item.id)} className={`min-h-11 rounded-full border px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${days===item.id?'border-primary bg-primary text-primary-foreground':'border-border bg-card text-foreground hover:border-primary/50'}`}>{item.n}</button>)}
        </div>
        <div aria-live="polite" className={`grid gap-3 ${days==='all'?'md:grid-cols-3':''}`}>{itineraries.filter(item=>days==='all'||days===item.id).map(item=><article data-lake-itinerary key={item.n} className="rounded-2xl border border-border/80 bg-card p-5"><span className="inline-flex items-center gap-2 text-sm font-semibold text-primary"><CalendarDays aria-hidden="true" className="h-4 w-4"/>{item.n}</span><h4 className="mt-2 text-lg font-semibold">{item.title}</h4><p className="mt-2 text-sm leading-6 text-muted-foreground">{item.body}</p></article>)}</div>
      </section>
      <section id="lake-movilidad" className="nf-scroll-mt-nav space-y-4" aria-labelledby="lake-movilidad-title">
        <h3 id="lake-movilidad-title" className="text-2xl font-semibold tracking-tight">{es?'Cómo llegar y moverte':'Getting here & around'}</h3>
        <div className="grid gap-3 lg:grid-cols-2">
          <article className="rounded-2xl border border-border/80 bg-card p-5">
            <Bus aria-hidden="true" className="mb-3 h-6 w-6 text-primary"/><h4 className="font-semibold">{es?'Desde Antigua o el aeropuerto':'From Antigua or the airport'}</h4>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{es?'Organiza el shuttle según tu pueblo de llegada. Panajachel es una entrada habitual; si continúa en lancha, deja margen entre los dos trayectos. Confirma el punto de recogida y horarios en la ficha de transporte.':'Plan your shuttle around your arrival village. Panajachel is a common gateway; if continuing by boat, leave buffer time between trips. Confirm pickup and schedule in the transport listing.'}</p>
            <Link href={`/${locale}/shuttles`} className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary">{es?'Ver shuttles':'Browse shuttles'}<ArrowRight aria-hidden="true" className="h-4 w-4"/></Link>
          </article>
          <article className="rounded-2xl border border-border/80 bg-card p-5">
            <ShipWheel aria-hidden="true" className="mb-3 h-6 w-6 text-primary"/><h4 className="font-semibold">{es?'Lanchas: el muelle correcto':'Boats: the right dock'}</h4>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{es?'En Panajachel, Tzanjuyú es referencia para San Juan y pueblos de la ribera norte. Confirma dónde sale tu lancha a Santiago. En San Pedro hay accesos diferentes en dirección a Panajachel y Santiago. Pregunta por paradas, tarifa y última salida; no son garantías en tiempo real.':'In Panajachel, Tzanjuyú is a reference for San Juan and northern shore villages. Confirm where your Santiago boat departs. San Pedro has distinct access points for Panajachel and Santiago. Ask about stops, fares and last departure; these are not live guarantees.'}</p>
            <Link href={mapHref} className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary">{es?'Ver muelles en el mapa':'View docks on the map'}<ArrowRight aria-hidden="true" className="h-4 w-4"/></Link>
          </article>
        </div>
        <p className="flex items-start gap-2 text-sm leading-6 text-muted-foreground"><Compass aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 text-primary"/>{es?'En pueblos conectados por carretera, consulta opciones de tuk-tuk y acuerda la tarifa antes de subir. Los caminos pueden ser inclinados o irregulares; confirma el acceso de tu alojamiento y equipaje.':'In road-connected towns, ask about tuk-tuks and agree on the fare first. Paths may be steep or uneven; confirm luggage and accommodation access.'}</p>
      </section>
      <section id="lake-preparacion" className="nf-scroll-mt-nav space-y-4" aria-labelledby="lake-preparacion-title">
        <h3 id="lake-preparacion-title" className="text-2xl font-semibold tracking-tight">{es?'Antes de salir':'Before you go'}</h3>
        <div className="grid gap-3 sm:grid-cols-2">{preparation.map(({icon:Icon,title,body})=><article key={title} className="min-w-0 rounded-2xl border border-border/80 bg-card p-5"><Icon aria-hidden="true" className="mb-3 h-6 w-6 text-primary"/><h4 className="font-semibold">{title}</h4><p className="mt-2 text-sm leading-6 text-muted-foreground">{body}</p></article>)}</div>
        <div className="rounded-xl border border-border/70 bg-card p-4 text-sm leading-6 text-muted-foreground">{es?'Viaja con respeto: pide permiso para fotografiar personas o ceremonias, compra directamente a artesanos cuando puedas y evita dejar residuos.':'Travel respectfully: ask permission before photographing people or ceremonies, buy directly from artisans when you can and avoid leaving waste.'}</div>
      </section>
      <section aria-labelledby="lake-questions-title" className="space-y-3">
        <h3 id="lake-questions-title" className="text-2xl font-semibold tracking-tight">{es?'Preguntas antes de viajar':'Questions before you travel'}</h3>
        {[
          {q:es?'¿Dónde me conviene alojarme?':'Where should I stay?',a:es?'Elige primero lo que quieres hacer. Panajachel facilita muchas conexiones; San Pedro y San Juan son una buena combinación para explorar el arte y la naturaleza. Santa Cruz o San Marcos pueden ser opciones para bajar el ritmo. Comprueba los accesos y el muelle de tu alojamiento antes de reservar.':'Start with what you want to do. Panajachel offers many connections; San Pedro and San Juan pair well for art and nature. Santa Cruz or San Marcos may suit a slower pace. Check your accommodation’s access and dock before booking.'},
          {q:es?'¿Qué pasa si llego tarde al lago?':'What if I arrive late at the lake?',a:es?'Si tu destino requiere otra lancha, confirma la última salida con el alojamiento o en el muelle antes de iniciar el viaje. Deja margen para retrasos; si no hay conexión disponible, considera pasar la noche en tu punto de llegada.':'If your destination requires another boat, confirm the last departure with your accommodation or at the dock before starting your journey. Leave time for delays; if there is no onward connection, consider staying overnight at your arrival point.'},
          {q:es?'¿Puedo visitar varios pueblos en el mismo día?':'Can I visit several villages in one day?',a:es?'Sí, pero es mejor escoger pocos y disfrutar de cada uno. No bases el recorrido en una hora de lancha sin confirmarla. Si viajas con maletas o necesitas un acceso sencillo, pregunta por las pendientes, gradas y opciones de transporte.':'Yes, but choose a few and enjoy each one. Do not plan around an unconfirmed boat timetable. If travelling with luggage or needing easy access, ask about slopes, stairs and transport options.'},
        ].map(({q,a})=><details key={q} className="rounded-xl border border-border/80 bg-card p-4"><summary className="cursor-pointer text-sm font-semibold leading-6 focus-visible:outline focus-visible:outline-primary">{q}</summary><p className="mt-2 text-sm leading-6 text-muted-foreground">{a}</p></details>)}
      </section>
      <GuideSources locale={locale} sources={[
        ['INGUAT · Lago de Atitlán','https://visitguatemala.gt/destinos-naturales/lago-atitlan/'],
        ['INGUAT · Pueblos de Atitlán','https://visitguatemala.gt/blog/doce-pueblos-lago-atitlan/'],
        ['AMSCLAE · Batimetría','https://www.amsclae.gob.gt/2015/10/30/mapa-hidrografico/'],
        ['AMSCLAE · Informe litoral 2025 (p. 7)','https://www.amsclae.gob.gt/wp-content/uploads/2026/01/CONSERVACION-Y-MANEJO-DE-LAS-ZONAS-LITORALES-DEL-LAGO-ATITLAN.pdf#page=7'],
        ['Turismo San Juan · Transporte lacustre','https://www.sanjuanlalaguna.com.gt/es/articulos/recomendaciones-e-informacion-para-transportarte-via-lacustre-a-san-juan'],
        ['AMSCLAE · Salubridad 2025','https://www.amsclae.gob.gt/wp-content/uploads/2026/01/Monioreo-de-Salubridad.pdf#page=6'],
        ['AMSCLAE · Estado del lago','https://www.amsclae.gob.gt/clima/estado-del-lago.php'],
      ]}/>
    </section>
  );
}
