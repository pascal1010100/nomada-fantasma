import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import BookingConfidenceNote from './BookingConfidenceNote';
import { CONTACT_INFO } from '@/app/lib/constants';

afterEach(cleanup);

describe('booking confidence guidance', () => {
  it.each(['es', 'en'] as const)('explains the shuttle sequence and offers direct human contact in %s', locale => {
    const { container } = render(<BookingConfidenceNote locale={locale} service="shuttle" />);
    const note = container.querySelector('[data-booking-confidence="shuttle"]');
    expect(note?.textContent).toMatch(locale === 'es' ? /Sin pago ahora.*Confirmamos disponibilidad.*enlace de pago.*Confirmación oficial por correo tras verificar el pago y asegurar tu cupo/ : /No payment now.*confirm availability.*payment link.*Official confirmation by email after we verify payment and secure your spot/);
    expect(screen.getByRole('link', { name: 'WhatsApp' }).getAttribute('href')).toBe(CONTACT_INFO.whatsappLink);
    expect(screen.getByRole('link', { name: locale === 'es' ? 'Correo' : 'Email' }).getAttribute('href')).toBe(`mailto:${CONTACT_INFO.email}`);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it.each(['es', 'en'] as const)('preserves tour conditions and makes final confirmation conditional in %s', locale => {
    const terms = locale === 'es'
      ? 'Las condiciones de cambios y cancelación se confirman antes de pagar.'
      : 'Change and cancellation terms will be confirmed before payment.';
    const { container } = render(<BookingConfidenceNote locale={locale} service="tour" terms={terms} />);
    expect(screen.getByText(terms)).toBeTruthy();
    const content = container.textContent ?? '';
    expect(content).toMatch(locale === 'es' ? /tras verificar el pago y asegurar tu cupo/ : /after we verify payment and secure your spot/);
    expect(content).not.toMatch(/cancelación gratuita|free cancellation|guaranteed/i);
  });
});
