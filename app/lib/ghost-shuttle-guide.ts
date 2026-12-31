import { localizeShuttlePlace } from '@/app/[locale]/shuttles/utils/routeSlugs';
import { ghostPath, type GhostSearchEntry } from './ghost-search';

export type ShuttlePlaceChoice = { key: string; label: string };
const placeKey=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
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
