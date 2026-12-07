-- CourseHub: one generic table for all synced user data, plus public certificates
-- and a private storage bucket for exercise photos.
-- Run once in the Supabase SQL editor. Safe to re-run.

-- ---------------------------------------------------------------------------
-- records: every synced entity is one row, last-write-wins on updated_at
-- ---------------------------------------------------------------------------
create table if not exists public.records (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check (kind in ('completion','note','override','certificate','work','profile')),
  key text not null,
  data jsonb not null,
  -- client clock: the time of the edit, used for last-write-wins
  updated_at timestamptz not null,
  deleted boolean not null default false,
  -- server clock: set by the trigger below on every write, used as the pull cursor,
  -- so an edit pushed late (after being made offline) is still pulled by other devices
  synced_at timestamptz not null default now(),
  primary key (user_id, kind, key)
);
create index if not exists records_user_synced on public.records (user_id, synced_at);

-- Stamp synced_at, and never let an older edit overwrite a newer one.
create or replace function public.records_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return null; -- skip: the stored row is newer
  end if;
  new.synced_at := now();
  return new;
end;
$$;

drop trigger if exists records_before_write on public.records;
create trigger records_before_write
  before insert or update on public.records
  for each row execute function public.records_before_write();

alter table public.records enable row level security;
grant select, insert, update on public.records to authenticated;

drop policy if exists "own records read" on public.records;
create policy "own records read" on public.records
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "own records insert" on public.records;
create policy "own records insert" on public.records
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "own records update" on public.records;
create policy "own records update" on public.records
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- public_certificates: the public copy behind /c/[credentialId]. The table is private to its owner;
-- anyone with a credential id reads exactly that one certificate through get_public_certificate().
-- ---------------------------------------------------------------------------
create table if not exists public.public_certificates (
  credential_id text primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  data jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.public_certificates enable row level security;
revoke select on public.public_certificates from anon;
grant select on public.public_certificates to authenticated;
grant insert, update on public.public_certificates to authenticated;

drop policy if exists "anyone can view a certificate" on public.public_certificates;
drop policy if exists "owner reads certificate" on public.public_certificates;
create policy "owner reads certificate" on public.public_certificates
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "owner inserts certificate" on public.public_certificates;
create policy "owner inserts certificate" on public.public_certificates
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "owner updates certificate" on public.public_certificates;
create policy "owner updates certificate" on public.public_certificates
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- One certificate by credential id, for the public page. Returns its data plus its place ("serial")
-- among the same person's certificates, or null. Never returns the user id; the table itself can't be listed.
create or replace function public.get_public_certificate(cid text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select c.data || jsonb_build_object('serial', (
    select count(*) from public.public_certificates p
    where p.user_id = c.user_id and p.data->>'completedAt' <= c.data->>'completedAt'))
  from public.public_certificates c where c.credential_id = cid;
$$;
revoke all on function public.get_public_certificate(text) from public;
grant execute on function public.get_public_certificate(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- storage: private bucket for exercise photos, one folder per user (<uid>/...)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('work', 'work', false)
on conflict (id) do nothing;

drop policy if exists "own work read" on storage.objects;
create policy "own work read" on storage.objects
  for select to authenticated
  using (bucket_id = 'work' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "own work write" on storage.objects;
create policy "own work write" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'work' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "own work update" on storage.objects;
create policy "own work update" on storage.objects
  for update to authenticated
  using (bucket_id = 'work' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'work' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "own work delete" on storage.objects;
create policy "own work delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'work' and (storage.foldername(name))[1] = (select auth.uid())::text);
