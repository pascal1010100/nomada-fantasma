export default function TravelLoading({detail=false}:{detail?:boolean}){
 return <div role="status" aria-busy="true" aria-label="Cargando / Loading" className="mx-auto max-w-[1440px] px-4 pb-12 pt-28 sm:px-8">
 <div aria-hidden="true" className="space-y-6 motion-safe:animate-pulse">
 <div className="h-4 w-28 rounded-full bg-muted"/>
 <div className="h-10 w-2/3 max-w-lg rounded-xl bg-muted"/>
 <div className="h-4 w-3/4 max-w-xl rounded-full bg-muted"/>
 {detail?<><div className="aspect-[16/9] max-h-[440px] rounded-[24px] bg-muted"/><div className="grid grid-cols-3 gap-2">{[0,1,2].map(i=><div key={i} className="h-12 rounded-xl bg-muted"/>)}</div><div className="h-32 rounded-[24px] bg-muted"/></>:<div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{[0,1,2].map(i=><div key={i} className="overflow-hidden rounded-[24px] border border-border/70 bg-card"><div className="aspect-[16/10] bg-muted"/><div className="space-y-4 p-5"><div className="h-6 w-3/4 rounded bg-muted"/><div className="h-4 w-full rounded bg-muted"/><div className="h-4 w-2/3 rounded bg-muted"/><div className="h-12 rounded-full bg-muted"/></div></div>)}</div>}
 </div></div>;
}
