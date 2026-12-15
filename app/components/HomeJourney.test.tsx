import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import HomeJourney, { type JourneyLabels, type JourneyTown } from "./HomeJourney";

vi.mock("next/image", () => ({
  default: (props: { src: string }) => <span aria-hidden="true" data-image-src={props.src} />,
}));

afterEach(cleanup);

const towns: JourneyTown[] = [
  { slug: "san-pedro", title: "San Pedro La Laguna", summary: "Volcano and coffee", image: "/images/rutas/atitlan.jpg" },
  { slug: "san-juan", title: "San Juan La Laguna", summary: "Art and textiles", image: "/images/rutas/san-juan.jpg" },
];
const labels: JourneyLabels = {
  choose: "Choose a town", lakeTitle: "Lake Atitlán", lakeSummary: "Explore the lake",
  explore: "Explore experiences", allDestinations: "All destinations", onMap: "View map",
};

describe.each(["es", "en"])("Home journey in %s", locale => {
  it("keeps image, description and both destinations in sync when a town changes", () => {
    const { container } = render(<HomeJourney locale={locale} towns={towns} labels={labels} />);
    expect(screen.getByRole("button", { name: "San Pedro La Laguna" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "San Juan La Laguna" }));
    expect(screen.getByRole("button", { name: "San Pedro La Laguna" }).getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByRole("button", { name: "San Juan La Laguna" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("heading", { name: "San Juan La Laguna" })).toBeTruthy();
    expect(screen.getByText("Art and textiles")).toBeTruthy();
    expect(container.querySelector("[data-image-src]")?.getAttribute("data-image-src")).toBe(towns[1].image);
    expect(screen.getByRole("link", { name: "Explore experiences" }).getAttribute("href")).toBe("/" + locale + "/rutas-magicas/lago-atitlan/san-juan#town-exploration");
    expect(screen.getByRole("link", { name: "View map" }).getAttribute("href")).toBe("/" + locale + "/mapa?town=san-juan");
  });

  it("remains useful when the active catalog is empty", () => {
    render(<HomeJourney locale={locale} towns={[]} labels={labels} />);
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(screen.getByRole("heading", { name: "Lake Atitlán" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Explore experiences" }).getAttribute("href")).toBe("/" + locale + "/rutas-magicas/lago-atitlan");
    expect(screen.getByRole("link", { name: "All destinations" }).getAttribute("href")).toBe("/" + locale + "/rutas-magicas");
  });
});
