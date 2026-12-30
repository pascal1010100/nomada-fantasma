import { describe, expect, it } from 'vitest';
import { ghostRoute, ghostRouteLengthKm, ghostRouteStops } from './ghostRoute';

describe('North Shore reference route', () => {
  it('connects six towns continuously through five mapped ground segments', () => {
    expect(ghostRouteStops).toHaveLength(6);
    expect(ghostRoute.segments.map(segment => segment.kind)).toEqual(['trail', 'trail', 'road', 'road', 'road']);
    expect(ghostRouteLengthKm).toBeCloseTo(17.02, 1);
    ghostRoute.segments.forEach((segment, i) => {
      expect(segment.osmWayIds.length).toBeGreaterThan(0);
      expect(segment.coordinates.length).toBeGreaterThan(10);
      if (i) expect(segment.coordinates[0]).toEqual(ghostRoute.segments[i-1].coordinates.at(-1));
      for (const [lat, lng] of segment.coordinates) {
        expect(lat).toBeGreaterThan(14.6);
        expect(lat).toBeLessThan(14.9);
        expect(lng).toBeGreaterThan(-91.4);
        expect(lng).toBeLessThan(-91.1);
      }
    });
  });
});
