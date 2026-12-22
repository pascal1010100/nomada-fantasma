-- Let the map catalog reference all existing canonical towns.
-- Existing records, defaults, categories, RLS and grants are unchanged.
begin;
set local lock_timeout = '3s';
set local statement_timeout = '15s';

do $migration$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.places'::regclass
      and conname = 'places_town_slug_fkey'
  ) then
    alter table public.places
      add constraint places_town_slug_fkey
      foreign key (town_slug) references public.towns(slug)
      on update cascade on delete restrict;
  end if;

  -- Fail closed if a previously created constraint has different semantics.
  if not exists (
    select 1
    from pg_constraint c
    join pg_attribute p on p.attrelid = c.conrelid and p.attname = 'town_slug'
    join pg_attribute t on t.attrelid = c.confrelid and t.attname = 'slug'
    where c.conrelid = 'public.places'::regclass
      and c.conname = 'places_town_slug_fkey'
      and c.contype = 'f'
      and c.confrelid = 'public.towns'::regclass
      and c.conkey = array[p.attnum]
      and c.confkey = array[t.attnum]
      and c.confupdtype = 'c'
      and c.confdeltype = 'r'
      and c.convalidated
      and not c.condeferrable
  ) then
    raise exception 'Unexpected places_town_slug_fkey; no check constraint was removed';
  end if;

  alter table public.places drop constraint if exists places_town_slug_check;
end
$migration$;

comment on table public.places is 'Verified map points of interest (POIs) for canonical towns';
comment on column public.places.town_slug is 'References the canonical slug in public.towns; publish only editorially verified places';

commit;
