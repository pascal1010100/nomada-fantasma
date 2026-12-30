// Loopback-only PostgREST fixture for server-rendered map and shuttle browser tests.
// It never accesses Supabase or the network outside localhost.
import { createServer } from "node:http";
import { mapPlaces, inactiveMapPlace } from "./fixtures/map-places.mjs";

const port = Number(process.env.NF_QA_SUPABASE_PORT || 3101);
const server = createServer((request, response) => {
  const url = new URL(request.url || "/", "http://127.0.0.1");
  const send = (status, data) => {
    response.writeHead(status, { "content-type": "application/json" });
    response.end(JSON.stringify(data));
  };
  if (request.method !== "GET" && request.method !== "HEAD") return send(405, { message: "Read-only QA fixture" });
  if (url.pathname === "/health") return send(200, { ready: true });
  if (url.pathname === "/rest/v1/shuttle_routes") return send(200, [{
    id: "san-pedro-lanquin-night", origin: "San Pedro La Laguna", destination: "Lanquín (Semuc Champey)",
    price: 545, schedule: ["20:00 → 06:30 (día siguiente)"], duration: "10.5 horas", image: "", type: "shared",
    description: "Diario. Salida Talanquera, sin recogida de hotel. Paso por Antigua sin cambio de unidad; llegada al estacionamiento de buses."
  }]);
  if (url.pathname !== "/rest/v1/places") return send(404, { code: "PGRST205", message: "This table is not part of the read-only QA fixture" });
  const rows = [...mapPlaces, inactiveMapPlace];
  const active = url.searchParams.get("is_active");
  const result = active === "eq.true" ? rows.filter(row => row.is_active) : rows;
  return send(200, result.sort((a, b) => a.name.localeCompare(b.name)));
});
server.listen(port, "127.0.0.1", () => console.log("Local map fixture ready"));
