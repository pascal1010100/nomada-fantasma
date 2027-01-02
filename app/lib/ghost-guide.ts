import type { PublicGuideFact } from './ghost-public-facts';
import type { GuideRecommendation } from './ghost-recommendations';
export type GuidePosition = { x: number; y: number };
export type GuideBounds = { left: number; top: number; right: number; bottom: number };
export type GuidePoint = { left: number; top: number };
export const GHOST_SIZE = 56;
export const DEFAULT_GHOST_POSITION: GuidePosition = { x: 1, y: 1 };
export const DRAG_THRESHOLD = 7;

export type GhostViewportRect = { left: number; top: number; right: number; bottom: number };
export type GhostViewportLayout = { bounds: GuideBounds; viewportHeight: number; anchor: GuidePoint };

/** The fixed CSS containing block and visual viewport can update on different
 * frames during mobile toolbar animation. Fit to their intersection so the
 * launcher is never translated below/right of either visible edge. */
export function ghostViewportLayout(
    fixed: GhostViewportRect,
    visual: GhostViewportRect,
    safe: { left: number; top: number; right: number; bottom: number },
    navBottom: number,
): GhostViewportLayout {
    const leftEdge = Math.max(fixed.left, visual.left);
    const topEdge = Math.max(fixed.top, visual.top);
    const rightEdge = Math.min(fixed.right, visual.right);
    const bottomEdge = Math.min(fixed.bottom, visual.bottom);
    const right = Math.max(leftEdge + GHOST_SIZE, rightEdge - safe.right);
    const bottom = Math.max(topEdge + GHOST_SIZE, bottomEdge - safe.bottom);
    const left = Math.min(leftEdge + safe.left, right - GHOST_SIZE);
    const top = Math.min(Math.max(topEdge + safe.top, navBottom + 16), bottom - GHOST_SIZE);
    return {
        viewportHeight: fixed.bottom,
        anchor: {left: fixed.right - safe.right - GHOST_SIZE, top: fixed.bottom - safe.bottom - GHOST_SIZE},
        bounds: {left, top, right, bottom},
    };
}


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
export type GuidePanelMode = 'help' | 'map' | 'search' | 'browse' | 'discovery' | 'detail' | 'mapSearch';
const panelSizes: Record<GuidePanelMode,{width:number;height:number}> = {
  help:{width:320,height:400}, map:{width:320,height:350}, discovery:{width:340,height:480}, detail:{width:340,height:480}, mapSearch:{width:320,height:480},
  search:{width:320,height:480}, browse:{width:340,height:440},
};
/** Fit the content state to the real visual viewport, never the launcher's
 * hitbox. A dragged launcher can use either adjacent side or above/below. */
export function guidePanelPlacement(point: GuidePoint, bounds: GuideBounds, viewportHeight: number, mode: GuidePanelMode='help'): GuidePanelPlacement {
    const gap=10;
    const target=panelSizes[mode];
    const width=Math.min(target.width,Math.max(0,bounds.right-bounds.left));
    const roomLeft=point.left-bounds.left-gap;
    const roomRight=bounds.right-(point.left+GHOST_SIZE)-gap;
    const above=Math.max(0,point.top-bounds.top-gap);
    const below=Math.max(0,bounds.bottom-point.top-GHOST_SIZE-gap);
    const sideRoom=Math.max(roomLeft,roomRight);
    // Prefer the full comfortable width. In shallow landscape, a narrower
    // adjacent side is more useful than a very short strip above the ghost.
    const useSide=sideRoom>=width || (sideRoom>=240 && Math.max(above,below)<230);
    if(useSide) {
      const sideWidth=Math.min(width,sideRoom);
      const left=roomLeft>roomRight?point.left-gap-sideWidth:point.left+GHOST_SIZE+gap;
      // Anchor to the near edge of the launcher instead of centering on the
      // target maximum height (which moves when search or map mode changes).
      const topAnchor=clamp(point.top,bounds.top,bounds.bottom-GHOST_SIZE);
      const bottomAnchor=clamp(point.top+GHOST_SIZE,bounds.top+GHOST_SIZE,bounds.bottom);
      return bottomAnchor-bounds.top>=bounds.bottom-topAnchor
        ? {left,width:sideWidth,bottom:viewportHeight-bottomAnchor,maxHeight:Math.min(target.height,bottomAnchor-bounds.top)}
        : {left,width:sideWidth,top:topAnchor,maxHeight:Math.min(target.height,bounds.bottom-topAnchor)};
    }
    const left=clamp(point.left+GHOST_SIZE/2-width/2,bounds.left,bounds.right-width);
    return above>=below
      ? {left,width,bottom:viewportHeight-point.top+gap,maxHeight:Math.min(target.height,above)}
      : {left,width,top:point.top+GHOST_SIZE+gap,maxHeight:Math.min(target.height,below)};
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
  | { kind: 'map'; pathname: string; name: string; visiblePlaces: number; focus: 'banks'|'docks'|'both'|'other'|'all'; selectedName?:string; nearbyCount?:number }
) & { recommendations?: GuideRecommendation[]; facts?: PublicGuideFact[] };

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
