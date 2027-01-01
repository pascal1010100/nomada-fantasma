'use client';

import { Anchor, CreditCard, Cross, List } from 'lucide-react';
import { useLocale } from 'next-intl';
import { useMapControls } from '../hooks/useMapControls';
import { QUICK_CATS } from '../lib/mapCategoryState';

/** The map toolbar and the contextual guide share exactly the same URL state. */
export default function MapQuickFilters({ surface }: { surface: 'map' | 'ghost' }) {
  const en = useLocale() === 'en';
  const { activeCats, allCats, toggleQuickCat, resetCats } = useMapControls();
  return <div data-map-quick-filters={surface} className={surface === 'map' ? 'flex flex-wrap items-center gap-1.5 border-b border-border/60 px-2.5 py-1.5 sm:px-4' : 'mt-2 rounded-xl border border-border/80 bg-background/35 p-2'}>
    {surface === 'ghost' && <p className="mb-1.5 text-xs font-medium text-foreground">{en ? 'Focus the map' : 'Enfocá el mapa'}</p>}
    <div role="group" aria-label={en ? 'Quick map filters' : 'Filtros rápidos del mapa'} className="flex min-w-0 flex-wrap items-center gap-1.5">
      {QUICK_CATS.map(key => {
        const Icon = key === 'banco' ? CreditCard : key === 'salud' ? Cross : Anchor;
        const selected = !allCats && activeCats.has(key);
        const label = key === 'banco' ? (en ? 'ATMs' : 'Cajeros') : key === 'salud' ? (en ? 'Healthcare' : 'Salud') : (en ? 'Docks' : 'Muelles');
        return <button key={key} type="button" data-quick-cat={key} aria-pressed={selected} onClick={() => toggleQuickCat(key)} className={'inline-flex min-h-11 items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary '+(selected?'border-primary bg-primary/15 text-foreground':'border-border bg-card text-muted-foreground hover:text-foreground')}><Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />{label}</button>;
      })}
      <button type="button" data-quick-cat="all" aria-pressed={allCats} onClick={resetCats} className={'inline-flex min-h-11 items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary '+(allCats?'border-primary bg-primary/15 text-foreground':'border-border bg-card text-muted-foreground hover:text-foreground')}><List aria-hidden="true" className="h-4 w-4 shrink-0" />{en ? 'All' : 'Ver todos'}</button>
    </div>
    <p role="status" className={surface==='ghost'?'mt-1.5 text-[11px] leading-snug text-muted-foreground':'text-xs text-muted-foreground'}>{allCats ? (en?'All categories':'Todas las categorías') : en ? `${activeCats.size} ${activeCats.size===1?"category":"categories"} selected` : `${activeCats.size} ${activeCats.size===1?'categoría seleccionada':'categorías seleccionadas'}`}</p>
  </div>;
}
