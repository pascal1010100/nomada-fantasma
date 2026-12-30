import { beforeEach, describe, expect, it, vi } from 'vitest';

const publicPath = '/en/shuttles/ciudad-de-guatemala-aeropuerto-to-san-pedro-la-laguna';
type TestWindow = Window & { dataLayer?: ArrayLike<unknown>[]; 'ga-disable-G-XGN9KCYNRV'?: boolean };
const commands = () => ((window as TestWindow).dataLayer ?? []).map(item => Array.from(item));
const events = () => commands().filter(command => command[0] === 'event');
beforeEach(() => {
    vi.resetModules();
    window.localStorage.clear();
    delete (window as TestWindow).dataLayer;
    window.history.replaceState(null, '', publicPath + '?email=private%40example.com');
    document.getElementById('nf-google-analytics')?.remove();
});

describe('consent-gated public analytics', () => {
    it('accepts known bilingual public routes only, excluding private and arbitrary paths', async () => {
        const { publicAnalyticsPath } = await import('./public-analytics');
        expect(publicAnalyticsPath(publicPath)).toBe(publicPath);
        expect(publicAnalyticsPath('/es/shuttles')).toBe('/es/shuttles');
        for (const path of ['/es/internal/recepcion', '/es/reservas/confirmacion', '/payment/es/secret', '/es/shuttles/person@example.com', '/es/shuttles/unverified-route', '/en/shuttles?email=test@example.com']) expect(publicAnalyticsPath(path)).toBeNull();
    });
    it('does not record anything without explicit consent', async () => {
        const { configurePublicAnalytics, recordShuttleLead, recordWhatsAppClick } = await import('./public-analytics');
        configurePublicAnalytics('preview', publicPath);
        recordShuttleLead('catalog-guatemala-sp'); recordWhatsAppClick();
        expect(commands()).toEqual([]);
        expect(document.getElementById('nf-google-analytics')).toBeNull();
    });
    it('queues one sanitized view, one lead and one WhatsApp click locally in Preview', async () => {
        const { configurePublicAnalytics, recordShuttleLead, recordWhatsAppClick, setAnalyticsConsent } = await import('./public-analytics');
        setAnalyticsConsent('granted');
        configurePublicAnalytics('preview', publicPath);
        configurePublicAnalytics('preview', publicPath);
        recordShuttleLead('catalog-guatemala-sp'); recordWhatsAppClick();
        expect(events().map(e => e[1])).toEqual(['page_view', 'generate_lead', 'whatsapp_click']);
        expect(events()[1][2]).toEqual({ page_location: 'https://nomadafantasma.com' + publicPath, language: 'en', service: 'shuttle', route_id: 'catalog-guatemala-sp' });
        expect(JSON.stringify(commands())).not.toContain('private%40example.com');
        expect(document.getElementById('nf-google-analytics')).toBeNull();
    });
    it('does not forward arbitrary IDs, personal or private paths', async () => {
        const { configurePublicAnalytics, recordShuttleLead, recordWhatsAppClick, setAnalyticsConsent } = await import('./public-analytics');
        setAnalyticsConsent('granted'); configurePublicAnalytics('preview', publicPath);
        recordShuttleLead('some-customer@example.com');
        expect(JSON.stringify(events())).not.toContain('some-customer@example.com');
        expect(events()[1][2]).toMatchObject({ route_id: 'other' });
        window.history.replaceState(null, '', '/es/internal/recepcion?booking=secret');
        configurePublicAnalytics('preview', location.pathname);
        recordWhatsAppClick(); recordShuttleLead('catalog-guatemala-sp');
        expect(events()).toHaveLength(2);
        expect(JSON.stringify(commands())).not.toContain('booking=secret');
    });
    it('stops tracking after revocation and never loads Google on a non-official host', async () => {
        const { configurePublicAnalytics, recordWhatsAppClick, setAnalyticsConsent } = await import('./public-analytics');
        setAnalyticsConsent('granted');
        configurePublicAnalytics('production', publicPath);
        expect(commands()).toEqual([]);
        configurePublicAnalytics('preview', publicPath);
        setAnalyticsConsent('denied'); recordWhatsAppClick();
        expect(events().map(e => e[1])).toEqual(['page_view']);
        expect((window as TestWindow)['ga-disable-G-XGN9KCYNRV']).toBe(true);
        expect(document.getElementById('nf-google-analytics')).toBeNull();
    });
});
