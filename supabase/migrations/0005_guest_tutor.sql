-- Daily allowance for the free guest tutor (Gemini). Safe to re-run.
--
-- The app calls guest_tutor_take once per guest question. It counts the question against the visitor and
-- against everyone, for today (UTC), and says whether it may go ahead. The names it counts under are keyed
-- hashes made on the server, never IP addresses, and the table can't be read or written by anyone but this
-- function.
create table if not exists public.guest_tutor_usage (
  bucket text not null check (char_length(bucket) <= 64),
  day date not null,
  n integer not null default 0,
  primary key (bucket, day)
);
alter table public.guest_tutor_usage enable row level security;
revoke all on public.guest_tutor_usage from anon, authenticated;

create or replace function public.guest_tutor_take(p_ip text, p_total text, p_ip_limit integer, p_total_limit integer)
returns text language plpgsql security definer set search_path = '' as $$
declare
  d date := (now() at time zone 'utc')::date;
  c integer;
begin
  if char_length(p_ip) > 64 or char_length(p_total) > 64 then raise exception 'bucket name too long'; end if;

  insert into public.guest_tutor_usage as u (bucket, day, n) values (p_ip, d, 1)
    on conflict (bucket, day) do update set n = u.n + 1
    returning u.n into c;
  if c > p_ip_limit then return 'ip'; end if;

  insert into public.guest_tutor_usage as u (bucket, day, n) values (p_total, d, 1)
    on conflict (bucket, day) do update set n = u.n + 1
    returning u.n into c;
  if c > p_total_limit then return 'total'; end if;

  -- now and then, drop counters from earlier days
  if random() < 0.02 then delete from public.guest_tutor_usage where day < d - 1; end if;
  return 'ok';
end $$;

revoke all on function public.guest_tutor_take(text, text, integer, integer) from public;
grant execute on function public.guest_tutor_take(text, text, integer, integer) to anon, authenticated;
