import { describe, it, expect } from 'vitest';
import { NextRequest } from 'next/server';
import { proxy } from './proxy';

describe('language-dependent redirects', () => {
  it.each([['en-US,en;q=0.9', '/en'], ['es-GT,es;q=0.9', '/es'], ['', '/es']])(
    'preserves temporary navigation and records the varying language (%s)',
    (language, expected) => {
      const response = proxy(new NextRequest('https://nomadafantasma.com/?utm_source=instagram', {
        headers: { 'accept-language': language },
      }));
      expect(response.status).toBe(307);
      expect(response.headers.get('location')).toBe('https://nomadafantasma.com' + expected + '?utm_source=instagram');
      expect(response.headers.get('vary')).toContain('Accept-Language');
      expect(response.headers.get('link')).toContain('<https://nomadafantasma.com/>; rel="alternate"; hreflang="x-default"');
      expect(response.headers.get('link')).toContain('<https://nomadafantasma.com/es>; rel="alternate"; hreflang="es"');
      expect(response.headers.get('link')).toContain('<https://nomadafantasma.com/en>; rel="alternate"; hreflang="en"');
    }
  );

  it('does not redirect explicit localized pages or private checkout', () => {
    for (const pathname of ['/en', '/es/shuttles', '/payment/en']) {
      const response = proxy(new NextRequest('https://nomadafantasma.com' + pathname, {
        headers: { 'accept-language': 'en-US' },
      }));
      expect(response.headers.get('location')).toBeNull();
    }
  });
});
