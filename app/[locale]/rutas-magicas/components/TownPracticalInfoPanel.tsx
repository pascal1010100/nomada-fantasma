import Link from 'next/link';
import { ArrowRight, Bus, CloudSun, Wallet, Landmark, Map, CircleCheck, Route } from 'lucide-react';

interface TransportScheduleItem {
  route: string;
  times: string[] | string;
}

interface ServicesData {
  atms: string[];
  essentials: string[];
}

interface TownPracticalInfoPanelProps {
  townName: string;
  howToGetTitle: string;
  servicesTitle: string;
  atmsTitle: string;
  essentialsTitle: string;
  quickActionsTitle: string;
  mapActionLabel: string;
  shuttleActionLabel: string;
  locale: string;
  townSlug: string;
  transportSchedule: TransportScheduleItem[];
  services: ServicesData;
}

export default function TownPracticalInfoPanel({
  townName,
  howToGetTitle,
  servicesTitle,
  atmsTitle,
  essentialsTitle,
  quickActionsTitle,
  mapActionLabel,
  shuttleActionLabel,
  locale,
  townSlug,
  transportSchedule,
  services,
}: TownPracticalInfoPanelProps) {
  const actionLinks = [
    {
      href: `/${locale}/mapa?town=${townSlug}`,
      label: mapActionLabel,
      icon: Map,
    },
    {
      href: `/${locale}/shuttles`,
      label: shuttleActionLabel,
      icon: Bus,
    },
  ];

  return (
    <section aria-labelledby="nf-practical-title" className="space-y-10">
      <header className="max-w-3xl">
        <p className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-primary"><Map aria-hidden="true" className="h-4 w-4"/>{locale==='es'?'Antes de salir':'Before you go'}</p>
        <h2 id="nf-practical-title" className="text-[clamp(1.8rem,4vw,3rem)] font-semibold leading-tight tracking-[-0.045em]">{locale==='es'?`Tu viaje a ${townName}, en breve`:`Your trip to ${townName}, at a glance`}</h2>
        <p className="mt-3 max-w-[60ch] text-sm leading-7 text-muted-foreground">{locale==='es'?'Transporte, preparación y servicios esenciales en un solo lugar.':'Transport, preparation and essential services in one place.'}</p>
      </header>
      <div className="grid gap-8 lg:grid-cols-[1fr_0.7fr]">
        <section className="min-w-0 rounded-2xl border border-border/80 bg-card p-5 sm:p-7">
          <h3 className="flex items-center gap-3 text-xl font-semibold"><Bus aria-hidden="true" className="h-6 w-6 text-primary"/>{howToGetTitle}</h3>
          <p className="mt-3 text-xs leading-6 text-muted-foreground">{locale==='es'?'Conexiones orientativas. Confirma horarios, tarifas y disponibilidad antes de salir.':'Indicative connections. Confirm schedules, fares and availability before departure.'}</p>
          {transportSchedule.length===0 && <p className="mt-6 text-sm text-muted-foreground">{locale==='es'?'Consulta las opciones de transporte con nuestro equipo.':'Ask our team about transport options.'}</p>}
          <ol className="relative mt-7 space-y-0">
            {transportSchedule.map((schedule,index)=><li key={index} className="relative flex items-start gap-4 pb-6 last:pb-0">
              {index<transportSchedule.length-1&&<span aria-hidden="true" className="absolute bottom-0 left-[19px] top-9 w-px bg-primary/30"/>}
              <span aria-hidden="true" className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-primary/40 bg-card"><Route className="h-4 w-4 text-primary"/></span>
              <div className="min-w-0 flex-1 border-b border-border/60 pb-4 last:border-0"><h4 className="font-semibold leading-6 text-foreground">{schedule.route}</h4><ul className="mt-1 space-y-1 text-sm leading-relaxed text-muted-foreground">{(Array.isArray(schedule.times)?schedule.times:[schedule.times]).map((time,i)=><li key={i}>{time}</li>)}</ul></div>
            </li>)}
          </ol>
        </section>
        <div className="space-y-8">
          <section className="border-t border-primary/40 pt-5">
            <h3 className="flex items-center gap-3 text-lg font-semibold"><CloudSun aria-hidden="true" className="h-6 w-6 text-primary"/>{locale==='es'?'Clima y preparación':'Weather and preparation'}</h3>
            <p className="mt-3 text-sm leading-7 text-muted-foreground">{locale==='es'?'Consulta el pronóstico actualizado antes de viajar. Las condiciones del lago pueden cambiar durante el día.':'Check an updated forecast before traveling. Lake conditions can change throughout the day.'}</p>
          </section>
          <section className="rounded-2xl border border-primary/25 bg-primary/5 p-5 sm:p-6">
            <h3 className="mb-5 text-xs font-semibold uppercase tracking-[0.18em] text-primary">{quickActionsTitle}</h3>
            <div className="grid gap-3">{actionLinks.map(({href,label,icon:Icon})=><Link key={href} href={href} className="group flex min-h-12 items-center justify-between gap-3 rounded-xl border border-border/80 bg-background px-4 py-3 text-sm font-semibold text-foreground hover:border-primary/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"><span className="flex items-center gap-3"><Icon aria-hidden="true" className="h-5 w-5 text-primary"/>{label}</span><ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0 text-primary motion-safe:transition-transform motion-safe:group-hover:translate-x-1"/></Link>)}</div>
          </section>
        </div>
      </div>
      <section aria-labelledby="nf-town-services" className="border-t border-border/80 pt-7">
        <h3 id="nf-town-services" className="mb-6 flex items-center gap-3 text-xl font-semibold"><Landmark aria-hidden="true" className="h-6 w-6 text-primary"/>{servicesTitle}</h3>
        <div className="grid gap-7 md:grid-cols-[0.75fr_1.25fr]">
          <div className="rounded-2xl border border-border/80 bg-card p-5 sm:p-6"><h4 className="flex items-center gap-3 font-semibold"><Wallet aria-hidden="true" className="h-5 w-5 text-primary"/>{atmsTitle}</h4>
            {services.atms.length>0?<ul className="mt-4 divide-y divide-border/60">{services.atms.map((atm,index)=><li key={index} className="py-3 text-sm leading-6 text-muted-foreground">{atm}</li>)}</ul>:<p className="mt-4 text-sm leading-6 text-muted-foreground">{locale==='es'?'Sin información confirmada sobre cajeros.':'No confirmed ATM information.'}</p>}
          </div>
          <div><h4 className="mb-4 text-sm font-semibold uppercase tracking-[0.12em] text-primary">{essentialsTitle}</h4>
            {services.essentials.length===0&&<p className="text-sm text-muted-foreground">{locale==='es'?'Información de servicios pendiente de confirmar.':'Service information pending confirmation.'}</p>}
            <ul className="divide-y divide-border/60">{services.essentials.map((item,index)=><li key={index} className="flex items-start gap-3 py-3 text-sm leading-6"><CircleCheck aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 text-primary"/><span>{item}</span></li>)}</ul>
          </div>
        </div>
      </section>
    </section>
  );
}
