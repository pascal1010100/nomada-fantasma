'use client';

import { useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowUpRight, Bus, Compass, MapPin, Search, Sparkles, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { excludeCurrentGhostEntry, ghostPath, ghostResultGroup, relatedGhostRecommendations, rankedGhostInterestEntries, searchGhostIndex, type GhostInterest, type GhostSearchEntry } from '@/app/lib/ghost-search';
import { useGhostSearchIndex } from './GhostGuideContext';
import GhostExplore from './GhostExplore';
import GhostFactText from './GhostFactText';
import GhostFeaturedRecommendation from './GhostFeaturedRecommendation';
import GhostShuttleGuide,{type GhostBookingSelection} from './GhostShuttleGuide';
import { placeKey,shuttleJourneyIntent,type GhostJourneyIntent } from '@/app/lib/ghost-shuttle-guide';

const icons = { shuttle: Bus, town: MapPin, experience: Sparkles, guide: Compass };

export default function GhostSearch({ children, onNavigate, onEngagementChange, onIntentChange, onBook, startGuided, reduced, choicesFirst, pathname, catalogContext }: { children: React.ReactNode; onNavigate: () => void; onEngagementChange: (active:boolean) => void; onIntentChange:(intent:GhostJourneyIntent|null)=>void; onBook:(selection:GhostBookingSelection)=>void; startGuided?:boolean; reduced:boolean|null; choicesFirst?:boolean; pathname:string; catalogContext?:"home"|"shuttles"|"destinations" }) {
  const t = useTranslations('Chat.guide.search');
  const adaptive=useTranslations('Chat.guide.adaptive');
  const index = useGhostSearchIndex();
  const [query, setQuery] = useState('');
  const [interest,setInterest] = useState<GhostInterest|null>(startGuided?'shuttles':null);
  const [limit, setLimit] = useState(5);
  const [featuredHref,setFeaturedHref]=useState<string|null>(null);
  const input = useRef<HTMLInputElement>(null);
  const active = query.trim().length > 0 || interest!==null;
  const guidingShuttle=interest==='shuttles';
  const entries=useMemo(()=>excludeCurrentGhostEntry(index?.entries??[],pathname),[index,pathname]);
  const results=useMemo(()=>interest?rankedGhostInterestEntries(index?.entries??[],pathname,interest):searchGhostIndex(entries,query),[entries,query,interest,index,pathname]);
  const matchesHere=useMemo(()=>Boolean(query.trim()&&searchGhostIndex(index?.entries??[],query).some(entry=>ghostPath(entry.href)===ghostPath(pathname))),[index,query,pathname]);
  const currentEntity=index?.entries.find(entry=>ghostPath(entry.href)===ghostPath(pathname));
  const related=useMemo(()=>relatedGhostRecommendations(index?.entries??[],pathname),[index,pathname]);
  const resultGroups=useMemo(()=>{const groups=new Map<string,GhostSearchEntry[]>();for(const entry of results.slice(0,limit)){const group=ghostResultGroup(entry);groups.set(group,[...(groups.get(group)??[]),entry]);}return [...groups.entries()];},[results,limit]);
  const resetScroll=()=>{const body=document.querySelector<HTMLElement>('[data-ghost-panel-body]');if(body)body.scrollTop=0;};
  function change(value:string) {
    setQuery(value);setInterest(null);setLimit(5);
    const active=Boolean(value.trim());
    // A matching current page with no other public result is not a new journey.
    // Keep its genuine next step useful rather than letting a search hide it.
    const matches=active?searchGhostIndex(index?.entries??[],value):[];
    const hereOnly=matches.length>0&&matches.every(entry=>ghostPath(entry.href)===ghostPath(pathname));
    onEngagementChange(active);onIntentChange(active&&!hereOnly?{kind:'exploring'}:null);resetScroll();
  }
  function choose(value:GhostInterest) {setInterest(value);setQuery('');setLimit(5);onEngagementChange(true);onIntentChange(value==='shuttles'?(currentEntity?.kind==='shuttle'&&currentEntity.origin&&currentEntity.destination?shuttleJourneyIntent(index?.entries??[],placeKey(currentEntity.origin),placeKey(currentEntity.destination),pathname.split('/')[1]??'es'):{kind:'shuttle',origin:null,destination:null,href:null}):{kind:'exploring'});resetScroll();}
  function clear(backToIdeas=false) {
    const typed=Boolean(query.trim())&&!backToIdeas;
    setInterest(null);setQuery('');setLimit(5);onIntentChange(null);resetScroll();
    if(typed) {input.current?.focus({preventScroll:true});onEngagementChange(false);}
    else {onEngagementChange(false);document.querySelector<HTMLElement>('[data-ghost-panel-heading]')?.focus({preventScroll:true});}
  }
  function result(item:GhostSearchEntry) {
    const Icon=icons[item.kind];
    return <Link key={item.href} data-ghost-search-result={item.kind} href={item.href} onClick={onNavigate} className="group flex min-h-[52px] items-center gap-2 rounded-xl border border-border/70 bg-background/50 px-2 py-1.5 text-left transition-colors hover:border-primary/45 hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary motion-reduce:transition-none">
      {item.image?<span className="relative h-12 w-14 shrink-0 overflow-hidden rounded-lg bg-muted"><Image src={item.image} alt="" fill sizes="56px" className="object-cover motion-safe:transition-transform motion-safe:group-hover:scale-105"/></span>:<span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-primary/15 bg-primary/5 text-primary"><Icon aria-hidden="true" className="h-4 w-4" strokeWidth={1.8}/></span>}
      <span className="min-w-0 flex-1"><span className="block text-[13px] font-semibold leading-tight text-foreground">{item.title}</span><span className="mt-0.5 block text-[11px] text-muted-foreground">{t('kind.'+item.kind)}{item.illustrative?' · '+t('illustrative'):''}</span>{item.fact&&<GhostFactText fact={item.fact} className="mt-1 block text-[11px] leading-snug text-muted-foreground"/>}</span>
      <ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0 text-primary"/>
    </Link>;
  }
  const choices=<GhostExplore entries={entries} onChoose={choose}/>;
  const shuttleCount=entries.filter(entry=>entry.kind==='shuttle').length;
  const tourCount=entries.filter(entry=>entry.kind==='experience').length;
  const guideCount=entries.filter(entry=>entry.kind==='town'||entry.kind==='guide').length;
  const catalogTip=catalogContext==='home'?adaptive('homeTitle')
    :catalogContext==='shuttles'?(shuttleCount?adaptive('shuttleCount',{count:shuttleCount}):adaptive('shuttleFallback'))
    :catalogContext==='destinations'?(guideCount&&tourCount?adaptive('destinationCount',{guides:guideCount,tours:tourCount}):adaptive('destinationFallback')):null;
  const prompt=catalogContext&&<div data-ghost-catalog-prompt className="px-0.5">{catalogContext==="home"?<p className="text-xs font-semibold leading-snug text-foreground">{catalogTip}</p>:<><p className="text-sm font-semibold leading-snug text-foreground">{adaptive(catalogContext+'Title')}</p>{catalogTip&&<p className="mt-0.5 text-xs leading-snug text-muted-foreground">{catalogTip}</p>}</>}</div>;
  if(guidingShuttle)return <GhostShuttleGuide entries={index?.entries??[]} initialEntry={currentEntity?.kind==='shuttle'?currentEntity:undefined} unavailable={index?.shuttlesUnavailable===true} onCancel={()=>clear(true)} onStep={resetScroll} onIntentChange={onIntentChange} onBook={onBook} reduced={reduced}/>;
  return <>
    <div className="sticky top-0 z-10 bg-card pb-2"><div className="relative">
      <label className="sr-only" htmlFor="nf-ghost-search">{t('label')}</label>
      <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-primary"/>
      <input ref={input} id="nf-ghost-search" data-ghost-search type="search" autoComplete="off" enterKeyHint="search" maxLength={100} value={query} placeholder={t('placeholder')} onFocus={()=>onEngagementChange(true)} onChange={event=>change(event.target.value)} className="min-h-11 w-full rounded-xl border border-border bg-background/70 py-2 pl-9 pr-10 text-base leading-tight text-foreground placeholder:text-sm placeholder:text-muted-foreground focus:border-primary focus:outline focus:outline-2 focus:outline-primary/40 [&::-webkit-search-cancel-button]:appearance-none"/>
      {active&&<button type="button" data-ghost-search-clear aria-label={t('clear')} onClick={()=>clear()} className="absolute right-0 top-0 grid h-11 w-11 place-items-center rounded-xl text-muted-foreground hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><X aria-hidden="true" className="h-4 w-4"/></button>}
    </div></div>
    {active?<motion.div data-ghost-search-results initial={reduced?false:{opacity:0,y:4}} animate={{opacity:1,y:0}} transition={{duration:reduced?0:.15,ease:"easeOut"}} className="min-w-0">
      {interest&&<motion.p key={interest} data-ghost-selected-interest initial={reduced?false:{opacity:0,y:3}} animate={{opacity:1,y:0}} transition={{duration:reduced?0:.18,ease:'easeOut'}} className="mb-1 text-sm font-semibold text-primary">{t('intent.'+interest)}</motion.p>}
      <p role="status" className="mb-2 text-xs leading-snug text-muted-foreground">{index===null?t('loading'):results.length?t('matches',{count:results.length}):matchesHere?t('alreadyHere'):t('empty')}</p>
      {index!==null&&results.length===0&&<button type="button" data-ghost-browse-again onClick={()=>clear(true)} className="mb-2 min-h-11 w-full rounded-xl border border-primary/30 bg-primary/5 px-2 text-sm font-medium text-primary hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">{t('browseAgain')}</button>}
      {matchesHere&&results.length>0&&<p className="mb-2 text-[11px] text-muted-foreground">{t('alreadyHere')}</p>}
      {results.length>0&&<div className="space-y-2">{resultGroups.map(([group,items])=><section key={group} data-ghost-result-group={group} aria-label={t('resultGroup.'+group)}><p className="mb-1 text-[11px] font-semibold text-primary">{t('resultGroup.'+group)}</p><div className="space-y-1.5">{items.map(item=>result(item))}</div></section>)}{results.length>limit&&<button type="button" data-ghost-search-more onClick={()=>setLimit(current=>current+5)} className="min-h-11 w-full rounded-xl border border-primary/25 text-sm font-medium text-primary hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">{t('more')}</button>}</div>}
      {index?.shuttlesUnavailable&&<p className="mt-2 text-xs text-muted-foreground">{t('routesUnavailable')}</p>}
    </motion.div>:<div className="space-y-2">{prompt}{catalogContext==='shuttles'&&index?.shuttlesUnavailable&&<p role="status" className="text-xs text-muted-foreground">{t('routesUnavailable')}</p>}{choicesFirst&&choices}{children}<GhostFeaturedRecommendation items={related} selectedHref={featuredHref} onSelect={setFeaturedHref} onNavigate={onNavigate} reduced={reduced}/>{currentEntity&&currentEntity.kind!=='guide'&&related.length===0&&<p data-ghost-no-related className="px-0.5 text-xs leading-snug text-muted-foreground">{t(currentEntity.kind==='shuttle'?'noRelatedRoute':'noRelatedLocal')}</p>}{!choicesFirst&&choices}</div>}
  </>;
}
