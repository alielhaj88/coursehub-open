-- Who can see and change a shared course. Run with: supabase/tests/run.sh
\set ON_ERROR_STOP on
create function pg_temp.check(label text, ok boolean) returns void language plpgsql as $$
begin if ok is not true then raise exception 'FAILED: %', label; end if; raise notice 'ok  %', label; end $$;
-- true when the statement is refused for lack of permission
create function pg_temp.refused(q text) returns boolean language plpgsql as $$
begin execute q; return false; exception when insufficient_privilege then return true; end $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

insert into auth.users values
  ('00000000-0000-0000-0000-00000000000a', 'owner@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'Mate@Example.com'),
  ('00000000-0000-0000-0000-00000000000c', 'stranger@example.com');
insert into public.courses (id, owner, data, imported) values
  ('shared', '00000000-0000-0000-0000-00000000000a', '{}', false),
  ('mine-only', '00000000-0000-0000-0000-00000000000a', '{}', false),
  ('made-in-app', '00000000-0000-0000-0000-00000000000a', '{}', true);

select public.share_course('shared', array['mate@example.com']);
select public.share_course('made-in-app', array['mate@example.com']);
select public.share_course('shared', array['MATE@example.com']); -- twice is fine

-- a mistyped address or course must say so, not quietly share nothing
do $$ begin
  begin perform public.share_course('shared', array['mate@example.com', 'typo@example.com']); raise exception 'FAILED: unknown email accepted';
  exception when raise_exception then if sqlerrm not like 'No account%typo@example.com%' then raise; end if; end;
  begin perform public.share_course('no-such', array['mate@example.com']); raise exception 'FAILED: unknown course accepted';
  exception when raise_exception then if sqlerrm not like 'No course%' then raise; end if; end;
end $$;

set role authenticated;
set test.uid = '00000000-0000-0000-0000-00000000000b';
select pg_temp.check('a classmate sees exactly the courses shared with them', (select array_agg(id order by id) from public.courses) = array['made-in-app','shared']);
with u as (update public.courses set is_public = true where id = 'shared' returning 1) select pg_temp.check('a classmate cannot make it public', not exists (select 1 from u));
with d as (delete from public.courses where id = 'made-in-app' returning 1) select pg_temp.check('a classmate cannot delete it', not exists (select 1 from d));
select pg_temp.check('a classmate cannot add people', pg_temp.refused($q$insert into public.course_members (course_id, user_id) values ('mine-only', '00000000-0000-0000-0000-00000000000b')$q$));
select pg_temp.check('a classmate cannot call share_course', pg_temp.refused($q$select public.share_course('mine-only', array['mate@example.com'])$q$));

set test.uid = '00000000-0000-0000-0000-00000000000c';
select pg_temp.check('a stranger sees nothing', not exists (select 1 from public.courses));
select pg_temp.check('a stranger cannot see who it is shared with', not exists (select 1 from public.course_members));

set test.uid = '00000000-0000-0000-0000-00000000000a';
select pg_temp.check('the owner still sees all three', (select count(*) from public.courses) = 3);

reset test.uid;
set role anon;
select pg_temp.check('a visitor sees nothing, without an error', not exists (select id from public.courses where is_public));
select pg_temp.check('a visitor cannot read the member list', pg_temp.refused('select 1 from public.course_members'));
reset role;

select public.unshare_course('shared', array['mate@example.com']);
set role authenticated;
set test.uid = '00000000-0000-0000-0000-00000000000b';
select pg_temp.check('removing someone removes access', (select array_agg(id) from public.courses) = array['made-in-app']);
reset role;
delete from public.courses where id = 'made-in-app';
select pg_temp.check('deleting a course clears its member list', not exists (select 1 from public.course_members));
delete from public.courses; delete from auth.users;
