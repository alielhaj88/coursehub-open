import type { NextConfig } from "next";

/** One id per build: it names the service worker's cache, so every deploy replaces the previous one. */
const swBuild = Date.now().toString(36);

const nextConfig: NextConfig = {
  env: { SW_BUILD: swBuild },
  // NEXT_DIST_DIR lets parallel local builds use separate output folders.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  cacheComponents: true,
  // private courses are published to the database: keep their sources out of the deployed server bundle
  outputFileTracingExcludes: { "/*": ["./content/private/**/*"] },
  partialPrefetching: true,
};

export default nextConfig;
