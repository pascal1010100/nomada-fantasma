import { CONTACT_INFO } from '@/app/lib/constants';

type BookingConfidenceNoteProps = {
  locale: string;
  service: 'shuttle' | 'tour';
  terms?: string;
};

export default function BookingConfidenceNote({ locale, service, terms }: BookingConfidenceNoteProps) {
  const es = locale.startsWith('es');
  const nextStep = service === 'shuttle'
    ? (es
      ? 'Sin pago ahora. Confirmamos disponibilidad antes de enviarte el enlace de pago.'
      : 'No payment now. We confirm availability before sending a payment link.')
    : null;
  const confirmation = es
    ? 'Confirmación oficial por correo tras verificar el pago y asegurar tu cupo.'
    : 'Official confirmation by email after we verify payment and secure your spot.';
  const contactLink = 'inline-flex min-h-11 items-center px-1 font-medium text-primary underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

  return (
    <div data-booking-confidence={service} className="rounded-xl border border-border/70 bg-muted/20 px-3 pt-2 text-left text-[13px] leading-snug text-foreground/90">
      <p>{nextStep ? <>{nextStep}{' '}</> : null}{confirmation}</p>
      {terms ? <p className="mt-1 text-xs text-muted-foreground">{terms}</p> : null}
      <div className="mt-1 flex min-w-0 items-center justify-between gap-2 border-t border-border/60 text-xs">
        <span className="font-medium text-muted-foreground">{es ? '¿Dudas?' : 'Questions?'}</span>
        <div className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap">
          <a href={CONTACT_INFO.whatsappLink} target="_blank" rel="noopener noreferrer" className={contactLink}>WhatsApp</a>
          <a href={`mailto:${CONTACT_INFO.email}`} className={contactLink}>{es ? 'Correo' : 'Email'}</a>
        </div>
      </div>
    </div>
  );
}
