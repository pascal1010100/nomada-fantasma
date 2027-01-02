import { Compass, MapPin, Sparkles } from 'lucide-react';
import { townEditorial } from '../lib/atitlanEditorial';

export function TownTravelGuide({slug,locale}:{slug:string;locale:string}) {
  const guide = townEditorial[slug];
  if (!guide) return null;
  const es = locale === 'es';
  const icons = [Compass, Sparkles, MapPin];
  return <section aria-labelledby="travel-guide" className="space-y-4">
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.15em] text-primary">{es ? 'A tu ritmo' : 'At your pace'}</p>
      <h3 id="travel-guide" className="mt-2 text-2xl font-semibold tracking-tight">{es ? 'Elige tu aventura' : 'Choose your adventure'}</h3>
    </div>
    <div className="grid gap-3 md:grid-cols-3">
      {guide.plans.map((entry,index)=>{
        const Icon = icons[index] ?? Compass;
        return <article key={entry[0]} data-town-plan className="min-w-0 rounded-2xl border border-border/80 bg-card p-5">
          <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary"><Icon aria-hidden="true" className="h-5 w-5" /></span>
          <h4 className="text-lg font-semibold tracking-tight">{entry[es ? 0 : 2]}</h4>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{entry[es ? 1 : 3]}</p>
        </article>;
      })}
    </div>
  </section>;
}
