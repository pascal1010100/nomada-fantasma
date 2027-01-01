'use client';

import { useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowUpRight, Bus, ChevronRight, Compass, MapPin, Sparkles } from 'lucide-react';
import { useTranslations } from 'next-intl';
import GhostFactText from './GhostFactText';
import { recordGhostResultSelected } from '@/app/lib/public-analytics';
import type { GhostRelatedRecommendation } from '@/app/lib/ghost-search';

const icons={shuttle:Bus,town:MapPin,experience:Sparkles,guide:Compass};

/** A user-controlled focus: one verified item, no auto-advance, no duplicate
 * current card and no false booking or destination claim. */
export default function GhostFeaturedRecommendation({items,selectedHref,onSelect,onNavigate,reduced}:{
 items:readonly GhostRelatedRecommendation[]; selectedHref:string|null; onSelect:(href:string)=>void; onNavigate:()=>void; reduced:boolean|null;
}) {
 const t=useTranslations('Chat.guide.search');
 const recordedResults=useRef(new Set<string>());
 const position=Math.max(0,items.findIndex(item=>item.entry.href===selectedHref));
 const recommendation=items[position];
 if(!recommendation)return null;
 const {entry:item,relation}=recommendation;
 const photo=item.featuredPhoto, image=photo?.src??item.image;
 const Icon=icons[item.kind];
 const reserveCredit=items.some(({entry})=>entry.featuredPhoto||entry.illustrative);
 return <section data-ghost-related-section aria-label={t('featured')} className="space-y-1.5">
   <div className="flex min-h-9 items-center justify-between gap-2">
     <motion.p key={selectedHref??"initial"} data-ghost-feature-reaction data-ghost-relation={relation} initial={reduced?false:{opacity:0,y:2}} animate={{opacity:1,y:0}} transition={{duration:reduced?0:.16,ease:"easeOut"}} className="text-[11px] font-semibold text-primary">{t("relation."+relation)}</motion.p>
     {items.length>1&&<motion.button whileTap={reduced?undefined:{scale:.97}} type="button" data-ghost-feature-next onClick={()=>onSelect(items[(position+1)%items.length].entry.href)} aria-label={t('nextSuggestion')} className="inline-flex min-h-11 items-center gap-1 rounded-lg px-1.5 text-xs font-medium text-foreground hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary motion-safe:transition-colors">
       <span className="text-[10px] tabular-nums text-muted-foreground">{position+1}/{items.length}</span>{t('nextSuggestion')}<ChevronRight aria-hidden="true" className="h-4 w-4 text-primary"/>
     </motion.button>}
   </div>
   <div className="overflow-hidden rounded-2xl border border-primary/20 bg-background/50">
     <motion.div key={item.href} initial={reduced?false:{opacity:0,y:3}} animate={{opacity:1,y:0}} transition={{duration:reduced?0:.17,ease:'easeOut'}} data-ghost-featured-card>
       <Link href={item.href} data-ghost-related={item.kind} onClick={()=>{
         if ((item.kind==='shuttle'||item.kind==='experience')&&!recordedResults.current.has(item.href)) {
           recordedResults.current.add(item.href); recordGhostResultSelected(item.kind,'recommendation');
         }
         onNavigate();
       }} className="group block text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-[-2px]">
         <div className="relative h-[88px] overflow-hidden bg-muted">
           {image?<Image src={image} alt={photo?.alt??''} fill sizes="(max-width: 640px) 320px, 340px" className="object-cover motion-safe:transition-transform motion-safe:group-hover:scale-[1.035]"/>:<div className="grid h-full place-items-center bg-[radial-gradient(ellipse_at_center,hsl(var(--primary)/0.16),transparent_70%)]"><Icon aria-hidden="true" className="h-9 w-9 text-primary/80" strokeWidth={1.5}/></div>}
           <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-[#0a1727]/90 px-2 py-1 text-[10px] font-semibold text-white"><Icon aria-hidden="true" className="h-3.5 w-3.5 text-[#80eefd]"/>{t('kind.'+item.kind)}</span>
         </div>
         <div className="flex min-h-[58px] items-center gap-2 px-3 py-2">
           <div className="min-w-0 flex-1"><p className="line-clamp-2 text-sm font-semibold leading-tight">{item.title}</p>{item.fact&&<GhostFactText fact={item.fact} className="mt-0.5 block text-[11px] leading-snug text-muted-foreground"/>}<p className="mt-0.5 text-[11px] font-medium text-primary">{t(item.kind==='shuttle'?'viewRoute':item.kind==='town'||item.kind==='guide'?'viewGuide':'viewExperience')}</p></div><ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0 text-primary"/>
         </div>
       </Link>
       {reserveCredit&&<div className="min-h-5 px-3 pb-1.5 text-[10px] leading-tight text-muted-foreground">
         {item.illustrative&&<p>{t('illustrative')}</p>}
         {photo&&<p className="flex flex-wrap items-center gap-1"><a href={photo.source} target="_blank" rel="noopener noreferrer" className="underline focus-visible:outline focus-visible:outline-primary">{photo.author}</a><span>·</span><a href={photo.licenseUrl} target="_blank" rel="noopener noreferrer" className="underline focus-visible:outline focus-visible:outline-primary">{photo.license}</a></p>}
       </div>}
     </motion.div>
   </div>
   <span role="status" className="sr-only">{t('suggestionPosition',{position:position+1,total:items.length,title:item.title})}</span>
 </section>;
}
