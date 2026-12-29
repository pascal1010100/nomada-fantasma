import type { ShuttleRoute } from '@/types/shuttle';

export type LakeDirection = 'all' | 'arrival' | 'departure' | 'other';
export const lakePlaces = new Set(['San Pedro La Laguna', 'Panajachel (Atitlán)']);

export function lakeDirection(route: Pick<ShuttleRoute, 'origin' | 'destination'>): Exclude<LakeDirection, 'all'> {
    const fromLake = lakePlaces.has(route.origin);
    const toLake = lakePlaces.has(route.destination);
    if (toLake && !fromLake) return 'arrival';
    if (fromLake && !toLake) return 'departure';
    return 'other';
}
