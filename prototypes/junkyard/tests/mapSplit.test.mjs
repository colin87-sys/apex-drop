// PEAK PARK and MAPLE & PETROV, cut from THREE LINES (tools/threelines/split.mjs, docs-plan/MAP_SPLIT_STREAMING.md 3.1): the cut is up to date with
// Three Lines' data, and every collider and every height along the guides is Three Lines' own, bit for bit; together the two maps hold all of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
process.env.JJ_MAP = 'threelines';
const { SPLIT } = await import('../src/park/layout/threelines/data/split.meta.js');
const { sourceHashes } = await import('../tools/threelines/splitSources.mjs');
const dumpTool = fileURLToPath(new URL('../tools/threelines/colliderDump.mjs', import.meta.url));
const dump = (map) => JSON.parse(execFileSync(process.execPath, [dumpTool], { env: { ...process.env, JJ_MAP: map }, maxBuffer: 1 << 28 }).toString());

test('the cut maps are cut from the current Three Lines data (else: JJ_MAP=threelines node tools/threelines/split.mjs)', () => {
  assert.deepEqual(SPLIT.sources, sourceHashes());
});

test('every collider and height of the cut maps is Three Lines\' own, and the two hold all of them', () => {
  const full = dump('threelines'), cut = { peakpark: dump('peakpark'), maplepetrov: dump('maplepetrov') };
  for (const kind of ['kickers', 'rails', 'roofs', 'meshes', 'solids', 'obstacles']) {
    const seen = new Set();
    for (const [map, d] of Object.entries(cut)) for (const [id, hash] of Object.entries(d[kind])) {
      if (id.startsWith('TL-SIGN')) continue; // (the hub sign: on MAPLE & PETROV only, at the same place)
      if (map === 'peakpark' && id.startsWith('PEAK-decor')) { assert.equal(full[kind][id], undefined, `${kind} ${id} is PEAK PARK's own`); continue; } // (PEAK PARK's own Tripo decorations, build.js: not on Three Lines)
      assert.equal(hash, full[kind][id], `${map} ${kind} ${id}`);
      seen.add(id);
    }
    for (const id of Object.keys(full[kind])) if (!id.startsWith('TL-SIGN')) assert.ok(seen.has(id), `${kind} ${id} is on neither cut map`);
  }
  assert.deepEqual(cut.maplepetrov.obstacles['TL-SIGN-1'], full.obstacles['TL-SIGN-1']);
  for (const [map, d] of Object.entries(cut)) for (const [line, hash] of Object.entries(d.heights)) assert.equal(hash, full.heights[line], `${map} heights along ${line}`);
});
