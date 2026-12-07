import { describe, expect, it } from "vitest";
import { publishSql } from "./publish";
import type { CourseMeta } from "@/lib/content/schema";

const meta = { id: "my-course", title: "It's mine", subtitle: "", code: "MC", reward: { title: "r" }, sections: [] } as CourseMeta;
const bodies = { a: "Costs $$5$$ and 'quotes' and $ch$ tags" };

describe("publishSql", () => {
  const sql = publishSql(meta, bodies);
  it("upserts one course row for the project's single account", () => {
    expect(sql).toContain("insert into public.courses (id, owner, data)");
    expect(sql).toContain("on conflict (id) do update");
    expect(sql).toContain("'my-course'");
    expect(sql).toMatch(/count\(\*\) from auth\.users\) <> 1/);
  });
  it("carries the content verbatim inside a dollar quote that it doesn't contain", () => {
    const tag = /(\$ch_[a-z0-9]+\$)\{/.exec(sql)![1];
    const json = sql.slice(sql.indexOf(`${tag}{`) + tag.length, sql.lastIndexOf(`}${tag}`) + 1);
    expect(JSON.parse(json)).toEqual({ meta, bodies });
    expect(JSON.stringify({ meta, bodies })).not.toContain(tag);
  });
  it("targets one account by email once there are several", () => {
    const s = publishSql(meta, bodies, "Me@Example.com");
    expect(s).toContain("lower(email) = lower('Me@Example.com')");
    expect(s).not.toMatch(/<> 1/);
    expect(() => publishSql(meta, bodies, "x'; drop table users; --@a.com")).toThrow(/email/);
  });
  it("refuses an id that could break out of the statement", () => {
    expect(() => publishSql({ ...meta, id: "x'; drop table" }, bodies)).toThrow(/id/);
  });
});
