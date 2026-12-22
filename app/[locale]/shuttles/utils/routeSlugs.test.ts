import { describe, expect, it } from 'vitest';
import type { ShuttleRoute } from '@/types/shuttle';
import { groupShuttleRoutes, shuttleRouteSlug, localizeShuttlePlace } from './routeSlugs';
const route = (id: string, destination: string): ShuttleRoute => ({
    id, origin: 'San Pedro La Laguna', destination, price: 350,
    schedule: ['08:00'], duration: '10 horas', image: '', type: 'shared',
});
describe('shuttle SEO routes', () => {
    it('produces stable URLs without accents or punctuation', () => {
        expect(shuttleRouteSlug(route('1', 'Lanquín (Semuc Champey)'))).toBe('san-pedro-la-laguna-to-lanquin-semuc-champey');
    });
    it('groups service variants without altering booking IDs', () => {
        const day = route('day', 'Lanquín (Semuc Champey)');
        const night = route('night', 'Lanquín (Semuc Champey)');
        const groups = groupShuttleRoutes([day, night, route('antigua', 'Antigua Guatemala')]);
        expect(groups.size).toBe(2);
        expect(groups.get(shuttleRouteSlug(day))).toEqual([day, night]);
    });
    it('excludes incomplete routes', () => {
        expect(groupShuttleRoutes([route('custom', '')]).size).toBe(0);
    });
    it('localizes place labels independently of source data', () => {
        expect(localizeShuttlePlace('Ciudad de Guatemala / Aeropuerto', 'en')).toBe('Guatemala City / Airport');
        expect(localizeShuttlePlace('El Paredón (Playa)', 'es')).toBe('El Paredón (Playa)');
    });
});
