import type { Metadata } from 'next';

export const SITE_URL = 'https://nomadafantasma.com';
export const BRAND_SOCIAL_IMAGE = '/social/nomada-fantasma-v2.jpg';
export const INSTAGRAM_HANDLE = '@nomadafantasma.gt';
export const INSTAGRAM_PROFILE_URL = 'https://www.instagram.com/nomadafantasma.gt/';

/** Both localized homepages describe the same brand and site, not separate entities. */
export function brandStructuredData() {
    const organizationId = `${SITE_URL}/#organization`;
    return {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'Organization',
                '@id': organizationId,
                name: 'Nómada Fantasma',
                url: SITE_URL,
                logo: {
                    '@type': 'ImageObject',
                    url: `${SITE_URL}/brand/logo.png`,
                    width: 1024,
                    height: 1024,
                },
                sameAs: [INSTAGRAM_PROFILE_URL],
            },
            {
                '@type': 'WebSite',
                '@id': `${SITE_URL}/#website`,
                name: 'Nómada Fantasma',
                url: SITE_URL,
                inLanguage: ['es', 'en'],
                publisher: { '@id': organizationId },
            },
        ],
    };
}

export function brandJsonLd() {
    return JSON.stringify(brandStructuredData()).replace(/</g, '\\u003c');
}

type SocialOptions = {
    title?: string;
    description?: string;
    image?: string | null;
    imageAlt?: string;
};

function socialImage(path: string, language: 'es' | 'en', candidate?: string | null) {
    // Use shareable raster covers, never SVG placeholders or insecure URLs.
    if (candidate?.trim()) {
        try {
            const url = new URL(candidate.trim(), SITE_URL);
            if (url.protocol === 'https:' && /\.(jpe?g|png|webp)$/i.test(url.pathname)) {
                return { url: url.href };
            }
        } catch {
            // Fall back to a branded card for invalid catalog data.
        }
    }
    const section = /^\/shuttles(?:\/|$)/.test(path)
        ? 'shuttles'
        : /^\/rutas-magicas(?:\/|$)/.test(path)
            ? 'destinos'
            : null;
    const asset = section ? `/social/nomada-${section}-${language}-v2.jpg` : BRAND_SOCIAL_IMAGE;
    return { url: new URL(asset, SITE_URL).href, width: 1200, height: 630, type: 'image/jpeg' };
}

export function localizedMetadata(
    locale: string,
    path: string,
    title: string,
    description: string,
    social: SocialOptions = {},
): Metadata {
    const language = locale === 'en' ? 'en' : 'es';
    const url = `${SITE_URL}/${language}${path}`;
    const shareTitle = social.title ?? title;
    const shareDescription = (social.description ?? description).replace(/\s+/g, ' ').trim();
    const image = {
        ...socialImage(path, language, social.image),
        alt: social.imageAlt ?? shareTitle,
    };
    return {
        title, description,
        alternates: { canonical: url, languages: { es: `${SITE_URL}/es${path}`, en: `${SITE_URL}/en${path}` } },
        openGraph: {
            title: shareTitle, description: shareDescription, url, type: 'website', siteName: 'Nómada Fantasma',
            locale: language === 'en' ? 'en_US' : 'es_GT',
            alternateLocale: language === 'en' ? ['es_GT'] : ['en_US'],
            images: [image],
        },
        twitter: { card: 'summary_large_image', title: shareTitle, description: shareDescription, images: [image] },
    };
}
