import {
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

import { TownTravelGuide } from './TownTravelGuide';

interface TownDiscoverPanelProps {
  locale: string;
  townSlug: string;
  aboutTitle: string;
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
  locale,
  townSlug,
  aboutTitle,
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
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,0.55fr)]">
        <section className="min-w-0 px-1 py-4 sm:px-5 sm:py-8">
          <h2 className="mb-6 flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            <MapPin className="mr-2 h-5 w-5 text-primary" />
            {aboutTitle}
          </h2>
          <p className="max-w-4xl text-[clamp(1.4rem,3vw,2.2rem)] font-medium leading-[1.4] tracking-[-0.035em] text-foreground">
            {leadSentence ?? fullDescription}
          </p>
          {supportingCopy && (
            <p className="mt-5 max-w-[65ch] text-base leading-[1.85] text-muted-foreground">
              {supportingCopy}
            </p>
          )}

          {secondaryHighlights.length > 0 && (
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {secondaryHighlights.map((highlight, index) => {
                const HighlightIcon = getHighlightIcon(highlight);
                const { title, description } = splitHighlight(highlight);

                return (
                  <div
                    key={`${highlight}-${index}`}
                    className="flex min-w-0 items-start gap-3 border-b border-border/60 py-4 last:border-0"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10">
                      <HighlightIcon className="h-4 w-4 text-primary" />
                    </span>
                    <span>
                      <span className="block text-sm font-semibold text-foreground">{title}</span>
                      {description && (
                        <span className="mt-0.5 block text-sm leading-6 text-muted-foreground">
                          {description}
                        </span>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {primaryHighlights.length > 0 && (
          <aside className="min-w-0 rounded-[24px] border border-border/80 bg-card p-5 sm:p-6">
            <h3 className="mb-4 flex items-center text-sm font-semibold uppercase tracking-[0.18em] text-cyan-700 dark:text-cyan-200">
              <Sparkles className="mr-2 h-4 w-4" />
              {highlightsTitle}
            </h3>
            <div className="grid gap-3">
              {primaryHighlights.map((highlight, index) => {
                const HighlightIcon = getHighlightIcon(highlight);
                const { title, description } = splitHighlight(highlight);

                return (
                  <div
                    key={`${highlight}-${index}`}
                    className="flex min-w-0 items-start gap-3 border-b border-border/60 py-4 last:border-0"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10">
                      <HighlightIcon className="h-5 w-5 text-primary" />
                    </span>
                    <span>
                      <span className="block font-semibold text-foreground">{title}</span>
                      {description && <span className="block text-muted-foreground">{description}</span>}
                    </span>
                  </div>
                );
              })}
            </div>
          </aside>
        )}
      </div>

      <TownTravelGuide slug={townSlug} locale={locale} />

      {activities.length > 0 && (
        <details className="rounded-[24px] border border-border/80 bg-card p-5 sm:p-6">
          <summary className="flex min-h-11 cursor-pointer items-center text-lg font-semibold tracking-tight text-foreground">
            <Footprints className="mr-2 h-5 w-5 text-primary" />
            {activitiesTitle}
          </summary>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {activities.map((activity, index) => {
              const ActivityIcon = getActivityIcon(activity);

              return (
                <div
                  key={`${activity}-${index}`}
                  className="min-w-0 border-b border-border/60 py-4"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10">
                      <ActivityIcon className="h-5 w-5 text-primary" />
                    </div>
                    <p className="text-sm leading-6 text-muted-foreground">{activity}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </details>
      )}
    </div>
  );
}
