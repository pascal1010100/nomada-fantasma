'use client';

import { useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowUpRight, Bus, Compass, MapPin, Search, Sparkles, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { excludeCurrentGhostEntry, ghostPath, ghostResultGroup, relatedGhostRecommendations, rankedGhostInterestEntries, searchGhostIndex, type GhostInterest, type GhostSearchEntry } from '@/app/lib/ghost-search';
import { useGhostSearchIndex } from './GhostGuideContext';
import { recordGhostResultSelected } from '@/app/lib/public-analytics';
import GhostExplore from './GhostExplore';
import GhostFactText from './GhostFactText';
import GhostFeaturedRecommendation from './GhostFeaturedRecommendation';
import GhostShuttleGuide,{type GhostBookingSelection} from './GhostShuttleGuide';
import { placeKey,shuttleJourneyIntent,townDepartureOrigins,townLocalExperiences,type GhostJourneyIntent } from '@/app/lib/ghost-shuttle-guide';

import type { GuideContext,GhostGuidePageData } from '@/app/lib/ghost-guide';

const icons = { shuttle: Bus, town: MapPin, experience: Sparkles, guide: Compass };

export default function GhostSearch({ children, onNavigate, onEngagementChange, onIntentChange, onBook, startGuided, reduced, pathname, context, pageData, primaryAction, tripFooterHost }: { children: React.ReactNode; onNavigate: () => void; onEngagementChange: (active:boolean) => void; onIntentChange:(intent:GhostJourneyIntent|null)=>void; onBook:(selection:GhostBookingSelection)=>void; startGuided?:boolean; reduced:boolean|null; pathname:string; context:GuideContext; pageData:GhostGuidePageData|null; primaryAction?:React.ReactNode; tripFooterHost:HTMLDivElement|null }) {
  const t = useTranslations('Chat.guide.search');
  const landingT=useTranslations('Chat.guide.landing');
  const locale=useLocale();
  const index = useGhostSearchIndex();
  const [query, setQuery] = useState('');
  const [interest,setInterest] = useState<GhostInterest|null>(startGuided?'shuttles':null);
  const [dismissedRouteDefault,setDismissedRouteDefault]=useState(false);
  const [townScoped,setTownScoped]=useState(false);
  const [localOnly,setLocalOnly]=useState(false);
  const [limit, setLimit] = useState(5);
  const [featuredHref,setFeaturedHref]=useState<string|null>(null);
  const input = useRef<HTMLInputElement>(null);
  // In-memory only, scoped to this panel; a rapid second click isn't a second choice.
  const recordedResults = useRef(new Set<string>());
  const active = query.trim().length > 0 || interest!==null;

  const entries=useMemo(()=>excludeCurrentGhostEntry(index?.entries??[],pathname),[index,pathname]);
  const town=pageData?.kind==='town'?pageData.townSlug:null;
  const departures=town?townDepartureOrigins(index?.entries??[],town,locale):[];
  const localExperiences=town?townLocalExperiences(entries,town):[];
  const results=useMemo(()=>interest?(localOnly&&town?rankedGhostInterestEntries(townLocalExperiences(entries,town),pathname,interest):rankedGhostInterestEntries(index?.entries??[],pathname,interest)):searchGhostIndex(entries,query),[entries,query,interest,index,pathname,localOnly,town]);
  const matchesHere=useMemo(()=>Boolean(query.trim()&&searchGhostIndex(index?.entries??[],query).some(entry=>ghostPath(entry.href)===ghostPath(pathname))),[index,query,pathname]);
  const currentEntity=index?.entries.find(entry=>ghostPath(entry.href)===ghostPath(pathname));
  const guidingShuttle=interest==='shuttles'||(!active&&!dismissedRouteDefault&&pageData?.kind==='route'&&currentEntity?.kind==='shuttle'&&!!currentEntity.services?.length);
  const related=useMemo(()=>relatedGhostRecommendations(index?.entries??[],pathname),[index,pathname]);
  const resultGroups=useMemo(()=>{const groups=new Map<string,GhostSearchEntry[]>();for(const entry of results.slice(0,limit)){const group=ghostResultGroup(entry);groups.set(group,[...(groups.get(group)??[]),entry]);}return [...groups.entries()];},[results,limit]);
  const resetScroll=()=>{const body=document.querySelector<HTMLElement>('[data-ghost-panel-body]');if(body)body.scrollTop=0;};
  function change(value:string) {
    setQuery(value);setInterest(null);setTownScoped(false);setLocalOnly(false);setLimit(5);
    const active=Boolean(value.trim());
    // A matching current page with no other public result is not a new journey.
    // Keep its genuine next step useful rather than letting a search hide it.
    const matches=active?searchGhostIndex(index?.entries??[],value):[];
    const hereOnly=matches.length>0&&matches.every(entry=>ghostPath(entry.href)===ghostPath(pathname));
    onEngagementChange(active);onIntentChange(active&&!hereOnly?{kind:'exploring'}:null);resetScroll();
  }
  function choose(value:GhostInterest,scopeTown=false) {
    setInterest(value);setQuery('');setLimit(5);setTownScoped(scopeTown&&value==='shuttles');setLocalOnly(scopeTown&&value==='experiences');onEngagementChange(true);
    const from=scopeTown&&departures.length===1?departures[0].key:currentEntity?.kind==='shuttle'&&currentEntity.origin?placeKey(currentEntity.origin):null;
    const to=!scopeTown&&currentEntity?.kind==='shuttle'&&currentEntity.destination?placeKey(currentEntity.destination):null;
    onIntentChange(value==='shuttles'?shuttleJourneyIntent(index?.entries??[],from,to,locale):{kind:'exploring'});resetScroll();
  }
  function clear(backToIdeas=false) {
    const typed=Boolean(query.trim())&&!backToIdeas;
    setInterest(null);setQuery('');setDismissedRouteDefault(true);setTownScoped(false);setLocalOnly(false);setLimit(5);onIntentChange(null);resetScroll();
    if(typed) {input.current?.focus({preventScroll:true});onEngagementChange(false);}
    else {onEngagementChange(false);document.querySelector<HTMLElement>('[data-ghost-panel-heading]')?.focus({preventScroll:true});}
  }
  function result(item:GhostSearchEntry) {
    const Icon=icons[item.kind];
    return <Link key={item.href} data-ghost-search-result={item.kind} href={item.href} onClick={()=>{
      if ((item.kind==='shuttle'||item.kind==='experience')&&!recordedResults.current.has(item.href)) {
        recordedResults.current.add(item.href); recordGhostResultSelected(item.kind,'search');
      }
      onNavigate();
    }} className="group flex min-h-[52px] items-center gap-2 rounded-xl border border-border/70 bg-background/50 px-2 py-1.5 text-left transition-colors hover:border-primary/45 hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary motion-reduce:transition-none">
      {item.image?<span className="relative h-12 w-14 shrink-0 overflow-hidden rounded-lg bg-muted"><Image src={item.image} alt="" fill sizes="56px" className="object-cover motion-safe:transition-transform motion-safe:group-hover:scale-105"/></span>:<span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-primary/15 bg-primary/5 text-primary"><Icon aria-hidden="true" className="h-4 w-4" strokeWidth={1.8}/></span>}
      <span className="min-w-0 flex-1"><span className="block text-[13px] font-semibold leading-tight text-foreground">{item.title}</span><span className="mt-0.5 block text-[11px] text-muted-foreground">{t('kind.'+item.kind)}{item.illustrative?' · '+t('illustrative'):''}</span>{item.fact&&<GhostFactText fact={item.fact} className="mt-1 block text-[11px] leading-snug text-muted-foreground"/>}</span>
      <ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0 text-primary"/>
    </Link>;
  }
  const hasShuttles=entries.some(entry=>entry.kind==='shuttle');
  const hasTours=entries.some(entry=>entry.kind==='experience');
  const hasGuides=entries.some(entry=>entry.kind==='town'||entry.kind==='guide');
  const isTown=pageData?.kind==='town',isRoute=pageData?.kind==='route',isTour=pageData?.kind==='tour';
  const isMap=context==='map';
  const action=(value:GhostInterest,label:string,main=false,townOnly=false)=><button type="button" data-ghost-interest={value} onClick={()=>choose(value,townOnly)} className={'flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary '+(main?'bg-primary text-primary-foreground':'border border-border bg-background/60 text-foreground hover:border-primary/50')}><span>{label}</span><ArrowUpRight aria-hidden className="h-4 w-4 shrink-0"/></button>;
  const searchAction=<button type="button" data-ghost-context-search onClick={()=>input.current?.focus()} className="flex min-h-11 w-full items-center justify-between rounded-lg border border-border bg-background/60 px-2.5 text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">{landingT('searchElsewhere')}<Search aria-hidden className="h-4 w-4 text-primary"/></button>;
  const contextTitle=isTown?landingT('townTitle',{name:pageData.name}):isRoute?landingT('routeTitle'):isTour?landingT('tourTitle'):isMap?landingT('mapTitle'):context==='shuttles'?landingT('shuttleTitle'):context==='destinations'||context==='tour'?landingT('destinationsTitle'):context==='home'?landingT('homeTitle'):landingT('contactTitle');
  const landing=<section data-ghost-context-landing data-ghost-context-kind={isTown?'town':isRoute?'route':isTour?'tour':context} className="mb-2 space-y-2">
    <p data-ghost-catalog-prompt className="text-sm font-semibold leading-snug text-foreground">{contextTitle}</p>
    {index===null&&(context==='home'||context==='destinations')&&!pageData&&<p role="status" className="text-xs text-muted-foreground">{landingT('loading')}</p>}
    {isMap?children:isTown?<><p className="text-xs leading-snug text-muted-foreground">{index===null?landingT('loading'):departures.length?landingT('townDepartures'):landingT('townNoDepartures')}</p>
      {departures.length>0&&action('shuttles',landingT('departTown',{name:pageData.name}),true,true)}
      {hasShuttles&&<button type="button" data-ghost-other-origin onClick={()=>choose('shuttles',false)} className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border border-border bg-background/60 px-2.5 text-left text-xs font-semibold text-foreground hover:border-primary/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">{landingT('anotherOrigin')}<ArrowUpRight aria-hidden className="h-4 w-4 shrink-0"/></button>}
      {localExperiences.length>0&&action('experiences',landingT('localExperiences'),!departures.length,true)}
      {!departures.length&&!localExperiences.length&&searchAction}
      {primaryAction}
    </>:isRoute?<>{primaryAction??<p className="text-xs text-muted-foreground">{landingT('loading')}</p>}</>:isTour?<>{primaryAction}{hasTours&&action('experiences',landingT('otherExperiences'))}</>:context==='shuttles'?<>{hasShuttles?action('shuttles',landingT('startShuttle'),true):<p className="text-xs text-muted-foreground">{index===null?landingT('loading'):t('routesUnavailable')}</p>}</>:context==='home'?<>{hasShuttles&&action('shuttles',landingT('startShuttle'),true)}{hasTours&&action('experiences',landingT('exploreExperiences'),!hasShuttles)}{hasGuides&&action('villages',landingT('exploreVillages'))}</>:context==='destinations'||context==='tour'?<>{hasTours&&action('experiences',landingT('exploreExperiences'),true)}{hasGuides&&action('villages',landingT('exploreVillages'),!hasTours)}{hasShuttles&&action('shuttles',landingT('startShuttle'),!hasTours&&!hasGuides)}</>:children}
  </section>;
  const moreIdeas=(context==='home'||context==='destinations')&&!pageData&&<details className="text-xs"><summary className="min-h-11 cursor-pointer rounded-lg px-2 py-3 text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">{landingT('moreIdeas')}</summary><GhostExplore entries={entries} exclude={['shuttles','experiences','villages']} onChoose={choose}/></details>;
  if(guidingShuttle)return <GhostShuttleGuide entries={index?.entries??[]} initialEntry={!townScoped&&currentEntity?.kind==='shuttle'?currentEntity:undefined} initialOriginKeys={townScoped?departures.map(choice=>choice.key):undefined} unavailable={index?.shuttlesUnavailable===true} onCancel={()=>clear(true)} onStep={resetScroll} onIntentChange={onIntentChange} onBook={onBook} reduced={reduced} tripFooterHost={tripFooterHost}/>;
  return <>
    {!active&&landing}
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
    </motion.div>:<div className="space-y-2">{!isMap&&context!=='contact'&&children}{moreIdeas}<GhostFeaturedRecommendation items={related} selectedHref={featuredHref} onSelect={setFeaturedHref} onNavigate={onNavigate} reduced={reduced}/>{currentEntity&&currentEntity.kind!=='guide'&&related.length===0&&<p data-ghost-no-related className="px-0.5 text-xs leading-snug text-muted-foreground">{t(currentEntity.kind==='shuttle'?'noRelatedRoute':'noRelatedLocal')}</p>}</div>}
  </>;
}
