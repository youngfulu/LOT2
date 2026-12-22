/**
 * LOT2: images taken down from the site while their files stay in place.
 *
 * `../final images` is a read-only source folder, so an image is removed from
 * the site by naming it on an `exclude:` line in its project's about.txt:
 *
 *   exclude: (one.jpg, two.png)
 *
 * Leaf filenames, comma separated, matched case-insensitively. This is the one
 * place that rule is read: build-data.js leaves the image out of the project
 * data, build-thumbs.js builds no thumb for it, and vite copies neither the
 * original nor its thumb into dist, so it has no URL on the site either.
 */
import fs from 'fs';
import path from 'path';

/** Leaf filenames excluded by one project's about.txt. */
function excludedInProject(projectDir) {
  const aboutPath = path.join(projectDir, 'about.txt');
  if (!fs.existsSync(aboutPath)) return [];
  const m = fs.readFileSync(aboutPath, 'utf8').match(/^[ \t]*exclude:[ \t]*\(?([^)\n\r]*)\)?/im);
  if (!m) return [];
  return m[1]
    .split(',')
    .map((n) => n.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Every excluded image under `imageSource`, as paths relative to it and spelled
 * the way the rest of the build spells them (`<project>/<name>`, forward slashes,
 * lowercased for comparison).
 */
export function collectExcludedImages(imageSource) {
  const out = new Set();
  if (!fs.existsSync(imageSource)) return out;
  for (const e of fs.readdirSync(imageSource, { withFileTypes: true })) {
    if (!e.isDirectory()) continue;
    const projectDir = path.join(imageSource, e.name);
    for (const name of excludedInProject(projectDir)) {
      out.add(`${e.name}/${name}`.toLowerCase());
    }
  }
  return out;
}

/** Filename of a possibly nested project-relative image path. */
export function leaf(p) {
  return (p.includes('/') ? p.split('/').pop() : p) || p;
}
