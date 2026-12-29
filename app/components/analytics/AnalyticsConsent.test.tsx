import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import AnalyticsConsent, { AnalyticsPreferencesButton } from './AnalyticsConsent';
import { analyticsConsent, CONSENT_KEY } from '@/app/lib/public-analytics';
vi.mock('next/navigation',()=>({ usePathname:()=>'/es/shuttles' }));

afterEach(()=>{ cleanup(); window.localStorage.removeItem(CONSENT_KEY); });

describe('privacy preferences',()=>{
    it('decline permits browsing and can be changed from the footer, without loading Google in Preview',async()=>{
        window.history.replaceState(null,'','/es/shuttles');
        render(<><AnalyticsConsent locale="es" mode="preview"/><AnalyticsPreferencesButton locale="es"/></>);
        fireEvent.click(screen.getByRole('button',{name:'No permitir'}));
        expect(analyticsConsent()).toBe('denied');
        expect(screen.queryByRole('button',{name:'Permitir'})).toBeNull();
        fireEvent.click(screen.getByRole('button',{name:'Preferencias de privacidad'}));
        fireEvent.click(screen.getByRole('button',{name:'Permitir'}));
        expect(analyticsConsent()).toBe('granted');
        await waitFor(()=>expect(screen.queryByRole('button',{name:'Permitir'})).toBeNull());
        expect(document.querySelector('script[src*="googletagmanager.com"]')).toBeNull();
    });
});
