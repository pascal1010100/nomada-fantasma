import type { GuideRecommendation } from './ghost-recommendations';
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
    const width = Math.min(300, Math.max(0, bounds.right - bounds.left));
    const availableHeight = Math.max(0, bounds.bottom - bounds.top);
    const roomLeft = point.left - bounds.left - gap;
    const roomRight = bounds.right - (point.left + GHOST_SIZE) - gap;
    if (roomLeft >= width || roomRight >= width) {
        return {
            left: roomLeft > roomRight ? point.left - gap - width : point.left + GHOST_SIZE + gap,
            top: clamp(point.top + GHOST_SIZE / 2 - 125, bounds.top, bounds.bottom - Math.min(330, availableHeight)),
            width,
            maxHeight: Math.min(330, availableHeight),
        };
    }
    const above = Math.max(0, point.top - bounds.top - gap);
    const below = Math.max(0, bounds.bottom - point.top - GHOST_SIZE - gap);
    const left = clamp(point.left + GHOST_SIZE / 2 - width / 2, bounds.left, bounds.right - width);
    return above >= below
        ? { left, width, bottom: viewportHeight - point.top + gap, maxHeight: Math.min(330, above) }
        : { left, width, top: point.top + GHOST_SIZE + gap, maxHeight: Math.min(330, below) };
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

export type GuideContext = 'home' | 'shuttles' | 'map' | 'destinations' | 'tour' | 'contact';
export type GuideHelp = { context: GuideContext; action: { kind: 'answer' } | { kind: 'mapFilters' } | { kind: 'link'; href: string } };

/** One useful local answer, or a verified map filter. No generic navigation menu. */
export function guideHelp(pathname: string, locale: string): GuideHelp {
    const path = pathname.replace(new RegExp(`^/${locale === 'en' ? 'en' : 'es'}(?=/|$)`), '').replace(/\/$/, '') || '/';
    const answer = (context: GuideContext): GuideHelp => ({ context, action: { kind: 'answer' } });
    if (path === '/mapa') return { context: 'map', action: { kind: 'mapFilters' } };
    if (path === '/shuttles' || path.startsWith('/shuttles/')) return answer('shuttles');
    if (path.startsWith('/rutas-magicas/') && path.includes('/tours/')) return answer('tour');
    if (path === '/rutas-magicas' || path.startsWith('/rutas-magicas/')) return answer('destinations');
    if (path === '/contacto' || path === '/sobre-nosotros' || path.startsWith('/reservas') || path.startsWith('/reservar')) return answer('contact');
    return answer('home');
}

export type GhostGuidePageData = (
  | { kind: 'route'; pathname: string; name: string; schedule: string | null; variants: number; departures: number }
  | { kind: 'town'; pathname: string; name: string; townSlug: string; connection: string | null }
  | { kind: 'tour'; pathname: string; name: string; duration: string }
  | { kind: 'catalog'; pathname: string }
) & { recommendations?: GuideRecommendation[] };

/** Compact facts already rendered by the page. Do not abbreviate a schedule in a way that loses limitations. */
export function routeGuideData(pathname: string, name: string, schedules: string[][]): GhostGuidePageData {
  const departures = schedules.flatMap(entries => entries.map(entry => entry.trim()).filter(Boolean));
  return { kind: 'route', pathname, name, variants: schedules.length, departures: departures.length,
    schedule: schedules.length === 1 && departures.length === 1 && departures[0].length <= 100 ? departures[0] : null };
}

export function townGuideData(pathname: string, name: string, townSlug: string, connections: { route: string }[]): GhostGuidePageData {
  const connection = connections.map(item => item.route.trim()).find(route => route.length > 0 && route.length <= 90);
  return { kind: 'town', pathname, name, townSlug, connection: connection ?? null };
}

export function currentGuidePage(pathname: string, data: GhostGuidePageData | null) {
  return data?.pathname === pathname.replace(/\/$/, '') ? data : null;
}
