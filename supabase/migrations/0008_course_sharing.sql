-- Share a private course with particular accounts, without making it public. Safe to re-run.
--
-- Run in the SQL editor:
--   select public.share_course('course-id', array['a@example.com', 'b@example.com']);
--   select public.unshare_course('course-id', array['a@example.com']);
-- Each person needs an account first (Authentication, Users, Add user). They can read the course and keep
-- their own progress and certificate. They can't change it, delete it, make it public or add others.
create table if not exists public.course_members (
  course_id text not null references public.courses on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  added_at timestamptz not null default now(),
  primary key (course_id, user_id)
);
create index if not exists course_members_user on public.course_members (user_id);
alter table public.course_members enable row level security;
revoke all on public.course_members from anon, authenticated;
grant select on public.course_members to authenticated; -- needed by the courses policy below

drop policy if exists "own memberships" on public.course_members;
create policy "own memberships" on public.course_members
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "members read shared courses" on public.courses;
create policy "members read shared courses" on public.courses
  for select to authenticated
  using (id in (select course_id from public.course_members where user_id = (select auth.uid())));

-- Adds people by email. Stops, changing nothing, if the course or any address doesn't exist.
create or replace function public.share_course(course text, emails text[]) returns integer
language plpgsql set search_path = '' as $$
declare
  missing text;
  n integer;
begin
  if not exists (select 1 from public.courses c where c.id = course) then
    raise exception 'No course with the id %', course;
  end if;
  select string_agg(e, ', ') into missing from unnest(emails) e
    where not exists (select 1 from auth.users u where lower(u.email) = lower(trim(e)));
  if missing is not null then raise exception 'No account with the email %', missing; end if;
  insert into public.course_members (course_id, user_id)
    select course, u.id from auth.users u where lower(u.email) in (select lower(trim(e)) from unnest(emails) e)
    on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function public.unshare_course(course text, emails text[]) returns integer
language plpgsql set search_path = '' as $$
declare n integer;
begin
  delete from public.course_members m using auth.users u
    where m.course_id = course and m.user_id = u.id and lower(u.email) in (select lower(trim(e)) from unnest(emails) e);
  get diagnostics n = row_count;
  return n;
end $$;

-- for the SQL editor only, never callable from the app
revoke all on function public.share_course(text, text[]) from public, anon, authenticated;
revoke all on function public.unshare_course(text, text[]) from public, anon, authenticated;
