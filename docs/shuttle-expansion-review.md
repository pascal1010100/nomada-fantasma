# Shuttle catalog expansion — review only

The review view is at `/es/shuttles/revision-catalogo` (and `/en/shuttles/revision-catalogo`), on the dedicated preview branch. It lists 48 national service variants and 17 international variants separately. It is not served in production, is not indexed, and does not expose booking buttons, payment links, provider rates, or any provisional prices in the public repository. The protected review preview may display proposed customer sale prices from the branch-scoped server variable `SHUTTLE_REVIEW_PRICE_PROPOSALS` (no live payment use).

The existing public route catalog and booking flow are untouched. The review dataset is a staging candidate, not a database migration. The commercial master and source references are kept privately, outside this public repository.

Before publishing any subset:
1. Verify ambiguous times, missing fares, meeting points, days, minimum passengers, and operator availability.
2. Approve a final per-person selling price for each variant; do not modify any existing booking's price or payment link.
3. Make the exact route/variant ID drive the booking lookup and enforce days and passenger minimums server-side, including overlapping departures.
4. Store final prices once and ensure the manual payment workflow does not add the legacy card percentage again.
5. Insert approved routes in isolated QA, preserving existing IDs and historical data; test a booking with all messages and payments disabled. Only after review migrate the approved set to production.

## National directions and booking preparation

The national review can be filtered by travel direction: 9 variants into Lake Atitlán, 28 out of the lake, 11 other connections. Origin and destination filters remain separate and incompatible selections reset when switching directions.

The booking request now includes the exact route identifier; requests from older clients must match an unambiguous route/schedule. New catalog rows use stable `catalog-*` IDs, and their minimum passengers and weekday rules are checked before writing a booking. `review-*` identifiers are never bookable.

`prepareCatalogRoute` builds an insert payload for an explicitly approved domestic route and requires a positive approved sale price and an agency assignment. It does not write to Supabase. Ambiguous and international variants remain blocked. Do not run any imports until commercial fees, final price semantics, agency assignment, QA database isolation and existing-route deduplication are verified. The existing production percentage calculation remains a separate release gate; no new approved prices have been imported.

Proposed prices are read from an optional JSON object keyed by exact review variant ID. Invalid or unknown prices are ignored, unpriced domestic variants remain “Price to confirm”, and international variants remain unpriced. The price proposals are private review configuration, not the source of approved production tariffs.
