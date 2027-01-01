'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowRight, Bus, MapPin } from 'lucide-react';
import { motion } from 'framer-motion';
import { useLocale,useTranslations } from 'next-intl';
import type { GhostSearchEntry } from '@/app/lib/ghost-search';
import { recordGhostResultSelected } from '@/app/lib/public-analytics';
import { matchingShuttles,shuttleDestinations,shuttleOrigins,shuttleJourneyIntent,placeKey,type GhostJourneyIntent } from '@/app/lib/ghost-shuttle-guide';
import type { ShuttleRoute } from '@/types/shuttle';
import { minimumShuttlePassengers, getPickupPresentation, pickupForRequest, shuttlePriceSummary } from '@/app/[locale]/shuttles/utils/bookingPresentation';
import { localizeShuttleDescription,localizeShuttleSchedule } from '@/app/[locale]/shuttles/utils/routeCopy';
import { minimumShuttleDate,publishedOperatingDays,isPublishedOperatingDate,validShuttleTripSelection,type ShuttleTripSelection } from '@/app/[locale]/shuttles/utils/tripEligibility';

export type GhostBookingSelection={route:ShuttleRoute;trip:ShuttleTripSelection};
const PAGE_SIZE=6;
const fieldClass='min-h-11 min-w-0 w-full rounded-lg border border-border bg-background px-2 text-sm text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary';
const buttonClass='min-h-11 w-full rounded-lg border border-border px-2 text-xs font-medium text-primary hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary';

export default function GhostShuttleGuide({entries,unavailable,onCancel,onStep,onIntentChange,onBook,reduced,initialEntry,initialOriginKeys,tripFooterHost}:{entries:readonly GhostSearchEntry[];unavailable:boolean;onCancel:()=>void;onStep:()=>void;onIntentChange:(intent:GhostJourneyIntent)=>void;onBook:(selection:GhostBookingSelection)=>void;reduced:boolean|null;initialEntry?:GhostSearchEntry;initialOriginKeys?:readonly string[];tripFooterHost:HTMLDivElement|null}){
 const t=useTranslations('Chat.guide.shuttleGuide'),locale=useLocale(),fieldId=useId();
 const [origin,setOrigin]=useState<string|null>(()=>initialEntry?.origin?placeKey(initialEntry.origin):initialOriginKeys?.length===1?initialOriginKeys[0]:null);
 const [destination,setDestination]=useState<string|null>(()=>initialEntry?.destination?placeKey(initialEntry.destination):null);
 const [serviceId,setServiceId]=useState<string|null>(()=>initialEntry?.services?.length===1?initialEntry.services[0].id:null);
 const [date,setDate]=useState('');
 const [passengers,setPassengers]=useState(()=>minimumShuttlePassengers(initialEntry?.services?.length===1?initialEntry.services[0].id:''));
 const [time,setTime]=useState(()=>initialEntry?.services?.length===1&&initialEntry.services[0].schedule.length===1?initialEntry.services[0].schedule[0]:'');
 const [limit,setLimit]=useState(PAGE_SIZE);
 const [scopedOrigins,setScopedOrigins]=useState(initialOriginKeys);
 const [inheritedOrigin,setInheritedOrigin]=useState(Boolean(initialEntry?.origin||initialOriginKeys?.length===1));
 const heading=useRef<HTMLHeadingElement>(null);
 const recordedServices=useRef(new Set<string>());
 const origins=shuttleOrigins(entries,locale),destinations=origin?shuttleDestinations(entries,origin,locale):[];
 const originLabel=origins.find(choice=>choice.key===origin)?.label,destinationLabel=destinations.find(choice=>choice.key===destination)?.label;
 const results=origin&&destination?matchingShuttles(entries,origin,destination):[];
 // Re-resolve the actual published service on each render; if removed, no CTA.
 const services=results.flatMap(entry=>entry.services??[]).filter(route=>route.schedule.some(value=>/\b\d{1,2}:\d{2}\b/.test(value)));
 const service=services.find(route=>route.id===serviceId);
 const step=service?4:destination?3:origin?2:1;
 const choices=step===1?(scopedOrigins?origins.filter(choice=>scopedOrigins.includes(choice.key)):origins):destinations;
 const minDate=minimumShuttleDate();
 const trip={date,time,passengers};
 const valid=!!service&&validShuttleTripSelection(service,trip,minDate);
 useEffect(()=>{heading.current?.focus({preventScroll:true});},[step]);
 const resetTrip=()=>{setServiceId(null);setDate('');setTime('');setPassengers(1);};
 function selectService(route:ShuttleRoute){
  // Includes an explicit destination choice with one valid service; not an
  // initial service inferred from the already-open route page.
  if(!recordedServices.current.has(route.id)){
   recordedServices.current.add(route.id);recordGhostResultSelected('shuttle','guided');
  }
  setServiceId(route.id);setDate('');setTime(route.schedule.length===1?route.schedule[0]:'');setPassengers(minimumShuttlePassengers(route.id));onStep();
 }
 function changeOrigin(){
  setLimit(PAGE_SIZE);resetTrip();setScopedOrigins(undefined);setInheritedOrigin(false);setOrigin(null);setDestination(null);onIntentChange(shuttleJourneyIntent(entries,null,null,locale));onStep();
 }
 function goBack(){
  setLimit(PAGE_SIZE);onStep();
  if(service){resetTrip();}
  else if(destination){resetTrip();setDestination(null);onIntentChange(shuttleJourneyIntent(entries,origin,null,locale));}
  else if(origin){changeOrigin();}
  else onCancel();
 }
 function choose(key:string){
  setLimit(PAGE_SIZE);onStep();resetTrip();
  if(step===1){setInheritedOrigin(false);setOrigin(key);onIntentChange(shuttleJourneyIntent(entries,key,null,locale));}
  else {
   setDestination(key);onIntentChange(shuttleJourneyIntent(entries,origin,key,locale));
   const available=origin?matchingShuttles(entries,origin,key).flatMap(entry=>entry.services??[]):[];
   if(available.length===1&&available[0].schedule.some(v=>/\b\d{1,2}:\d{2}\b/.test(v)))selectService(available[0]);
  }
 }
 const name=(route:ShuttleRoute)=>{const prefix=localizeShuttleDescription(route.description,locale)?.split(' · ')[0];return route.description?.includes(' · ')?prefix:(route.type==='private'?t('privateService'):t('sharedService'));};
 return <div data-ghost-shuttle-guide className="space-y-2 pb-1">
   <div className="flex items-center justify-between gap-2">
     <button type="button" data-ghost-shuttle-back onClick={goBack} className="inline-flex min-h-11 items-center gap-1 rounded-lg px-1 text-xs font-medium text-muted-foreground hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><ArrowLeft className="h-4 w-4" aria-hidden/>{t(step===1?'backIdeas':'back')}</button>
     <span className="text-[11px] font-medium text-primary">{t('step',{step})}</span>
     {step>1?<button type="button" data-ghost-shuttle-cancel onClick={onCancel} className="min-h-11 rounded-lg px-1 text-xs text-muted-foreground hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">{t('cancel')}</button>:<span/>}
   </div>
   <div aria-hidden="true" className="flex gap-1">{[1,2,3,4].map(i=><span key={i} className={'h-1 flex-1 rounded-full '+(i<=step?'bg-primary':'bg-muted')}/>)}</div>
   <motion.div key={step} initial={reduced?false:{opacity:0,y:3}} animate={{opacity:1,y:0}} transition={{duration:reduced?0:.16,ease:'easeOut'}} className="space-y-2">
     <h3 ref={heading} tabIndex={-1} data-ghost-shuttle-question className="text-sm font-semibold leading-snug text-foreground outline-none">{t(step===1?'from':step===2?'to':step===3?'chooseService':'tripTitle')}</h3>
     {step===1&&<p data-ghost-origin-unselected className="text-xs leading-snug text-muted-foreground">{t('noOriginSelected')}</p>}
     {originLabel&&<div className="flex items-start gap-1.5 rounded-lg border border-border/70 bg-background/50 px-2 py-1.5"><MapPin className="mt-1 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden/><div className="min-w-0 flex-1"><p data-ghost-origin-context={inheritedOrigin?'inherited':'chosen'} className="text-[10px] font-medium text-muted-foreground">{t(inheritedOrigin?'originFromPage':'originChosen')}</p><p className="break-words text-xs font-semibold leading-snug text-foreground">{originLabel}{destinationLabel&&<> → {destinationLabel}</>}</p></div><button type="button" data-ghost-change-origin onClick={changeOrigin} className="min-h-11 shrink-0 rounded-lg px-1.5 text-xs font-medium text-primary underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">{t('changeOrigin')}</button></div>}
     {unavailable?<p role="status" className="text-xs leading-relaxed text-muted-foreground">{t('unavailable')}</p>:step<3?<>
       {choices.length?<div data-ghost-shuttle-choices className="grid grid-cols-2 gap-1.5">{choices.slice(0,limit).map(choice=><button key={choice.key} type="button" data-ghost-shuttle-place={choice.key} onClick={()=>choose(choice.key)} className="flex min-h-11 items-center justify-between gap-1.5 rounded-xl border border-border/80 bg-background/60 px-2 py-1.5 text-left text-xs font-medium leading-tight text-foreground hover:border-primary/50 hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><span className="min-w-0">{choice.label}</span><ArrowRight className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden/></button>)}</div>:<p role="status" className="text-xs text-muted-foreground">{t('none')}</p>}
       {choices.length>limit&&<button type="button" data-ghost-shuttle-more onClick={()=>setLimit(value=>value+PAGE_SIZE)} className={buttonClass}>{t('more',{count:choices.length-limit})}</button>}
     </>:step===3 ? services.length?<div className="space-y-2"><p className="text-xs text-muted-foreground">{t('serviceHint')}</p>{services.map(route=><button key={route.id} type="button" data-ghost-service={route.id} onClick={()=>selectService(route)} className="flex min-h-11 w-full items-center gap-2 rounded-xl border border-border bg-background/60 p-2 text-left hover:border-primary/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><Bus aria-hidden className="h-4 w-4 shrink-0 text-primary"/><span className="min-w-0 flex-1"><span className="block text-xs font-semibold text-foreground">{name(route)}{shuttlePriceSummary(route,1)&&<span className="ml-2 text-primary">Q{route.price}</span>}</span><span className="block text-[11px] leading-snug text-muted-foreground">{localizeShuttleSchedule(route.schedule[0],locale)}{route.schedule.length>1?' · '+t('departureCount',{count:route.schedule.length}):''}</span></span><ArrowRight aria-hidden className="h-4 w-4 shrink-0 text-primary"/></button>)}</div>:<p role="status" className="text-xs text-muted-foreground">{t('none')}</p>:service&&<>
       <p className="rounded-lg border border-border/70 bg-background/60 px-2 py-1.5 text-xs font-semibold text-foreground">{name(service)}{shuttlePriceSummary(service,passengers)&&<span className="ml-2 text-primary">Q{service.price} / {t('perPerson')}</span>}</p>
       <label htmlFor={fieldId+'-date'} className="block text-xs font-medium">{t('date')}</label>
       <input id={fieldId+'-date'} data-ghost-trip-date type="date" min={minDate} value={date} onChange={event=>setDate(event.target.value)} className={fieldClass}/>
       {publishedOperatingDays(service.id)==='thu-sun'&&<p className="text-xs text-muted-foreground">{t('thuSun')}</p>}
       {publishedOperatingDays(service.id)==='weekdays'&&<p className="text-xs text-muted-foreground">{t('weekdays')}</p>}
       {date&&(date<minDate||!isPublishedOperatingDate(service.id,date))&&<p role="alert" className="text-xs font-medium text-destructive">{t('invalidDate')}</p>}
       <label htmlFor={fieldId+'-time'} className="block text-xs font-medium">{t('departure')}</label>
       {service.schedule.length===1?<p data-ghost-trip-time className="rounded-lg border border-border bg-background px-2 py-2 text-xs">{localizeShuttleSchedule(service.schedule[0],locale)}</p>:<select id={fieldId+'-time'} data-ghost-trip-time className={fieldClass} value={time} onChange={e=>setTime(e.target.value)}><option value="">{t('selectDeparture')}</option>{service.schedule.filter(v=>/\b\d{1,2}:\d{2}\b/.test(v)).map(v=><option key={v} value={v}>{localizeShuttleSchedule(v,locale)}</option>)}</select>}
       <label htmlFor={fieldId+'-passengers'} className="block text-xs font-medium">{t('passengers')}</label>
       <select data-ghost-trip-passengers id={fieldId+'-passengers'} className={fieldClass} value={passengers} onChange={e=>setPassengers(Number(e.target.value))}>{Array.from({length:8},(_,i)=>i+1).filter(i=>i>=minimumShuttlePassengers(service.id)).map(i=><option key={i} value={i}>{i}</option>)}</select>
       <p className="text-xs leading-snug text-muted-foreground">{pickupForRequest(getPickupPresentation(service),'',locale)||t('pickupAddress')}</p>
       {service.description&&<p className="text-xs leading-snug text-muted-foreground">{localizeShuttleDescription(service.description,locale)}</p>}
       <p className="text-xs leading-snug text-muted-foreground">{t('availabilityNotice')}</p>
       {tripFooterHost&&createPortal(<button type="button" data-ghost-trip-request disabled={!valid} onClick={()=>{if(valid)onBook({route:service,trip});}} className="flex min-h-11 min-w-0 w-full items-center justify-center gap-1.5 rounded-lg bg-primary px-2 py-1 text-center text-xs font-bold leading-tight text-primary-foreground disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><span className="min-w-0">{t('request')}</span><ArrowRight aria-hidden className="h-4 w-4 shrink-0"/></button>,tripFooterHost)}
     </>}
   </motion.div>
 </div>;
}
