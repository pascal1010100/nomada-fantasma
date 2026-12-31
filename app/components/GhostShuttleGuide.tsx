'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Bus, MapPin } from 'lucide-react';
import { motion } from 'framer-motion';
import { useLocale,useTranslations } from 'next-intl';
import type { GhostSearchEntry } from '@/app/lib/ghost-search';
import { matchingShuttles,shuttleDestinations,shuttleOrigins,shuttleJourneyIntent,type GhostJourneyIntent } from '@/app/lib/ghost-shuttle-guide';

const PAGE_SIZE=6;
export default function GhostShuttleGuide({entries,unavailable,onCancel,onStep,onIntentChange,reduced,renderResult}:{entries:readonly GhostSearchEntry[];unavailable:boolean;onCancel:()=>void;onStep:()=>void;onIntentChange:(intent:GhostJourneyIntent)=>void;reduced:boolean|null;renderResult:(entry:GhostSearchEntry)=>ReactNode}){
 const t=useTranslations('Chat.guide.shuttleGuide'),locale=useLocale();
 const [origin,setOrigin]=useState<string|null>(null),[destination,setDestination]=useState<string|null>(null);
 const [limit,setLimit]=useState(PAGE_SIZE);
 const heading=useRef<HTMLHeadingElement>(null);
 const step=destination?3:origin?2:1;
 const origins=shuttleOrigins(entries,locale),destinations=origin?shuttleDestinations(entries,origin,locale):[];
 const originLabel=origins.find(choice=>choice.key===origin)?.label,destinationLabel=destinations.find(choice=>choice.key===destination)?.label;
 const choices=step===1?origins:destinations;
 const results=origin&&destination?matchingShuttles(entries,origin,destination):[];
 useEffect(()=>{heading.current?.focus({preventScroll:true});},[step]);
 function goBack(){
  setLimit(PAGE_SIZE);onStep();
  if(destination){setDestination(null);onIntentChange(shuttleJourneyIntent(entries,origin,null,locale));}
  else if(origin){setOrigin(null);onIntentChange(shuttleJourneyIntent(entries,null,null,locale));}
  else onCancel();
 }
 function choose(key:string){
  setLimit(PAGE_SIZE);onStep();
  if(step===1){setOrigin(key);onIntentChange(shuttleJourneyIntent(entries,key,null,locale));}
  else {setDestination(key);onIntentChange(shuttleJourneyIntent(entries,origin,key,locale));}
 }
 return <div data-ghost-shuttle-guide className="space-y-2 pb-1">
   <div className="flex items-center justify-between gap-2">
     <button type="button" data-ghost-shuttle-back onClick={goBack} className="inline-flex min-h-11 items-center gap-1 rounded-lg px-1 text-xs font-medium text-muted-foreground hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><ArrowLeft className="h-4 w-4" aria-hidden/>{t(step===1?'backIdeas':'back')}</button>
     <span className="text-[11px] font-medium text-primary">{t('step',{step})}</span>
     {step>1?<button type="button" data-ghost-shuttle-cancel onClick={onCancel} className="min-h-11 rounded-lg px-1 text-xs text-muted-foreground hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">{t('cancel')}</button>:<span/>}
   </div>
   <div aria-hidden="true" className="flex gap-1">{[1,2,3].map(i=><span key={i} className={'h-1 flex-1 rounded-full '+(i<=step?'bg-primary':'bg-muted')}/>)}</div>
   <motion.div key={step} initial={reduced?false:{opacity:0,y:3}} animate={{opacity:1,y:0}} transition={{duration:reduced?0:.16,ease:'easeOut'}} className="space-y-2">
     <h3 ref={heading} tabIndex={-1} data-ghost-shuttle-question className="text-sm font-semibold leading-snug text-foreground outline-none">{t(step===1?'from':step===2?'to':'resultTitle')}</h3>
     {originLabel&&<p className="flex items-start gap-1 text-xs leading-snug text-muted-foreground"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden/>{originLabel}{destinationLabel&&<> → {destinationLabel}</>}</p>}
     {unavailable?<p role="status" className="text-xs leading-relaxed text-muted-foreground">{t('unavailable')}</p>:step!==3?<>
       {choices.length?<div data-ghost-shuttle-choices className="grid grid-cols-2 gap-1.5">{choices.slice(0,limit).map(choice=><button key={choice.key} type="button" data-ghost-shuttle-place={choice.key} onClick={()=>choose(choice.key)} className="flex min-h-11 items-center justify-between gap-1.5 rounded-xl border border-border/80 bg-background/60 px-2 py-1.5 text-left text-xs font-medium leading-tight text-foreground hover:border-primary/50 hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><span className="min-w-0">{choice.label}</span><ArrowRight className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden/></button>)}</div>:<p role="status" className="text-xs text-muted-foreground">{t('none')}</p>}
       {choices.length>limit&&<button type="button" data-ghost-shuttle-more onClick={()=>setLimit(value=>value+PAGE_SIZE)} className="min-h-11 w-full rounded-lg border border-border text-xs font-medium text-primary hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">{t('more',{count:choices.length-limit})}</button>}
     </>:results.length?<div className="space-y-2"><p role="status" className="flex gap-1.5 text-xs leading-snug text-muted-foreground"><Bus className="h-4 w-4 shrink-0 text-primary" aria-hidden/>{t('resultHint')}</p>{results.map(renderResult)}</div>:<p role="status" className="text-xs text-muted-foreground">{t('none')}</p>}
   </motion.div>
 </div>;
}
