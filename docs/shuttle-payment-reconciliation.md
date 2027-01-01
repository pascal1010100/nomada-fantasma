# Manual shuttle receipt reconciliation

This operation records a real, already-received GuateRaw/Recurrente card payment. It never issues a checkout, charges a card, sends a notification, pays an agency, or confirms a reservation.

- Existing requested/proof-received card payments retain the exact saved requested amount.
- Unpaid/failed bookings use the original stored price snapshot and its original pricing policy. Historical Q425/person × 2 = Q850 base + original 12% = Q952. New final-price bookings use their original final price without adding a fee.
- An operator checks the merchant, receipt, customer, and amount in Recurrente, then enters the exact amount and receipt reference. Missing/incorrect receipts or amounts are rejected. Confirmed/refunded payment histories remain untouched.
- A nullable, normalized GuateRaw receipt reference has a unique partial index. This protects receipts recorded through this workflow. Existing paid rows remain unchanged, with unknown receipt references, and must not be inferred or silently backfilled. Reconciliation of old receipt histories is a separate reviewed operation.
- Compare-and-set protects against concurrent payment, quote, status and operational-note changes. The provider's payment and seat confirmation remain separate manual steps.

## Deployment and rollback

The additive database migration must be reviewed, tested against isolated PostgreSQL/QA, and applied to the exact intended production project **before** a separately authorized application deployment. Never apply it from a preview or automatically from this PR. Preview deployments cannot use the payment mutation route; use local test fixtures only. If the app needs rollback, roll back the code first and retain the additive receipt field/index until reviewed, preserving newly recorded receipts.

## Financial accounting next step

The current schema records a customer amount, not actual agency payment, payment processor or intermediary fees. A profit calculation would be misleading if any input is missing. A separate financial reconciliation design should store actual agency cost and payment date/reference, actual processor fee and settlement reference, actual intermediary fee and settlement date/reference, and the responsible operator. Net profit must be calculated only when all required figures are confirmed; otherwise display 'Pendiente de conciliación'. No assumed commission amount, no duplicated supplier payout, and no current catalog price substitutions for historical bookings.
