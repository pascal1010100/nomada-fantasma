import { describe, it, expect } from 'vitest';
import { mergeReferencePlaces } from './referencePlaces';
import { buildMapStructuredData, isFullMapView, mapNavigationUrl, serializeMapStructuredData } from './mapSeo';

describe('map SEO and geographic directory markup', () => {
    it('describes exactly the visible public places, with real coordinates and reference links in both languages', () => {
        const points = mergeReferencePlaces([]);
        const ghost = { ...points[0], id: 'hidden', name: 'Hidden', isGhost: true };
        for (const locale of ['es','en']) {
            const data = buildMapStructuredData([...points, ghost], locale);
            expect(data.url).toBe('https://nomadafantasma.com/' + locale + '/mapa');
            expect(data.mainEntity.numberOfItems).toBe(points.length);
            data.mainEntity.itemListElement.forEach(({ item }, i) => {
                expect(item.name).toBe(locale === 'en' ? points[i].nameEn : points[i].name);
                expect(item.geo).toMatchObject({ latitude: points[i].lat, longitude: points[i].lng });
                expect(item.hasMap).toBe(mapNavigationUrl(points[i]));
                expect(item.subjectOf?.url).toBe(points[i].sourceUrl);
                expect(item.containedInPlace?.name).toBeTruthy();
            });
            expect(serializeMapStructuredData(data)).not.toContain('Hidden');
            const casa = data.mainEntity.itemListElement.find(e => e.item.name.includes('La Casa del Mundo'));
            expect(casa?.item.containedInPlace?.name).toBe('Jaibalito');
            const muelle = data.mainEntity.itemListElement.find(e => e.item.name.includes('Tzununá'));
            expect(muelle?.item.containedInPlace?.name).toBe('Tzununá');
        }
    });
    it('keeps filters separate from the canonical directory while allowing campaign tracking', () => {
        expect(isFullMapView({ utm_source: 'instagram' })).toBe(true);
        for (const key of ['town','route','microRoute','cats']) expect(isFullMapView({ [key]: '' })).toBe(false);
    });
    it('escapes unexpected HTML safely', () => {
        expect(serializeMapStructuredData({ name: '</script>' })).not.toContain('</script>');
    });
});
