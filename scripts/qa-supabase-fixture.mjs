// Loopback-only PostgREST fixture for server-rendered browser tests.
// Synthetic fixtures; never imported by the application or written to Supabase.
import { createServer } from "node:http";
import { mapPlaces, inactiveMapPlace } from "./fixtures/map-places.mjs";

const port = Number(process.env.NF_QA_SUPABASE_PORT || 3101);
const towns = [
  { id: "qa-town-san-pedro", slug: "san-pedro", title: "San Pedro La Laguna" },
  { id: "qa-town-santiago", slug: "santiago", title: "Santiago Atitlán" },
].map((town, index) => ({
  ...town, summary: "Synthetic browser QA town", cover_image: "/images/placeholder.svg",
  wifi_rating: 0, rating: 0, vibe: "", highlights: [], full_description: "Browser QA fixture",
  weather: {}, activities: [], transport_schedule: [], services: { atms: [], essentials: [] },
  guides: [], is_active: true, sort_order: index,
}));

const server = createServer((request, response) => {
  const url = new URL(request.url || "/", "http://127.0.0.1");
  const send = (status, data) => {
    response.writeHead(status, { "content-type": "application/json" });
    response.end(JSON.stringify(data));
  };
  if (request.method !== "GET" && request.method !== "HEAD") return send(405, { message: "Read-only QA fixture" });
  if (url.pathname === "/health") return send(200, { ready: true });
  const active = url.searchParams.get("is_active");
  let rows;
  if (url.pathname === "/rest/v1/places") {
    rows = [...mapPlaces, inactiveMapPlace].sort((a, b) => a.name.localeCompare(b.name));
  } else if (url.pathname === "/rest/v1/towns") {
    const slug = url.searchParams.get("slug");
    rows = towns.filter(town => {
      if (slug?.startsWith("eq.")) return town.slug === slug.slice(3);
      if (slug?.startsWith("neq.")) return town.slug !== slug.slice(4);
      return true;
    });
  } else if (url.pathname === "/rest/v1/tours" || url.pathname === "/rest/v1/guides" || url.pathname === "/rest/v1/guide_services") {
    // The application must still render its native local experience catalog
    // when no database-backed tours or guides exist.
    rows = [];
  } else {
    return send(404, { code: "PGRST205", message: "This table is not part of the browser QA fixture" });
  }
  const result = active === "eq.true" ? rows.filter(row => row.is_active) : rows;
  if (request.headers.accept?.includes("application/vnd.pgrst.object+json")) {
    return result.length === 1 ? send(200, result[0]) : send(406, { code: "PGRST116", message: "Expected one row" });
  }
  return send(200, result);
});
server.listen(port, "127.0.0.1", () => console.log("Local browser QA fixture ready"));
