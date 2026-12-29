import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ShuttlesClient from './ShuttlesClient';
import { expansionReviewRoutes } from './lib/expansion-review';

vi.mock('next-intl', () => ({
    useLocale: () => 'es',
    useTranslations: () => (key: string) => key,
}));
vi.mock('./components/ShuttleCard', () => ({
    default: ({ shuttle }: { shuttle: { id: string; origin: string; destination: string } }) =>
        <article data-testid="route-card">{shuttle.origin} → {shuttle.destination}</article>,
}));
vi.mock('./components/ShuttleBookingModal', () => ({ default: () => <div data-testid="booking-modal" /> }));

afterEach(cleanup);

describe('Review catalog travel direction filters', () => {
    it('shows inbound options and resets conflicting filters for departures', () => {
        render(<ShuttlesClient initialShuttles={expansionReviewRoutes('es')} reviewMode />);
        expect(screen.getAllByTestId('route-card')).toHaveLength(48);
        fireEvent.click(screen.getByRole('button', { name: 'Hacia el lago (9)' }));
        expect(screen.getAllByTestId('route-card')).toHaveLength(9);
        const [origin, destination] = screen.getAllByRole('combobox');
        expect(within(destination).getByRole('option', {name:'San Pedro La Laguna'})).toBeTruthy();
        expect(within(origin).queryByRole('option', {name:'San Pedro La Laguna'})).toBeNull();
        fireEvent.change(origin, {target:{value:'Ciudad de Guatemala / Aeropuerto'}});
        expect(screen.getAllByTestId('route-card')).toHaveLength(1);
        fireEvent.click(screen.getByRole('button',{name:'Desde el lago (28)'}));
        expect(screen.getAllByTestId('route-card')).toHaveLength(28);
        expect(within(origin).getByRole('option', {name:'San Pedro La Laguna'})).toBeTruthy();
        expect(screen.queryByTestId('booking-modal')).toBeNull();
    });
});
