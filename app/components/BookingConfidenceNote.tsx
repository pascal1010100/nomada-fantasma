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
      ? 'No pagas al enviar. Confirmamos disponibilidad antes de enviarte el enlace de pago.'
      : 'No payment is due when you request. We confirm availability before sending a payment link.')
    : null;
  const confirmation = es
    ? 'Recibirás la confirmación oficial por correo después de verificar el pago y tu cupo.'
    : 'You will receive your official confirmation by email after payment and your spot are verified.';
  const contactLink = 'inline-flex min-h-11 items-center px-1 font-medium text-primary underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

  return (
    <div data-booking-confidence={service} className="rounded-xl border border-border/70 bg-muted/25 px-3 pt-3 text-center text-xs leading-relaxed text-muted-foreground sm:text-sm">
      <p>{nextStep ? <>{nextStep}{' '}</> : null}{confirmation}</p>
      {terms ? <p className="mt-1">{terms}</p> : null}
      <div className="flex flex-wrap items-center justify-center gap-x-2">
        <span>{es ? '¿Dudas? Habla con nosotros:' : 'Questions? Talk to us:'}</span>
        <a href={CONTACT_INFO.whatsappLink} target="_blank" rel="noopener noreferrer" className={contactLink}>WhatsApp</a>
        <a href={`mailto:${CONTACT_INFO.email}`} className={contactLink}>{es ? 'Correo' : 'Email'}</a>
      </div>
    </div>
  );
}
