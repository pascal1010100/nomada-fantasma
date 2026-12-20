import type { ShuttleRoute } from '@/types/shuttle';

export type ShuttleQuoteDraft = {
    date: string;
    time: string;
    passengers: number;
};

export type ShuttleQuote = { routeId: string; draft: ShuttleQuoteDraft };
type QuoteSearchParams = Record<string, string | string[] | undefined>;

export function tomorrowInGuatemala(now = new Date()): string {
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Guatemala', year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(now);
    const part = (type: string) => Number(parts.find(item => item.type === type)?.value);
    const tomorrow = new Date(Date.UTC(part('year'), part('month') - 1, part('day') + 1));
    return tomorrow.toISOString().slice(0, 10);
}

function validDate(value: string, minDate: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < minDate) return false;
    const parsed = new Date(value + 'T00:00:00Z');
    return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function validPassengers(value: number): boolean {
    return Number.isInteger(value) && value >= 1 && value <= 8;
}

function single(value: string | string[] | undefined): string {
    return typeof value === 'string' ? value : '';
}

export function parseShuttleQuote(params: QuoteSearchParams, routes: ShuttleRoute[], minDate = tomorrowInGuatemala()): ShuttleQuote | null {
    const routeId = single(params.route);
    const route = routes.find(item => item.id === routeId && item.id !== 'custom-private');
    if (!route) return null;

    const date = single(params.date);
    const time = single(params.time);
    const rawPassengers = single(params.pax);
    const passengers = /^\d{1,2}$/.test(rawPassengers) ? Number(rawPassengers) : 0;
    return {
        routeId: route.id,
        draft: {
            date: validDate(date, minDate) ? date : '',
            time: route.schedule.includes(time) ? time : '',
            passengers: validPassengers(passengers) ? passengers : 1,
        },
    };
}

/** Public links are editable drafts, not stored quotes or reservations. Never include contact details or prices. */
export function buildShuttleQuotePath(locale: string, route: ShuttleRoute, draft: ShuttleQuoteDraft, minDate = tomorrowInGuatemala()): string | null {
    if (!route.id || route.id === 'custom-private' || !validDate(draft.date, minDate)
        || !validPassengers(draft.passengers) || !route.schedule.includes(draft.time)) return null;
    const language = locale.startsWith('en') ? 'en' : 'es';
    const params = new URLSearchParams({
        route: route.id, date: draft.date, time: draft.time, pax: String(draft.passengers),
    });
    return `/${language}/shuttles?${params.toString()}`;
}
