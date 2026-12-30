import data from '@/data/map/atitlan-ghost-route.json';

export type GhostRouteSegment = {
  id: string;
  fromTown: string;
  toTown: string;
  kind: 'trail' | 'road';
  lengthKm: number;
  coordinates: [number, number][];
  osmWayIds: number[];
};

export const ghostRoute = {
  ...data,
  segments: data.segments as GhostRouteSegment[],
};

export const ghostRouteStops = ['Santa Cruz', 'Jaibalito', 'Tzununá', 'San Marcos', 'San Pablo', 'San Juan'];
export const ghostRouteLengthKm = ghostRoute.segments.reduce((sum, segment) => sum + segment.lengthKm, 0);
