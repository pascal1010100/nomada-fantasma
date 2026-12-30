import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowUpRight,
  Beer,
  Coffee,
  Compass,
  Footprints,
  GraduationCap,
  MapPin,
  Mountain,
  ShipWheel,
  Sparkles,
  Store,
  Utensils,
  Waves,
} from 'lucide-react';

interface TownDiscoverPanelProps {
  aboutTitle: string;
  townName: string;
  townSlug: string;
  locale: string;
  image: string;
  fullDescription: string;
  highlightsTitle: string;
  highlights: string[];
  activitiesTitle: string;
  activities: string[];
}

function getActivityIcon(activity: string) {
  const normalized = activity
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (normalized.includes('volcan') || normalized.includes('hike') || normalized.includes('sender')) {
    return Mountain;
  }

  if (normalized.includes('cafe') || normalized.includes('coffee')) {
    return Coffee;
  }

  if (
    normalized.includes('muelle') ||
    normalized.includes('dock') ||
    normalized.includes('panajachel') ||
    normalized.includes('santiago') ||
    normalized.includes('san juan') ||
    normalized.includes('pueblos') ||
    normalized.includes('towns')
  ) {
    return ShipWheel;
  }

  if (
    normalized.includes('kayak') ||
    normalized.includes('lancha') ||
    normalized.includes('boat') ||
    normalized.includes('playa') ||
    normalized.includes('beach') ||
    normalized.includes('finca') ||
    normalized.includes('lago') ||
    normalized.includes('lake')
  ) {
    return Waves;
  }

  if (
    normalized.includes('comer') ||
    normalized.includes('eat') ||
    normalized.includes('pita') ||
    normalized.includes('pizza') ||
    normalized.includes('tempo')
  ) {
    return Utensils;
  }

  if (normalized.includes('noche') || normalized.includes('night') || normalized.includes('sublime') || normalized.includes('bar')) {
    return Beer;
  }

  if (normalized.includes('espanol') || normalized.includes('spanish') || normalized.includes('escuela') || normalized.includes('school')) {
    return GraduationCap;
  }

  if (normalized.includes('mercado') || normalized.includes('market') || normalized.includes('servicios') || normalized.includes('services')) {
    return Store;
  }

  if (normalized.includes('tour')) {
    return Footprints;
  }

  return Compass;
}

function getHighlightIcon(highlight: string) {
  return getActivityIcon(highlight);
}

function splitHighlight(highlight: string) {
  const separatorIndex = highlight.indexOf(':');

  if (separatorIndex === -1) {
    return {
      title: highlight,
      description: '',
    };
  }

  return {
    title: highlight.slice(0, separatorIndex).trim(),
    description: highlight.slice(separatorIndex + 1).trim(),
  };
}

export default function TownDiscoverPanel({
  aboutTitle,
  townName, townSlug, locale, image,
  fullDescription,
  highlightsTitle,
  highlights,
  activitiesTitle,
  activities,
}: TownDiscoverPanelProps) {
  const primaryHighlights = highlights.slice(0, 3);
  const secondaryHighlights = highlights.slice(3);
  const [leadSentence, ...restSentences] = fullDescription
    .split(/(?<=\.)\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
  const supportingCopy = restSentences.join(' ');

  return (
    <div className="space-y-10 sm:space-y-14">
      <section aria-labelledby="nf-discover-heading" className="grid items-start gap-8 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="min-w-0 pt-4 sm:pt-8">
          <h2 id="nf-discover-heading" className="mb-5 flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
            <MapPin aria-hidden="true" className="h-4 w-4" /> {aboutTitle}
          </h2>
          <p className="max-w-3xl text-[clamp(1.65rem,3.5vw,2.9rem)] font-semibold leading-[1.16] tracking-[-0.045em] text-foreground">{leadSentence ?? fullDescription}</p>
          {supportingCopy && <p className="mt-5 max-w-[65ch] text-base leading-[1.8] text-muted-foreground">{supportingCopy}</p>}
          {secondaryHighlights.length > 0 && <dl className="mt-7 grid gap-x-6 sm:grid-cols-2">
            {secondaryHighlights.map((highlight,index) => {
              const Icon=getHighlightIcon(highlight); const {title,description}=splitHighlight(highlight);
              return <div key={index} className="border-t border-border/70 py-4"><dt className="flex items-center gap-2 text-sm font-semibold"><Icon aria-hidden="true" className="h-4 w-4 text-primary"/>{title}</dt>{description && <dd className="mt-2 text-sm leading-6 text-muted-foreground">{description}</dd>}</div>;
            })}
          </dl>}
        </div>
        <div className="min-w-0">
          <div className="relative isolate aspect-[5/3] overflow-hidden rounded-2xl bg-card">
            <Image src={image} alt={townName} fill sizes="(max-width: 1023px) 100vw, 45vw" className="object-cover motion-safe:transition-transform motion-safe:duration-700 motion-safe:hover:scale-[1.025]"/>
            <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent"/>
            <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5 text-white sm:p-6">
              <div><p className="text-[10px] font-medium uppercase tracking-[0.2em] text-white/85">Lago de Atitlán · Guatemala</p><p className="mt-1 text-2xl font-semibold tracking-tight">{townName}</p></div>
              <Link href={`/${locale}/mapa?town=${townSlug}`} aria-label={locale==='es'?`Ver ${townName} en el mapa`:`See ${townName} on the map`} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-white/50 bg-black/35 backdrop-blur-sm hover:bg-black/60 focus-visible:outline focus-visible:outline-offset-2 focus-visible:outline-white"><ArrowUpRight aria-hidden="true" className="h-5 w-5"/></Link>
            </div>
          </div>
          {primaryHighlights.length>0 && <aside className="mt-5">
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-primary"><Sparkles aria-hidden="true" className="h-4 w-4"/>{highlightsTitle}</h3>
            <ol className="mt-3 divide-y divide-border/70">
              {primaryHighlights.map((highlight,index)=>{const Icon=getHighlightIcon(highlight); const {title,description}=splitHighlight(highlight); return <li key={index} className="flex items-start gap-4 py-4">
                <span aria-hidden="true" className="mt-0.5 text-xs font-mono tabular-nums text-primary">0{index+1}</span><Icon aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-primary"/><div><p className="font-semibold text-foreground">{title}</p>{description&&<p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p>}</div>
              </li>})}
            </ol>
          </aside>}
        </div>
      </section>
      {activities.length>0 && <section aria-labelledby="nf-town-activities" className="border-t border-border/70 pt-7">
        <h3 id="nf-town-activities" className="mb-6 flex items-center gap-3 text-2xl font-semibold tracking-tight"><Footprints aria-hidden="true" className="h-6 w-6 text-primary"/>{activitiesTitle}</h3>
        <ul className="grid gap-x-8 sm:grid-cols-2 xl:grid-cols-3">
          {activities.map((activity,index)=>{const Icon=getActivityIcon(activity);return <li key={index} className="group flex min-w-0 items-start gap-4 border-b border-border/60 py-4 motion-safe:transition-colors hover:bg-primary/5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-primary/25 bg-primary/5"><Icon aria-hidden="true" className="h-5 w-5 text-primary"/></span><p className="pt-1 text-sm leading-6 text-foreground/90">{activity}</p>
          </li>})}
        </ul>
      </section>}
    </div>
  );
}
