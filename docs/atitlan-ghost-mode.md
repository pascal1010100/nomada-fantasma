# Modo Fantasma · editorial references (2026-12-30)

Four optional exploration references, separate from the practical map. These are not secret routes, commercial offerings, or guaranteed public access. Default mode retains the same 19 real public map places, and JSON-LD excludes the optional locations. Each has bilingual caution and a public information source; none offers a directions link. Map markers are purple. No changes to Supabase, shuttles, booking, or payment flows.

- Playa La Finca: exact published map pin from the travel report (Google place ID and matching plus code). Reports mention access concerns; no safe route or water quality is asserted. Confirm current conditions locally.
- Las Piedras: local directory and matching Plus Code, converted to cell center. Public footpath access can be ambiguous, so no route assertion.
- Isla de los Gatos: approximate geographic reference from GeoNames 3593063 / Mapcarta. Public tourism source reports private ownership. Do not offer landing, directions, or a visit.
- Cascada de Tzununá: OSM node 14412978501, corroborated by published description of a waterfall near Atitlan Organics. Grouped under Santa Cruz municipality, named for Tzununá; not verified to be Cascada Caracol, no trailhead or route guarantee.

Mobile UX: shorter header, responsive map height, map/list shortcuts, icon actions with accessible names, 44px minimum tap targets, and floating controls moved into two short horizontal groups on touch devices. Keep standard gestures and panoramic mode available. Retain canonical and language alternates.

Refined layout: a lightweight exploration toolbar replaces duplicate mode buttons on the map. Mobile visitors switch between Map and Places using an accessible segmented control; selecting a list entry returns to the map and opens its marker. The directory stays in the initial HTML and remains visible alongside the map on large screens. Map controls are reduced to zoom and orientation, reserving purple for Ghost Mode.
