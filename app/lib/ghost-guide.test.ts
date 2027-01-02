import { describe, expect, it } from 'vitest';
import { DEFAULT_GHOST_POSITION, GHOST_SIZE, currentGuidePage, ghostViewportLayout, guideHelp, guideNudgePlacement, guidePanelPlacement, hasDragged, normalizeGhostPosition, pointFromPosition, positionFromPoint, routeGuideData, townGuideData } from './ghost-guide';

describe('Ghost guide position', () => {
  const bounds = { left: 12, top: 76, right: 378, bottom: 832 };
  it('clamps unsafe positions and accepts valid persisted ratios', () => {
    expect(normalizeGhostPosition(null)).toEqual(DEFAULT_GHOST_POSITION);
    expect(normalizeGhostPosition({ x: NaN, y: 0.4 })).toEqual(DEFAULT_GHOST_POSITION);
    expect(normalizeGhostPosition({ x: -0.3, y: 1.7 })).toEqual({ x: 0, y: 1 });
    expect(normalizeGhostPosition({ x: 0.4, y: 0.6 })).toEqual({ x: 0.4, y: 0.6 });
  });
  it('keeps the whole control within the usable viewport', () => {
    expect(pointFromPosition(DEFAULT_GHOST_POSITION, bounds)).toEqual({ left: bounds.right - GHOST_SIZE, top: bounds.bottom - GHOST_SIZE });
    expect(positionFromPoint({ left: 600, top: -400 }, bounds)).toEqual({ x: 1, y: 0 });
    expect(positionFromPoint({ left: -50, top: 945 }, bounds)).toEqual({ x: 0, y: 1 });
  });
  it('preserves intentional interior release without snapping to edges', () => {
    const nearEdge = { left: 25, top: 200 };
    const middle = { left: 160, top: 420 };
    expect(pointFromPosition(positionFromPoint(nearEdge, bounds), bounds)).toEqual(nearEdge);
    expect(pointFromPosition(positionFromPoint(middle, bounds), bounds)).toEqual(middle);
  });
  it('places the greeting inside the viewport without covering the trigger', () => {
    for (const position of [{x:0,y:0},{x:.5,y:.5},{x:1,y:1}]) {
      const point = pointFromPosition(position,bounds);
      const nudge = guideNudgePlacement(point,bounds);
      expect(nudge.left).toBeGreaterThanOrEqual(bounds.left);
      expect(nudge.left+nudge.width).toBeLessThanOrEqual(bounds.right);
      expect(nudge.top).toBeGreaterThanOrEqual(bounds.top);
      expect(nudge.top+48).toBeLessThanOrEqual(bounds.bottom);
      expect(nudge.left+nudge.width<=point.left || nudge.left>=point.left+56 || nudge.top+48<=point.top || nudge.top>=point.top+56).toBe(true);
    }
  });
  it('never follows stale oversized visual geometry below the current fixed block', () => {
    const fixed = {left:0,top:0,right:390,bottom:740};
    const visual = {left:0,top:0,right:390,bottom:812};
    const safe = {left:16,top:16,right:16,bottom:16};
    const layout = ghostViewportLayout(fixed,visual,safe,72);
    expect(pointFromPosition(DEFAULT_GHOST_POSITION,layout.bounds)).toEqual(layout.anchor);
    expect(layout.bounds.bottom).toBe(724);
  });
  it('clamps to the visual viewport while the fixed containing block lags', () => {
    const fixed = {left:0,top:0,right:430,bottom:900};
    const visual = {left:20,top:35,right:410,bottom:730};
    const safe = {left:16,top:16,right:22,bottom:30};
    const layout = ghostViewportLayout(fixed,visual,safe,70);
    for(const position of [DEFAULT_GHOST_POSITION,{x:0,y:0},{x:.5,y:.5}]){
      const point=pointFromPosition(position,layout.bounds);
      expect(point.left).toBeGreaterThanOrEqual(36);
      expect(point.top).toBeGreaterThanOrEqual(86);
      expect(point.left+GHOST_SIZE).toBeLessThanOrEqual(388);
      expect(point.top+GHOST_SIZE).toBeLessThanOrEqual(700);
    }
    expect(pointFromPosition(DEFAULT_GHOST_POSITION,layout.bounds).top).toBeLessThan(layout.anchor.top);
  });
  it('avoids pushing the launcher below the viewport when the nav is tall', () => {
    const box={left:0,top:0,right:390,bottom:200};
    const safe={left:16,top:16,right:16,bottom:16};
    const layout=ghostViewportLayout(box,box,safe,180);
    const point=pointFromPosition(DEFAULT_GHOST_POSITION,layout.bounds);
    expect(point.top+GHOST_SIZE).toBe(184);
    expect(point.top).toBe(layout.anchor.top);
  });
  it('separates tap and drag', () => {
    expect(hasDragged(0, 0, 3, 3)).toBe(false);
    expect(hasDragged(0, 0, 8, 0)).toBe(true);
  });
  it('keeps the desktop side anchor stable when panel content mode changes',()=>{
    const b={left:16,top:80,right:1424,bottom:884};
    const point=pointFromPosition(DEFAULT_GHOST_POSITION,b);
    const map=guidePanelPlacement(point,b,900,'map');
    const search=guidePanelPlacement(point,b,900,'mapSearch');
    expect(map.bottom).toBe(search.bottom);
    expect(map.left).toBe(search.left);
    expect(search.maxHeight).toBeGreaterThan(map.maxHeight);
    const upper=pointFromPosition({x:1,y:0},b);
    expect(guidePanelPlacement(upper,b,900,'map').top).toBe(guidePanelPlacement(upper,b,900,'mapSearch').top);
  });
  it('anchors the panel away from the trigger and clamps all edges at phone and desktop widths', () => {
    for (const width of [320, 390, 430, 1440]) {
      const b = { left: 12, top: 76, right: width - 12, bottom: 800 };
      for (const mode of ['help','map','search','browse','discovery','detail','mapSearch'] as const) for (const position of [{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }]) {
        const point = pointFromPosition(position, b);
        const panel = guidePanelPlacement(point, b, 812, mode);
        expect(panel.left).toBeGreaterThanOrEqual(b.left);
        expect(panel.left + panel.width).toBeLessThanOrEqual(b.right);
        expect(panel.maxHeight).toBeGreaterThan(0);
        const top = panel.top ?? 812 - panel.bottom! - panel.maxHeight;
        expect(top).toBeGreaterThanOrEqual(b.top);
        expect(top + panel.maxHeight).toBeLessThanOrEqual(b.bottom);
        expect(panel.left+panel.width<=point.left || panel.left>=point.left+56 || top+panel.maxHeight<=point.top || top>=point.top+56).toBe(true);
      }
    }
  });
});
describe('Ghost guide contextual help', () => {
  it('uses useful localized contextual answers rather than generic menu links', () => {
    expect(guideHelp('/es', 'es')).toEqual({context:'home',action:{kind:'answer'}});
    expect(guideHelp('/en/shuttles', 'en').context).toBe('shuttles');
    expect(guideHelp('/es/shuttles/san-pedro-antigua', 'es').context).toBe('shuttles');
    expect(guideHelp('/en/mapa', 'en')).toEqual({context:'map',action:{kind:'mapFilters'}});
    expect(guideHelp('/es/rutas-magicas/lago-atitlan/san-pedro/tours/example', 'es').context).toBe('tour');
    expect(guideHelp('/es/rutas-magicas/lago-atitlan/san-pedro', 'es').context).toBe('destinations');
    expect(guideHelp('/en/contacto', 'en').context).toBe('contact');
  });
});

describe('Public page-specific facts', () => {
  it('keeps the complete published schedule only when there is a single concise departure', () => {
    expect(routeGuideData('/es/shuttles/route','A → B',[['20:00 → 06:30 (día siguiente)']])).toEqual({kind:'route',pathname:'/es/shuttles/route',name:'A → B',variants:1,departures:1,schedule:'20:00 → 06:30 (día siguiente)'});
    expect(routeGuideData('/en/shuttles/route','A → B',[['First'],['Luxury']])).toMatchObject({variants:2,departures:2,schedule:null});
    expect(routeGuideData('/en/shuttles/route','A → B',[['One','Two']])).toMatchObject({variants:1,departures:2,schedule:null});
    expect(routeGuideData('/en/shuttles/route','A → B',[['x'.repeat(101)]])).toMatchObject({schedule:null});
  });
  it('uses only a public town connection name and suppresses stale page data', () => {
    const data = townGuideData('/es/rutas-magicas/lago-atitlan/san-pedro','San Pedro','san-pedro',[{route:'Lanchas a Panajachel'}]);
    expect(data).toMatchObject({name:'San Pedro',townSlug:'san-pedro',connection:'Lanchas a Panajachel'});
    expect(currentGuidePage(data.pathname,data)).toBe(data);
    expect(currentGuidePage('/es/shuttles',data)).toBeNull();
    expect(currentGuidePage('/en/rutas-magicas/lago-atitlan/san-pedro',data)).toBeNull();
    expect(townGuideData('/es/town','Town','town',[])).toMatchObject({connection:null});
  });
});
