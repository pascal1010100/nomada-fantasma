-- QA only, a single authorized email to the owner's Gmail. No customer sends.
begin;
create table if not exists public.recurrente_qa_plunk_tests(
  attempt_id uuid primary key references public.recurrente_qa_checkouts(id),
  recipient text not null check(recipient='josemanu0885@gmail.com'),
  delivery_status text not null check(delivery_status in ('sending','queued','failed','uncertain')),
  provider_message_id text, http_status integer, created_at timestamptz not null default now()
);
alter table public.recurrente_qa_plunk_tests enable row level security;
revoke all on public.recurrente_qa_plunk_tests from anon,authenticated;
grant select,insert,update on public.recurrente_qa_plunk_tests to service_role;
commit;
