// Yard look pass: the render-only edge stands never reach the rideable mountain, and no sim or park code reads them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { plantYardEdgeTrees, YARD_EDGE } from '../src/render/yardScenery.js';
import { insideLimits } from '../src/park/terrain.js';
import { TREES, FOREST } from '../src/park/layout.js';

test('yard edge trees: deterministic, all outside the hard edges by CLEAR m, solid false', () => {
  const a = plantYardEdgeTrees([...TREES, ...FOREST]), b = plantYardEdgeTrees([...TREES, ...FOREST]);
  assert.deepEqual(a, b);
  assert.ok(a.length > 400, `${a.length} trees`);
  for (const t of a) {
    assert.equal(t.solid, false);
    assert.ok(!insideLimits(t.px, t.pz, YARD_EDGE.CLEAR - 0.5), `tree at ${t.px}, ${t.pz} is within ${YARD_EDGE.CLEAR} m of the edge`);
  }
});

test('yard edge trees: no file under src/sim or src/park imports them', () => {
  const root = new URL('../src/', import.meta.url).pathname;
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  for (const f of [...walk(path.join(root, 'sim')), ...walk(path.join(root, 'park'))].filter((f) => f.endsWith('.js'))) {
    assert.ok(!/yardScenery/.test(fs.readFileSync(f, 'utf8')), f);
  }
});
