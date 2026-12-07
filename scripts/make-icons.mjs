// Renders the app icons from the CourseHub mark (same geometry as MARK in src/components/logo.tsx, 48-unit grid).
// Run: node scripts/make-icons.mjs
import sharp from "sharp";
import { mkdir, writeFile, rm } from "node:fs/promises";

const TOP = "#8A85F8", BOTTOM = "#5A55E6", WHITE = "#FFFFFF";

// Open ring with the "here" dot in its gap.
const mark = `<path d="M35.6 24A11.6 11.6 0 1 1 24 12.4" fill="none" stroke="${WHITE}" stroke-width="4.8" stroke-linecap="round"/><circle cx="32.2" cy="15.8" r="3.9" fill="${WHITE}"/>`;
// Indigo, lighter at the top, with a faint highlight along the top edge.
const defs = `<defs>
  <linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${TOP}"/><stop offset="1" stop-color="${BOTTOM}"/></linearGradient>
  <linearGradient id="h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient>
</defs>`;
const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">${defs}${body}</svg>`;

// Rounded tile with transparent corners (favicon, Android/desktop install icons).
const rounded = svg(`<rect width="48" height="48" rx="11" fill="url(#g)"/><rect x=".5" y=".5" width="47" height="47" rx="10.5" fill="none" stroke="url(#h)"/>${mark}`);
// Full bleed: iOS applies its own corner mask, so transparent corners would turn black.
const bleed = svg(`<rect width="48" height="48" fill="url(#g)"/>${mark}`);
// Maskable: full-bleed field, the mark scaled into the central safe zone.
const maskable = svg(`<rect width="48" height="48" fill="url(#g)"/><g transform="translate(24 24) scale(.8) translate(-24 -24)">${mark}</g>`);

const out = async (s, size, file) => {
  await sharp(Buffer.from(s), { density: 1024 }).resize(size, size).png({ compressionLevel: 9 }).toFile(file);
  console.log("wrote", file, size);
};

/** A .ico holding PNG images (every current browser reads PNG-in-ICO). */
async function ico(s, sizes, file) {
  const pngs = await Promise.all(sizes.map(n => sharp(Buffer.from(s), { density: 1024 }).resize(n, n).png({ compressionLevel: 9 }).toBuffer()));
  const head = Buffer.alloc(6 + 16 * pngs.length);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(pngs.length, 4);
  let offset = head.length;
  pngs.forEach((png, i) => {
    const e = 6 + 16 * i, n = sizes[i];
    head.writeUInt8(n >= 256 ? 0 : n, e); head.writeUInt8(n >= 256 ? 0 : n, e + 1);
    head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6);
    head.writeUInt32LE(png.length, e + 8); head.writeUInt32LE(offset, e + 12);
    offset += png.length;
  });
  await writeFile(file, Buffer.concat([head, ...pngs]));
  console.log("wrote", file, sizes.join("/"));
}

await mkdir("public/icons", { recursive: true });
await out(rounded, 192, "public/icons/icon-192.png");
await out(rounded, 512, "public/icons/icon-512.png");
await out(maskable, 512, "public/icons/maskable-512.png");
await out(bleed, 180, "public/icons/apple-touch-icon.png");
await out(bleed, 180, "src/app/apple-icon.png");
// Browser tabs: a scalable SVG (Chrome, Firefox, Edge) and favicon.ico for everything that still asks for it.
await writeFile("src/app/icon.svg", rounded);
console.log("wrote src/app/icon.svg");
await ico(rounded, [16, 32, 48], "src/app/favicon.ico");
await rm("src/app/icon.png", { force: true });
