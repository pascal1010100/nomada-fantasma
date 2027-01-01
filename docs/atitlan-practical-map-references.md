# Atitlán practical map references · 30 December 2026

Initial expansion: 12 publicly located docks and ATMs in Panajachel, San Juan La Laguna, San Marcos La Laguna, Santiago Atitlán and Santa Cruz La Laguna. The seven existing visible production pins are not overwritten.

The reviewed source dataset is `data/map/atitlan-reference-places.json`. It records stable ID, town, category, local/English labels, coordinates, source URL, corroborating sources, coordinate method and desk-review date. Coordinates are cartographic reference positions, not GPS field observations. Plus codes are decoded as centers of their published cells. Cash stocks, fees, opening hours, exact boat departures and access cannot be guaranteed; do not infer them from directory hours or reviews.

Docks use named OpenStreetMap ferry-terminal nodes where available and the operator/INGUAT map for corroboration. Map UI attributes OpenStreetMap contributors and exposes the source for each editorial pin. Cash machines use public listing coordinates/Plus Codes; official bank-network locations and local guidance are supporting evidence where applicable. Santa Cruz's CECAP ATM is listed in Banco Promerica's 5B directory and coordinates are close to CECAP. The two San Marcos ATM listings are less than 6 m apart and represented by one reference, not two. Do not add neighboring ATMs or bank branches with only a town-level address.

## Data architecture

The Supabase `places` catalog remains authoritative for managed records. The initial schema constrains town_slug to San Pedro, and production schema access was unavailable during this expansion. Instead of modifying that constraint blindly or placing duplicate database rows, the server composes the reviewed reference catalog with the existing active database rows. Canonical town aliases, type, normalized title and a 20 m proximity threshold prevent duplicate editorial pins when the corresponding managed record exists. No database writes, payment changes, or mock business locations are included. The fallback is explicitly labeled if the live catalog is unavailable.

After access returns, inspect current schema and active/inactive rows, then plan a single canonical multi-town catalog and migrate only validated points. Retire matching editorial entries when migrated or if an operator removes/corrects a place. The 31 December health extension uses a dedicated healthcare category in the editorial catalog without changing the DB enum. No services/hours are guaranteed. Pharmacy locations remain out of scope until verified.

References are desk-reviewed on 2026-12-30; confirm cash access and transport access in person before marking them as field-verified.

## Search and AI discoverability
The map's Spanish and English canonicals remain unchanged, with all public point names in the server-rendered directory. The unfiltered directory emits CollectionPage/ItemList structured data using only the same public places, coordinates and reference URLs; filtered views preserve the clean canonical without advertising hidden entries. Direct location and source links are accessible without opening a marker. Both language versions link directly to their town guides and the public shuttle catalog. This is an indexable travel reference, not a guarantee of search rankings, AI citations, or operation of any listed place.

## Healthcare extension · 31 December 2026
Five desk-reviewed references: public health centres Panajachel, San Pedro and Santa Cruz, Hospital Nacional in Sololá (existing location; new hospital under development), and private nonprofit Hospitalito Atitlán in Santiago. Each record cites a geographic source and corroborating facility evidence. San Pedro's OSM location is supported by its road listing and DCA district report; Santa Cruz's published coordinate and named plus-code agree, also corroborated by Waze and USAC. These are map references not field checks; no emergency status, free care, or 24-hour availability claims. No unsupported coordinates for San Juan, San Marcos or Jaibalito. Existing ATM references already cover five towns; San Pedro database pins retained. 
