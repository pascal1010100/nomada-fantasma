export type GhostSearchKind = 'shuttle' | 'town' | 'experience' | 'guide';
export type GhostSearchEntry = {kind: GhostSearchKind; title: string; href: string; terms: string};
export type GhostSearchIndex = {entries: GhostSearchEntry[]; shuttlesUnavailable: boolean};

const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const stopWords = new Set(['a','al','de','del','el','la','los','las','en','desde','hacia','para','the','to','from','of','in','a']);
export function searchGhostIndex(entries: readonly GhostSearchEntry[], query: string): GhostSearchEntry[] {
  const value=normalize(query);
  const words=value.split(' ').filter(word=>word && !stopWords.has(word));
  if (!words.length) return [];
  return entries.flatMap(entry=>{
    const title=normalize(entry.title), terms=normalize(entry.terms), full=title+' '+terms;
    if (!words.every(word=>full.includes(word))) return [];
    const score=(title===value?100:0)+(title.includes(value)?20:0)+words.reduce((sum,word)=>sum+(title.includes(word)?4:1),0);
    return [{entry,score}];
  }).sort((a,b)=>b.score-a.score||a.entry.title.localeCompare(b.entry.title)).map(item=>item.entry);
}
