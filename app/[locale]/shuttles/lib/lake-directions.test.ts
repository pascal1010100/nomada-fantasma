import { describe, expect, it } from 'vitest';
import { lakeDirection } from './lake-directions';
import { expansionReviewRoutes } from './expansion-review';

describe('Lake Atitlán directions', () => {
    const routes = expansionReviewRoutes('es');
    it('does not invent reverse routes, and distinguishes both directions', () => {
        const incoming = routes.filter(route => lakeDirection(route) === 'arrival');
        expect(incoming.map(r => r.id)).toEqual(expect.arrayContaining([
            'review-antigua-sp', 'review-guatemala-sp', 'review-lanquin-pana',
            'review-lanquin-sp', 'review-paredon-pana', 'review-paredon-sp',
            'review-xela-sp', 'review-chichi-pana'
        ]));
        expect(incoming.every(r => ['San Pedro La Laguna', 'Panajachel (Atitlán)'].includes(r.destination))).toBe(true);
        expect(lakeDirection({origin: 'San Pedro La Laguna', destination: 'Antigua Guatemala'})).toBe('departure');
        expect(lakeDirection({origin: 'Antigua Guatemala', destination: 'Ciudad de Guatemala / Aeropuerto'})).toBe('other');
    });
});
