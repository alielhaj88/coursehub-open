import type { Metadata } from "next";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Settings } from "@/components/settings/Settings";
import pkg from "../../../package.json";

export const metadata: Metadata = { title: "Settings" };

/** The init migration, read on the server so the setup guide can copy it. */
const setupSql = () => readFileSync(join(process.cwd(), "supabase/migrations/0001_init.sql"), "utf8");

export default function SettingsPage() {
  return <Settings setupSql={setupSql()} version={pkg.version} />;
}
