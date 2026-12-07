-- The owner can show a course to visitors. Content stays writable from the SQL editor only:
-- the app may change this one switch and nothing else. Safe to re-run.
alter table public.courses add column if not exists is_public boolean not null default false;

-- visitors never see the owner column
grant select (id, data, is_public) on public.courses to anon;
grant update (is_public) on public.courses to authenticated;

drop policy if exists "anyone reads public courses" on public.courses;
create policy "anyone reads public courses" on public.courses
  for select to anon, authenticated using (is_public);
drop policy if exists "owner changes visibility" on public.courses;
create policy "owner changes visibility" on public.courses
  for update to authenticated using ((select auth.uid()) = owner) with check ((select auth.uid()) = owner);
