/*
 * Files a Python run wrote, so a cell can offer them as downloads. Pure: shared by the Pyodide worker and its tests.
 *
 * The worker is a blob built from a string, so the two functions it needs are kept here as plain JavaScript source
 * (FILES_JS) rather than as compiled functions: what the tests evaluate is exactly what the worker runs, untouched by
 * the bundler. Before a run the worker snapshots the working directory (path -> [mtime, size]); after it, files that
 * are new or whose mtime or size changed are read and sent back.
 */

/** Files larger than this are left out (named in the count of files not offered). */
export const MAX_FILE_BYTES = 5 * 1024 * 1024;
/** At most this many files are offered per run. */
export const MAX_FILES = 10;
/** The walk stops after this many entries, so a cell that writes thousands of files can't stall the worker. */
export const MAX_ENTRIES = 2000;
/** Folders deeper than this under the working directory aren't walked. */
export const MAX_DEPTH = 4;

/** A file a run created or changed, with its bytes. `name` is its path under the working directory. */
export type RunFile = { name: string; size: number; data: Uint8Array };

/**
 * snapshotFiles(FS, root, maxEntries, maxDepth): { "rel/path": [mtimeMs, size] } for regular files under root.
 * Skips hidden files and folders (matplotlib keeps its font cache in ~/.cache, which is the working directory) and
 * __pycache__. Emscripten's FS.stat gives mtime as a Date in current versions and a number in some older ones.
 *
 * changedFiles(before, after, maxBytes, maxCount): { files: [{ path, size }], omitted } for files that are new or
 * changed, sorted by path. Files over maxBytes, or past maxCount, are counted in omitted.
 */
export const FILES_JS = String.raw`
function snapshotFiles(FS, root, maxEntries, maxDepth) {
  var out = {}, seen = 0, stack = [[root, "", 0]];
  while (stack.length) {
    var top = stack.pop(), dir = top[0], rel = top[1], depth = top[2], names;
    try { names = FS.readdir(dir); } catch (e) { continue; }
    names.sort();
    for (var i = 0; i < names.length; i++) {
      var n = names[i];
      if (n === "." || n === ".." || n.charAt(0) === "." || n === "__pycache__") continue;
      if (++seen > maxEntries) return out;
      var full = dir === "/" ? "/" + n : dir + "/" + n, st;
      try { st = FS.stat(full); } catch (e) { continue; }
      var path = rel ? rel + "/" + n : n;
      if (FS.isDir(st.mode)) { if (depth < maxDepth) stack.push([full, path, depth + 1]); continue; }
      if (!FS.isFile(st.mode)) continue;
      var m = st.mtime, t = m && typeof m.getTime === "function" ? m.getTime() : Number(m) || 0;
      out[path] = [t, Number(st.size) || 0];
    }
  }
  return out;
}
function changedFiles(before, after, maxBytes, maxCount) {
  var files = [], omitted = 0, paths = Object.keys(after).sort();
  for (var i = 0; i < paths.length; i++) {
    var p = paths[i], a = after[p], b = Object.prototype.hasOwnProperty.call(before, p) ? before[p] : null;
    if (b && b[0] === a[0] && b[1] === a[1]) continue;
    if (a[1] > maxBytes || files.length >= maxCount) { omitted++; continue; }
    files.push({ path: p, size: a[1] });
  }
  return { files: files, omitted: omitted };
}
`;

const MIME: Record<string, string> = {
  csv: "text/csv", tsv: "text/tab-separated-values", txt: "text/plain", log: "text/plain", md: "text/markdown",
  json: "application/json", xml: "application/xml", html: "text/html", py: "text/x-python",
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", svg: "image/svg+xml", webp: "image/webp",
  pdf: "application/pdf", zip: "application/zip",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", xls: "application/vnd.ms-excel",
};

/** The MIME type to download a file as, from its extension. Text types say UTF-8 so spreadsheets open them right. */
export function mimeOf(name: string): string {
  const ext = /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase() ?? "";
  const t = MIME[ext] ?? "application/octet-stream";
  return t.startsWith("text/") ? `${t};charset=utf-8` : t;
}

/** The last part of a path: what the downloaded file is called. */
export const baseName = (path: string) => path.split("/").filter(Boolean).pop() ?? "file";

/** A short size: 812 B, 4.2 KB, 1.3 MB. */
export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1000) return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
  const mb = kb / 1024;
  return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`;
}
