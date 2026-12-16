begin;

alter table public.reservations
  add column if not exists payment_status text not null default 'unpaid',
  add column if not exists payment_method text,
  add column if not exists payment_location text,
  add column if not exists quoted_total numeric(10,2),
  add column if not exists payment_amount numeric(10,2),
  add column if not exists payment_confirmed_at timestamptz,
  add column if not exists payment_updated_at timestamptz;

alter table public.shuttle_bookings
  add column if not exists payment_status text not null default 'unpaid',
  add column if not exists payment_method text,
  add column if not exists payment_location text,
  add column if not exists quoted_total numeric(10,2),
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

  if not exists (select 1 from pg_constraint where conname = 'reservations_manual_payment_evidence_check' and conrelid = 'public.reservations'::regclass) then
    alter table public.reservations
      add constraint reservations_manual_payment_evidence_check check (
        (quoted_total is null or quoted_total > 0)
        and (payment_location is null or payment_location in ('mandalas_pueblo', 'mandalas_hideout'))
        and (payment_status <> 'paid' or (
          payment_amount is not null and payment_amount > 0 and payment_confirmed_at is not null
          and payment_method is not null
          and (payment_method <> 'cash' or payment_location is not null)
        ))
      );
  end if;

  if not exists (select 1 from pg_constraint where conname = 'shuttle_bookings_manual_payment_evidence_check' and conrelid = 'public.shuttle_bookings'::regclass) then
    alter table public.shuttle_bookings
      add constraint shuttle_bookings_manual_payment_evidence_check check (
        (quoted_total is null or quoted_total > 0)
        and (payment_location is null or payment_location in ('mandalas_pueblo', 'mandalas_hideout'))
        and (payment_status <> 'paid' or (
          payment_amount is not null and payment_amount > 0 and payment_confirmed_at is not null
          and payment_method is not null
          and (payment_method <> 'cash' or payment_location is not null)
        ))
      );
  end if;

end $$;

create index if not exists idx_reservations_payment_status
  on public.reservations(payment_status);

create index if not exists idx_shuttle_bookings_payment_status
  on public.shuttle_bookings(payment_status);

-- Historical operational states are not evidence of payment. Do not synthesize paid status or confirmation timestamps.
-- Reception must reconcile legacy bookings against actual payment evidence.
update public.reservations
set
  payment_status = case
    when admin_notes ~* 'email:payment_instructions' then 'payment_requested'
    else payment_status
  end,
  payment_amount = coalesce(payment_amount, total_price),
  payment_updated_at = coalesce(payment_updated_at, updated_at, created_at)
where payment_status = 'unpaid';

update public.shuttle_bookings
set
  payment_status = case
    when admin_notes ~* 'email:payment_instructions' then 'payment_requested'
    else payment_status
  end,
  payment_amount = coalesce(
    payment_amount,
    case
      when price is null then null
      when type = 'private' then price
      else price * greatest(passengers, 1)
    end
  ),
  payment_updated_at = coalesce(payment_updated_at, created_at)
where payment_status = 'unpaid';

comment on column public.reservations.payment_status is 'Payment lifecycle for internal operations: unpaid, payment_requested, proof_received, paid, failed, refunded.';
comment on column public.reservations.payment_method is 'Payment method used or expected: bank_transfer, cash, card, other.';
comment on column public.reservations.payment_amount is 'Confirmed or expected payment amount in GTQ.';
comment on column public.reservations.payment_confirmed_at is 'Timestamp when payment was marked as confirmed.';

comment on column public.shuttle_bookings.payment_status is 'Payment lifecycle for internal operations: unpaid, payment_requested, proof_received, paid, failed, refunded.';
comment on column public.shuttle_bookings.payment_method is 'Payment method used or expected: bank_transfer, cash, card, other.';
comment on column public.shuttle_bookings.payment_amount is 'Confirmed or expected payment amount in GTQ.';
comment on column public.shuttle_bookings.payment_confirmed_at is 'Timestamp when payment was marked as confirmed.';

comment on column public.reservations.quoted_total is 'Reception-approved total in GTQ when no catalog total exists.';
comment on column public.shuttle_bookings.quoted_total is 'Reception-approved total in GTQ for the entire booking, not a per-passenger price.';
comment on column public.reservations.payment_location is 'Reception location for physical payments; required for cash.';
comment on column public.shuttle_bookings.payment_location is 'Reception location for physical payments; required for cash.';

commit;
