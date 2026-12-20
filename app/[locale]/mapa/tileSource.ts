const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>';

const OSM_SOURCE = {
  id: "osm",
  provider: "osm",
  url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
  attribution: OSM_ATTRIBUTION,
} as const;

export function getMapTileSource(
  dark: boolean,
  apiKey?: string,
  mapTilerFailed = false,
) {
  const key = apiKey?.trim();

  if (!key || mapTilerFailed) return OSM_SOURCE;

  const style = dark ? "streets-v4-dark" : "streets-v4";
  return {
    id: style,
    provider: "maptiler",
    url: `https://api.maptiler.com/maps/${style}/256/{z}/{x}/{y}.png?key=${encodeURIComponent(key)}`,
    attribution: '&copy; <a href="https://www.maptiler.com/copyright/">MapTiler</a> | ' + OSM_ATTRIBUTION,
  } as const;
}

const OPENFREEMAP_ATTRIBUTION =
  '<a href="https://openfreemap.org/">OpenFreeMap</a> &copy; <a href="https://openmaptiles.org/">OpenMapTiles</a> | ' + OSM_ATTRIBUTION;

/**
 * Keep the raster fallback independent of the vector renderer so the map still
 * works on browsers without WebGL, or when an external service is unavailable.
 */
export function getMapBasemap(dark: boolean, apiKey?: string, primaryFailed = false) {
  if (primaryFailed) return OSM_SOURCE;
  if (apiKey?.trim()) return getMapTileSource(dark, apiKey);

  const style = dark ? "dark" : "liberty";
  return {
    id: `openfreemap-${style}`,
    provider: "openfreemap",
    style: `https://tiles.openfreemap.org/styles/${style}`,
    attribution: OPENFREEMAP_ATTRIBUTION,
  } as const;
}
