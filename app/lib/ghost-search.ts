import type { ShuttleRoute } from '@/types/shuttle';
import type { PublicGuideFact } from './ghost-public-facts';
import { getCanonicalTownSlug } from '@/app/[locale]/rutas-magicas/lib/townSlugs';

export type GhostSearchKind = 'shuttle' | 'town' | 'experience' | 'guide';
export type GhostInterest = 'sunrise' | 'horseback' | 'diving' | 'nature' | 'culture' | 'food' | 'wellness' | 'other' | 'shuttles' | 'villages' | 'experiences';
export type GhostFeaturedPhoto = {src:string;alt:string;author:string;source:string;license:string;licenseUrl:string};
export type GhostSearchEntry = {kind: GhostSearchKind; title: string; href: string; terms: string; image?:string|null; illustrative?:boolean; interests?:GhostInterest[]; townSlug?:string; origin?:string; destination?:string; featuredPhoto?:GhostFeaturedPhoto; fact?:PublicGuideFact; services?:ShuttleRoute[]};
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
export type GhostRecommendationRelation = 'sameInterest'|'sameTownActivity'|'departTown'|'arriveTown'|'arrivalGuide'|'arrivalActivity'|'onward';
export type GhostRelatedRecommendation = {entry:GhostSearchEntry;relation:GhostRecommendationRelation};
const stable=(a:GhostSearchEntry,b:GhostSearchEntry)=>ghostPath(a.href).localeCompare(ghostPath(b.href))||a.href.localeCompare(b.href)||a.title.localeCompare(b.title)||a.terms.localeCompare(b.terms);
function uniqueEntries(entries:readonly GhostSearchEntry[]){
 const seen=new Map<string,GhostSearchEntry>();
 for(const entry of [...entries].sort(stable)){const path=ghostPath(entry.href);if(!seen.has(path))seen.set(path,entry);}
 return [...seen.values()];
}
function localInterests(entry:GhostSearchEntry){return entryInterests(entry).filter(value=>value!=='experiences'&&value!=='other');}
function overlap(a:GhostSearchEntry,b:GhostSearchEntry){return localInterests(a).filter(value=>localInterests(b).includes(value)).length;}
/** Place equivalence is exact spelling or an established published town alias,
 * never fuzzy proximity or a fabricated connection. */
function samePlace(a:string|undefined,b:string|undefined,knownTowns:Set<string>){
 const from=normalize(a??''),to=normalize(b??'');
 if(!from||!to)return false;
 if(from===to)return true;
 const townA=townFromPlace(a),townB=townFromPlace(b);
 return townA===townB&&knownTowns.has(townA);
}
/** Deterministic, transparent relevance. A shuttle after a shuttle starts at
 * the actual arrival, not the original departure; no reverse or speculative
 * transfer. Exact local activities come first; sparse places stay sparse. */
export function relatedGhostRecommendations(entries:readonly GhostSearchEntry[],pathname:string):GhostRelatedRecommendation[] {
 const current=entries.find(entry=>ghostPath(entry.href)===ghostPath(pathname));
 if(!current)return [];
 const others=uniqueEntries(excludeCurrentGhostEntry(entries,pathname));
 const knownTowns=new Set(entries.flatMap(entry=>entry.townSlug?[getCanonicalTownSlug(entry.townSlug)]:[]));
 const isTown=(place:string|undefined,town:string)=>townFromPlace(place)===getCanonicalTownSlug(town);
 const local=(town:string)=>others.filter(entry=>entry.kind==='experience'&&entry.townSlug&&getCanonicalTownSlug(entry.townSlug)===getCanonicalTownSlug(town));
 const shuttle=others.filter(entry=>entry.kind==='shuttle');
 const result:GhostRelatedRecommendation[]=[];
 const add=(entry:GhostSearchEntry|undefined,relation:GhostRecommendationRelation)=>{
  if(entry&&!result.some(item=>ghostPath(item.entry.href)===ghostPath(entry.href)))result.push({entry,relation});
 };
 if(current.kind==='town'||current.kind==='experience'){
  if(!current.townSlug)return [];
  const town=current.townSlug;
  const activities=local(town).sort((a,b)=>overlap(current,b)-overlap(current,a)||stable(a,b));
  if(current.kind==='experience'){
   // Give same-interest alternatives priority, then an actual local activity.
   for(const entry of activities.slice(0,2))add(entry,overlap(current,entry)>0?'sameInterest':'sameTownActivity');
   // Without another local activity, a single exact transport option is an
   // honest useful lead. Multiple unspecified destinations belong in the chooser.
   if(!result.length){
    const exact=shuttle.filter(entry=>isTown(entry.origin,town)||isTown(entry.destination,town));
    if(exact.length===1)add(exact[0],isTown(exact[0].origin,town)?'departTown':'arriveTown');
   }
  }else{
   add(activities[0],'sameTownActivity');
   const departures=shuttle.filter(entry=>isTown(entry.origin,town));
   const arrivals=shuttle.filter(entry=>isTown(entry.destination,town));
   // An exact departure or arrival is visibly labelled, never a generic
   // transportation recommendation from another village.
   // A town with several outgoing options has no single most relevant
   // destination before the traveler gives intent; leave that to the guided chooser.
   if(departures.length===1)add(departures[0],'departTown');
   if(arrivals.length===1)add(arrivals[0],'arriveTown');
   if(result.length<2)add(activities[1],'sameTownActivity');
  }
  return result.slice(0,3);
 }
 if(current.kind==='shuttle'&&current.destination){
  const arrival=townFromPlace(current.destination);
  if(knownTowns.has(arrival)){
   add(others.find(entry=>entry.kind==='town'&&entry.townSlug&&getCanonicalTownSlug(entry.townSlug)===arrival),'arrivalGuide');
   add(local(arrival)[0],'arrivalActivity');
  }
  const onward=shuttle.filter(entry=>samePlace(entry.origin,current.destination,knownTowns)&&!samePlace(entry.destination,current.origin,knownTowns)&&!samePlace(entry.destination,current.destination,knownTowns));
  for(const entry of onward)add(entry,'onward');
  return result;
 }
 return [];
}
/** Category results follow the visitor's explicit intent, with local matches
 * first when the current public page establishes a town; stable otherwise. */
export function rankedGhostInterestEntries(entries:readonly GhostSearchEntry[],pathname:string,interest:GhostInterest):GhostSearchEntry[]{
 const current=entries.find(entry=>ghostPath(entry.href)===ghostPath(pathname));
 const town=current?.kind==='shuttle'?townFromPlace(current.destination):current?.townSlug?getCanonicalTownSlug(current.townSlug):'';
 const localRank=(entry:GhostSearchEntry)=>town&&entry.townSlug&&getCanonicalTownSlug(entry.townSlug)===town?1:0;
 return uniqueEntries(excludeCurrentGhostEntry(entries,pathname)).filter(entry=>entryInterests(entry).includes(interest)).sort((a,b)=>localRank(b)-localRank(a)||stable(a,b));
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
