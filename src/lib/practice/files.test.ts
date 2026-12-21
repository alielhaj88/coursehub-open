import { describe, expect, it } from "vitest";
import { baseName, FILES_JS, formatSize, MAX_DEPTH, MAX_ENTRIES, MAX_FILE_BYTES, MAX_FILES, mimeOf } from "./files";

type Snap = Record<string, [number, number]>;
type Pick = { files: { path: string; size: number }[]; omitted: number };
// The worker runs FILES_JS as plain source; evaluate it the same way here.
const { snapshotFiles, changedFiles } = new Function(`${FILES_JS}; return { snapshotFiles, changedFiles };`)() as {
  snapshotFiles: (fs: unknown, root: string, maxEntries: number, maxDepth: number) => Snap;
  changedFiles: (before: Snap, after: Snap, maxBytes: number, maxCount: number) => Pick;
};

/** A tiny stand-in for Emscripten's FS: paths to files ({ size, mtime }) or folders (null). */
function fakeFs(tree: Record<string, { size: number; mtime: Date | number } | null>) {
  const DIR = 0o040000, FILE = 0o100000;
  const kids = (dir: string) => {
    const pre = dir === "/" ? "/" : dir + "/";
    const names = new Set<string>();
    for (const p of Object.keys(tree)) if (p.startsWith(pre)) names.add(p.slice(pre.length).split("/")[0]);
    return [".", "..", ...names];
  };
  return {
    readdir: (p: string) => { if (!(p in tree)) throw new Error("ENOENT"); return kids(p); },
    stat: (p: string) => { if (!(p in tree)) throw new Error("ENOENT"); const v = tree[p]; return v ? { mode: FILE, size: v.size, mtime: v.mtime } : { mode: DIR, size: 4096, mtime: new Date(0) }; },
    isDir: (m: number) => (m & 0o170000) === DIR,
    isFile: (m: number) => (m & 0o170000) === FILE,
  };
}

const root = "/home/pyodide";

describe("files a run wrote", () => {
  it("snapshots regular files under the working directory, skipping hidden ones and __pycache__", () => {
    const fs = fakeFs({
      [root]: null,
      [`${root}/hall_week.csv`]: { size: 120, mtime: new Date(1000) },
      [`${root}/out`]: null,
      [`${root}/out/plot.png`]: { size: 900, mtime: 2000 },
      [`${root}/.cache`]: null,
      [`${root}/.cache/matplotlib`]: null,
      [`${root}/.cache/matplotlib/fontlist.json`]: { size: 50, mtime: 3000 },
      [`${root}/.hidden.txt`]: { size: 1, mtime: 3000 },
      [`${root}/__pycache__`]: null,
      [`${root}/__pycache__/m.pyc`]: { size: 10, mtime: 3000 },
    });
    expect(snapshotFiles(fs, root, MAX_ENTRIES, MAX_DEPTH)).toEqual({ "hall_week.csv": [1000, 120], "out/plot.png": [2000, 900] });
  });

  it("stops at the depth and entry limits, and survives a missing folder", () => {
    const fs = fakeFs({ [root]: null, [`${root}/a`]: null, [`${root}/a/b`]: null, [`${root}/a/b/deep.txt`]: { size: 1, mtime: 1 }, [`${root}/top.txt`]: { size: 1, mtime: 1 } });
    expect(Object.keys(snapshotFiles(fs, root, MAX_ENTRIES, 1))).toEqual(["top.txt"]);
    expect(Object.keys(snapshotFiles(fs, root, 1, MAX_DEPTH)).length).toBeLessThanOrEqual(1);
    expect(snapshotFiles(fs, "/nowhere", MAX_ENTRIES, MAX_DEPTH)).toEqual({});
  });

  it("picks files that are new or whose time or size changed, in path order", () => {
    const before: Snap = { "same.csv": [1, 10], "touched.csv": [1, 10], "grew.csv": [1, 10] };
    const after: Snap = { "same.csv": [1, 10], "touched.csv": [2, 10], "grew.csv": [1, 11], "new.csv": [5, 3] };
    expect(changedFiles(before, after, MAX_FILE_BYTES, MAX_FILES)).toEqual({
      files: [{ path: "grew.csv", size: 11 }, { path: "new.csv", size: 3 }, { path: "touched.csv", size: 10 }], omitted: 0,
    });
  });

  it("leaves out files over the size limit and past the count, and counts them", () => {
    const after: Snap = { "big.bin": [1, MAX_FILE_BYTES + 1] };
    for (let i = 0; i < MAX_FILES + 2; i++) after[`f${String(i).padStart(2, "0")}.csv`] = [1, 5];
    const pick = changedFiles({}, after, MAX_FILE_BYTES, MAX_FILES);
    expect(pick.files).toHaveLength(MAX_FILES);
    expect(pick.omitted).toBe(3);
    expect(pick.files.some(f => f.path === "big.bin")).toBe(false);
  });

  it("isn't fooled by a file named like an Object property", () => {
    const after = Object.fromEntries(["constructor", "toString"].map(k => [k, [1, 2]])) as Snap;
    expect(changedFiles({}, after, MAX_FILE_BYTES, MAX_FILES).files.map(f => f.path)).toEqual(["constructor", "toString"]);
  });
});

describe("file downloads", () => {
  it("names the download by the file's own name", () => {
    expect(baseName("out/plot.png")).toBe("plot.png");
    expect(baseName("hall_week.csv")).toBe("hall_week.csv");
  });
  it("picks a sensible MIME type", () => {
    expect(mimeOf("hall_week.csv")).toBe("text/csv;charset=utf-8");
    expect(mimeOf("PLOT.PNG")).toBe("image/png");
    expect(mimeOf("data.json")).toBe("application/json");
    expect(mimeOf("model.npy")).toBe("application/octet-stream");
    expect(mimeOf("Makefile")).toBe("application/octet-stream");
  });
  it("writes sizes short", () => {
    expect(formatSize(812)).toBe("812 B");
    expect(formatSize(4300)).toBe("4.2 KB");
    expect(formatSize(120 * 1024)).toBe("120 KB");
    expect(formatSize(1023 * 1024)).toBe("1.0 MB");
    expect(formatSize(MAX_FILE_BYTES)).toBe("5.0 MB");
  });
});
