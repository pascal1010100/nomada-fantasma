import { describe, expect, it } from 'vitest';
import { prioritizeShuttles } from './shuttle-priority';

describe('editorial shuttle order', () => {
    it('puts Lanquín overnight, airport into the lake and Antigua first, without changing prices', () => {
        const input = [{id:'catalog-pana-paredon',price:350},{id:'san-pedro-antigua',price:245},{id:'catalog-guatemala-sp',price:400},{id:'san-pedro-lanquin-night',price:545},{id:'catalog-sp-huehuetenango',price:650}];
        const sorted = prioritizeShuttles(input);
        expect(sorted.map(r => r.id)).toEqual(['san-pedro-lanquin-night','catalog-guatemala-sp','san-pedro-antigua','catalog-pana-paredon','catalog-sp-huehuetenango']);
        expect(sorted.map(r => r.price)).toEqual([545,400,245,350,650]);
        expect(input[0].id).toBe('catalog-pana-paredon');
    });
    it('works for filtered routes, keeping every route in stable order', () => {
        expect(prioritizeShuttles([{id:'a'},{id:'catalog-pana-lanquin'},{id:'b'}]).map(x=>x.id)).toEqual(['catalog-pana-lanquin','a','b']);
        expect(prioritizeShuttles([])).toEqual([]);
    });
});
