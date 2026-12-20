import { describe, expect, it } from "vitest";
import { getMapTileSource } from "./tileSource";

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
