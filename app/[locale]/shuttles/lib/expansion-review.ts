import candidateCatalog from '@/data/shuttles/expansion-review.json';
import { getDestinationImage } from '../utils/destinationImages';
import type { ShuttleRoute } from '@/types/shuttle';

export const expansionCatalog = candidateCatalog;

export function parseReviewPriceProposals(raw?: string): Readonly<Record<string, number>> {
    if (!raw) return {};
    try {
        const values: unknown = JSON.parse(raw);
        if (!values || typeof values !== 'object' || Array.isArray(values)) return {};
        const record = values as Record<string, unknown>;
        return Object.fromEntries(expansionCatalog.filter(row => !row.international).flatMap(row => {
            const value = record[row.id];
            return typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= 100000
                ? [[row.id, value]] : [];
        }));
    } catch {
        return {};
    }
}

// Prices are optional, proposed sale prices supplied by the review server only.
// They never create DB rows or modify the live catalog.
export function expansionReviewRoutes(locale: string, international = false, proposals: Readonly<Record<string, number>> = {}): ShuttleRoute[] {
    const en = locale.startsWith('en');
    return expansionCatalog.filter(row => row.international === international).map(row => ({
        id: row.id,
        origin: row.origin,
        destination: row.destination,
        price: international ? 0 : proposals[row.id] ?? 0, // Proposed prices for review only.
        schedule: row.schedule,
        duration: row.duration,
        image: getDestinationImage(row.destination),
        type: 'shared',
        description: row.variant.replace(/Primera clase/g, en ? 'First class' : 'Primera clase')
            .replace(/Lujo/g, en ? 'Luxury' : 'Lujo')
            .replace(/Vía/g, en ? 'Via' : 'Vía')
            .replace(/Directo/g, en ? 'Direct' : 'Directo') + ' · '
            + (en ? row.descriptionEn : row.description)
            + (row.needsVerification ? (en ? ' · Pending additional verification.' : ' · Pendiente de verificación adicional.') : ''),
    }));
}
