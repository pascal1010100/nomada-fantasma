export type GhostSearchKind = 'shuttle' | 'town' | 'experience' | 'guide';
export type GhostInterest = 'sunrise' | 'horseback' | 'diving' | 'nature' | 'culture' | 'food' | 'wellness' | 'other' | 'shuttles' | 'villages';
export type GhostSearchEntry = {kind: GhostSearchKind; title: string; href: string; terms: string; image?:string|null; illustrative?:boolean; interests?:GhostInterest[]};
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
 shuttles:'shuttle shuttles traslados transporte transfer bus',
 villages:'pueblo pueblos destino destinos village villages destination guide guias',
};
export const ghostInterestGroups = [
 {key:'adventure', interests:['sunrise','horseback','diving','nature']},
 {key:'activities', interests:['culture','food','wellness','other']},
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
 if(entry.interests?.length)return entry.interests;
 if(entry.kind==='shuttle')return ['shuttles'];
 if(entry.kind==='town'||entry.kind==='guide')return ['villages'];
 return inferExperienceInterests(entry.title+' '+entry.terms);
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
  return entries.flatMap(entry=>{
    const title=normalize(entry.title), terms=normalize(entry.terms+' '+entryInterests(entry).map(interest=>interestTerms[interest]).join(' ')), full=title+' '+terms;
    if (!words.every(word=>full.includes(word))) return [];
    const score=(title===value?100:0)+(title.includes(value)?20:0)+words.reduce((sum,word)=>sum+(title.includes(word)?4:1),0);
    return [{entry,score}];
  }).sort((a,b)=>b.score-a.score||a.entry.title.localeCompare(b.entry.title)).map(item=>item.entry);
}
