import { describe, expect, it } from 'vitest';
import { localizedMetadata, SITE_URL, BRAND_SOCIAL_IMAGE } from './seo';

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

    it('identifies the language-negotiating root as the home x-default only', () => {
        for (const language of ['es', 'en']) {
            expect(localizedMetadata(language, '', 'Home', 'Description').alternates).toEqual({
                canonical: SITE_URL + '/' + language,
                languages: { es: SITE_URL + '/es', en: SITE_URL + '/en', 'x-default': SITE_URL + '/' },
            });
        }
        expect(localizedMetadata('en', '/shuttles', 'Shuttles', 'Description').alternates).toEqual({
            canonical: SITE_URL + '/en/shuttles',
            languages: { es: SITE_URL + '/es/shuttles', en: SITE_URL + '/en/shuttles' },
        });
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
