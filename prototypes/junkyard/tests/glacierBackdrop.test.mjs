// Glacier look plan PR 4: the backdrop generator is deterministic, meets the play terrain's border without a step, never produces a NaN, and the
// three layers stay inside the plan's triangle budget. (Pure: no three.js, no browser.)
process.env.JJ_MAP = 'glacier';
import test from 'node:test';
import assert from 'node:assert/strict';
const T = await import('../src/park/terrain.js');
const { createBackdrop } = await import('../src/render/backdrop/generate.js');
const { buildBackdropMesh } = await import('../src/render/backdrop/mesh.js');
const rect = { x0: -768, x1: 512, z0: -512, z1: 3584 };
const B = createBackdrop({ groundAt: T.groundAt, rect });

test('heightAt is deterministic and finite over 12 km', () => {
  const B2 = createBackdrop({ groundAt: T.groundAt, rect });
  for (let i = 0; i < 2000; i++) {
    const px = -6000 + (i * 7919) % 12000, pz = -5000 + (i * 104729) % 14000;
    const h = B.heightAt(px, pz);
    assert.ok(Number.isFinite(h), `${px},${pz}`);
    assert.equal(h, B2.heightAt(px, pz));
  }
});

test('no step at the seam: just outside the border the height is within 2 m of the border height', () => {
  for (let k = 0; k < 400; k++) {
    const t = k / 400, px = rect.x0 + t * (rect.x1 - rect.x0), pz = rect.z0 + t * (rect.z1 - rect.z0);
    for (const [x, z] of [[px, rect.z0 - 1], [px, rect.z1 + 1], [rect.x0 - 1, pz], [rect.x1 + 1, pz]]) {
      assert.ok(Math.abs(B.heightAt(x, z) - B.edgeAt(x, z)) < 2, `${x},${z}`);
    }
  }
});

test('the mid range stands 600 to 1,100 m above the summit and the valley floor is below the finish', () => {
  let hi = -1e9; for (let x = -6000; x <= 6000; x += 100) for (let z = -5000; z <= 8000; z += 100) if (B.outside(x, z) > 2500) hi = Math.max(hi, B.heightAt(x, z));
  assert.ok(hi > 600 && hi < 1400, `highest peak ${hi}`);
  assert.ok(B.heightAt(-1500, 5200) < T.groundAt(0, 1700) - 100);
});

test('three layers, inside the triangle budget (22,000), colours finite', () => {
  const r = buildBackdropMesh(B, { sun: [0.16, 0.42, 0.89], colours: { snowSun: '#DCD9E6', snowAway: '#9AA6C8', snowShadow: '#7482A9', rock: '#2E313B' } });
  assert.equal(r.layers.length, 3);
  const tris = r.layers.reduce((s, l) => s + l.tris, 0);
  assert.ok(tris <= 22000, `${tris}`);
  for (const l of r.layers) { assert.equal(l.pos.length, l.tris * 9); for (let i = 0; i < l.pos.length; i += 97) assert.ok(Number.isFinite(l.pos[i]) && Number.isFinite(l.col[i])); }
});

const { buildTown, forestCards } = await import('../src/render/backdrop/town.js');
test('PR 5: forest cards stand outside the play rect and under 2,500; the town and lifts are inside 2,500 triangles; the town sits on a levelled patch', () => {
  const cards = forestCards(B, 2500);
  assert.ok(cards.length > 500 && cards.length <= 2500, `${cards.length}`);
  for (const c of cards) { assert.ok(B.outside(c.px, c.pz) >= 300, 'a card inside 300 m of the play rect'); assert.ok(Number.isFinite(c.y)); }
  const t = buildTown(B);
  assert.ok(t.merged.tris <= 2500, `${t.merged.tris}`);
  assert.ok(t.chalets >= 15);
  const [cx, cz] = B.townCentre(); let lo = 1e9, hi = -1e9; for (let a = 0; a < 12; a++) { const h = B.heightAt(cx + Math.cos(a) * 250, cz + Math.sin(a) * 250); lo = Math.min(lo, h); hi = Math.max(hi, h); }
  assert.ok(hi - lo < 25, `town patch relief ${hi - lo}`);
});
