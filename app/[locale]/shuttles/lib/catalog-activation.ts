import catalogRules from '@/data/shuttles/catalog-rules.json';

type Rule = { days: string; minimumPassengers: number };
const rules: Readonly<Record<string, Rule>> = catalogRules;

export function checkCatalogTrip(id: string, date: string, passengers: number): 'date' | 'passengers' | 'unavailable' | null {
    if (id.startsWith('review-')) return 'unavailable';
    const rule = Object.hasOwn(rules, id) ? rules[id] : undefined;
    if (!rule) return id.startsWith('catalog-') ? 'unavailable' : null;
    const parsed = new Date(date + 'T12:00:00Z');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) return 'date';
    const day = parsed.getUTCDay();
    if (rule.days === 'thu-sun' && day !== 4 && day !== 0) return 'date';
    if (rule.days === 'weekdays' && (day === 0 || day === 6)) return 'date';
    if (passengers < rule.minimumPassengers) return 'passengers';
    return null;
}
export function isKnownCatalogRoute(id: string): boolean {
    return !id.startsWith('review-') && (!id.startsWith('catalog-') || Object.hasOwn(rules, id));
}
