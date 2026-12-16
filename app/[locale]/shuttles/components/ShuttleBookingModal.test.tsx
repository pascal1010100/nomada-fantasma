import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ShuttleRoute } from '@/types/shuttle';
import es from '../../../../messages/es.json';
import en from '../../../../messages/en.json';
import ShuttleBookingModal from './ShuttleBookingModal';

vi.mock('@/app/lib/analytics', () => ({ trackEvent: vi.fn() }));

const shuttle: ShuttleRoute = {
  id: 'route-1',
  origin: 'San Pedro La Laguna',
  destination: 'Antigua Guatemala',
  price: 200,
  type: 'shared',
  duration: '3.5 horas',
  schedule: ['5:00 AM'],
  image: '/images/shuttles/default-shuttle.svg',
};

function showModal(locale: 'es' | 'en', route: ShuttleRoute = shuttle) {
  render(
    <NextIntlClientProvider locale={locale} messages={{ Shuttles: { modal: (locale === 'es' ? es : en).Shuttles.modal } }} timeZone="America/Guatemala">
      <ShuttleBookingModal isOpen onClose={vi.fn()} shuttle={route} />
    </NextIntlClientProvider>
  );
}

afterEach(cleanup);

describe('Shuttle booking estimate', () => {
  it('keeps the estimate in sync with the Spanish passenger selector', () => {
    showModal('es');
    expect(screen.getByText('Q200.00', { exact: true })).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Pasajeros'), { target: { value: '2' } });
    expect(screen.getByText('Q400.00', { exact: true })).toBeTruthy();
    expect(screen.getByText('Q200.00 por persona × 2 pasajeros')).toBeTruthy();
  });

  it('shows the English total per vehicle for a fixed-price private route', () => {
    showModal('en', { ...shuttle, type: 'private', price: 800 });
    fireEvent.change(screen.getByLabelText('Passengers'), { target: { value: '4' } });
    expect(screen.getByText('Q800.00', { exact: true })).toBeTruthy();
    expect(screen.getByText('Price per vehicle')).toBeTruthy();
  });

  it('does not display a free price for a custom private transfer', () => {
    showModal('es', { ...shuttle, id: 'custom-private', type: 'private', price: 0 });
    expect(screen.getByText('Por cotizar')).toBeTruthy();
    expect(screen.queryByText('Q0.00')).toBeNull();
  });
});
