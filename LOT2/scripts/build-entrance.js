#!/usr/bin/env node
/**
 * LOT2: Build entrance start-screen frames manifest from ../Entrance GIF.
 * Writes: LOT2/public/data/entrance.json
 *
 * Also encodes web-sized copies of each frame into LOT2/.entrance-web (gitignored,
 * rebuilt in prebuild/CI). The originals run to ~11 MB, which is fine for the
 * mobile start screen — it waits for the whole set before showing anything — but
 * far too heavy for the desktop index loader, which runs alongside the index
 * thumbnail preload. `../Entrance GIF` is a source folder and is never written to.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOT2_ROOT = path.resolve(__dirname, '..');
const ENTRANCE_SOURCE = path.resolve(LOT2_ROOT, '..', 'Entrance GIF');
const WEB_OUT = path.resolve(LOT2_ROOT, '.entrance-web');
const DEST = path.resolve(LOT2_ROOT, 'public', 'data', 'entrance.json');
const ALLOWED = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);
// The loader frame is a full-bleed cover background, so 1600px wide covers a
// 2x laptop screen without the originals' print-sized resolution.
const WEB_WIDTH = 1600;
const WEB_HEIGHT = 1200;
const WEB_QUALITY = 80;

/** Encode one frame to `<original name>.webp`, mirroring the thumb naming convention. */
async function encodeWebFrame(name) {
  const src = path.join(ENTRANCE_SOURCE, name);
  const dest = path.join(WEB_OUT, `${name}.webp`);
  const srcStat = fs.statSync(src);
  if (fs.existsSync(dest) && fs.statSync(dest).mtimeMs >= srcStat.mtimeMs) {
    return { bytes: fs.statSync(dest).size, skipped: true };
  }
  // Animated GIFs stay animated so the one moving frame doesn't freeze.
  const animated = path.extname(name).toLowerCase() === '.gif';
  const buf = await sharp(src, { failOn: 'none', animated })
    .resize({ width: WEB_WIDTH, height: WEB_HEIGHT, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: WEB_QUALITY, effort: 5 })
    .toBuffer();
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, buf);
  return { bytes: buf.length, skipped: false };
}

/** Drop web frames whose source is gone. Only ever deletes inside WEB_OUT. */
function pruneWebFrames(frames) {
  if (!fs.existsSync(WEB_OUT)) return 0;
  const keep = new Set(frames.map((f) => `${f}.webp`));
  let removed = 0;
  for (const e of fs.readdirSync(WEB_OUT, { withFileTypes: true })) {
    if (e.isFile() && !keep.has(e.name)) {
      fs.unlinkSync(path.join(WEB_OUT, e.name));
      removed++;
    }
  }
  return removed;
}

async function buildWebFrames(frames) {
  fs.mkdirSync(WEB_OUT, { recursive: true });
  const removed = pruneWebFrames(frames);
  let bytes = 0;
  let built = 0;
  let failed = 0;
  for (const name of frames) {
    try {
      const r = await encodeWebFrame(name);
      bytes += r.bytes;
      if (!r.skipped) built++;
    } catch (err) {
      failed++;
      console.warn('LOT2: entrance frame failed:', name, err.message);
    }
  }
  console.log(
    `LOT2: entrance web frames — ${frames.length} total, ${built} built, ${removed} pruned, ${failed} failed, ${(bytes / 1048576).toFixed(2)} MB in ${WEB_OUT}`,
  );
}

async function main() {
  if (!fs.existsSync(ENTRANCE_SOURCE)) {
    console.warn('LOT2: Entrance GIF folder not found:', ENTRANCE_SOURCE);
    fs.mkdirSync(path.dirname(DEST), { recursive: true });
    fs.writeFileSync(DEST, JSON.stringify({ frames: [] }, null, 2), 'utf8');
    return;
  }
 
  const frames = fs
    .readdirSync(ENTRANCE_SOURCE, { withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => e.name)
    .filter((name) => ALLOWED.has(path.extname(name).toLowerCase()))
    .sort((a, b) => a.localeCompare(b));
 
  fs.mkdirSync(path.dirname(DEST), { recursive: true });
  fs.writeFileSync(DEST, JSON.stringify({ frames }, null, 2), 'utf8');
  console.log('LOT2: entrance source =', ENTRANCE_SOURCE);
  console.log('LOT2: wrote', frames.length, 'frames to', DEST);
  await buildWebFrames(frames);
}

main();

