import candidateCatalog from '@/data/shuttles/expansion-review.json';
import type { Database } from '@/types/database.types';
import { getDestinationImage } from '../utils/destinationImages';

type RouteInsert = Database['public']['Tables']['shuttle_routes']['Insert'];
type Candidate = typeof candidateCatalog[number];

export function catalogRouteId(candidate: Candidate): string {
    return candidate.id.replace(/^review-/, 'catalog-');
}

export function catalogRouteRules(id: string): Candidate | undefined {
    return candidateCatalog.find(candidate => catalogRouteId(candidate) === id);
}

// Prepares only an explicitly approved row. Does not write to any database.
export function prepareCatalogRoute(input: { candidateId: string; approvedPrice: number; agencyId: string }): RouteInsert {
    const candidate = candidateCatalog.find(row => row.id === input.candidateId);
    if (!candidate || candidate.international || candidate.needsVerification) {
        throw new Error('Route requires verification before activation');
    }
    if (!Number.isFinite(input.approvedPrice) || input.approvedPrice <= 0 || !input.agencyId.trim()) {
        throw new Error('Approved positive price and provider assignment required');
    }
    return {
        id: catalogRouteId(candidate),
        origin: candidate.origin,
        destination: candidate.destination,
        price: input.approvedPrice,
        schedule: candidate.schedule,
        duration: candidate.duration,
        image: getDestinationImage(candidate.destination),
        description: candidate.variant + ' · ' + candidate.description,
        type: 'shared',
        agency_id: input.agencyId,
    };
}

export function checkCatalogTrip(id: string, date: string, passengers: number): 'date' | 'passengers' | 'unavailable' | null {
    if (id.startsWith('review-')) return 'unavailable';
    if (!id.startsWith('catalog-')) return null; // Existing catalog unchanged.
    const candidate = catalogRouteRules(id);
    if (!candidate || candidate.international || candidate.needsVerification) return 'unavailable';
    const parsed = new Date(date + 'T12:00:00Z');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) return 'date';
    const day = parsed.getUTCDay();
    if (candidate.days === 'thu-sun' && day !== 4 && day !== 0) return 'date';
    if (candidate.days === 'weekdays' && (day === 0 || day === 6)) return 'date';
    if (passengers < candidate.minimumPassengers) return 'passengers';
    return null;
}
