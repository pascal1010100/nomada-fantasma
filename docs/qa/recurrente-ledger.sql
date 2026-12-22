-- MANUAL QA-ONLY migration. Do not apply to Nómada Fantasma production.
-- Requires the existing reservations/shuttle_bookings schema and payment columns.
begin;

create table if not exists public.recurrente_qa_checkouts (
  id uuid primary key default gen_random_uuid(),
  sandbox_id text not null check (sandbox_id like 'sbx_%'),
  request_kind text not null check (request_kind in ('tour','guide','shuttle')),
  request_id uuid not null,
  base_amount_cents integer not null check (base_amount_cents > 0),
  total_amount_cents integer not null check (total_amount_cents >= 500),
  checkout_id text unique,
  checkout_url text,
  status text not null default 'creating' check (status in ('creating','ready','failed','paid','review_required')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (sandbox_id, request_kind, request_id)
);

create table if not exists public.recurrente_qa_webhook_events (
  message_id text primary key,
  sandbox_id text not null,
  checkout_id text not null references public.recurrente_qa_checkouts(checkout_id),
  intent_id text not null,
  event_type text not null check (event_type in ('intent.succeeded','intent.failed')),
  amount_cents integer not null,
  received_at timestamptz not null default now(),
  unique(sandbox_id, intent_id, event_type)
);

alter table public.recurrente_qa_checkouts enable row level security;
alter table public.recurrente_qa_webhook_events enable row level security;
revoke all on public.recurrente_qa_checkouts, public.recurrente_qa_webhook_events from anon, authenticated;
grant select, insert, update on public.recurrente_qa_checkouts to service_role;
grant select, insert on public.recurrente_qa_webhook_events to service_role;

create or replace function public.recurrente_qa_begin_checkout(
  p_sandbox_id text, p_kind text, p_request_id uuid
) returns jsonb language plpgsql security invoker set search_path = public as $$
declare
  a public.recurrente_qa_checkouts%rowtype;
  base numeric;
  base_cents integer;
  booking_status text;
  payment_status_v text;
begin
  if p_kind not in ('shuttle','tour','guide') then raise exception 'Invalid QA kind'; end if;
  -- Lock the QA booking while selecting the price and the stable checkout attempt.
  if p_kind = 'shuttle' then
    select case when type = 'private' then price else price * greatest(coalesce(passengers,1),1) end,
      status, payment_status into base, booking_status, payment_status_v
      from public.shuttle_bookings where id = p_request_id for update;
  else
    select total_price, status, payment_status into base, booking_status, payment_status_v
      from public.reservations where id = p_request_id and reservation_type = p_kind for update;
  end if;
  if not found then raise exception 'QA booking not found'; end if;
  select * into a from public.recurrente_qa_checkouts
    where sandbox_id = p_sandbox_id and request_kind = p_kind and request_id = p_request_id;
  if found then
    if a.status not in ('paid','review_required') and (coalesce(booking_status,'') in ('cancelled','canceled','completed','rejected') or payment_status_v in ('paid','refunded') or base is null or round(base * 100) <> a.base_amount_cents) then
      raise exception 'Existing QA checkout needs reconciliation';
    end if;
    return to_jsonb(a);
  end if;
  if booking_status in ('cancelled','canceled','completed','rejected') or payment_status_v in ('paid','refunded')
    then raise exception 'QA booking is not payable'; end if;
  if base is null or base <= 0 or base > 1000000 then raise exception 'Missing/invalid QA price'; end if;
  base_cents := round(base * 100)::integer;
  insert into public.recurrente_qa_checkouts(sandbox_id,request_kind,request_id,base_amount_cents,total_amount_cents)
    values(p_sandbox_id,p_kind,p_request_id,base_cents,round(base_cents::numeric * 1.12)::integer)
    on conflict(sandbox_id,request_kind,request_id) do nothing;
  select * into strict a from public.recurrente_qa_checkouts
    where sandbox_id = p_sandbox_id and request_kind = p_kind and request_id = p_request_id;
  return to_jsonb(a);
end; $$;

create or replace function public.recurrente_qa_attach_checkout(
  p_attempt_id uuid, p_checkout_id text, p_checkout_url text
) returns void language plpgsql security invoker set search_path = public as $$
declare a public.recurrente_qa_checkouts%rowtype;
begin
  select * into strict a from public.recurrente_qa_checkouts where id = p_attempt_id for update;
  if a.checkout_id is not null and a.checkout_id <> p_checkout_id then
    raise exception 'Conflicting checkout ID';
  end if;
  if p_checkout_id not like 'ch_%' or p_checkout_url not like 'https://app.recurrente.com/checkout-session/%'
    then raise exception 'Invalid checkout association'; end if;
  update public.recurrente_qa_checkouts set checkout_id=p_checkout_id, checkout_url=p_checkout_url,
    status=case when status='creating' then 'ready' else status end, updated_at=now() where id=p_attempt_id;
end; $$;

create or replace function public.recurrente_qa_apply_event(
  p_message_id text, p_sandbox_id text, p_checkout_id text, p_intent_id text,
  p_event_type text, p_amount_cents integer
) returns text language plpgsql security invoker set search_path = public as $$
declare
  a public.recurrente_qa_checkouts%rowtype;
  affected integer;
  result_status text;
begin
  select * into strict a from public.recurrente_qa_checkouts
    where sandbox_id = p_sandbox_id and checkout_id = p_checkout_id for update;
  if a.total_amount_cents <> p_amount_cents or p_event_type not in ('intent.succeeded','intent.failed')
    then raise exception 'Invalid QA event'; end if;
  insert into public.recurrente_qa_webhook_events(message_id,sandbox_id,checkout_id,intent_id,event_type,amount_cents)
    values(p_message_id,p_sandbox_id,p_checkout_id,p_intent_id,p_event_type,p_amount_cents) on conflict do nothing;
  if not found then return 'duplicate'; end if;

  -- A delayed failure never downgrades a successful or review-required payment.
  if a.status in ('paid','review_required') then return a.status; end if;
  if p_event_type = 'intent.failed' then
    update public.recurrente_qa_checkouts set status='failed', updated_at=now() where id=a.id;
    return 'failed';
  end if;

  -- Only the isolated QA database. Payment confirmation is independent from booking confirmation.
  -- If the booking was cancelled or paid elsewhere, reconcile manually; do not overwrite it.
  if a.request_kind = 'shuttle' then
    update public.shuttle_bookings set payment_status='paid', payment_method='card',
      payment_amount=a.total_amount_cents::numeric/100, payment_confirmed_at=now(), payment_updated_at=now()
      where id=a.request_id and coalesce(status,'') not in ('cancelled','canceled','completed','rejected')
      and payment_status not in ('paid','refunded')
      and round((case when type = 'private' then price else price * greatest(coalesce(passengers,1),1) end) * 100) = a.base_amount_cents;
  else
    update public.reservations set payment_status='paid', payment_method='card',
      payment_amount=a.total_amount_cents::numeric/100, payment_confirmed_at=now(), payment_updated_at=now()
      where id=a.request_id and reservation_type=a.request_kind
      and coalesce(status,'') not in ('cancelled','canceled','completed','rejected')
      and payment_status not in ('paid','refunded')
      and round(total_price * 100) = a.base_amount_cents;
  end if;
  get diagnostics affected = row_count;
  result_status := case when affected = 1 then 'paid' else 'review_required' end;
  update public.recurrente_qa_checkouts set status=result_status, updated_at=now() where id=a.id;
  return result_status;
end; $$;

revoke all on function public.recurrente_qa_begin_checkout(text,text,uuid) from public, anon, authenticated;
revoke all on function public.recurrente_qa_attach_checkout(uuid,text,text) from public, anon, authenticated;
revoke all on function public.recurrente_qa_apply_event(text,text,text,text,text,integer) from public, anon, authenticated;
grant execute on function public.recurrente_qa_begin_checkout(text,text,uuid) to service_role;
grant execute on function public.recurrente_qa_attach_checkout(uuid,text,text) to service_role;
grant execute on function public.recurrente_qa_apply_event(text,text,text,text,text,integer) to service_role;
commit;
