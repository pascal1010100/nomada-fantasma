'use client';

import { Bus, Compass, Footprints, Landmark, Mountain, Sparkles, Sunrise, Utensils, Waves, Heart, TentTree } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { availableGhostInterests, ghostInterestGroups, type GhostInterest, type GhostSearchEntry } from '@/app/lib/ghost-search';

const icons={sunrise:Sunrise,horseback:Footprints,diving:Waves,nature:Mountain,culture:Landmark,food:Utensils,wellness:Heart,other:Sparkles,experiences:Sparkles,shuttles:Bus,villages:Compass};
export default function GhostExplore({entries,onChoose,exclude=[]}:{exclude?:readonly GhostInterest[];entries:readonly GhostSearchEntry[];onChoose:(interest:GhostInterest)=>void}) {
 const t=useTranslations('Chat.guide.search');
 const available=availableGhostInterests(entries);
 if(!available.size)return null;
 return <div data-ghost-discovery className="space-y-2 border-t border-border/50 pt-2">
   {ghostInterestGroups.map(group=>{
     const interests=group.interests.filter(interest=>available.has(interest)&&!exclude.includes(interest));
     if(!interests.length)return null;
     return <section key={group.key} aria-label={t('group.'+group.key)}>
       <p className="mb-1 flex items-center gap-1 text-[11px] font-medium text-muted-foreground">{group.key==='adventure'&&<TentTree aria-hidden="true" className="h-3 w-3 text-primary"/>}{t('group.'+group.key)}</p>
       <div className="flex flex-wrap gap-1.5">{interests.map(interest=>{
         const Icon=icons[interest];
         return <button key={interest} type="button" data-ghost-interest={interest} onClick={()=>onChoose(interest)} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border/80 bg-background/60 px-2.5 text-xs font-semibold text-foreground hover:border-primary/45 hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary motion-safe:transition-colors"><Icon aria-hidden="true" className="h-4 w-4 text-primary" strokeWidth={1.8}/>{t('interest.'+interest)}</button>;
       })}</div>
     </section>;
   })}
 </div>;
}
