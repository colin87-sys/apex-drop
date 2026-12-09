// The snow tile worker leaves out what the snow never reads (docs-plan/MAP_SPLIT_STREAMING.md 3.4): its tiles must be the main thread's, byte for byte.
// Each side is built in its own process (the map modules read the worker flag once, at load), on PEAK PARK and MAPLE & PETROV.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
const SCRIPT = `
const T = await import(${JSON.stringify(new URL('../src/render/tilebuild.js', import.meta.url).href)});
const { createHash } = await import('node:crypto');
const L = await import(${JSON.stringify(new URL('../src/park/layout.js', import.meta.url).href)});
const out = [];
const pts = Object.entries(L.LINES).filter(([k]) => k !== 'main').flatMap(([, p]) => p.filter((_, i) => i % 150 === 0));
for (const [x, z] of pts) {
  const a = T.runToEnd(T.buildTile(Math.floor(x / 64) * 64, Math.floor(z / 64) * 64));
  const h = createHash('sha1'); for (const k of ['position', 'normal', 'groom', 'ao', 'surface', 'index']) if (a[k]) h.update(Buffer.from(a[k].buffer, a[k].byteOffset, a[k].byteLength));
  out.push(h.digest('hex'));
}
const c = T.runToEnd(T.buildCoarse(1, Math.floor(pts[3][0] / 128) * 128, Math.floor(pts[3][1] / 128) * 128, {}));
out.push(createHash('sha1').update(Buffer.from(c.position.buffer)).digest('hex'));
process.stdout.write(JSON.stringify(out));`;
const run = (map, worker) => JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', SCRIPT], { env: { ...process.env, JJ_MAP: map, JJ_TILE_WORKER: worker ? '1' : '0' }, maxBuffer: 1 << 26 }).toString());

for (const map of ['peakpark', 'maplepetrov']) test(`${map}: the worker's snow tiles are the main thread's`, () => {
  const a = run(map, false), b = run(map, true);
  assert.ok(a.length > 5);
  assert.deepEqual(b, a);
});
