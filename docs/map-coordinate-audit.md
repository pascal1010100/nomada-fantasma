# Atitlán map coordinate audit — 2026-12-23

Source: public, server-rendered `/es/mapa` catalog from production and preview. Nine active rows, all originally assigned to San Pedro. Raw coordinates were compared to public cartographic references; not field-surveyed.

| Place | Before (lat, lng) | Reference | Action |
|---|---|---|---|
| Banrural San Pedro | 14.692, -91.271 | 14.6911125, -91.271359375 | Correct matching Waze listing MPRH+CFR (~106 m); confirm actual branch locally |
| Embarcadero de San Pedro | 14.69503445, -91.27404193 | 14.69504, -91.274 | Retain (~5 m), clarify destination Panajachel |
| Inicio Sendero Volcán San Pedro | 14.6885, -91.279 | Entrance not resolved | Withhold pending local entrance GPS |
| Mandala’s Hostal | 14.69457707, -91.27295792 | MPVG+RR | Retain (~3 m) |
| Mandalas Hideout | 14.68274302, -91.25923327 | MPMR+38 | Retain (~8 m) |
| Mirador San Pedro | 14.7005, -91.275 | No exact access pin confirmed | Withhold pending local confirmation |
| Sababa Restaurant | 14.6922, -91.2705 | 14.69419, -91.27402 | Correct (~439 m) |
| Selina Atitlan (SP area) | 14.691, -91.2698 | 14.74255, -91.16125 | Rename Socialtel Atitlán; move to Panajachel (~13.0 km) |
| Zoola San Pedro | 14.6917, -91.2714 | 14.69576, -91.27074 | Correct (~457 m) |

Sources:
- https://www.waze.com/es/live-map/directions/gt/solola/san-pedro-la-laguna/banrural-san-pedro?to=place.ChIJ8XZ3bsi1joURopcJueBgDz8
- https://mapcarta.com/es/N4060499095 (Panajachel dock)
- https://www.mandalashostels.com/es/guia (both properties)
- https://mapcarta.com/es/N4663758906 (Sababa)
- https://mapcarta.com/es/N4351210607 (Zoola)
- https://mapcarta.com/es/W403928607 and https://www.selina.com/atitlan.html (Socialtel)
- https://turismo-sigap.conap.gob.gt/rutas-turisticas/ruta-de-volcanes-paisaje-y-cultura-altiplano/cuenca-del-lago-de-atitlan-volcan-san-pedro/ (trailhead)

## Reconciliation
Direct Supabase SQL is currently permission-blocked. The application applies conservative, exact-ID/old-coordinate repairs only to active public places. A new database coordinate automatically supersedes the repair. This is a transitional compatibility safeguard, not a new catalog. No DB rows were modified in this PR.

Once access is restored:
1. Query `public.places` including source, address, last_verified_at, and current town_slug check; verify current rows and constraints.
2. Replace the San Pedro-only constraint with a validated relation to canonical towns after checking existing slugs and schema.
3. Apply the documented location changes, record source URLs and date of cartographic review; do not mark GPS field verification without local confirmation. For two uncertain pins, deactivate them until exact access locations are confirmed.
4. Verify public catalog, remove the transitional mapping from code, and re-run unit and browser tests.

The micro-route viewpoint corrections are separate from database location rows. Never apply a generic geocoder result to a similarly named place without matching its identity and municipality.
