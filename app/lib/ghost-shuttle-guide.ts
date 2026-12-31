import { localizeShuttlePlace } from '@/app/[locale]/shuttles/utils/routeSlugs';
import { getCanonicalTownSlug } from '@/app/[locale]/rutas-magicas/lib/townSlugs';
import { ghostPath, type GhostSearchEntry } from './ghost-search';

export type ShuttlePlaceChoice = { key: string; label: string };
/** The visitor's explicit public journey choice. Never store free-text queries,
 * personal data, payment information, or inferred availability here. */
export type GhostJourneyIntent =
 | { kind: 'exploring' }
 | { kind: 'shuttle'; origin: string | null; destination: string | null; href: string | null };
export function shuttleJourneyIntent(entries:readonly GhostSearchEntry[],origin:string|null,destination:string|null,locale:string):GhostJourneyIntent {
 const from=origin?shuttleOrigins(entries,locale).find(choice=>choice.key===origin):undefined;
 const to=origin&&destination?shuttleDestinations(entries,origin,locale).find(choice=>choice.key===destination):undefined;
 const matches=from&&to?matchingShuttles(entries,from.key,to.key):[];
 return {kind:'shuttle',origin:from?.label??null,destination:to?.label??null,href:matches.length===1?matches[0].href:null};
}
export const placeKey=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
const eligible=(entries:readonly GhostSearchEntry[])=>entries.filter(entry=>entry.kind==='shuttle'&&entry.origin&&entry.destination&&placeKey(entry.origin)&&placeKey(entry.destination));
function places(values:string[],locale:string): ShuttlePlaceChoice[] {
 const unique=new Map<string,ShuttlePlaceChoice>();
 for(const value of values){const key=placeKey(value);if(!unique.has(key))unique.set(key,{key,label:localizeShuttlePlace(value,locale)});}
 return [...unique.values()].sort((a,b)=>a.label.localeCompare(b.label,locale));
}
export function shuttleOrigins(entries:readonly GhostSearchEntry[],locale:string) {
 return places(eligible(entries).map(entry=>entry.origin!),locale);
}
export function shuttleDestinations(entries:readonly GhostSearchEntry[],origin:string,locale:string) {
 return places(eligible(entries).filter(entry=>placeKey(entry.origin!)===origin).map(entry=>entry.destination!),locale);
}
/** A choice is directional, not a substring search. A grouped public detail
 * (including its actual variants) is shown once; no invented return routes. */
export function matchingShuttles(entries:readonly GhostSearchEntry[],origin:string,destination:string) {
 const unique=new Map<string,GhostSearchEntry>();
 for(const entry of eligible(entries)){
  if(placeKey(entry.origin!)!==origin||placeKey(entry.destination!)!==destination)continue;
  const key=ghostPath(entry.href);if(!unique.has(key))unique.set(key,entry);
 }
 return [...unique.values()];
}


/** A town guide can recommend only departures whose actual origin is this town.
 * Never infer proximity, reverse an arrival, or create a new connection. */
export function townDepartureOrigins(entries:readonly GhostSearchEntry[],townSlug:string,locale:string) {
 const town=getCanonicalTownSlug(townSlug);
 return places(eligible(entries).filter(entry=>getCanonicalTownSlug(placeKey(entry.origin!.replace(/\s*\(atitl[aá]n\)\s*/i,'')))===town).map(entry=>entry.origin!),locale);
}
export function townLocalExperiences(entries:readonly GhostSearchEntry[],townSlug:string){
 const town=getCanonicalTownSlug(townSlug);
 return entries.filter(entry=>entry.kind==='experience'&&entry.townSlug&&getCanonicalTownSlug(entry.townSlug)===town);
}
