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
