import type { ShuttleRoute } from '@/types/shuttle';
import catalogRules from '@/data/shuttles/catalog-rules.json';

export type PickupPresentation =
    | { kind: 'fixed'; location: string }
    | { kind: 'address' }
    | { kind: 'pending' };

// Fixed departure points must be supported by the current supplier description,
// not by a destination name or a historic pickup promise.
const fixedDepartures: Readonly<Record<string, { evidence: RegExp; location: string }>> = {
    'san-pedro-lanquin-night': { evidence: /salida Talanquera, sin recogida de hotel/i, location: 'Talanquera, San Pedro La Laguna' },
    'catalog-pana-antigua': { evidence: /punto de encuentro frente a Socialtel Atitlán/i, location: 'Frente a Socialtel Atitlán, Panajachel' },
    'catalog-pana-guatemala': { evidence: /salida frente a Socialtel Atitlán/i, location: 'Frente a Socialtel Atitlán, Panajachel' },
    'catalog-pana-lanquin': { evidence: /salida Socialtel Atitlán/i, location: 'Socialtel Atitlán, Panajachel' },
    'catalog-pana-paredon': { evidence: /salida frente a Socialtel Atitlán/i, location: 'Frente a Socialtel Atitlán, Panajachel' },
    'catalog-pana-flores-first': { evidence: /salida Socialtel;/i, location: 'Socialtel Atitlán, Panajachel' },
    'catalog-pana-flores-luxury': { evidence: /salida Socialtel;/i, location: 'Socialtel Atitlán, Panajachel' },
    'catalog-paredon-pana': { evidence: /salida Super 24/i, location: 'Super 24, El Paredón' },
    'catalog-paredon-sp': { evidence: /salida Super 24/i, location: 'Super 24, El Paredón' },
    'catalog-chichi-antigua': { evidence: /salida Hotel Santo Tomás/i, location: 'Hotel Santo Tomás, Chichicastenango' },
    'catalog-chichi-xela': { evidence: /salida Hotel Santo Tomás/i, location: 'Hotel Santo Tomás, Chichicastenango' },
};

export function getPickupPresentation(shuttle: Pick<ShuttleRoute, 'id' | 'description'>): PickupPresentation {
    if (shuttle.id === 'custom-private') return { kind: 'address' };
    const description = shuttle.description ?? '';
    const fixed = Object.hasOwn(fixedDepartures, shuttle.id) ? fixedDepartures[shuttle.id] : undefined;
    if (fixed?.evidence.test(description)) return { kind: 'fixed', location: fixed.location };
    // Only ask for an address when the route actually advertises a pickup option.
    if (/recogida en hoteles|recogemos en hoteles|se recoge en hoteles|recogida Camino Real zona 10/i.test(description)) return { kind: 'address' };
    return { kind: 'pending' };
}

export function pickupForRequest(pickup: PickupPresentation, address: string, locale = 'es'): string {
    const english = locale.startsWith('en');
    if (pickup.kind === 'fixed') return english ? pickup.location.replace(/^Frente a /, 'Opposite ') : pickup.location;
    if (pickup.kind === 'pending') return english ? 'Meeting point to be confirmed' : 'Punto de encuentro por confirmar';
    return address.trim();
}

export function minimumShuttlePassengers(id: string): number {
    const rules: Readonly<Record<string, { minimumPassengers: number }>> = catalogRules;
    return Object.hasOwn(rules, id) ? rules[id].minimumPassengers : 1;
}

export function shuttlePriceSummary(shuttle: Pick<ShuttleRoute, 'id' | 'type' | 'price' | 'finalPrice'>, passengers: number) {
    if (shuttle.id === 'custom-private' || shuttle.type !== 'shared' || !Number.isFinite(shuttle.price) || shuttle.price <= 0) return null;
    const perPerson = true;
    const total = Math.round(shuttle.price * passengers * 100) / 100;
    return { total, unit: shuttle.price, perPerson, final: shuttle.finalPrice === true };
}
