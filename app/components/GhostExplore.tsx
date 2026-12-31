'use client';

import Image from 'next/image';
import GhostSearch from './GhostSearch';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowUpRight, Bus, Compass, Landmark, Waves } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { GUIDE_INTERESTS, ghostRecommendations, type GuideInterest } from '@/app/lib/ghost-recommendations';
import type { GhostGuidePageData } from '@/app/lib/ghost-guide';

export type ExploreView = 'help' | 'choose' | GuideInterest;
const interestIcons = { water: Waves, culture: Landmark, villages: Compass, shuttles: Bus };

export default function GhostExplore({ view, locale, page, reduced, onChoose, onNavigate }: {
  view: 'choose' | GuideInterest; locale: string; page: GhostGuidePageData | null;
  reduced: boolean | null; onChoose: (interest: GuideInterest) => void; onNavigate: () => void;
}) {
  const t = useTranslations('Chat.guide.explore');
  const items = view === 'choose' ? [] : ghostRecommendations(view, locale, page);
  return (
    <motion.div key={view} initial={reduced ? false : {opacity:0,y:4}} animate={{opacity:1,y:0}}
      transition={{duration:reduced?0:.18,ease:'easeOut'}} className="min-w-0">
      {view === 'choose' ? <>
        <h3 data-ghost-explore-heading tabIndex={-1} className="mb-1 text-base font-semibold text-foreground outline-none">{t('question')}</h3>
        <p className="mb-3 text-xs leading-relaxed text-muted-foreground">{t('chooseHint')}</p>
        <GhostSearch onNavigate={onNavigate}><div className="grid grid-cols-2 gap-2">
          {GUIDE_INTERESTS.map(interest=>{
            const Icon=interestIcons[interest];
            return <button type="button" key={interest} data-ghost-interest={interest} onClick={()=>onChoose(interest)} className="group flex min-h-[66px] flex-col items-start justify-center gap-1.5 rounded-xl border border-border bg-background/70 px-3 py-2 text-left text-sm font-medium text-foreground transition-colors hover:border-primary/50 hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary motion-reduce:transition-none">
              <Icon aria-hidden="true" className="h-4 w-4 text-primary" strokeWidth={1.8}/>{t(`interest.${interest}`)}
            </button>;
          })}
        </div></GhostSearch>
      </> : <>
        <h3 data-ghost-explore-heading tabIndex={-1} className="text-sm font-semibold text-foreground outline-none">{t(`interest.${view}`)}</h3>
        <p className="mb-2 mt-1 text-xs leading-relaxed text-muted-foreground">{t('suggestionHint')}</p>
        {items.length ? <div className="space-y-1.5">
          {items.map(item=><article key={item.href} className="overflow-hidden rounded-xl border border-border/80 bg-background/40">
            <Link href={item.href} onClick={onNavigate} data-ghost-recommendation className="group flex min-h-[68px] items-center gap-2 p-1.5 text-foreground transition-colors hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary motion-reduce:transition-none">
              {item.image ? <div className="relative h-[56px] w-[68px] shrink-0 overflow-hidden rounded-lg bg-muted">
                <Image src={item.image} alt={item.alt ?? ''} fill sizes="68px" className="object-cover motion-safe:transition-transform motion-safe:group-hover:scale-[1.04]" />
              </div> : <span className="grid h-[56px] w-[54px] shrink-0 place-items-center rounded-lg border border-primary/20 bg-primary/5 text-primary"><Bus aria-hidden="true" size={20}/></span>}
              <span className="min-w-0 flex-1"><span className="block text-[13px] font-semibold leading-tight text-foreground">{item.title}</span><span className="mt-1 line-clamp-2 text-[11px] leading-snug text-muted-foreground" style={{display:"-webkit-box",WebkitLineClamp:2,WebkitBoxOrient:"vertical",overflow:"hidden"}}>{item.description}</span></span>
              <ArrowUpRight aria-hidden="true" className="mr-1 h-4 w-4 shrink-0 text-primary" />
            </Link>
            {item.credit && <div className="px-2 pb-1.5 text-[10px] leading-tight text-muted-foreground"><a href={item.credit.source} target="_blank" rel="noopener noreferrer" className="underline">{item.credit.author}</a> · <a href={item.credit.licenseUrl} target="_blank" rel="noopener noreferrer" className="underline">{item.credit.license}</a></div>}
            {item.illustrative && <p className="px-2 pb-1.5 text-[10px] text-muted-foreground">{t('illustrative')}</p>}
          </article>)}
        </div> : <p className="rounded-lg border border-border bg-muted/20 p-3 text-sm text-muted-foreground">{t('empty')}</p>}
      </>}
    </motion.div>
  );
}
