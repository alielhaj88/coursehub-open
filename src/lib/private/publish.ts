import type { CourseMeta } from "@/lib/content/schema";
import { hash } from "@/lib/domain/rng";

/**
 * The SQL that publishes one private course (run in the Supabase SQL editor). Safe to run again.
 * With one account in the project it belongs to that account; once others sign up, say whose it is with `ownerEmail`.
 */
export function publishSql(meta: CourseMeta, bodies: Record<string, string>, ownerEmail?: string): string {
  if (!/^[a-z0-9-]+$/.test(meta.id)) throw new Error(`Invalid course id "${meta.id}"`);
  if (ownerEmail !== undefined && !/^[^\s'"$\\;]+@[^\s'"$\\;]+$/.test(ownerEmail)) throw new Error(`Invalid owner email "${ownerEmail}"`);
  const json = JSON.stringify({ meta, bodies });
  let n = hash(json), tag: string;
  do tag = `$ch_${(n++).toString(36)}$`; while (json.includes(tag));
  const who = ownerEmail === undefined
    ? `do $check$ begin
  if (select count(*) from auth.users) <> 1 then
    raise exception 'This project has more than one account: set OWNER_EMAIL to the account that should own this course';
  end if;
end $check$;

`
    : `do $check$ begin
  if not exists (select 1 from auth.users where lower(email) = lower('${ownerEmail}')) then
    raise exception 'No account with the email ${ownerEmail}';
  end if;
end $check$;

`;
  return `${who}insert into public.courses (id, owner, data)
select '${meta.id}', id, ${tag}${json}${tag}::jsonb from auth.users${ownerEmail === undefined ? "" : ` where lower(email) = lower('${ownerEmail}')`}
on conflict (id) do update set data = excluded.data, updated_at = now();
`;
}
