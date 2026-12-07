-- Courses people import themselves (written with their own AI). Safe to re-run.
--
-- Each signed-in person may add, read and delete their own imported courses. An imported course is
-- plain Markdown that the app renders without running any code (courses published from the SQL editor
-- keep their MDX and stay `imported = false`). An imported course is never public, so one person's
-- file can't reach anyone else's screen.
alter table public.courses add column if not exists imported boolean not null default false;

alter table public.courses drop constraint if exists courses_imported_limits;
alter table public.courses add constraint courses_imported_limits
  check (not imported or (not is_public and octet_length(data::text) <= 2500000));

-- the app may insert and delete rows, but only its own imported ones; it still can't edit content
grant insert (id, owner, data, imported) on public.courses to authenticated;
grant delete on public.courses to authenticated;

drop policy if exists "owner imports courses" on public.courses;
create policy "owner imports courses" on public.courses
  for insert to authenticated with check ((select auth.uid()) = owner and imported);
drop policy if exists "owner deletes imported courses" on public.courses;
create policy "owner deletes imported courses" on public.courses
  for delete to authenticated using ((select auth.uid()) = owner and imported);

-- at most 30 imported courses per person
create or replace function public.courses_import_limit() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.imported and (select count(*) from public.courses where owner = new.owner and imported) >= 30 then
    raise exception 'You can keep up to 30 imported courses. Delete one first.' using errcode = 'check_violation';
  end if;
  return new;
end $$;
drop trigger if exists courses_import_limit on public.courses;
create trigger courses_import_limit before insert on public.courses
  for each row execute function public.courses_import_limit();
