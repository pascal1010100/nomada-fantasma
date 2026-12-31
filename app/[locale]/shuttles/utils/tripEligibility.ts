import catalogRules from '@/data/shuttles/catalog-rules.json';
import type { ShuttleRoute } from '@/types/shuttle';
import { minimumShuttlePassengers } from './bookingPresentation';

const rules:Readonly<Record<string,{days:string;minimumPassengers:number}>>=catalogRules;
export const publishedOperatingDays=(id:string)=>Object.hasOwn(rules,id)?rules[id].days:null;
export function isPublishedOperatingDate(id:string,date:string) {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return false;
  const parsed=new Date(date+'T12:00:00Z');
  if(!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==date)return false;
  const day=parsed.getUTCDay(),days=publishedOperatingDays(id);
  return days==='thu-sun'?day===4||day===0:days==='weekdays'?day!==0&&day!==6:true;
}
// Travel-date cutoffs use the destination's calendar, not UTC or the visitor's location.
export function minimumShuttleDate(now=new Date()){
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Guatemala',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
  const get=(type:string)=>Number(parts.find(part=>part.type===type)?.value);
  return new Date(Date.UTC(get('year'),get('month')-1,get('day')+1)).toISOString().slice(0,10);
}
export type ShuttleTripSelection={date:string;time:string;passengers:number};
export function validShuttleTripSelection(route:ShuttleRoute,trip:ShuttleTripSelection,minDate=minimumShuttleDate()){
  return trip.date>=minDate&&isPublishedOperatingDate(route.id,trip.date)&&route.schedule.includes(trip.time)&&/\b\d{1,2}:\d{2}\b/.test(trip.time)&&Number.isInteger(trip.passengers)&&trip.passengers>=minimumShuttlePassengers(route.id)&&trip.passengers<=8;
}
