import { describe, expect, it } from "vitest";
import { getMapBasemap, getMapTileSource } from "./tileSource";

describe("getMapTileSource", () => {
  it.each([undefined, "", "  "])("uses OpenStreetMap without a configured key (%s)", (key) => {
    const source = getMapTileSource(true, key);
    expect(source.provider).toBe("osm");
    expect(source.url).toBe("https://tile.openstreetmap.org/{z}/{x}/{y}.png");
    expect(source.attribution).toContain("OpenStreetMap contributors");
    expect(source.attribution).not.toContain("MapTiler");
  });

  it.each([
    [false, "streets-v4"],
    [true, "streets-v4-dark"],
  ] as const)("selects the matching MapTiler style (dark=%s)", (dark, style) => {
    const source = getMapTileSource(dark, " public-test/key ");
    expect(source.provider).toBe("maptiler");
    expect(source.url).toBe(`https://api.maptiler.com/maps/${style}/256/{z}/{x}/{y}.png?key=public-test%2Fkey`);
    expect(source.attribution).toContain("MapTiler");
    expect(source.attribution).toContain("OpenStreetMap contributors");
  });

  it("switches to OpenStreetMap after a MapTiler tile request fails", () => {
    expect(getMapTileSource(true, "public-test-key", true)).toEqual(getMapTileSource(false));
  });
});

describe("getMapBasemap", () => {
  it.each([
    [false, "liberty"],
    [true, "dark"],
  ] as const)("uses OpenFreeMap without a key (dark=%s)", (dark, style) => {
    const source = getMapBasemap(dark);
    expect(source).toMatchObject({
      provider: "openfreemap",
      style: `https://tiles.openfreemap.org/styles/${style}`,
    });
    expect(source.attribution).toContain("OpenFreeMap");
    expect(source.attribution).toContain("OpenMapTiles");
    expect(source.attribution).toContain("OpenStreetMap contributors");
  });

  it("honors an explicitly configured licensed MapTiler key", () => {
    expect(getMapBasemap(true, "test-key")).toEqual(getMapTileSource(true, "test-key"));
  });

  it.each([undefined, "test-key"])("uses the independent raster fallback when the primary fails", (key) => {
    expect(getMapBasemap(true, key, true)).toEqual(getMapTileSource(false));
  });
});
