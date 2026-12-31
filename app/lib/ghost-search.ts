import type { PublicGuideFact } from './ghost-public-facts';
import { getCanonicalTownSlug } from '@/app/[locale]/rutas-magicas/lib/townSlugs';

export type GhostSearchKind = 'shuttle' | 'town' | 'experience' | 'guide';
export type GhostInterest = 'sunrise' | 'horseback' | 'diving' | 'nature' | 'culture' | 'food' | 'wellness' | 'other' | 'shuttles' | 'villages' | 'experiences';
export type GhostFeaturedPhoto = {src:string;alt:string;author:string;source:string;license:string;licenseUrl:string};
export type GhostSearchEntry = {kind: GhostSearchKind; title: string; href: string; terms: string; image?:string|null; illustrative?:boolean; interests?:GhostInterest[]; townSlug?:string; origin?:string; destination?:string; featuredPhoto?:GhostFeaturedPhoto; fact?:PublicGuideFact};
export type GhostSearchIndex = {entries: GhostSearchEntry[]; shuttlesUnavailable: boolean};

const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const stopWords = new Set(['a','al','de','del','el','la','los','las','en','desde','hacia','para','the','to','from','of','in','a']);
const interestTerms: Record<GhostInterest,string> = {
 sunrise:'amanecer sunrise indian nose rostro maya senderismo hiking madrugada',
 horseback:'cabalgata cabalgatas caballo caballos horseback riding horse ride',
 diving:'buceo bucear diving scuba dive inmersiones',
 nature:'naturaleza nature aventura adventure hiking senderismo caminata',
 culture:'cultura culture historia history arte art',
 food:'gastronomia comida food culinary cafe coffee',
 wellness:'bienestar wellness yoga meditacion meditation',
 other:'experiencia experience tours tour',
 experiences:'experiencia experiencias tour tours experience experiences',
 shuttles:'shuttle shuttles traslados transporte transfer bus',
 villages:'pueblo pueblos destino destinos village villages destination guide guias',
};
export const ghostInterestGroups = [
 {key:'adventure', interests:['sunrise','horseback','diving','nature']},
 {key:'activities', interests:['experiences','culture','food','wellness','other']},
 {key:'journeys', interests:['shuttles','villages']},
] as const;
export function inferExperienceInterests(value:string): GhostInterest[] {
 const text=normalize(value);
 // Prefer actual activity names to broad category labels like "adventure".
 if(/\b(amanecer|sunrise|indian nose|rostro maya)\b/.test(text))return ['sunrise'];
 if(/\b(cabalgata|cabalgatas|horseback|horse riding|caballo|caballos)\b/.test(text))return ['horseback'];
 if(/\b(buceo|bucear|diving|scuba|dive)\b/.test(text))return ['diving'];
 if(/\b(gastronomia|comida|food|culinary|cafe|coffee)\b/.test(text))return ['food'];
 if(/\b(yoga|meditacion|meditation|bienestar|wellness)\b/.test(text))return ['wellness'];
 if(/\b(cultura|culture|cultural|historia|history|arte|art)\b/.test(text))return ['culture'];
 if(/\b(hiking|senderismo|naturaleza|nature|aventura|adventure|caminata)\b/.test(text))return ['nature'];
 return ['other'];
}
export function entryInterests(entry:GhostSearchEntry): GhostInterest[] {
 if(entry.kind==='shuttle')return ['shuttles'];
 if(entry.kind==='town'||entry.kind==='guide')return ['villages'];
 const interests=entry.interests?.length?entry.interests:inferExperienceInterests(entry.title+' '+entry.terms);
 return [...new Set<GhostInterest>(['experiences',...interests])];
}
export function ghostPath(value:string) {
 return value.split(/[?#]/,1)[0].replace(/\/$/,'')||'/';
}
export function excludeCurrentGhostEntry(entries:readonly GhostSearchEntry[],pathname:string) {
 return entries.filter(entry=>ghostPath(entry.href)!==ghostPath(pathname));
}
const townFromPlace=(value:string|undefined)=>getCanonicalTownSlug(normalize((value??'').replace(/\s*\(atitl[aá]n\)\s*/i,'')).replace(/ /g,'-'));
/** Other published experiences or transport connections only. Exact known
 * town identity, never proximity guesses, prices, availability or redirects. */
export function relatedGhostEntries(entries:readonly GhostSearchEntry[],pathname:string):GhostSearchEntry[] {
 const current=entries.find(entry=>ghostPath(entry.href)===ghostPath(pathname));
 if(!current)return [];
 const others=excludeCurrentGhostEntry(entries,pathname);
 if(current.kind==='town'||current.kind==='experience') {
   const town=current.townSlug;
   if(!town)return [];
   const localExperiences=others.filter(entry=>entry.kind==='experience'&&entry.townSlug===town);
   const interests:GhostInterest[]=current.kind==='experience'?entryInterests(current).filter(value=>value!=='experiences'):[];
   const experience=localExperiences.find(entry=>entryInterests(entry).some(value=>interests.includes(value)))??localExperiences[0];
   const shuttle=others.find(entry=>entry.kind==='shuttle'&&townFromPlace(entry.origin)===town)
      ?? others.find(entry=>entry.kind==='shuttle'&&townFromPlace(entry.destination)===town);
   return [experience,shuttle].filter((entry):entry is GhostSearchEntry=>Boolean(entry));
 }
 if(current.kind==='shuttle') {
   const from=normalize(current.origin??''),to=normalize(current.destination??'');
   const sameOrigin=others.find(e=>e.kind==='shuttle'&&from&&normalize(e.origin??'')===from);
   const shared=sameOrigin??others.find(e=>e.kind==='shuttle'&&[normalize(e.origin??''),normalize(e.destination??'')].some(point=>point&&[from,to].includes(point)));
   return shared?[shared]:[];
 }
 return [];
}
export function ghostResultGroup(entry:GhostSearchEntry):'shuttles'|'experiences'|'guides' {
 return entry.kind==='shuttle'?'shuttles':entry.kind==='experience'?'experiences':'guides';
}
export function availableGhostInterests(entries:readonly GhostSearchEntry[]) {
 return new Set(entries.flatMap(entryInterests));
}
export function safeGhostSearchPhoto(value?:string|null) {
 return value&&/^\/images\/[\w./-]+$/.test(value)&&!value.includes('..')&&!value.endsWith('placeholder.svg')?value:null;
}
export function searchGhostIndex(entries: readonly GhostSearchEntry[], query: string): GhostSearchEntry[] {
  const value=normalize(query);
  const words=value.split(' ').filter(word=>word && !stopWords.has(word));
  if (!words.length) return [];
  // Explicit service intent must not send a traveler to a generic town
  // merely because its guide mentions tours or transportation.
  const wantsShuttle=/\b(shuttles?|traslados?|transfers?|transporte)\b/.test(value);
  const wantsExperience=/\b(tours?|experiencias?|experiences?|cabalgatas?|caballos?|horseback|horse riding|buceo|bucear|scuba|diving|amanecer|sunrise|indian nose|rostro maya)\b/.test(value);
  const kind=wantsShuttle&&!wantsExperience?'shuttle':wantsExperience&&!wantsShuttle?'experience':null;
  return entries.flatMap(entry=>{
    if(kind&&entry.kind!==kind)return [];
    const title=normalize(entry.title), terms=normalize(entry.terms+' '+entryInterests(entry).map(interest=>interestTerms[interest]).join(' ')), full=title+' '+terms;
    if (!words.every(word=>full.includes(word))) return [];
    const score=(title===value?100:0)+(title.includes(value)?20:0)+words.reduce((sum,word)=>sum+(title.includes(word)?4:1),0);
    return [{entry,score}];
  }).sort((a,b)=>b.score-a.score||a.entry.title.localeCompare(b.entry.title)).map(item=>item.entry);
}
