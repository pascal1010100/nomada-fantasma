begin;

alter table public.reservations
  add column if not exists payment_status text not null default 'unpaid',
  add column if not exists payment_method text,
  add column if not exists payment_amount numeric(10,2),
  add column if not exists payment_confirmed_at timestamptz,
  add column if not exists payment_updated_at timestamptz;

alter table public.shuttle_bookings
  add column if not exists payment_status text not null default 'unpaid',
  add column if not exists payment_method text,
  add column if not exists payment_amount numeric(10,2),
  add column if not exists payment_confirmed_at timestamptz,
  add column if not exists payment_updated_at timestamptz;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'reservations_payment_status_check'
      and conrelid = 'public.reservations'::regclass
  ) then
    alter table public.reservations
      add constraint reservations_payment_status_check
      check (payment_status in ('unpaid', 'payment_requested', 'proof_received', 'paid', 'failed', 'refunded'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'reservations_payment_method_check'
      and conrelid = 'public.reservations'::regclass
  ) then
    alter table public.reservations
      add constraint reservations_payment_method_check
      check (payment_method is null or payment_method in ('bank_transfer', 'cash', 'card', 'other'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'shuttle_bookings_payment_status_check'
      and conrelid = 'public.shuttle_bookings'::regclass
  ) then
    alter table public.shuttle_bookings
      add constraint shuttle_bookings_payment_status_check
      check (payment_status in ('unpaid', 'payment_requested', 'proof_received', 'paid', 'failed', 'refunded'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'shuttle_bookings_payment_method_check'
      and conrelid = 'public.shuttle_bookings'::regclass
  ) then
    alter table public.shuttle_bookings
      add constraint shuttle_bookings_payment_method_check
      check (payment_method is null or payment_method in ('bank_transfer', 'cash', 'card', 'other'));
  end if;
end $$;

create index if not exists idx_reservations_payment_status
  on public.reservations(payment_status);

create index if not exists idx_shuttle_bookings_payment_status
  on public.shuttle_bookings(payment_status);

-- Historical booking status is not evidence of payment.
-- Leave existing bookings unpaid until an operator verifies the actual transaction.
-- Do not infer payment amounts or confirmation timestamps from booking metadata.

comment on column public.reservations.payment_status is 'Payment lifecycle for internal operations: unpaid, payment_requested, proof_received, paid, failed, refunded.';
comment on column public.reservations.payment_method is 'Payment method used or expected: bank_transfer, cash, card, other.';
comment on column public.reservations.payment_amount is 'Confirmed or expected payment amount in GTQ.';
comment on column public.reservations.payment_confirmed_at is 'Timestamp when payment was marked as confirmed.';

comment on column public.shuttle_bookings.payment_status is 'Payment lifecycle for internal operations: unpaid, payment_requested, proof_received, paid, failed, refunded.';
comment on column public.shuttle_bookings.payment_method is 'Payment method used or expected: bank_transfer, cash, card, other.';
comment on column public.shuttle_bookings.payment_amount is 'Confirmed or expected payment amount in GTQ.';
comment on column public.shuttle_bookings.payment_confirmed_at is 'Timestamp when payment was marked as confirmed.';

commit;
