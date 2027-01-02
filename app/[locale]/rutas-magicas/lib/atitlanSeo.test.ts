import { describe, expect, it } from 'vitest';
import { atitlanSeo, atitlanDestinationGraph, destinationJsonLd } from './atitlanSeo';

const slugs = ['lago-atitlan', 'san-pedro', 'san-juan', 'san-marcos', 'santa-cruz', 'panajachel', 'santiago'];

describe('Atitlán destination SEO', () => {
  it.each(['es', 'en'])('has seven unique localized titles and descriptions in %s', (locale) => {
    const entries = slugs.map(slug => atitlanSeo(slug, locale)!);
    expect(new Set(entries.map(entry => entry.title)).size).toBe(7);
    expect(new Set(entries.map(entry => entry.description)).size).toBe(7);
    for (const entry of entries) {
      expect(entry.language).toBe(locale);
      expect(entry.title).toContain('Nómada Fantasma');
      expect(entry.description.length).toBeGreaterThan(90);
    }
  });
  it.each(slugs)('connects bilingual page, destination and breadcrumbs for %s', (slug) => {
    const es = atitlanDestinationGraph(slug, 'es')!;
    const en = atitlanDestinationGraph(slug, 'en')!;
    const esPage = es['@graph'][0];
    const enPage = en['@graph'][0];
    expect(esPage['@id']).not.toBe(enPage['@id']);
    expect(es['@graph'][1]['@id']).toBe(en['@graph'][1]['@id']);
    const breadcrumbs = es['@graph'][2].itemListElement!;
    expect(breadcrumbs).toHaveLength(slug === 'lago-atitlan' ? 2 : 3);
    expect(breadcrumbs.at(-1)?.item).toBe(esPage.url);
    expect(JSON.parse(destinationJsonLd(slug, 'es')!)).toEqual(es);
    expect(destinationJsonLd(slug, 'en')).not.toMatch(/aggregateRating|price|offers|availability/i);
  });
  it('does not emit destination data for unrecognized routes', () => {
    expect(atitlanSeo('toString', 'es')).toBeNull();
    expect(destinationJsonLd('unknown-tour', 'en')).toBeNull();
  });
});
