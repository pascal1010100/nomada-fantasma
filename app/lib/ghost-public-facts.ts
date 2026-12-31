import type { ShuttleRoute } from '@/types/shuttle';
import { getPickupPresentation, minimumShuttlePassengers, pickupForRequest } from '@/app/[locale]/shuttles/utils/bookingPresentation';
import { localizeShuttleSchedule } from '@/app/[locale]/shuttles/utils/routeCopy';

export type PublicGuideFact =
  | {kind:'schedule'|'pickup'|'requirement'|'bring'|'meeting'|'duration'|'included'|'connection'|'activity';value:string}
  | {kind:'departures'|'minimum';count:number};

function text(value:unknown,max=132):string|null {
 if(typeof value!=='string')return null;
 const clean=value.replace(/\s+/g,' ').trim();
 return clean&&clean.length<=max?clean:null;
}
function texts(input:unknown):string[] {
 return Array.isArray(input)?input.flatMap(value=>{const safe=text(value);return safe?[safe]:[]}):[];
}
const pending=(value:string)=>/por confirmar|to be confirmed|a confirmar|pendiente|pending|tbc/i.test(value);

/** The exact catalog facts already rendered in the shuttle page, with no
 * inferred pickup, timing, price or availability. */
export function routeGuideFacts(routes:readonly ShuttleRoute[],locale:string):PublicGuideFact[] {
 if(!routes.length)return [];
 const facts:PublicGuideFact[]=[];
 const schedules=routes.flatMap(route=>route.schedule.map(schedule=>text(localizeShuttleSchedule(schedule,locale),110)).filter((value):value is string=>Boolean(value)));
 const count=routes.reduce((sum,route)=>sum+route.schedule.filter(value=>value.trim()).length,0);
 if(count===1&&schedules.length===1)facts.push({kind:'schedule',value:schedules[0]});
 else if(count>0)facts.push({kind:'departures',count});
 const mins=routes.map(route=>minimumShuttlePassengers(route.id));
 if(mins[0]>1&&mins.every(min=>min===mins[0]))facts.push({kind:'minimum',count:mins[0]});
 else {
   const pickups=routes.map(route=>getPickupPresentation(route));
   if(pickups[0].kind==='fixed'){
     const location=pickups[0].location;
     if(pickups.every(pickup=>pickup.kind==='fixed'&&pickup.location===location)){
       const value=text(pickupForRequest(pickups[0],'',locale));
       if(value)facts.push({kind:'pickup',value});
     }
   }
 }
 return facts.slice(0,2);
}

export type TourFactInput={included?:unknown;whatToBring?:unknown;meeting?:unknown;duration?:unknown};
/** Use the same localized copy that the visitor already sees. A qualification
 * requirement is not confused with an instructor's certification. */
export function tourGuideFacts(input:TourFactInput):PublicGuideFact[] {
 const included=texts(input.included);
 const requirement=included.find(value=>/\brequiere\b|\brequired\b|\bmust (?:have|be|hold)\b|certificaci[oó]n (?:necesaria|obligatoria)|\bs[eé] requiere\b/i.test(value));
 const bring=texts(input.whatToBring).find(value=>!pending(value));
 const meeting=text(input.meeting);
 const duration=text(input.duration);
 if(requirement)return [{kind:'requirement',value:requirement}];
 if(bring)return [{kind:'bring',value:bring}];
 if(meeting&&!pending(meeting))return [{kind:'meeting',value:meeting}];
 if(duration&&!pending(duration))return [{kind:'duration',value:duration}];
 const first=included.find(value=>!pending(value));
 return first?[{kind:'included',value:first}]:[];
}

export function townGuideFacts(connections:unknown,activities:unknown):PublicGuideFact[] {
 if(Array.isArray(connections))for(const connection of connections){
   if(!connection||typeof connection!=='object')continue;
   const route=text(connection.route,75);
   if(!route)continue;
   const advice=Array.isArray(connection.times)?texts(connection.times)[0]:text(connection.times);
   const combined=advice?text(route+' · '+advice,160):null;
   return [{kind:'connection',value:combined??route}];
 }
 const idea=texts(activities)[0];
 return idea?[{kind:'activity',value:idea}]:[];
}

export function cardGuideFact(facts:readonly PublicGuideFact[]) {
 return facts.find(fact=>!("value" in fact)||fact.value.length<=86);
}

export function factValues(fact:PublicGuideFact) {
 return 'value' in fact?{value:fact.value}:{count:fact.count};
}
