'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Bus, Compass, MapPin, Search, Sparkles, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { searchGhostIndex, type GhostSearchEntry } from '@/app/lib/ghost-search';
import { useGhostSearchIndex } from './GhostGuideContext';

const icons = { shuttle: Bus, town: MapPin, experience: Sparkles, guide: Compass };

export default function GhostSearch({ children, onNavigate }: { children: React.ReactNode; onNavigate: () => void }) {
  const t = useTranslations('Chat.guide.search');
  const index = useGhostSearchIndex();
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(5);
  const input = useRef<HTMLInputElement>(null);
  const active = query.trim().length > 0;
  const results = useMemo(()=>searchGhostIndex(index?.entries ?? [],query),[index,query]);
  function change(value:string) {setQuery(value);setLimit(5);}
  function result(item:GhostSearchEntry) {
    const Icon=icons[item.kind];
    return <Link key={item.href} data-ghost-search-result={item.kind} href={item.href} onClick={onNavigate} className="group flex min-h-[48px] items-center gap-2 rounded-xl border border-border/70 bg-background/50 px-2 py-1.5 text-left transition-colors hover:border-primary/45 hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary motion-reduce:transition-none">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-primary/15 bg-primary/5 text-primary"><Icon aria-hidden="true" className="h-4 w-4" strokeWidth={1.8}/></span>
      <span className="min-w-0 flex-1"><span className="block text-[13px] font-semibold leading-tight text-foreground">{item.title}</span><span className="mt-0.5 block text-[11px] text-muted-foreground">{t('kind.'+item.kind)}</span></span>
      <ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0 text-primary"/>
    </Link>;
  }
  return <>
    <div className="relative mb-2.5">
      <label className="sr-only" htmlFor="nf-ghost-search">{t('label')}</label>
      <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-primary"/>
      <input ref={input} id="nf-ghost-search" data-ghost-search type="search" autoComplete="off" enterKeyHint="search" maxLength={100} value={query} placeholder={t('placeholder')} onChange={event=>change(event.target.value)} className="min-h-11 w-full rounded-xl border border-border bg-background/70 py-2 pl-9 pr-10 text-base leading-tight text-foreground placeholder:text-sm placeholder:text-muted-foreground focus:border-primary focus:outline focus:outline-2 focus:outline-primary/40 [&::-webkit-search-cancel-button]:appearance-none"/>
      {active&&<button type="button" data-ghost-search-clear aria-label={t('clear')} onClick={()=>{change('');input.current?.focus({preventScroll:true});}} className="absolute right-0 top-0 grid h-11 w-11 place-items-center rounded-xl text-muted-foreground hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><X aria-hidden="true" className="h-4 w-4"/></button>}
    </div>
    {active?<div data-ghost-search-results className="min-w-0">
      <p role="status" className="mb-2 text-xs leading-snug text-muted-foreground">{index===null?t('loading'):results.length?t('matches',{count:results.length}):t('empty')}</p>
      {results.length>0&&<div className="space-y-1.5">{results.slice(0,limit).map(result)}{results.length>limit&&<button type="button" data-ghost-search-more onClick={()=>setLimit(current=>current+5)} className="min-h-11 w-full rounded-xl border border-primary/25 text-sm font-medium text-primary hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">{t('more')}</button>}</div>}
      {index?.shuttlesUnavailable&&<p className="mt-2 text-xs text-muted-foreground">{t('routesUnavailable')}</p>}
    </div>:children}
  </>;
}
