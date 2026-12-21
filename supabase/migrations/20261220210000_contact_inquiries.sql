begin;
create table public.contact_inquiries (
  id uuid primary key,
  name text not null check (char_length(name) between 1 and 120),
  email text not null check (char_length(email) <= 254),
  message text not null check (char_length(message) between 1 and 4000),
  locale text not null check (locale in ('es','en')),
  notification_status text not null default 'pending' check (notification_status in ('pending','queued','failed')),
  created_at timestamptz not null default now()
);
alter table public.contact_inquiries enable row level security;
revoke all on public.contact_inquiries from anon, authenticated;
grant select, insert, update on public.contact_inquiries to service_role;
create index contact_inquiries_pending_idx on public.contact_inquiries (created_at) where notification_status <> 'queued';
commit;
