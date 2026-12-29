-- MANUAL REVIEW ONLY. Do not apply to production until QA and pricing review are complete.
begin;
create table public.guateraw_verified_quotes (
 request_id uuid primary key references public.shuttle_bookings(id),
 booking_amount_cents integer not null check(booking_amount_cents>0),
 final_amount_cents integer not null check(final_amount_cents>=500),
 approved_by text not null, approved_at timestamptz not null default now(),
 pricing_version text not null check(pricing_version='fixed-final-v1')
);
alter table public.guateraw_verified_quotes enable row level security;
revoke all on public.guateraw_verified_quotes from anon,authenticated;
grant select,insert,update on public.guateraw_verified_quotes to service_role;
create table public.guateraw_checkout_attempts (
 id uuid primary key default gen_random_uuid(), request_id uuid not null unique references public.shuttle_bookings(id),
 account_id text not null check(account_id='ac_ugu8pnjj'),
 base_cents integer not null check(base_cents>0), total_cents integer not null check(total_cents>=500),
 departure_time text not null, trip_date text not null, pickup text, recipient text not null, actor text not null, checkout_id text unique, checkout_url text,
 status text not null default 'creating' check(status in ('creating','ready','paid','failed','review_required')),
 created_at timestamptz not null default now()
);
create table public.guateraw_payment_outbox (
 attempt_id uuid primary key references public.guateraw_checkout_attempts(id),
 recipient text not null, subject text, delivery_status text not null default 'pending' check(delivery_status in ('pending','dispatching','queued','needs_review','cancelled')),
 provider_message_id text, created_at timestamptz not null default now()
);
create table public.guateraw_payment_events (
 message_id text primary key, checkout_id text not null references public.guateraw_checkout_attempts(checkout_id),
 intent_id text not null, event_type text not null, unique(intent_id,event_type),
 created_at timestamptz not null default now()
);
alter table public.guateraw_checkout_attempts enable row level security;
alter table public.guateraw_payment_outbox enable row level security;
alter table public.guateraw_payment_events enable row level security;
revoke all on public.guateraw_checkout_attempts,public.guateraw_payment_outbox,public.guateraw_payment_events from anon,authenticated;
grant select,insert,update on public.guateraw_checkout_attempts,public.guateraw_payment_outbox,public.guateraw_payment_events to service_role;
create function public.guateraw_begin(p_request_id uuid,p_account_id text,p_departure_time text,p_actor text) returns jsonb language plpgsql security invoker set search_path=public as $$
declare b public.shuttle_bookings%rowtype; a public.guateraw_checkout_attempts%rowtype; q public.guateraw_verified_quotes%rowtype; base integer;
begin
 select * into strict b from public.shuttle_bookings where id=p_request_id for update;
 if p_account_id <> 'ac_ugu8pnjj' or p_departure_time !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then raise exception 'Invalid merchant/availability'; end if;
 base:=round((case when b.type='private' then b.price else b.price*greatest(coalesce(b.passengers,1),1) end)*100);
 if b.status is distinct from 'processing' or b.travel_date::date < (now() at time zone 'America/Guatemala')::date or base is null or base < 500 or b.customer_email is null then raise exception 'Booking unavailable'; end if;
 select * into a from public.guateraw_checkout_attempts where request_id=b.id;
 if found then
   if a.base_cents <> base or a.trip_date <> b.travel_date::text or a.pickup is distinct from b.pickup_location or a.recipient<>lower(trim(b.customer_email)) or a.departure_time<>p_departure_time or a.status not in ('creating','ready') then raise exception 'Reconciliation required'; end if;
   return to_jsonb(a);
 end if;
 if coalesce(b.payment_status,'unpaid') not in ('unpaid') then raise exception 'Payment already exists'; end if;
 -- No legacy price inference: require a verified final total already including internal costs.
 select * into strict q from public.guateraw_verified_quotes where request_id=b.id for update;
 if q.booking_amount_cents<>base then raise exception 'Verified quote stale'; end if;
 insert into public.guateraw_checkout_attempts(request_id,account_id,base_cents,total_cents,departure_time,trip_date,pickup,recipient,actor)
 values(b.id,p_account_id,base,q.final_amount_cents,p_departure_time,b.travel_date::text,b.pickup_location,lower(trim(b.customer_email)),p_actor) returning * into a;
 return to_jsonb(a);
end $$;
create function public.guateraw_attach(p_attempt_id uuid,p_checkout_id text,p_checkout_url text) returns void language plpgsql security invoker set search_path=public as $$
declare a public.guateraw_checkout_attempts%rowtype; b public.shuttle_bookings%rowtype;
begin
 select * into strict a from public.guateraw_checkout_attempts where id=p_attempt_id for update;
 select * into strict b from public.shuttle_bookings where id=a.request_id for update;
 if a.checkout_id is not null then
   if a.checkout_id<>p_checkout_id or a.checkout_url<>p_checkout_url then raise exception 'Conflicting checkout'; end if;
   return;
 end if;
 if b.status is distinct from 'processing' or coalesce(b.payment_status,'unpaid')<>'unpaid' or b.travel_date::text<>a.trip_date or b.pickup_location is distinct from a.pickup or lower(trim(b.customer_email))<>a.recipient or
    round((case when b.type='private' then b.price else b.price*greatest(coalesce(b.passengers,1),1) end)*100) is distinct from a.base_cents then raise exception 'Booking changed'; end if;
 if p_checkout_id not like 'ch_%' or p_checkout_url not like 'https://app.recurrente.com/checkout-session/%' then raise exception 'Invalid checkout reference'; end if;
 update public.guateraw_checkout_attempts set checkout_id=p_checkout_id,checkout_url=p_checkout_url,status='ready' where id=a.id;
 update public.shuttle_bookings set payment_status='payment_requested',payment_method='card',payment_amount=a.total_cents::numeric/100,payment_updated_at=now(),travel_time=a.departure_time::time where id=b.id;
 insert into public.guateraw_payment_outbox(attempt_id,recipient) values(a.id,a.recipient);
end $$;
create function public.guateraw_apply(p_message_id text,p_checkout_id text,p_intent_id text,p_event_type text,p_amount integer) returns text language plpgsql security invoker set search_path=public as $$
declare a public.guateraw_checkout_attempts%rowtype; affected integer;
begin
 select * into strict a from public.guateraw_checkout_attempts where checkout_id=p_checkout_id for update;
 if a.total_cents<>p_amount or p_event_type not in ('intent.succeeded','intent.failed') then raise exception 'Invalid event'; end if;
 insert into public.guateraw_payment_events(message_id,checkout_id,intent_id,event_type) values(p_message_id,p_checkout_id,p_intent_id,p_event_type) on conflict do nothing;
 if not found then return 'duplicate'; end if;
 if a.status in ('paid','review_required') then return a.status; end if;
 if p_event_type='intent.failed' then return 'failed'; end if;
 perform set_config('nomada.guateraw_verified_payment',a.id::text,true);
 update public.shuttle_bookings set payment_status='paid',payment_method='card',payment_amount=a.total_cents::numeric/100,payment_confirmed_at=now(),payment_updated_at=now()
 where id=a.request_id and status='processing' and payment_status='payment_requested' and payment_method='card' and payment_amount=a.total_cents::numeric/100
 and travel_date::text=a.trip_date and pickup_location is not distinct from a.pickup and lower(trim(customer_email))=a.recipient
 and travel_time::text in (a.departure_time,a.departure_time||':00')
 and travel_date::date >= (now() at time zone 'America/Guatemala')::date
 and round((case when type='private' then price else price*greatest(coalesce(passengers,1),1) end)*100)=a.base_cents
 and exists(select 1 from public.guateraw_verified_quotes q where q.request_id=a.request_id and q.final_amount_cents=a.total_cents and q.booking_amount_cents=a.base_cents);
 get diagnostics affected=row_count;
 update public.guateraw_checkout_attempts set status=case when affected=1 then 'paid' else 'review_required' end where id=a.id;
 update public.guateraw_payment_outbox set delivery_status='cancelled' where attempt_id=a.id and delivery_status='pending';
 return case when affected=1 then 'paid' else 'review_required' end;
end $$;
revoke all on function public.guateraw_begin(uuid,text,text,text),public.guateraw_attach(uuid,text,text),public.guateraw_apply(text,text,text,text,integer) from public,anon,authenticated;
grant execute on function public.guateraw_begin(uuid,text,text,text),public.guateraw_attach(uuid,text,text),public.guateraw_apply(text,text,text,text,integer) to service_role;
-- Keep manual paid/reversed transitions blocked even if feature/env later disabled.
create function public.guateraw_protect_managed_payment() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare a public.guateraw_checkout_attempts%rowtype;
begin
 select * into a from public.guateraw_checkout_attempts where request_id=old.id;
 if found and (new.payment_status is distinct from old.payment_status or new.payment_amount is distinct from old.payment_amount or new.payment_method is distinct from old.payment_method) then
   if new.payment_status='payment_requested' and a.status='ready' and coalesce(old.payment_status,'unpaid')='unpaid' and new.payment_amount=a.total_cents::numeric/100 and new.payment_method='card' then return new; end if;
   if new.payment_status='paid' and current_setting('nomada.guateraw_verified_payment',true)=a.id::text then return new; end if;
   raise exception 'Managed payment requires verified Recurrente reconciliation';
 end if;
 return new;
end $$;
revoke all on function public.guateraw_protect_managed_payment() from public,anon,authenticated;
create trigger guateraw_protect_managed_payment before update on public.shuttle_bookings for each row execute function public.guateraw_protect_managed_payment();
commit;
