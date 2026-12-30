import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import HomeJourney, { type JourneyLabels, type JourneyTown } from "./HomeJourney";

vi.mock("./HomeLandscape", () => ({ default: (props: { image: string }) => <span data-image-src={props.image} /> }));

vi.mock("next/image", () => ({
  default: (props: { src: string }) => <span aria-hidden="true" data-image-src={props.src} />,
}));

afterEach(cleanup);

const towns: JourneyTown[] = [
  { slug: "san-pedro", title: "San Pedro La Laguna", summary: "Volcano and coffee", image: "/images/rutas/atitlan.jpg", experiences: [{ slug: "sunrise", title: "Sunrise", image: "/images/rutas/atitlan.jpg", duration: "4 h", price: null }] },
  { slug: "san-juan", title: "San Juan La Laguna", summary: "Art and textiles", image: "/images/rutas/san-juan.jpg" },
];
const labels: JourneyLabels = {
  choose: "Choose a town", lakeTitle: "Lake Atitlán", lakeSummary: "Explore the lake",
  explore: "Explore experiences", allDestinations: "All destinations", onMap: "View map",
  eyebrow: "Follow the signal", title: "Find your side", intro: "Explore Atitlán", scroll: "Enter",
  navigation: "Your journey", chapters: ["Explore", "Experience", "Move on"],
  experienceTitle: "Go and live it", experienceCopy: "Local activities", emptyExperiences: "Discover the town",
  meetTown: "Meet the town", from: "From", moveTitle: "Keep going", moveCopy: "Your next destination",
  transportTitle: "Shuttles", transportCopy: "Transport", mapTitle: "Find your way", mapCopy: "Places",
  pause: "Pause landscape", play: "Play landscape",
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
    const territory = container.querySelector('[data-territory="explorer"]');
    expect(territory?.getAttribute("data-territory-town")).toBe("san-juan");
    expect(territory?.querySelector('[data-territory-point="san-pedro"]')?.getAttribute("data-active")).toBe("false");
    expect(territory?.querySelector('[data-territory-point="san-juan"]')?.getAttribute("data-active")).toBe("true");
  });

  it("keeps activity links in the selected town and never invents a missing price", () => {
    const { container } = render(<HomeJourney locale={locale} towns={towns} labels={labels} />);
    const activity = container.querySelector("[data-home-experience]");
    expect(activity?.getAttribute("href")).toBe("/" + locale + "/rutas-magicas/lago-atitlan/san-pedro/tours/sunrise");
    expect(activity?.textContent).not.toContain("Q0");
    expect(activity?.textContent).not.toContain("From");
    fireEvent.click(screen.getByRole("button", { name: "San Juan La Laguna" }));
    expect(container.querySelectorAll("[data-home-experience]")).toHaveLength(0);
    expect(screen.getByRole("link", { name: "Meet the town" }).getAttribute("href")).toBe("/" + locale + "/rutas-magicas/lago-atitlan/san-juan#town-exploration");
  });

  it("does not invent a cartographic point for an unknown town", () => {
    const unknown = { slug: "other-town", title: "Other town", summary: "Explore", image: towns[0].image };
    const { container } = render(<HomeJourney locale={locale} towns={[unknown]} labels={labels} />);
    expect(container.querySelector('[data-territory="explorer"]')?.getAttribute("data-territory-town")).toBe("other-town");
    expect(container.querySelectorAll("[data-territory-point]")).toHaveLength(0);
    expect(screen.getByRole("heading", { name: "Other town" })).toBeTruthy();
  });

  it("remains useful when the active catalog is empty", () => {
    const { container } = render(<HomeJourney locale={locale} towns={[]} labels={labels} />);
    expect(container.querySelectorAll("[data-town-choice]")).toHaveLength(0);
    expect(screen.getByRole("heading", { name: "Lake Atitlán" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Explore experiences" }).getAttribute("href")).toBe("/" + locale + "/rutas-magicas/lago-atitlan");
    expect(screen.getByRole("link", { name: "All destinations" }).getAttribute("href")).toBe("/" + locale + "/rutas-magicas");
  });
});
