\set ON_ERROR_STOP on
create role anon;
create role authenticated;
create role service_role;
create table public.shuttle_bookings (
 id uuid primary key, type text, price numeric, passengers integer, status text, travel_date date, travel_time time, pickup_location text, customer_email text,
 payment_status text, payment_method text, payment_amount numeric,payment_confirmed_at timestamptz,payment_updated_at timestamptz
);
\ir guateraw-live-ledger-candidate.sql
do $$
declare b uuid:='11111111-1111-1111-1111-111111111111'; b2 uuid:='22222222-2222-2222-2222-222222222222'; a jsonb; a2 jsonb; res text;
begin
 insert into public.shuttle_bookings(id,type,price,passengers,status,travel_date,travel_time,pickup_location,customer_email,payment_status)
 values(b,'shared',350,1,'processing',current_date+10,'09:00','fictional location','guest@example.net','unpaid'),
       (b2,'shared',350,1,'processing',current_date+10,'09:00','fictional location','guest2@example.net','unpaid');
 begin
   perform public.guateraw_begin(b,'ac_ugu8pnjj','20:00','qa'); raise exception 'EXPECTED_REJECT';
 exception when no_data_found then null; end;
 insert into public.guateraw_verified_quotes(request_id,booking_amount_cents,final_amount_cents,approved_by,pricing_version)
 values(b,35000,78400,'qa','fixed-final-v1'),(b2,35000,78400,'qa','fixed-final-v1');
 a:=public.guateraw_begin(b,'ac_ugu8pnjj','20:00','qa');
 if a->>'total_cents'<>'78400' then raise exception 'Incorrect fixed price'; end if;
 a2:=public.guateraw_begin(b,'ac_ugu8pnjj','20:00','qa');
 if a->>'id'<>a2->>'id' then raise exception 'Duplicate attempt'; end if;
 perform public.guateraw_attach((a->>'id')::uuid,'ch_fixture','https://app.recurrente.com/checkout-session/ch_fixture');
 perform public.guateraw_attach((a->>'id')::uuid,'ch_fixture','https://app.recurrente.com/checkout-session/ch_fixture');
 if (select count(*) from public.guateraw_payment_outbox where attempt_id=(a->>'id')::uuid)<>1 then raise exception 'Duplicate outbox'; end if;
 if (select travel_time from public.shuttle_bookings where id=b)<>'20:00'::time then raise exception 'Wrong itinerary'; end if;
 begin
   update public.shuttle_bookings set payment_status='paid' where id=b;
   raise exception 'EXPECTED_REJECT';
 exception when others then if sqlerrm='EXPECTED_REJECT' then raise; end if; end;
 res:=public.guateraw_apply('msg1','ch_fixture','in_fixture','intent.succeeded',78400);
 if res<>'paid' then raise exception 'Expected paid: %',res; end if;
 if public.guateraw_apply('msg1','ch_fixture','in_fixture','intent.succeeded',78400)<>'duplicate' then raise exception 'Duplicate webhook not ignored'; end if;
 if public.guateraw_apply('msg2','ch_fixture','in_fixture','intent.failed',78400)<>'paid' then raise exception 'Late failure downgraded payment'; end if;
 a:=public.guateraw_begin(b2,'ac_ugu8pnjj','20:00','qa');
 perform public.guateraw_attach((a->>'id')::uuid,'ch_fixture2','https://app.recurrente.com/checkout-session/ch_fixture2');
 update public.shuttle_bookings set travel_time='21:00' where id=b2;
 if public.guateraw_apply('msg3','ch_fixture2','in_fixture2','intent.succeeded',78400)<>'review_required' then raise exception 'Changed schedule not held for review'; end if;
end $$;
