-- Additive migration. Historical paid rows remain untouched.
-- A verified GuateRaw receipt can identify at most one shuttle booking.
begin;
alter table public.shuttle_bookings
  add column payment_receipt_reference text;
alter table public.shuttle_bookings
  add constraint shuttle_bookings_payment_receipt_reference_format
  check (
    payment_receipt_reference is null or
    (payment_receipt_reference ~ '^[A-Z0-9][A-Z0-9_-]{2,79}$' and
     payment_status in ('paid', 'refunded') and payment_method is not null and
     payment_method = 'card' and payment_amount is not null and payment_amount > 0)
  );
create unique index shuttle_bookings_payment_receipt_reference_unique
  on public.shuttle_bookings (payment_receipt_reference)
  where payment_receipt_reference is not null;
comment on column public.shuttle_bookings.payment_receipt_reference is
  'Manually verified GuateRaw Recurrente receipt reference; never a new checkout. Historical unlinked receipts remain null.';
commit;
