# Notification worker hardening - phase 1

Scope: existing worker only. No schema migration, deployment, schedule change,
customer email, or production data operation is performed by this patch.

- Claim a due job using an atomic conditional update on id, status and attempts.
  A worker that loses the claim does not dispatch.
- Fence result updates on processing status, attempt number and lease timestamp.
- Page past exhausted failures before selecting a batch, using stable ordering.
- Expired processing leases are moved to cancelled with an explicit quarantine
  reason. This is NOT a business cancellation of the reservation. Delivery can
  be uncertain after a timeout; operators must reconcile with Plunk before retry.
- Do not report exactly-once email delivery. Provider-level idempotency and
  acknowledgement reconciliation remain separate follow-up work.

Local policy tests: `node --experimental-strip-types --test scripts/notification-queue.regression.mjs`.
These exercise the worker with a memory store, not real PostgREST concurrency.
The existing Vitest integration test is adapted for conditional claim/finalization.
Full TypeScript, Vitest and build verification must run in repository CI.

Still outstanding before calling notifications reliable end to end:

1. Persist contact inquiries and their notification intent transactionally.
2. Persist booking notification intents in the same transaction as bookings.
3. Reconcile Plunk accepted/delivered/bounced events, and ambiguous timeouts.
4. Protect provider requests against duplicates with per-recipient idempotency.
5. Validate actual production schema, RLS, credentials and scheduler access.
6. Choose a processing interval supported by the deployed plan. Existing daily
   cron is unchanged. Never increase concurrency against the old worker.

Release gate: this branch must not be merged/deployed until CI passes and the
quarantine state is visible and understood by operations. Verify in a test
database that conditional updates return no row to a losing worker, expired
leases are fenced, and exhausted jobs do not starve eligible work. Do not reset
cancelled jobs wholesale: reconcile each unknown delivery first.
