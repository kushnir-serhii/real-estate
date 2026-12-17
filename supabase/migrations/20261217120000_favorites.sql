-- Spec 019 slice 1: visitor accounts with Google. `favorites` holds each signed-in visitor's saved properties.
--
-- Turning sign-ups on (supabase/config.toml) means any Google user is `authenticated`, so every policy on this
-- table is scoped to the caller's own rows (`auth.uid()`); nothing is granted to `anon`. Admin-only tables keep
-- their `is_admin()` checks. There is no `profiles` table: name and email come from the Google identity.

create table public.favorites (
  user_id uuid not null references auth.users (id) on delete cascade,
  property_id uuid not null references public.properties (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, property_id)
);

-- The list is read per user, newest first; the property index serves the cascade when a property is deleted.
create index favorites_user_created_idx on public.favorites (user_id, created_at desc);
create index favorites_property_id_idx on public.favorites (property_id);

alter table public.favorites enable row level security;

-- No update policy (a favorite is added or removed, never edited); nothing for anon.
create policy "users read own favorites" on public.favorites
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy "users add own favorites" on public.favorites
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "users remove own favorites" on public.favorites
  for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.favorites from anon, authenticated;
grant select, insert, delete on public.favorites to authenticated;

-- Cap: at most 100 per user (MAX_FAVORITES in src/features/favorites/favorites-store.ts). The site drops the
-- oldest favorites first and inserts afterwards, so it never reaches this; the trigger is the last line.
-- The advisory lock serialises one user's concurrent inserts, so two of them can't both pass the count.
create function public.enforce_favorites_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));
  if (select count(*) from public.favorites where user_id = new.user_id) >= 100 then
    raise exception 'favorites limit reached (100 per user)' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger favorites_limit before insert on public.favorites
  for each row execute function public.enforce_favorites_limit();
