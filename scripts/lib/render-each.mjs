// Shared by scripts/test.mjs and scripts/samples.mjs: find documents with fs (no shell globs)
// and render each one with scripts/render.mjs in its own Node process, so it works the same
// on Windows, macOS and Linux.
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const byName = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

// The .json files directly inside a folder, relative to the repository root, in name order.
export const jsonIn = dir => {
  const full = path.join(root, dir);
  if (!fs.existsSync(full)) return [];
  return fs.readdirSync(full, { withFileTypes: true })
    .filter(e => e.isFile() && e.name.endsWith('.json')).map(e => e.name).sort(byName)
    .map(name => path.join(dir, name));
};

// brands/<brand>/style-guide.json for every brand that has one.
export const brandStyleGuides = () => fs.readdirSync(path.join(root, 'brands'), { withFileTypes: true })
  .filter(e => e.isDirectory()).map(e => e.name).sort(byName)
  .map(name => path.join('brands', name, 'style-guide.json'))
  .filter(f => fs.existsSync(path.join(root, f)));

// Render one document. The renderer's progress output is hidden; its errors are shown unless quiet
// (for a render that is expected to fail).
export const render = (file, args, quiet = false) => {
  const r = spawnSync(process.execPath, [path.join(root, 'scripts', 'render.mjs'), file, ...args],
    { cwd: root, stdio: ['ignore', 'ignore', quiet ? 'ignore' : 'inherit'] });
  return r.status === 0;
};

// Render one document and keep what the renderer printed on stderr, to check why a render was refused.
export const renderCapture = (file, args) => {
  const r = spawnSync(process.execPath, [path.join(root, 'scripts', 'render.mjs'), file, ...args],
    { cwd: root, stdio: ['ignore', 'ignore', 'pipe'], encoding: 'utf8' });
  return { ok: r.status === 0, stderr: r.stderr || '' };
};
