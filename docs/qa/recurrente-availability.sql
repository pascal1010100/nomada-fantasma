-- QA ONLY. Project crvuouojfbhhmjamhdax. Do not apply to production.
begin;
alter table public.shuttle_bookings
  add column if not exists customer_name text,
  add column if not exists customer_email text,
  add column if not exists customer_locale text,
  add column if not exists route_origin text,
  add column if not exists route_destination text,
  add column if not exists travel_date date,
  add column if not exists travel_time text,
  add column if not exists pickup_location text,
  add column if not exists availability_confirmed_at timestamptz,
  add column if not exists availability_confirmed_by text;
create table if not exists public.recurrente_qa_payment_email_previews(
  attempt_id uuid primary key references public.recurrente_qa_checkouts(id),
  request_id uuid not null,
  subject text not null, html text not null, total_amount_cents integer not null,
  checkout_url text not null,
  delivery_status text not null check(delivery_status='preview_only'),
  created_at timestamptz not null default now()
);
alter table public.recurrente_qa_payment_email_previews enable row level security;
revoke all on public.recurrente_qa_payment_email_previews from anon, authenticated;
grant select,insert,update on public.recurrente_qa_payment_email_previews to service_role;
create or replace function public.recurrente_qa_confirm_shuttle_availability(p_request_id uuid,p_actor text)
returns jsonb language plpgsql security invoker set search_path=public as $$
declare b public.shuttle_bookings%rowtype;
begin
  select * into strict b from public.shuttle_bookings where id=p_request_id for update;
  if b.status not in ('pending','processing') or coalesce(b.payment_status,'unpaid') in ('paid','refunded') then raise exception 'Booking not eligible'; end if;
  if b.customer_email is null or b.customer_email not like '%@example.test' or b.customer_name is null or b.route_origin is null or b.route_destination is null or b.travel_date is null or b.travel_time is null or b.pickup_location is null then raise exception 'QA fixture not complete'; end if;
  if b.availability_confirmed_at is null then
    update public.shuttle_bookings set status='processing',availability_confirmed_at=now(),availability_confirmed_by=p_actor where id=p_request_id returning * into b;
  end if;
  return to_jsonb(b);
end; $$;
revoke all on function public.recurrente_qa_confirm_shuttle_availability(uuid,text) from public,anon,authenticated;
grant execute on function public.recurrente_qa_confirm_shuttle_availability(uuid,text) to service_role;
commit;
