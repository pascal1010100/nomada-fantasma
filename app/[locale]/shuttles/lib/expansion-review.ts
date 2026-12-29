import candidateCatalog from '@/data/shuttles/expansion-review.json';
import { getDestinationImage } from '../utils/destinationImages';
import type { ShuttleRoute } from '@/types/shuttle';

export const expansionCatalog = candidateCatalog;

export function expansionReviewRoutes(locale: string, international = false): ShuttleRoute[] {
    const en = locale.startsWith('en');
    return expansionCatalog.filter(row => row.international === international).map(row => ({
        id: row.id,
        origin: row.origin,
        destination: row.destination,
        price: 0, // No approved sale price yet; never derive one from a supplier rate.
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
