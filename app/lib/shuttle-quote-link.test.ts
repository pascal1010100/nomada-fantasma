import { describe, expect, it } from 'vitest';
import type { ShuttleRoute } from '@/types/shuttle';
import { buildShuttleQuotePath, parseShuttleQuote, tomorrowInGuatemala } from './shuttle-quote-link';

const route: ShuttleRoute = {
    id: 'night-route', origin: 'San Pedro', destination: 'Lanquín', type: 'shared',
    price: 425, schedule: ['8:00 PM → 6:30 AM'], duration: '10.5 hours', image: '', description: '',
};
const other: ShuttleRoute = { ...route, id: 'day-route', price: 350, schedule: ['7:00 AM'] };
const minDate = '2027-01-01';
const draft = { date: '2027-01-16', time: route.schedule[0], passengers: 3 };

describe('public shuttle quote links', () => {
    it('round-trips selected route, date, time and passengers without price or contacts', () => {
        const path = buildShuttleQuotePath('es', route, draft, minDate)!;
        expect(path.startsWith('/es/shuttles?')).toBe(true);
        const params = new URL(path, 'https://nomadafantasma.com').searchParams;
        expect(Array.from(params.keys())).toEqual(['route', 'date', 'time', 'pax']);
        expect(parseShuttleQuote(Object.fromEntries(params), [other, route], minDate)).toEqual({ routeId: route.id, draft });
    });
    it('rejects unknown routes and custom private transfers', () => {
        expect(parseShuttleQuote({ route: 'missing' }, [route], minDate)).toBeNull();
        expect(buildShuttleQuotePath('es', { ...route, id: 'custom-private' }, draft, minDate)).toBeNull();
    });
    it('clears stale dates, invalid schedules and invalid passenger counts', () => {
        expect(parseShuttleQuote({ route: route.id, date: '2026-12-31', time: 'invalid', pax: '999' }, [route], minDate)?.draft)
            .toEqual({ date: '', time: '', passengers: 1 });
        expect(parseShuttleQuote({ route: route.id, date: '2027-02-30', time: route.schedule[0], pax: '3' }, [route], minDate)?.draft.date).toBe('');
    });
    it('requires valid details and supports English', () => {
        expect(buildShuttleQuotePath('en', route, { ...draft, passengers: 0 }, minDate)).toBeNull();
        expect(buildShuttleQuotePath('en', route, { ...draft, time: other.schedule[0] }, minDate)).toBeNull();
        expect(buildShuttleQuotePath('en', route, draft, minDate)).toMatch(/^\/en\/shuttles\?/);
    });
    it('uses the Guatemalan calendar even after UTC midnight', () => {
        expect(tomorrowInGuatemala(new Date('2026-12-18T03:00:00Z'))).toBe('2026-12-18');
        expect(tomorrowInGuatemala(new Date('2026-12-18T07:00:00Z'))).toBe('2026-12-19');
    });
});
