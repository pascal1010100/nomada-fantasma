import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowUpRight, CheckCircle2, MapPin, MessageCircle } from 'lucide-react';
import { CONTACT_INFO } from '@/app/lib/constants';
import { localizedMetadata } from '@/app/lib/seo';
import { findPartnerExperience, getPartnerCopy, partnerStatusLabel, partnerCategoryLabel, partnerInquiryMessage, PARTNER_PATH } from '@/app/lib/partner-experiences';

type Params = Promise<{ locale: string; experience: string }>;
// The shared locale layout reads the request locale through next-intl.
// Render these pages per request, like the existing town/tour detail pages.
export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Params }) {
  const { locale, experience: slug } = await params;
  const experience = findPartnerExperience(slug);
  if (!experience) return { robots: { index: false, follow: false } };
  const copy = getPartnerCopy(experience, locale);
  const metadata = localizedMetadata(locale, PARTNER_PATH + '/' + slug, copy.title + ' | Nómada Fantasma × GuateRaw Travel', copy.summary);
  return { ...metadata, openGraph: { ...metadata.openGraph, images: [experience.image] }, twitter: { ...metadata.twitter, images: [experience.image] } };
}

export default async function PartnerExperiencePage({ params }: { params: Params }) {
  const { locale, experience: slug } = await params;
  const experience = findPartnerExperience(slug);
  if (!experience) notFound();
  const es = locale === 'es';
  const copy = getPartnerCopy(experience, locale);
  const message = partnerInquiryMessage(experience, locale);
  const back = experience.category === 'transfer' ? '/' + locale + '/shuttles#guateraw-transfer' : '/' + locale + '/rutas-magicas#experiencias-aliadas';
  const primary = 'inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-[#97e5ec] px-5 py-3 text-center text-sm font-semibold text-[#08131f] hover:bg-[#b4eef0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary';
  const secondary = 'inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-border bg-background px-5 py-3 text-center text-sm font-semibold text-foreground hover:border-primary/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary';
  return (
    <div className="min-h-screen bg-background pb-16 text-foreground">
      <section aria-labelledby="partner-experience-title" className="relative isolate flex min-h-[420px] overflow-hidden bg-[#08131f] text-white sm:min-h-[580px]">
        <Image src={experience.image} alt="" fill priority sizes="100vw" className="object-cover" />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#08131f] via-[#08131f]/50 to-[#08131f]/35" />
        <div className="relative mx-auto flex w-full max-w-[1440px] flex-col px-5 sm:px-8 lg:px-12">
          <div className="nf-page-safe-loose">
            <Link href={back} className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/30 bg-black/40 px-4 text-sm font-medium text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
              <ArrowLeft aria-hidden="true" className="h-4 w-4" />{es ? 'Volver a explorar' : 'Back to explore'}
            </Link>
          </div>
          <div className="mt-auto max-w-4xl pb-10 pt-14 sm:pb-16">
            <div className="mb-4 flex flex-wrap items-center gap-2 text-xs font-medium">
              <span className="rounded-full border border-white/25 bg-black/35 px-3 py-2">GuateRaw Travel</span>
              <span className="rounded-full bg-[#97e5ec] px-3 py-2 text-[#08131f]">{partnerStatusLabel(experience.status, locale)}</span>
            </div>
            <p className="mb-3 inline-flex items-center gap-2 text-sm text-white/85"><MapPin aria-hidden="true" className="h-4 w-4 shrink-0 text-[#97e5ec]" />{copy.location}</p>
            <h1 id="partner-experience-title" className="max-w-4xl text-[clamp(2.25rem,6.5vw,5.5rem)] font-semibold leading-[1.04] tracking-[-0.055em]">{copy.title}</h1>
            <p className="mt-5 max-w-2xl text-pretty text-base leading-relaxed text-white/95 sm:text-xl">{copy.summary}</p>
            {experience.illustrative && <p className="mt-3 text-xs text-white/85">{es ? 'Imagen ilustrativa proporcionada por GuateRaw.' : 'Illustrative image from GuateRaw.'}</p>}
          </div>
        </div>
      </section>
      <div className="mx-auto grid max-w-[1440px] gap-5 px-4 py-8 sm:px-6 sm:py-12 lg:grid-cols-[1.5fr_1fr] lg:gap-8 lg:px-8">
        <div className="space-y-5">
          <section className="rounded-[24px] border border-border/80 bg-card p-5 sm:p-8">
            <p className="mb-2 text-xs font-semibold text-primary">{partnerCategoryLabel(experience.category, locale)}</p>
            <h2 className="text-2xl font-semibold tracking-tight">{experience.status === 'planned' ? (es ? 'Formato propuesto' : 'Proposed format') : (es ? 'Lo que encontrarás' : 'What to expect')}</h2>
            <ul className="mt-5 space-y-3">
              {copy.highlights.map(item => <li key={item} className="flex items-start gap-3 text-sm leading-relaxed text-foreground/85 sm:text-base"><CheckCircle2 aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-primary" />{item}</li>)}
            </ul>
          </section>
          <section className="rounded-[24px] border border-border/80 bg-card p-5 sm:p-8">
            <h2 className="text-xl font-semibold tracking-tight">{es ? 'Antes de planificar' : 'Before making plans'}</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground sm:text-base">{copy.check}</p>
          </section>
        </div>
        <aside className="h-fit rounded-[24px] border border-border/80 bg-card p-5 sm:p-8 lg:sticky lg:nf-sticky-below-nav" aria-labelledby="partner-next-step">
          <p className="text-xs font-semibold text-primary">{es ? 'Nuestro aliado' : 'Our partner'} · GuateRaw Travel</p>
          <h2 id="partner-next-step" className="mt-3 text-2xl font-semibold tracking-tight">{experience.status === 'inquiry' ? (es ? 'Consulta precio y disponibilidad' : 'Check price and availability') : experience.status === 'guide' ? (es ? 'Empieza tu recorrido' : 'Start your walk') : (es ? 'Todavía en desarrollo' : 'Still in development')}</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{experience.status === 'inquiry' ? (es ? 'Escríbenos para coordinar con GuateRaw Travel. La consulta no bloquea plazas ni implica un cobro.' : 'Contact us to coordinate with GuateRaw Travel. An inquiry does not hold a space or charge you.') : experience.status === 'guide' ? (es ? 'Esta guía se consulta en la plataforma de nuestro aliado.' : 'This guide is accessed through our partner’s platform.') : (es ? 'No se aceptan reservas ni pagos para esta experiencia.' : 'Bookings and payments are not being accepted for this experience.')}</p>
          <div className="mt-6 grid gap-3">
            {message && <>
              <a className={primary} href={CONTACT_INFO.whatsappLink + '?text=' + encodeURIComponent(message)} target="_blank" rel="noopener noreferrer"><MessageCircle aria-hidden="true" className="h-4 w-4 shrink-0" />{es ? 'Consultar por WhatsApp' : 'Ask on WhatsApp'}</a>
              <Link className={secondary} href={'/' + locale + '/contacto?experience=' + experience.slug}>{es ? 'Enviar consulta por correo' : 'Send an email inquiry'}</Link>
            </>}
            <a href={experience.sourceUrl} target="_blank" rel="noopener noreferrer" className={message ? secondary : primary}>{experience.status === 'guide' ? (es ? 'Abrir guía de GuateRaw' : 'Open GuateRaw guide') : (es ? 'Ver información de GuateRaw' : 'See GuateRaw information')}<ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0" /></a>
          </div>
        </aside>
      </div>
    </div>
  );
}
