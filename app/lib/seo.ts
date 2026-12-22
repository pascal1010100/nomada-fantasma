import type { Metadata } from 'next';
export const SITE_URL = 'https://nomadafantasma.com';
export function localizedMetadata(locale: string, path: string, title: string, description: string): Metadata {
    const language = locale === 'en' ? 'en' : 'es';
    const url = `${SITE_URL}/${language}${path}`;
    return {
        title, description,
        alternates: { canonical: url, languages: { es: `${SITE_URL}/es${path}`, en: `${SITE_URL}/en${path}` } },
        openGraph: {
            title, description, url, type: 'website', siteName: 'Nómada Fantasma',
            locale: language === 'en' ? 'en_US' : 'es_GT',
            alternateLocale: language === 'en' ? ['es_GT'] : ['en_US'],
            images: [{ url: '/og-image.jpg', width: 1200, height: 630, alt: 'Nómada Fantasma' }],
        },
        twitter: { card: 'summary_large_image', title, description, images: ['/og-image.jpg'] },
    };
}
