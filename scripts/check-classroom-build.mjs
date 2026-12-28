import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';

const assets = await readdir('dist/assets');
const scripts = await Promise.all(assets.filter((name) => name.endsWith('.js')).map((name) => readFile(`dist/assets/${name}`, 'utf8')));
const bundle = scripts.join('\n');

for (const label of ['Continue with Google', 'Teacher dashboard', 'Student dashboard']) {
  assert.ok(bundle.includes(label), `Production build is missing ${label}`);
}
assert.ok(!bundle.includes('Back to farm'), 'Production build still allows guest farm access');
