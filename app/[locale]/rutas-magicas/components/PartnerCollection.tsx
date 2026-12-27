import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight, MapPin } from 'lucide-react';
import { getPartnerCopy, partnerCategoryLabel, partnerHref, partnerStatusLabel, type PartnerExperience } from '@/app/lib/partner-experiences';

export function PartnerCard({ experience, locale }: { experience: PartnerExperience; locale: string }) {
  const es = locale === 'es';
  const copy = getPartnerCopy(experience, locale);
  return (
    <article className="group relative flex min-w-0 flex-col overflow-hidden rounded-[24px] border border-border/80 bg-card transition-colors hover:border-primary/50 focus-within:ring-2 focus-within:ring-primary/40 motion-reduce:transition-none">
      <div className="relative aspect-[16/10] overflow-hidden bg-muted">
        <Image src={experience.image} alt="" fill sizes="(min-width: 1280px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-[1.04] motion-reduce:transform-none motion-reduce:transition-none" />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#08131f]/65 to-transparent" />
        <span className="absolute left-3 top-3 rounded-full border border-white/20 bg-[#08131f]/85 px-3 py-1.5 text-xs font-semibold text-white">{partnerStatusLabel(experience.status, locale)}</span>
        {experience.illustrative && <span className="absolute bottom-2 right-3 text-xs text-white">{es ? 'Imagen ilustrativa' : 'Illustrative image'}</span>}
      </div>
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <p className="text-xs font-medium text-primary">{partnerCategoryLabel(experience.category, locale)} · GuateRaw Travel</p>
        <h3 className="mt-2 text-xl font-semibold leading-tight tracking-[-0.035em] text-foreground sm:text-2xl">{copy.title}</h3>
        <p className="mt-2 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground"><MapPin aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />{copy.location}</p>
        <p className="mb-5 mt-4 text-sm leading-relaxed text-muted-foreground">{copy.summary}</p>
        <Link href={partnerHref(experience, locale)} aria-label={(es ? 'Ver detalles de ' : 'View details of ') + copy.title} className="mt-auto flex min-h-[44px] items-center justify-between gap-2 border-t border-border/70 pt-3 text-sm font-semibold text-foreground after:absolute after:inset-0 after:content-[''] focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
          {es ? 'Explorar experiencia' : 'Explore experience'}<ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />
        </Link>
      </div>
    </article>
  );
}

export default function PartnerCollection({ experiences, locale }: { experiences: readonly PartnerExperience[]; locale: string }) {
  if (!experiences.length) return null;
  const es = locale === 'es';
  return (
    <section className="nf-scroll-mt-nav space-y-8 border-t border-border/70 pt-8 sm:pt-12" id="experiencias-aliadas" aria-labelledby="partner-collection-title">
      <header className="grid gap-3 lg:grid-cols-[1.2fr_1fr] lg:items-end">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[.17em] text-primary">Nómada Fantasma × GuateRaw Travel</p>
          <h2 id="partner-collection-title" className="text-[clamp(1.8rem,3.5vw,3rem)] font-semibold leading-tight tracking-[-0.045em] text-foreground">{es ? 'Experiencias de nuestros aliados' : 'Experiences from our partners'}</h2>
        </div>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">{es ? 'Descubre otra forma de explorar Guatemala con GuateRaw Travel. Consulta disponibilidad con nuestro equipo antes de reservar.' : 'Explore Guatemala with GuateRaw Travel. Check availability with our team before booking.'}</p>
      </header>
      {(['inquiry', 'guide', 'planned'] as const).map(status => {
        const entries = experiences.filter(experience => experience.status === status);
        if (!entries.length) return null;
        const title = status === 'inquiry' ? (es ? 'Experiencias bajo consulta' : 'Experiences on request') : status === 'guide' ? (es ? 'Explora a tu ritmo' : 'Explore at your own pace') : (es ? 'Próximas experiencias' : 'Upcoming experiences');
        return (
          <div key={status} className="space-y-4">
            <h3 className="text-lg font-semibold tracking-tight text-foreground">{title}</h3>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 xl:gap-5">
              {entries.map(experience => <PartnerCard key={experience.slug} experience={experience} locale={locale} />)}
            </div>
          </div>
        );
      })}
    </section>
  );
}
