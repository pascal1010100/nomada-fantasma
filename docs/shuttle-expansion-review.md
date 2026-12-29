# Shuttle catalog expansion — review only

The review view is at `/es/shuttles/revision-catalogo` (and `/en/shuttles/revision-catalogo`), on the dedicated preview branch. It lists 48 national service variants and 17 international variants separately. It is not served in production, is not indexed, and does not expose booking buttons, payment links, provider rates, or any provisional public prices.

The existing public route catalog and booking flow are untouched. The review dataset is a staging candidate, not a database migration. The commercial master and source references are kept privately, outside this public repository.

Before publishing any subset:
1. Verify ambiguous times, missing fares, meeting points, days, minimum passengers, and operator availability.
2. Approve a final per-person selling price for each variant; do not modify any existing booking's price or payment link.
3. Make the exact route/variant ID drive the booking lookup and enforce days and passenger minimums server-side, including overlapping departures.
4. Store final prices once and ensure the manual payment workflow does not add the legacy card percentage again.
5. Insert approved routes in isolated QA, preserving existing IDs and historical data; test a booking with all messages and payments disabled. Only after review migrate the approved set to production.
