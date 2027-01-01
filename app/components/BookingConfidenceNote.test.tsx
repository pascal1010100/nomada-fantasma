import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import BookingConfidenceNote from './BookingConfidenceNote';
import { CONTACT_INFO } from '@/app/lib/constants';

afterEach(cleanup);

describe('booking confidence guidance', () => {
  it.each(['es', 'en'] as const)('explains the shuttle sequence and offers direct human contact in %s', locale => {
    const { container } = render(<BookingConfidenceNote locale={locale} service="shuttle" />);
    const note = container.querySelector('[data-booking-confidence="shuttle"]');
    expect(note?.textContent).toMatch(locale === 'es' ? /No pagas al enviar.*Confirmamos disponibilidad.*enlace de pago.*confirmación oficial por correo después de verificar el pago y tu cupo/ : /No payment is due.*confirm availability.*payment link.*official confirmation by email after payment and your spot are verified/);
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
    expect(content).toMatch(locale === 'es' ? /después de verificar el pago y tu cupo/ : /after payment and your spot are verified/);
    expect(content).not.toMatch(/cancelación gratuita|free cancellation|guaranteed/i);
  });
});
