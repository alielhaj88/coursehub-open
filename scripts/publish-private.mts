/* Validates every course in content/private and writes the SQL that publishes it to .private-build/.
   Once more than one account exists, run it as OWNER_EMAIL=you@example.com npm run publish:private. */
import fs from "node:fs";
import path from "node:path";
import { compile } from "@mdx-js/mdx";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { readCourse, readCourseIds } from "../src/lib/content/read";
import { publishSql } from "../src/lib/private/publish";

const root = path.join(process.cwd(), "content", "private");
const out = path.join(process.cwd(), ".private-build");

async function main() {
  const publicIds = new Set(readCourseIds(path.join(process.cwd(), "content", "courses")));
  const ids = readCourseIds(root);
  if (!ids.length) { console.log("No courses in content/private."); return; }
  fs.mkdirSync(out, { recursive: true });
  for (const id of ids) {
    if (publicIds.has(id)) throw new Error(`"${id}" is already a public course id. Rename the private one.`);
    const { meta, bodies } = readCourse(root, id);
    // the browser compiles these, so fail here rather than on the lesson page
    for (const [lesson, body] of Object.entries(bodies)) {
      try { await compile(body, { remarkPlugins: [remarkGfm, remarkMath] }); }
      catch (e) { throw new Error(`content/private/${id}/lessons/${lesson}.mdx: ${e instanceof Error ? e.message : e}`); }
    }
    const file = path.join(out, `${id}.sql`);
    fs.writeFileSync(file, publishSql(meta, bodies, process.env.OWNER_EMAIL?.trim() || undefined));
    console.log(`${meta.title} -> ${path.relative(process.cwd(), file)}`);
  }
}

main().catch(e => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
