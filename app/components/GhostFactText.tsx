'use client';
import { useTranslations } from 'next-intl';
import type { PublicGuideFact } from '@/app/lib/ghost-public-facts';

export default function GhostFactText({fact,className,conversational=false}:{fact:PublicGuideFact;className?:string;conversational?:boolean}) {
 const t=useTranslations(conversational?'Chat.guide.dialogue.fact':'Chat.guide.fact');
 return <span data-ghost-fact={fact.kind} className={className}>{t(fact.kind,'value' in fact?{value:fact.value}:{count:fact.count})}</span>;
}
