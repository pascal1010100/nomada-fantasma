import { describe, expect, it } from 'vitest';
import { mapGuideStructuredData, mapPlanningContent, townGuideLinks } from './mapTravelContent';

describe('indexable map planning content',()=>{
    it.each(['es','en'])('contains useful localized answers and six matching guide URLs in %s',locale=>{
        const copy=mapPlanningContent(locale);
        expect(copy.questions).toHaveLength(3);
        const text=[copy.intro,...copy.questions.map(q=>q.title+' '+q.text),...townGuideLinks.map(t=>t[locale==='en'?'en':'es'])].join(' ');
        expect(text.split(/\s+/).length).toBeGreaterThan(180);
        const json=mapGuideStructuredData(locale);
        expect(json.inLanguage).toBe(locale);
        expect(json.url).toBe(`https://nomadafantasma.com/${locale}/mapa`);
        expect(json.mainEntity.numberOfItems).toBe(6);
        expect(json.mainEntity.itemListElement.map(x=>x.url)).toEqual(townGuideLinks.map(t=>`https://nomadafantasma.com/${locale}/rutas-magicas/lago-atitlan/${t.slug}`));
        expect(JSON.stringify(json)).not.toMatch(/aggregateRating|openingHours|priceRange|\?town=/);
    });
});
