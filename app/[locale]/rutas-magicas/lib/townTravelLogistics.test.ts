import { describe, expect, it } from 'vitest';
import { townBreadcrumbStructuredData, townTravelLogistics } from './townTravelLogistics';
import { townGuideLinks } from '../../mapa/lib/mapTravelContent';

describe('town guide logistics and crawlable breadcrumbs',()=>{
    it.each(['es','en'])('adds a specific map and transport links to every published guide in %s',locale=>{
        const paragraphs=townGuideLinks.map(t=>{
            const data=townTravelLogistics(t.slug,locale);
            expect(data?.mapHref).toBe(`/${locale}/mapa?town=${t.slug}`);
            expect(data?.shuttleHref).toBe(`/${locale}/shuttles`);
            expect(data?.text.split(/\s+/).length).toBeGreaterThan(30);
            const breadcrumbs=townBreadcrumbStructuredData(t.slug,locale,t.name,'Atitlán');
            expect(breadcrumbs.itemListElement.map(x=>x.position)).toEqual([1,2,3]);
            expect(breadcrumbs.itemListElement[2].item).toBe(`https://nomadafantasma.com/${locale}/rutas-magicas/lago-atitlan/${t.slug}`);
            return data?.text;
        });
        expect(new Set(paragraphs).size).toBe(6);
        expect(townTravelLogistics('san-pedro',locale)?.routes).toHaveLength(2);
        expect(townTravelLogistics('panajachel',locale)?.routes).toHaveLength(2);
        expect(townTravelLogistics('san-juan',locale)?.routes).toHaveLength(0);
        expect(townTravelLogistics('unknown',locale)).toBeNull();
    });
});
