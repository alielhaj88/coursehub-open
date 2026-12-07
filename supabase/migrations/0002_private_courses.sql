-- Private courses: readable by their owner only. Written from the SQL editor (npm run publish:private),
-- never by the app. Safe to re-run.
create table if not exists public.courses (
  id text primary key check (id ~ '^[a-z0-9-]+$'),
  owner uuid not null references auth.users on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.courses enable row level security;
revoke all on public.courses from anon, authenticated;
grant select on public.courses to authenticated;

drop policy if exists "owner reads courses" on public.courses;
create policy "owner reads courses" on public.courses
  for select to authenticated using ((select auth.uid()) = owner);

-- Turning a certificate's public link off deletes its public copy.
grant delete on public.public_certificates to authenticated;
drop policy if exists "owner deletes certificate" on public.public_certificates;
create policy "owner deletes certificate" on public.public_certificates
  for delete to authenticated using ((select auth.uid()) = user_id);
