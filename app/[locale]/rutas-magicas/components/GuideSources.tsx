import { commonSources } from '../lib/atitlanEditorial';

export function GuideSources({locale,sources=[]}:{locale:string;sources?:[string,string][]}) {
  const es = locale === 'es';
  return <details className="rounded-2xl border border-border/70 bg-card px-4 py-2">
    <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-foreground">{es ? 'Fuentes y vigencia de la información' : 'Sources and information status'}</summary>
    <p className="pb-3 text-sm leading-6 text-muted-foreground">{es ? 'Referencias revisadas en enero de 2027. No son datos en tiempo real: confirma acceso, horarios y servicios localmente.' : 'References reviewed in January 2027. Not live data: verify access, schedules and services locally.'}</p>
    <ul className="space-y-1 pb-2">{[...sources,...commonSources].map(([label,href])=><li key={href}><a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center break-words text-sm text-primary underline underline-offset-4">{label}</a></li>)}</ul>
  </details>;
}
