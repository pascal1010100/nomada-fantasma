import { describe, expect, it } from 'vitest';
import { localizedMetadata, SITE_URL, BRAND_SOCIAL_IMAGE, brandStructuredData, brandJsonLd, INSTAGRAM_PROFILE_URL } from './seo';

describe('localized sharing metadata', () => {
    it('keeps SEO titles separate from localized share titles', () => {
        const m = localizedMetadata('en', '', 'SEO title', 'SEO description', {
            title: 'Nómada Fantasma | Explore Guatemala', description: 'Discover Atitlán.',
        });
        expect(m.title).toBe('SEO title');
        expect(m.openGraph).toMatchObject({
            title: 'Nómada Fantasma | Explore Guatemala', description: 'Discover Atitlán.',
            locale: 'en_US', url: SITE_URL + '/en',
            images: [{ url: SITE_URL + BRAND_SOCIAL_IMAGE, width: 1200, height: 630, type: 'image/jpeg' }],
        });
        expect(m.twitter).toMatchObject({ card: 'summary_large_image', images: [{ url: SITE_URL + BRAND_SOCIAL_IMAGE }] });
    });

    it('uses localized section images for shareable routes', () => {
        expect(localizedMetadata('es', '/shuttles/a-b', 'Route', 'Details').openGraph).toMatchObject({
            images: [{ url: SITE_URL + '/social/nomada-shuttles-es-v2.jpg' }],
        });
        expect(localizedMetadata('en', '/rutas-magicas', 'Routes', 'Details').openGraph).toMatchObject({
            images: [{ url: SITE_URL + '/social/nomada-destinos-en-v2.jpg' }],
        });
    });

    it('uses raster covers and falls back for SVG or insecure images', () => {
        const path = '/rutas-magicas/lago-atitlan/san-pedro';
        const m = (image: string) => localizedMetadata('es', path, 'San Pedro', 'Details', { image }).openGraph;
        expect(m('/images/rutas/san-pedro.jpg')).toMatchObject({ images: [{ url: SITE_URL + '/images/rutas/san-pedro.jpg' }] });
        expect(m('/images/placeholder.svg')).toMatchObject({ images: [{ url: SITE_URL + '/social/nomada-destinos-es-v2.jpg' }] });
        expect(m('http://example.com/photo.jpg')).toMatchObject({ images: [{ url: SITE_URL + '/social/nomada-destinos-es-v2.jpg' }] });
    });
});


describe('verified homepage entity structured data', () => {
    it('declares one organization and one website with stable IDs and the verified Instagram profile', () => {
        const data = brandStructuredData();
        expect(data['@context']).toBe('https://schema.org');
        expect(data['@graph']).toHaveLength(2);
        expect(data['@graph'][0]).toEqual({
            '@type': 'Organization', '@id': SITE_URL + '/#organization',
            name: 'Nómada Fantasma', url: SITE_URL,
            logo: { '@type': 'ImageObject', url: SITE_URL + '/brand/logo.png', width: 1024, height: 1024 },
            sameAs: ['https://www.instagram.com/nomadafantasma.gt/'],
        });
        expect(data['@graph'][1]).toEqual({
            '@type': 'WebSite', '@id': SITE_URL + '/#website',
            name: 'Nómada Fantasma', url: SITE_URL,
            inLanguage: ['es', 'en'], publisher: { '@id': SITE_URL + '/#organization' },
        });
        expect(INSTAGRAM_PROFILE_URL).toBe(data['@graph'][0].sameAs?.[0]);
        expect(JSON.parse(brandJsonLd())).toEqual(data);
        expect(brandJsonLd()).not.toMatch(/LocalBusiness|PostalAddress|aggregateRating|review/);
    });

    it('preserves self-canonical bilingual homepage URLs independently of shared entity IDs', () => {
        for (const locale of ['es', 'en']) {
            const metadata = localizedMetadata(locale, '', 'Nómada Fantasma', 'Explore Atitlán');
            expect(metadata.alternates).toEqual({
                canonical: SITE_URL + '/' + locale,
                languages: { es: SITE_URL + '/es', en: SITE_URL + '/en' },
            });
        }
    });
});
