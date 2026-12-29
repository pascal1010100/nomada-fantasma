# Shuttle final-price release candidate

This branch contains no approved selling prices, provider costs or customer data. The public catalog reads Supabase for routes/prices; configure the server-only SHUTTLE_FINAL_PRICE_CATALOG environment variable as a JSON map of exact route IDs to reconciled final selling prices. Set it only when the corresponding manual GuateRaw product and catalog row have been verified. Existing unconfigured route IDs retain the legacy price convention until migrated; new catalog-prefixed route IDs require a matching configured price and a verified operating rule. Inconsistent configured rows are excluded from the public catalog and new reservations return a conflict rather than silently adding a fee.

Preserve historical booking snapshots and payment records. A legacy booking with no recorded price cannot be repriced automatically from the live catalog. Existing signed links remain validated against their original recorded amounts.

Before release:
1. Verify the private approved price/configuration map and products; review current route rows and unique variants (exact ID, schedule, day and passenger minimum).
2. Apply staged catalog data only to the isolated QA database. Configure only its preview; verify no real credentials, transaction or email is used.
3. Verify browse in both locales, exact route and visible final price snapshot on reservation, manual GuateRaw amount, email and payment-review amount, and legacy quote compatibility.
4. Coordinate production config and catalog deployment; do not make unapproved updates or add review data to public routes. Validate the primary domain afterwards. Never modify pending historical links.
