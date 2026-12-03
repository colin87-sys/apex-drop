// Boss jumps, The Summit (THE DROP, ERUPTION; TORII RUN belongs to its own thread): this arena's own tests (plans/boss-jumps/briefs).
// Shared contracts live in tests/boss.test.mjs; only this arena's build thread edits this file.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../tools/boss/headless.mjs';
import * as THREE from 'three';
import { rideBoss } from './lib/boss-ride.mjs';
import { MountainTerrain } from '../src/sim/terrain.js';
import { BossScenery } from '../src/render/bossScenery.js';

const VEHICLES = ['board', 'ski', 'bike'];

function built() {
  const t = new MountainTerrain(1337, { boss: true });
  const jumps = [];
  for (let lap = 0; lap < 3; lap++) jumps.push(...t.planner.plan(lap).bossJumps);
  return { t, jumps };
}

test('boss-summit: no two tier zones of any jump overlap', () => {
  const { jumps } = built();
  assert.ok(jumps.length >= 9);
  for (const b of jumps) {
    const zs = b.tierNames.map((n) => [n, b.zones[n]]);
    for (let i = 1; i < zs.length; i++) {
      const [pn, p] = zs[i - 1];
      const [cn, c] = zs[i];
      assert.ok(c.x0 >= p.x1, `#${b.n} ${b.name}: ${cn} starts at ${c.x0.toFixed(1)}, before ${pn} ends at ${p.x1.toFixed(1)}`);
    }
  }
});

test('boss-summit: BASS DROP and ERUPTION keep LEGEND air on skis inside 3.8 to 5.5 s', () => {
  for (const n of [8, 12]) {
    const r = rideBoss('ski', n, 1.12, true);
    assert.ok(r.Tf >= 3.8 && r.Tf <= 5.5, `#${n}: ${r.Tf.toFixed(2)} s`);
  }
});

test('boss-summit: BASS DROP, LEGEND lands on the vinyl, PRO rides the levels, ROOKIE flies over', () => {
  for (const v of VEHICLES) {
    const L = rideBoss(v, 8, 1.12, true);
    assert.equal(L.last.perched, true, `${v} LEGEND perches`);
    assert.equal(L.last.tier, 'LEGEND', `${v} LEGEND pays LEGEND`);
    assert.ok(L.events.some((e) => e.type === 'bossPerch' && e.label === 'ON THE DECKS!' && e.spin), `${v} vinyl label and its spin`);
    const P = rideBoss(v, 8, 1.04, false);
    assert.equal(P.last.tier, 'PRO', `${v} PRO`);
    assert.ok(P.events.some((e) => e.type === 'bossPerch' && e.label === 'RIDE THE LEVELS!'), `${v} PRO rides the level meters`);
    const R = rideBoss(v, 8, 0.97, false);
    assert.equal(R.last.perched, false, `${v} ROOKIE has no landing on the meters`);
    assert.equal(R.last.tier, 'ROOKIE', `${v} ROOKIE`);
  }
});

test('boss-summit: ERUPTION APEX lands in its own zone, past LEGEND, on every vehicle', () => {
  for (const v of VEHICLES) {
    const r = rideBoss(v, 12, 1.2, true);
    assert.equal(r.last.tier, 'APEX', `${v}: ${r.last.tier} at x ${r.last.x.toFixed(0)}`);
    assert.ok(r.last.x < r.boss.landEndX, `${v} lands on the landing`);
  }
});

test('boss-summit: falling short on ERUPTION goes into the crater', () => {
  const r = rideBoss('ski', 12, 0.85, false);
  assert.equal(r.last.tier, null);
  assert.equal(r.last.fell, true);
  assert.ok(r.events.some((e) => e.type === 'wipeout' && /CRATER/.test(e.reason)), 'INTO THE CRATER');
});

test('boss-summit: THE DROP and ERUPTION scenery inside the budgets (high tier)', () => {
  const { t, jumps } = built();
  const sc = new BossScenery(new THREE.Group(), t);
  for (const n of [8, 12]) {
    const b = jumps.find((x) => x.n === n);
    const g = sc._build(b);
    const st = BossScenery.count(g);
    assert.ok(st.static <= 40, `#${n} static meshes ${st.static}`);
    let inst = 0;
    let fans = 0;
    let fx = 0;
    let dyn = 0;
    const walk = (o, d) => {
      d = d || !!o.userData.dynamic;
      if (o.isInstancedMesh) {
        inst++;
        if (o.material.isMeshStandardMaterial) fans += o.count;
      } else if (o.isMesh && d) dyn++;
      // effects: transparent meshes other than the shared tier paint (renderOrder 2) and its poles
      if (o.isMesh && o.material.transparent && o.renderOrder === 0 && !Object.values(sc.zoneMats).includes(o.material)) fx++;
      for (const c of o.children) walk(c, d);
    };
    walk(g, false);
    assert.ok(inst <= 8, `#${n} instanced meshes ${inst}`);
    assert.ok(dyn <= 30, `#${n} dynamic meshes ${dyn}`);
    assert.ok(fx <= 20, `#${n} transparent effect meshes ${fx}`);
    assert.ok(st.triangles <= 60000, `#${n} triangles ${st.triangles}`);
  }
});
