import rules from '@/data/shuttles/catalog-rules.json';

export const GA_ID = 'G-XGN9KCYNRV';
export const CONSENT_KEY = 'nf_analytics_consent_v1';
export const CONSENT_EVENT = 'nf:analytics-consent';
export const PREFERENCES_EVENT = 'nf:analytics-preferences';
export type AnalyticsMode = 'production' | 'preview' | 'off';
export type Consent = 'granted' | 'denied';

const publicSections = new Set(['', 'shuttles', 'contacto', 'mapa', 'sobre-nosotros', 'rutas-magicas', 'rutas-magicas/lago-atitlan', 'privacidad']);
const shuttleSlugs = new Set([
    'antigua-guatemala-to-ciudad-de-guatemala-aeropuerto',
    'chichicastenango-market-to-antigua-guatemala', 'chichicastenango-market-to-quetzaltenango-xela',
    'ciudad-de-guatemala-aeropuerto-to-san-pedro-la-laguna',
    'el-paredon-playa-to-panajachel-atitlan', 'el-paredon-playa-to-san-pedro-la-laguna',
    'panajachel-atitlan-to-antigua-guatemala', 'panajachel-atitlan-to-ciudad-de-guatemala-aeropuerto',
    'panajachel-atitlan-to-el-paredon-playa', 'panajachel-atitlan-to-flores', 'panajachel-atitlan-to-lanquin-semuc-champey',
    'san-pedro-la-laguna-to-antigua-guatemala', 'san-pedro-la-laguna-to-chichicastenango-market',
    'san-pedro-la-laguna-to-ciudad-de-guatemala-aeropuerto', 'san-pedro-la-laguna-to-flores',
    'san-pedro-la-laguna-to-huehuetenango', 'san-pedro-la-laguna-to-lanquin-semuc-champey',
    'san-pedro-la-laguna-to-monterrico', 'san-pedro-la-laguna-to-quetzaltenango-xela', 'san-pedro-la-laguna-to-rio-dulce',
]);
const towns = new Set(['panajachel', 'san-pedro', 'san-juan', 'san-marcos', 'santa-cruz', 'santiago']);
const routeIds = new Set([...Object.keys(rules), 'san-pedro-antigua', 'san-pedro-chichi-market', 'san-pedro-guatemala', 'san-pedro-flores', 'san-pedro-lanquin-night', 'custom-private']);

export function publicAnalyticsPath(pathname: string): string | null {
    const match = pathname.match(/^\/(es|en)(?:\/(.*))?$/);
    if (!match) return null;
    const route = (match[2] ?? '').replace(/\/$/, '');
    if (!publicSections.has(route) &&
        !(route.startsWith('shuttles/') && shuttleSlugs.has(route.slice('shuttles/'.length))) &&
        !(route.startsWith('rutas-magicas/lago-atitlan/') && towns.has(route.slice('rutas-magicas/lago-atitlan/'.length)))) return null;
    return '/' + match[1] + (route ? '/' + route : '');
}

export function analyticsConsent(): Consent | null {
    try {
        const consent = window.localStorage.getItem(CONSENT_KEY);
        return consent === 'granted' || consent === 'denied' ? consent : null;
    } catch { return null; }
}
type GAWindow = Window & {
    dataLayer?: unknown[];
    'ga-disable-G-XGN9KCYNRV'?: boolean;
};
let mode: AnalyticsMode = 'off';
let initialized = false;
let lastPath: string | null = null;
let enabled = false;

function targetWindow(): GAWindow { return window as GAWindow; }
function command(...args: unknown[]) {
    // Match Google’s documented gtag command queue, which pushes the arguments object.
    // eslint-disable-next-line prefer-rest-params
    if (args.length) (targetWindow().dataLayer ??= []).push(arguments);
}
function pageLocation(path: string) { return 'https://nomadafantasma.com' + path; }
function safeReferrer(): string {
    try {
        const referrer = new URL(document.referrer);
        if (!['https:', 'http:'].includes(referrer.protocol)) return '';
        return referrer.origin;
    } catch { return ''; }
}
export function setAnalyticsConsent(consent: Consent) {
    try { window.localStorage.setItem(CONSENT_KEY, consent); } catch { /* No consent storage: keep tracking disabled. */ }
    if (consent === 'denied') {
        enabled = false;
        targetWindow()[`ga-disable-${GA_ID}`] = true;
        lastPath = null;
        // Remove first-party Analytics cookies when the visitor changes their choice.
        for (const entry of document.cookie.split(';')) {
            const name = entry.split('=')[0].trim();
            if (name === '_ga' || /^_ga_[A-Z0-9]+$/.test(name)) {
                document.cookie = name + '=;Max-Age=0;path=/;SameSite=Lax';
                if (location.hostname === 'nomadafantasma.com' || location.hostname === 'www.nomadafantasma.com') {
                    document.cookie = name + '=;Max-Age=0;path=/;domain=.nomadafantasma.com;SameSite=Lax';
                }
            }
        }
    }
    window.dispatchEvent(new Event(CONSENT_EVENT));
}

export function configurePublicAnalytics(nextMode: AnalyticsMode, pathname: string) {
    mode = nextMode;
    const path = publicAnalyticsPath(pathname);
    const realHost = location.protocol === 'https:' && ['nomadafantasma.com', 'www.nomadafantasma.com'].includes(location.hostname);
    const canSend = nextMode === 'production' && realHost;
    // Preview queues synthetic commands locally only, with no Google script.
    enabled = analyticsConsent() === 'granted' && !!path && (canSend || nextMode === 'preview');
    targetWindow()[`ga-disable-${GA_ID}`] = !enabled || !canSend;
    if (!enabled || !path) { lastPath = null; return; }

    if (!initialized) {
        initialized = true;
        command('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
        command('js', new Date());
        command('config', GA_ID, { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false, page_location: pageLocation(path), page_referrer: safeReferrer(), page_title: 'Nómada Fantasma' });
        if (canSend) {
            const script = document.createElement('script');
            script.id = 'nf-google-analytics';
            script.async = true;
            script.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
            document.head.appendChild(script);
        }
    }
    if (lastPath !== path) {
        lastPath = path;
        command('set', { page_location: pageLocation(path), page_referrer: safeReferrer(), page_title: 'Nómada Fantasma' });
        command('event', 'page_view', { page_location: pageLocation(path), page_referrer: safeReferrer(), page_title: 'Nómada Fantasma' });
    }
}

function eventContext(): { page_location: string; language: string } | null {
    const path = publicAnalyticsPath(location.pathname);
    if (!enabled || mode === 'off' || analyticsConsent() !== 'granted' || !path) return null;
    return { page_location: pageLocation(path), language: path.split('/')[1] };
}
// Accept only public catalog IDs; never custom origins, names, dates, contact details, prices or booking IDs.
export type RequestOrigin = 'ghost' | 'direct';
export function recordShuttleLead(routeId: string, origin: RequestOrigin = 'direct') {
    const context = eventContext();
    if (!context) return;
    command('event', 'generate_lead', { ...context, service: 'shuttle', route_id: routeIds.has(routeId) ? routeId : 'other', request_origin: origin === 'ghost' ? 'ghost' : 'direct' });
}

export function recordWhatsAppClick() {
    const context = eventContext();
    if (context) command('event', 'whatsapp_click', { ...context, channel: 'whatsapp' });
}

// Only explicit user gestures and the actual open modal generate these events.
// The existing consent, host and public-page allowlist applies to all three.
// Never pass a query, destination, free-text field, date, price or booking ID.
export type GhostOpenContext = 'home' | 'shuttles' | 'route' | 'destinations' | 'town' | 'tour' | 'map' | 'contact';
export type GhostResultKind = 'shuttle' | 'experience';
export type GhostResultSource = 'search' | 'recommendation' | 'guided';
const ghostContexts = new Set<GhostOpenContext>(['home','shuttles','route','destinations','town','tour','map','contact']);

export function recordGhostOpen(context: GhostOpenContext) {
    const page = eventContext();
    if (page && ghostContexts.has(context)) command('event', 'ghost_open', { ...page, ghost_context: context });
}

export function recordGhostResultSelected(kind: GhostResultKind, source: GhostResultSource) {
    const page = eventContext();
    if (!page || (kind !== 'shuttle' && kind !== 'experience') ||
        (source !== 'search' && source !== 'recommendation' && source !== 'guided')) return;
    command('event', 'ghost_result_selected', { ...page, service: kind, selection_source: source });
}

export function recordGhostAvailabilityOpen() {
    const page = eventContext();
    if (page) command('event', 'ghost_availability_open', { ...page, service: 'shuttle' });
}
