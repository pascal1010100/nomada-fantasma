import Link from 'next/link';
import { ArrowRight, Bus, Clock, Coffee, Landmark, Map } from 'lucide-react';

interface TransportScheduleItem {
  route: string;
  times: string[] | string;
}

interface ServicesData {
  atms: string[];
  essentials: string[];
}

interface TownPracticalInfoPanelProps {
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
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.55fr)]">
        <section className="rounded-[24px] border border-border/80 bg-card p-5 sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-4">
            <h3 className="flex items-center text-xl font-bold text-foreground">
              <Bus className="mr-2 h-5 w-5 text-primary" />
              {howToGetTitle}
            </h3>
          </div>

          <p className="mb-4 text-xs leading-relaxed text-muted-foreground">{locale === "es" ? "Conexiones orientativas. Confirma horarios, tarifas y disponibilidad antes de salir. En lancha, usa chaleco salvavidas y confirma tu regreso." : "Indicative connections. Confirm schedules, fares and availability before departure. On boats, wear a life jacket and confirm your return trip."}</p>
          {transportSchedule.length === 0 && <p className="text-sm text-muted-foreground">{locale === "es" ? "Consulta las opciones de transporte con nuestro equipo." : "Ask our team about transport options."}</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            {transportSchedule.map((schedule, index) => (
              <article
                key={`${schedule.route}-${index}`}
                className="rounded-xl border border-border/70 bg-background/40 p-4 "
              >
                <div className="mb-2 flex items-start justify-between gap-3">
                  <h4 className="text-sm font-semibold text-foreground">{schedule.route}</h4>
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                </div>
                <div className="space-y-1 text-sm leading-6 text-muted-foreground">
                  {Array.isArray(schedule.times)
                    ? schedule.times.map((time, timeIndex) => <p key={timeIndex}>{time}</p>)
                    : <p>{schedule.times}</p>}
                </div>
              </article>
            ))}
          </div>
        </section>

        <div className="grid gap-6">
          <section className="rounded-[24px] border border-border/80 bg-card p-5">
            <h3 className="mb-2 text-lg font-semibold text-foreground">{locale === 'es' ? 'Clima y preparación' : 'Weather and preparation'}</h3>
            <p className="text-sm leading-relaxed text-muted-foreground">{locale === 'es' ? 'Consulta el pronóstico actualizado antes de viajar. Las condiciones del lago pueden cambiar durante el día.' : 'Check an updated forecast before traveling. Lake conditions can change throughout the day.'}</p>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              {locale === 'es' ? 'Asistencia turística las 24 horas: ' : '24-hour tourist assistance: '}
              <a href="https://inguat.gob.gt/es/" target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline underline-offset-2">ASISTUR 1500 (INGUAT)</a>.
            </p>
          </section>

          <section className="rounded-2xl border border-cyan-400/20 bg-cyan-50/70 p-5 shadow-sm dark:bg-cyan-950/20">
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-[0.18em] text-cyan-700 dark:text-cyan-200">
              {quickActionsTitle}
            </h3>
            <div className="grid gap-3">
              {actionLinks.map(({ href, label, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  className="group flex min-h-[48px] items-center justify-between rounded-xl border border-cyan-500/20 bg-white/75 px-4 py-3 text-sm font-semibold text-gray-900 transition hover:border-cyan-400/50 hover:bg-white dark:bg-gray-900/50 dark:text-white dark:hover:bg-gray-900/70"
                >
                  <span className="flex items-center gap-2">
                    <Icon className="h-4 w-4 text-primary" />
                    {label}
                  </span>
                  <ArrowRight className="h-4 w-4 text-primary motion-safe:transition-transform motion-safe:group-hover:translate-x-1" />
                </Link>
              ))}
            </div>
          </section>
        </div>
      </div>

      <section className="rounded-[24px] border border-border/80 bg-card p-5 sm:p-6">
        <h3 className="mb-5 flex items-center text-xl font-bold text-foreground">
          <Landmark className="mr-2 h-5 w-5 text-primary" />
          {servicesTitle}
        </h3>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-[0.7fr_1.3fr]">
          <div className="rounded-xl border border-border/70 bg-background/40 p-4 ">
            <h4 className="mb-3 flex items-center text-sm font-semibold text-foreground">
              <Landmark className="mr-2 h-4 w-4 text-primary" />
              {atmsTitle}
            </h4>
            {services.atms.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {services.atms.map((atm, index) => (
                  <span
                    key={`${atm}-${index}`}
                    className="rounded-full border border-green-500/25 bg-green-500/10 px-3 py-1 text-sm font-medium text-green-700 dark:text-green-200"
                  >
                    {atm}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-500 dark:text-gray-400 italic">{locale === 'es' ? 'Sin información confirmada sobre cajeros.' : 'No confirmed ATM information.'}</p>
            )}
            {townSlug === 'santa-cruz' && (
              <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                {locale === 'es' ? 'Referencia en el ' : 'Listed in the '}
                <a href="https://www.bancopromerica.com.gt/media/772820/agencias-bp-y-agentes-bancarios-2024-mayo-web.pdf#page=156" target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline underline-offset-2">{locale === 'es' ? 'directorio bancario de 2024' : '2024 bank directory'}</a>
                {locale === 'es' ? '. Funcionamiento y efectivo disponible sin confirmar; retira efectivo antes de llegar.' : '. Current operation and cash availability are unconfirmed; bring cash before arriving.'}
              </p>
            )}
          </div>

          <div className="rounded-xl border border-border/70 bg-background/40 p-4 ">
            <h4 className="mb-3 flex items-center text-sm font-semibold text-foreground">
              <Coffee className="mr-2 h-4 w-4 text-primary" />
              {essentialsTitle}
            </h4>
            {services.essentials.length === 0 && <p className="text-sm text-muted-foreground">{locale === "es" ? "Información de servicios pendiente de confirmar." : "Service information pending confirmation."}</p>}
            <ul className="grid gap-2 sm:grid-cols-2">
              {services.essentials.map((item, index) => (
                <li key={`${item}-${index}`} className="flex items-start text-sm leading-6 text-muted-foreground">
                  <span className="mr-2 mt-2 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-orange-500" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
