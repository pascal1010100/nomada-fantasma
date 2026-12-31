export type GuidePosition = { x: number; y: number };
export type GuideBounds = { left: number; top: number; right: number; bottom: number };
export type GuidePoint = { left: number; top: number };
export const GHOST_SIZE = 56;
export const DEFAULT_GHOST_POSITION: GuidePosition = { x: 1, y: 1 };
export const DRAG_THRESHOLD = 7;

function clamp(value: number, min: number, max: number) {
    return Math.min(Math.max(value, min), Math.max(min, max));
}

export function normalizeGhostPosition(value: unknown): GuidePosition {
    if (!value || typeof value !== 'object') return DEFAULT_GHOST_POSITION;
    const { x, y } = value as Partial<GuidePosition>;
    if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)) return DEFAULT_GHOST_POSITION;
    return { x: clamp(x, 0, 1), y: clamp(y, 0, 1) };
}

export function pointFromPosition(position: GuidePosition, bounds: GuideBounds): GuidePoint {
    const p = normalizeGhostPosition(position);
    return {
        left: bounds.left + (Math.max(0, bounds.right - bounds.left - GHOST_SIZE)) * p.x,
        top: bounds.top + (Math.max(0, bounds.bottom - bounds.top - GHOST_SIZE)) * p.y,
    };
}

export function positionFromPoint(point: GuidePoint, bounds: GuideBounds): GuidePosition {
    const width = Math.max(0, bounds.right - bounds.left - GHOST_SIZE);
    const height = Math.max(0, bounds.bottom - bounds.top - GHOST_SIZE);
    const x = clamp(point.left - bounds.left, 0, width);
    const y = clamp(point.top - bounds.top, 0, height);
    return { x: width ? x / width : 0, y: height ? y / height : 0 };
}

export function hasDragged(startX: number, startY: number, x: number, y: number) {
    return Math.hypot(x - startX, y - startY) >= DRAG_THRESHOLD;
}

export type GuidePanelPlacement = { left: number; width: number; maxHeight: number; top?: number; bottom?: number };
export function guidePanelPlacement(point: GuidePoint, bounds: GuideBounds, viewportHeight: number): GuidePanelPlacement {
    const gap = 10;
    const width = Math.min(344, Math.max(0, bounds.right - bounds.left));
    const availableHeight = Math.max(0, bounds.bottom - bounds.top);
    const roomLeft = point.left - bounds.left - gap;
    const roomRight = bounds.right - (point.left + GHOST_SIZE) - gap;
    if (roomLeft >= width || roomRight >= width) {
        return {
            left: roomLeft > roomRight ? point.left - gap - width : point.left + GHOST_SIZE + gap,
            top: clamp(point.top + GHOST_SIZE / 2 - 190, bounds.top, bounds.bottom - Math.min(404, availableHeight)),
            width,
            maxHeight: Math.min(404, availableHeight),
        };
    }
    const above = Math.max(0, point.top - bounds.top - gap);
    const below = Math.max(0, bounds.bottom - point.top - GHOST_SIZE - gap);
    const left = clamp(point.left + GHOST_SIZE / 2 - width / 2, bounds.left, bounds.right - width);
    return above >= below
        ? { left, width, bottom: viewportHeight - point.top + gap, maxHeight: Math.min(404, above) }
        : { left, width, top: point.top + GHOST_SIZE + gap, maxHeight: Math.min(404, below) };
}

/** Small, non-interactive greeting avoids the launcher and the safe-area edges. */
export function guideNudgePlacement(point: GuidePoint, bounds: GuideBounds) {
    const gap = 10;
    const width = Math.min(172, Math.max(0, bounds.right - bounds.left));
    const height = 48;
    const leftRoom = point.left - bounds.left - gap;
    const rightRoom = bounds.right - point.left - GHOST_SIZE - gap;
    if (leftRoom >= width || rightRoom >= width) {
        return {
            left: leftRoom > rightRoom ? point.left - width - gap : point.left + GHOST_SIZE + gap,
            top: clamp(point.top + 4, bounds.top, bounds.bottom - height),
            width,
        };
    }
    return {
        left: clamp(point.left + GHOST_SIZE / 2 - width / 2, bounds.left, bounds.right - width),
        top: clamp(point.top - bounds.top >= height + gap ? point.top - height - gap : point.top + GHOST_SIZE + gap, bounds.top, bounds.bottom - height),
        width,
    };
}

export type GuideActionId = 'shuttles' | 'schedule' | 'destinations' | 'map' | 'howItWorks' | 'contact' | 'tour';
export type GuideAction = { id: GuideActionId; href: string };
export type GuideContext = 'home' | 'shuttles' | 'map' | 'destinations' | 'contact';

/** Only public, existing routes; never pass URL parameters or reservations to a provider. */
export function guideActions(pathname: string, locale: string): { context: GuideContext; actions: GuideAction[] } {
    const base = locale === 'en' ? '/en' : '/es';
    const path = pathname.replace(/^\/(?:es|en)(?=\/|$)/, '').replace(/\/$/, '') || '/';
    const shuttles: GuideAction = { id: 'shuttles', href: base + '/shuttles' };
    const destinations: GuideAction = { id: 'destinations', href: base + '/rutas-magicas' };
    const map: GuideAction = { id: 'map', href: base + '/mapa' };
    const howItWorks: GuideAction = { id: 'howItWorks', href: base + '/sobre-nosotros' };
    if (path === '/shuttles' || path.startsWith('/shuttles/')) {
        const schedule: GuideAction = { id: 'schedule', href: path === '/shuttles' ? base + '/shuttles#nf-shuttle-search' : base + path + '#route-options' };
        return { context: 'shuttles', actions: [schedule, path === '/shuttles' ? map : shuttles, howItWorks] };
    }
    if (path === '/mapa') return { context: 'map', actions: [destinations, shuttles, howItWorks] };
    if (path === '/rutas-magicas' || path.startsWith('/rutas-magicas/')) {
        const first: GuideAction = path.includes('/tours/') ? { id: 'tour', href: base + path + '#tour-reservation' } : map;
        return { context: 'destinations', actions: [first, shuttles, path === '/rutas-magicas' ? howItWorks : destinations] };
    }
    if (path === '/contacto' || path === '/sobre-nosotros' || path.startsWith('/reservas') || path.startsWith('/reservar')) {
        return { context: 'contact', actions: [shuttles, destinations, path === '/sobre-nosotros' ? { id: 'contact', href: base + '/contacto' } : howItWorks] };
    }
    return { context: 'home', actions: [shuttles, destinations, map] };
}
