'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import { CONTACT_INFO } from '@/app/lib/constants';
import { analyticsConsent, configurePublicAnalytics, CONSENT_EVENT, PREFERENCES_EVENT, publicAnalyticsPath, recordWhatsAppClick, recordTourFormOpen, setAnalyticsConsent, type AnalyticsMode } from '@/app/lib/public-analytics';

const subscribe = (callback: () => void) => {
    window.addEventListener(CONSENT_EVENT, callback);
    window.addEventListener('storage', callback);
    return () => { window.removeEventListener(CONSENT_EVENT, callback); window.removeEventListener('storage', callback); };
};
const serverSnapshot = () => null;
const subscribeMounted = () => () => {};
const mountedSnapshot = () => true;
const serverMountedSnapshot = () => false;

export default function AnalyticsConsent({ locale, mode }: { locale: string; mode: AnalyticsMode }) {
    const pathname = usePathname() ?? '';
    const mounted = useSyncExternalStore(subscribeMounted, mountedSnapshot, serverMountedSnapshot);
    const consent = useSyncExternalStore(subscribe, analyticsConsent, serverSnapshot);
    const [preferences, setPreferences] = useState(false);
    const es = locale === 'es';

    useEffect(() => { configurePublicAnalytics(mode, pathname); }, [mode, pathname, consent]);
    useEffect(() => {
        const open = () => setPreferences(true);
        window.addEventListener(PREFERENCES_EVENT, open);
        const click = (event: MouseEvent) => {
            if (!(event.target instanceof Element) || !publicAnalyticsPath(location.pathname)) return;
            const anchor = event.target.closest('a[href]');
            if (!(anchor instanceof HTMLAnchorElement)) return;
            try {
                // Only the brand's own WhatsApp. Do not transmit its URL or the prefilled user text.
                const target = new URL(anchor.href);
                // Explicit same-tour form links (hero or Ghost) are the open event.
                if(target.origin===location.origin&&target.pathname.replace(/\/$/,'')===location.pathname.replace(/\/$/,'')&&target.hash==='#tour-reservation')recordTourFormOpen();
                const expected = new URL(CONTACT_INFO.whatsappLink);
                if (target.origin === expected.origin && target.pathname === expected.pathname) recordWhatsAppClick();
            } catch { /* not a measurable link */ }
        };
        document.addEventListener('click', click, true);
        return () => {
            window.removeEventListener(PREFERENCES_EVENT, open);
            document.removeEventListener('click', click, true);
        };
    }, []);
    if (!mounted || mode === 'off' || !publicAnalyticsPath(pathname) || (consent !== null && !preferences)) return null;

    const choose = (choice: 'granted' | 'denied') => { setAnalyticsConsent(choice); setPreferences(false); };
    return (
        <aside aria-label={es ? 'Preferencias de medición' : 'Analytics preferences'} className="fixed bottom-4 left-4 z-50 w-[min(23rem,calc(100vw-2rem))] rounded-2xl border border-border/80 bg-card p-4 text-foreground shadow-xl sm:p-5" style={{ bottom: 'max(16px, env(safe-area-inset-bottom))' }}>
            <p className="text-sm font-semibold">{es ? 'Tu privacidad, tu decisión.' : 'Your privacy, your choice.'}</p>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                {es ? 'Usamos Google Analytics de manera opcional para entender qué rutas se visitan y qué consultas se completan. Solo se activa con tu permiso; no enviamos datos de contacto ni detalles privados de tus reservas. Puedes cambiar tu elección cuando quieras.' : 'We optionally use Google Analytics to understand which routes people visit and which inquiries are completed. It runs only with your permission; we do not send contact details or private booking information. Change your choice at any time.'}
            </p>
            <a className="mt-2 block text-xs text-primary underline underline-offset-2" href={`/${locale}/privacidad`}>{es ? "Política de privacidad" : "Privacy policy"}</a>
            <a className="mt-2 block text-xs text-primary underline underline-offset-2" href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener noreferrer">{es ? 'Cómo Google utiliza estos datos' : 'How Google uses this data'}</a>
            <div className="mt-3 flex gap-2">
                <button type="button" className="min-h-11 flex-1 rounded-full border border-border px-3 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary" onClick={() => choose('denied')}>{es ? 'No permitir' : 'Decline'}</button>
                <button type="button" className="min-h-11 flex-1 rounded-full bg-primary px-3 text-sm font-semibold text-primary-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary" onClick={() => choose('granted')}>{es ? 'Permitir' : 'Allow'}</button>
            </div>
        </aside>
    );
}

export function AnalyticsPreferencesButton({ locale }: { locale: string }) {
    const pathname = usePathname() ?? '';
    if (!publicAnalyticsPath(pathname)) return null;
    return <button type="button" onClick={() => window.dispatchEvent(new Event(PREFERENCES_EVENT))} className="inline-flex min-h-11 items-center rounded-md text-foreground/85 hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">{locale === 'es' ? 'Preferencias de privacidad' : 'Privacy preferences'}</button>;
}
