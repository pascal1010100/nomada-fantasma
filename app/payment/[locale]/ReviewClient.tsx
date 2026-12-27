'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { ArrowDown, ArrowRight, ArrowUpRight, Bus, CalendarDays, Clock3, MapPin, ShieldCheck, Users, LockKeyhole, AlertCircle, LoaderCircle } from 'lucide-react';

type Locale = 'en' | 'es';
type Booking = {
  origin: string; destination: string; date: string; time: string; passengers: number;
  pickup: string; pickupTime: string | null; connection: string | null; dropoff: string | null;
  type: string | null; provider: string; reference: string; expiresAt: number;
  quote: { base: number; fee: number; total: number };
};
type ReviewState = { status: 'loading' } | { status: 'unavailable' } | { status: 'ready'; booking: Booking };

function money(value: number, locale: Locale) {
  return new Intl.NumberFormat(locale === 'es' ? 'es-GT' : 'en-US', { style: 'currency', currency: 'GTQ', currencyDisplay: 'narrowSymbol' }).format(value);
}
function dateLabel(date: string, locale: Locale) {
  const value = new Date(date + 'T12:00:00-06:00');
  return Number.isNaN(value.valueOf()) ? date : new Intl.DateTimeFormat(locale === 'es' ? 'es-GT' : 'en-US', {
    dateStyle: 'full', timeZone: 'America/Guatemala',
  }).format(value);
}
function timeLabel(time: string, locale: Locale) {
  const match = /^(\d{2}):(\d{2})/.exec(time);
  if (!match) return time;
  const hours = Number(match[1]), minutes = match[2];
  if (locale === 'es') return match[1] + ':' + minutes;
  return (hours % 12 || 12) + ':' + minutes + (hours >= 12 ? ' PM' : ' AM');
}

async function requestReview(token: string, action: 'view' | 'checkout', signal?: AbortSignal) {
  const res = await fetch('/api/payment-review', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, action }), cache: 'no-store', referrerPolicy: 'no-referrer', signal,
  });
  if (!res.ok) throw new Error('review_unavailable');
  return res.json();
}

export default function ReviewClient({ initialLocale }: { initialLocale: Locale }) {
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const [state, setState] = useState<ReviewState>({ status: 'loading' });
  const [opening, setOpening] = useState(false);
  const es = locale === 'es';

  useEffect(() => {
    const controller = new AbortController();
    const token = window.location.hash.slice(1);
    // The capability stays in the fragment; it is never included in request URLs.
    const pending = token ? requestReview(token, 'view', controller.signal) : Promise.reject(new Error('missing'));
    pending.then(({ booking }) => {
      if (!controller.signal.aborted && booking) setState({ status: 'ready', booking });
    }).catch(() => {
      if (!controller.signal.aborted) setState({ status: 'unavailable' });
    });
    return () => controller.abort();
  }, []);

  async function continueToCheckout() {
    setOpening(true);
    try {
      // Re-check the live booking immediately before redirecting.
      const { checkoutUrl } = await requestReview(window.location.hash.slice(1), 'checkout');
      const url = new URL(checkoutUrl);
      if (url.origin !== 'https://app.recurrente.com' || url.username || url.password || !/^\/s\/(nomada-fantasma|guateraw-travel)\//.test(url.pathname)) {
        throw new Error('invalid_checkout');
      }
      window.location.assign(url.href);
    } catch {
      setState({ status: 'unavailable' });
      setOpening(false);
    }
  }

  const booking = state.status === 'ready' ? state.booking : null;
  return (
    <main lang={locale} className="min-h-screen bg-[#0b1422] text-slate-100">
      <div className="mx-auto max-w-6xl px-5 pb-10 pt-5 sm:px-8 sm:pt-8">
        <header className="flex items-center justify-between gap-4 pb-8">
          <a href={'/' + locale} rel="noreferrer" className="inline-flex min-w-0 items-center gap-3 font-semibold tracking-tight text-white no-underline">
            <Image src="/icon-192x192.png" alt="" width={40} height={40} className="shrink-0 rounded-full" />
            <span className="truncate text-lg sm:text-xl">Nómada Fantasma</span>
          </a>
          <div className="flex shrink-0 items-center rounded-full border border-white/15 bg-white/5 p-1" aria-label={es ? 'Idioma' : 'Language'}>
            {(['en', 'es'] as const).map(lang => (
              <button key={lang} type="button" onClick={() => setLocale(lang)} aria-pressed={locale === lang}
                className={'min-h-[40px] rounded-full px-3 text-xs font-semibold transition ' + (locale === lang ? 'bg-cyan-300 text-slate-950' : 'text-slate-300 hover:text-white')}>
                {lang.toUpperCase()}
              </button>
            ))}
          </div>
        </header>

        {!booking ? (
          <section className="mx-auto mt-10 max-w-lg rounded-3xl border border-white/10 bg-white/[0.045] p-8 text-center sm:mt-20">
            {state.status === 'loading' ? <LoaderCircle aria-hidden className="mx-auto h-9 w-9 animate-spin text-cyan-300" /> : <AlertCircle aria-hidden className="mx-auto h-9 w-9 text-amber-300" />}
            <h1 className="mt-5 text-2xl font-semibold tracking-tight" aria-live="polite">
              {state.status === 'loading' ? (es ? 'Revisando tu reserva' : 'Checking your booking') : (es ? 'Enlace no disponible' : 'Link unavailable')}
            </h1>
            <p className="mt-3 leading-relaxed text-slate-300">
              {state.status === 'loading' ? (es ? 'Un momento, estamos verificando los datos de forma segura.' : 'One moment, we’re securely checking the details.')
                : (es ? 'El enlace puede haber vencido, el pago ya se registró o la reserva cambió. Contacta con nuestro equipo antes de pagar.' : 'This link may have expired, the payment may already be recorded, or the booking may have changed. Please contact our team before paying.')}
            </p>
            {state.status !== 'loading' && <a href={'/' + locale + '/contacto'} rel="noreferrer" className="mt-6 inline-flex min-h-12 items-center gap-2 rounded-2xl bg-cyan-300 px-5 font-semibold text-slate-950">{es ? 'Contactar' : 'Contact us'} <ArrowRight className="h-4 w-4" /></a>}
          </section>
        ) : (
          <>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="mb-2 flex items-center gap-2 text-sm font-medium text-cyan-300"><ShieldCheck className="h-4 w-4" />{es ? 'Revisión privada de reserva' : 'Private booking review'}</p>
                <h1 className="text-3xl font-semibold leading-tight tracking-[-0.04em] sm:text-5xl">{es ? 'Tu viaje está listo para reservar.' : 'Your journey is ready to book.'}</h1>
              </div>
              <span className="rounded-full border border-amber-400/25 bg-amber-400/10 px-3 py-1.5 text-xs font-medium text-amber-200">{es ? 'Pendiente de pago' : 'Awaiting payment'}</span>
            </div>
            <div className="grid items-start gap-5 lg:grid-cols-[1.25fr_0.85fr] lg:gap-7">
              <section className="overflow-hidden rounded-3xl border border-white/10 bg-[#101d2d]">
                <div className="relative h-52 overflow-hidden sm:h-64">
                  <Image src="/images/rutas/atitlan.jpg" alt="" fill priority sizes="(min-width: 1024px) 650px, 100vw" className="object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#101d2d] via-[#101d2d]/30 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
                    <p className="mb-2 text-sm font-semibold text-cyan-200">{es ? 'Transporte' : 'Shuttle transfer'} · {booking.type === 'private' ? (es ? 'Privado' : 'Private') : (es ? 'Compartido' : 'Shared')}</p>
                    <p className="text-lg font-semibold text-white sm:text-2xl">{dateLabel(booking.date, locale)}</p>
                  </div>
                </div>
                <div className="space-y-5 p-5 sm:p-6">
                  <div className="flex items-start gap-4 rounded-2xl border border-white/10 bg-slate-950/35 p-4">
                    <div className="flex flex-col items-center gap-2 pt-1 text-cyan-300">
                      <span className="h-3 w-3 rounded-full border-2 border-cyan-300" /><span className="h-8 border-l border-dashed border-cyan-400/50" /><MapPin className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs text-slate-400">{es ? 'Origen' : 'From'}</p><p className="break-words text-xl font-semibold text-white">{booking.origin}</p>
                      <p className="mt-5 text-xs text-slate-400">{es ? 'Destino' : 'To'}</p><p className="break-words text-xl font-semibold text-white">{booking.destination}</p>
                    </div>
                    <Bus className="ml-auto h-6 w-6 shrink-0 text-cyan-300" />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl border border-white/10 p-4"><CalendarDays className="mb-2 h-5 w-5 text-cyan-300" /><p className="text-xs text-slate-400">{es ? 'Fecha de viaje' : 'Travel date'}</p><p className="mt-1 font-medium">{dateLabel(booking.date, locale)}</p></div>
                    <div className="rounded-2xl border border-white/10 p-4"><Users className="mb-2 h-5 w-5 text-cyan-300" /><p className="text-xs text-slate-400">{es ? 'Pasajeros' : 'Passengers'}</p><p className="mt-1 font-medium">{booking.passengers}</p></div>
                    <div className="rounded-2xl border border-white/10 p-4"><Clock3 className="mb-2 h-5 w-5 text-cyan-300" /><p className="text-xs text-slate-400">{booking.pickupTime ? (es ? 'Recogida confirmada' : 'Confirmed pickup time') : (es ? 'Horario solicitado' : 'Requested departure')}</p><p className="mt-1 font-medium">{timeLabel(booking.pickupTime ?? booking.time, locale)}</p></div>
                    <div className="rounded-2xl border border-white/10 p-4"><MapPin className="mb-2 h-5 w-5 text-cyan-300" /><p className="text-xs text-slate-400">{es ? 'Punto de recogida' : 'Pickup location'}</p><p className="mt-1 break-words font-medium">{booking.pickup}</p></div>
                  </div>
                  {(booking.connection || booking.dropoff) && <div className="space-y-3 rounded-2xl border border-cyan-400/20 bg-cyan-400/5 p-4">
                    {booking.connection && <div><p className="text-xs text-cyan-200">{es ? 'Conexión' : 'Onward transfer'}</p><p className="mt-1 break-words font-medium">{booking.connection}</p></div>}
                    {booking.dropoff && <div><p className="text-xs text-cyan-200">{es ? 'Destino final' : 'Final drop-off'}</p><p className="mt-1 break-words font-medium">{booking.dropoff}</p></div>}
                  </div>}
                  <p className="flex items-center gap-2 text-xs text-slate-400"><ArrowDown className="h-4 w-4" />{es ? 'Revisa estos datos antes de continuar al pago.' : 'Please review these details before continuing to payment.'}</p>
                </div>
              </section>

              <aside className="space-y-4 lg:sticky lg:top-6">
                <section className="rounded-3xl border border-cyan-400/25 bg-[#101d2d] p-5 shadow-2xl shadow-black/25 sm:p-7">
                  <div className="flex items-center justify-between gap-3">
                    <div><p className="text-sm text-slate-300">{es ? 'Total a pagar' : 'Total to pay'}</p><p className="mt-1 text-4xl font-semibold tracking-tight text-white">{money(booking.quote.total, locale)} <span className="text-sm font-medium text-slate-400">GTQ</span></p></div>
                    <LockKeyhole className="h-7 w-7 text-cyan-300" />
                  </div>
                  <dl className="mt-6 space-y-4 text-sm">
                    <div className="flex justify-between gap-3"><dt className="text-slate-300">{es ? 'Servicio' : 'Service'}</dt><dd className="font-medium">{money(booking.quote.base, locale)}</dd></div>
                    <div className="flex justify-between gap-3"><dt className="text-slate-300">{es ? 'Recargo con tarjeta (12%)' : 'Card payment fee (12%)'}</dt><dd className="font-medium">{money(booking.quote.fee, locale)}</dd></div>
                    <div className="flex justify-between gap-3 border-t border-white/10 pt-4"><dt className="font-semibold">{es ? 'Total' : 'Total'}</dt><dd className="font-semibold text-cyan-200">{money(booking.quote.total, locale)} GTQ</dd></div>
                  </dl>
                  <button onClick={continueToCheckout} disabled={opening} className="mt-7 flex min-h-[54px] w-full items-center justify-center gap-3 rounded-2xl bg-cyan-300 px-4 text-center font-bold text-slate-950 transition hover:bg-cyan-200 disabled:cursor-wait disabled:opacity-70">
                    {opening ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <LockKeyhole className="h-5 w-5" />}
                    {opening ? (es ? 'Verificando…' : 'Checking…') : (es ? 'Continuar al pago seguro' : 'Continue to secure payment')}
                    {!opening && <ArrowUpRight className="h-4 w-4" />}
                  </button>
                  <p className="mt-3 text-center text-xs leading-relaxed text-slate-400">{es ? 'Pagarás en Recurrente. Comercio: ' : 'You’ll pay on Recurrente. Merchant: '}{booking.provider}.</p>
                  <p className="mt-2 text-center text-xs text-slate-400">{es ? 'No almacenamos los datos de tu tarjeta.' : 'We do not store your card details.'}</p>
                </section>
                <section className="rounded-2xl border border-white/10 bg-white/[0.035] p-5">
                  <p className="flex items-center gap-2 font-semibold text-cyan-200"><ShieldCheck className="h-5 w-5" />{es ? '¿Qué sigue?' : 'What happens next?'}</p>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">{es ? 'Verificaremos tu pago y te enviaremos la confirmación final y los detalles del viaje. El pago por sí solo no marca la reserva como confirmada en nuestro sistema.' : 'We’ll verify your payment and send the final confirmation and journey details. Payment alone does not mark the booking as confirmed in our system.'}</p>
                  <p className="mt-4 text-xs text-slate-400">{es ? 'Referencia' : 'Reference'}: <span className="font-mono text-slate-200">NF-{booking.reference}</span></p>
                  <p className="mt-1 text-xs text-slate-400">{es ? 'Enlace válido hasta' : 'Link valid until'}: {new Intl.DateTimeFormat(locale === 'es' ? 'es-GT' : 'en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Guatemala' }).format(booking.expiresAt)} (GT)</p>
                  <a href={'/' + locale + '/contacto'} rel="noreferrer" className="mt-4 inline-flex min-h-10 items-center gap-2 text-sm font-medium text-cyan-200 underline underline-offset-4">{es ? 'Necesito ayuda' : 'Need help?'} <ArrowRight className="h-4 w-4" /></a>
                </section>
              </aside>
            </div>
          </>
        )}
        <footer className="mt-10 border-t border-white/10 pt-5 text-center text-xs text-slate-400">Nómada Fantasma · Guatemala</footer>
      </div>
    </main>
  );
}
