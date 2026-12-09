// PEAK PARK AAA look, WP1 (PLAN_REV2 R2.2.4-7): the snow skirt that replaces the grey mid ranges. The skirt mesh is one indexed ring with smooth unit
// normals, cast-shadow flags and outside distances; its outer ring sinks under the cloud deck; the glacier family's arrays are unchanged; the skirt's
// material has no periodic ripple (the diamond pattern) and no vertex rock; the table turns the mid and far rings, the town, the spindrift and the cloud
// banks off and keeps LOOK.haze / sky / palette Three Lines' own.
process.env.JJ_MAP = 'peakpark';
import test from 'node:test';
import assert from 'node:assert/strict';
const T = await import('../src/park/terrain.js');
const L = await import('../src/park/layout.js');
const { createBackdrop, COMP } = await import('../src/render/backdrop/generate.js');
const { buildBackdropMesh, LAYERS } = await import('../src/render/backdrop/mesh.js');
const { LOOK } = await import('../src/render/look.js');
const { MOUNTAINS, SKY, RIG } = await import('../src/render/peak/tables/sky.js');

const R = L.TILE_RANGE, rect = { x0: R.X0, x1: R.X0 + R.COLS * 256, z0: R.Z0, z1: R.Z0 + R.ROWS * 256 };
const B = createBackdrop({ groundAt: T.groundAt, rect, comp: { ...COMP, ...(LOOK.backdrop || {}), ...(LOOK.comp || {}) } });
const sun = [0.1, 0.67, -0.73];
const colours = { snowSun: '#DCD9E6', snowAway: '#9AA6C8', snowShadow: '#7482A9', rock: '#2E313B' };
const skirt = buildBackdropMesh(B, { sun, colours, layers: MOUNTAINS.only.layers, extra: true, sink: MOUNTAINS.only.sink }).layers[0];

test('the skirt: one indexed ring of 28,800 triangles with unit up-facing normals, flags and distances', () => {
  assert.equal(skirt.tris, 28800);
  assert.equal(skirt.index.length, skirt.tris * 3);
  const nV = skirt.pos.length / 3;
  assert.equal(skirt.nrm.length, nV * 3); assert.equal(skirt.shd.length, nV); assert.equal(skirt.out.length, nV);
  for (let v = 0; v < nV; v++) {
    const l = Math.hypot(skirt.nrm[v * 3], skirt.nrm[v * 3 + 1], skirt.nrm[v * 3 + 2]);
    assert.ok(Math.abs(l - 1) < 1e-4 && skirt.nrm[v * 3 + 1] > 0, `normal ${v}`);
    assert.ok(skirt.shd[v] === 0 || skirt.shd[v] === 1);
    assert.ok(Number.isFinite(skirt.pos[v * 3 + 1]) && skirt.out[v] >= 0);
  }
  for (const i of skirt.index) assert.ok(i < nV);
});

test('the seam is untouched and the outer ring sinks under the cloud deck', () => {
  const nS = MOUNTAINS.only.layers[0].nS, nV = skirt.pos.length / 3, sink = MOUNTAINS.only.sink;
  for (let i = 0; i < nS; i++) { // the first ring: the border height (0.5 m under it, as before)
    const px = skirt.pos[i * 3], pz = -skirt.pos[i * 3 + 2];
    assert.ok(Math.abs(skirt.pos[i * 3 + 1] - (B.heightAt(px, pz) - 0.5)) < 1e-3);
  }
  for (let v = nV - nS; v < nV; v++) assert.ok(skirt.pos[v * 3 + 1] <= Math.max(sink.y, -1e9) + 1e-3 || skirt.out[v] < sink.to - 1, `rim vertex ${v} at ${skirt.pos[v * 3 + 1]}`);
  assert.ok(sink.y < MOUNTAINS.cloudSea.y, 'the rim ends under the deck');
  assert.ok(MOUNTAINS.cloudSea.y < -823, 'the deck is under the lowest play ground (-823)');
});

test('the glacier family: without extra the arrays are as before (non-indexed, baked colours)', () => {
  const r = buildBackdropMesh(B, { sun, colours });
  assert.equal(r.layers.length, LAYERS.length);
  for (const l of r.layers) { assert.ok(l.col && l.rcol && l.ramt && !l.index && !l.nrm); assert.equal(l.pos.length, l.tris * 9); }
});

test('the table: mid, far, town and spindrift off, the skirt material, no cloud banks; the shared look keys stay Three Lines\'', () => {
  assert.equal(MOUNTAINS.layers.mid, false); assert.equal(MOUNTAINS.layers.far, false);
  assert.equal(MOUNTAINS.layers.town, false); assert.equal(MOUNTAINS.layers.spindrift, false);
  assert.equal(MOUNTAINS.material, 'peak'); assert.equal(SKY.cloudBanks, false);
  assert.deepEqual(RIG.sunCol, [0.755, 0.70, 0.67]); assert.ok(RIG.sunCol[0] > RIG.sunCol[1] && RIG.sunCol[1] > RIG.sunCol[2]); // a warm white, never pink (G under B)
  assert.equal(LOOK.haze.col, '#BAC4E6'); // the AAA haze lives under aaa.sky.haze, written to uniforms at run time
});

test('the skirt material: per-pixel jjPeakLight, rock by slope and texture height only (no sine ripple, no vertex rock)', async () => {
  const { createPeakRangeMaterial } = await import('../src/render/peak/mountains.js');
  const m = createPeakRangeMaterial({ cfg: MOUNTAINS, tier: 'medium' });
  assert.match(m.fragmentShader, /jjPeakLight\(/);
  assert.doesNotMatch(m.fragmentShader.replace(/jjHaze[\s\S]*?\n}/, ''), /\bsin\(/);
  assert.doesNotMatch(m.vertexShader, /rockAmt|rockCol/);
  assert.equal(m.defines.ROCK_TAPS, 1);
});

test('the skirt\'s foot lets go to the painted sea: blended, mist above the deck, no cloud texture on low; the apron only where it is looked down on', async () => {
  const { createPeakRangeMaterial } = await import('../src/render/peak/mountains.js');
  const K = MOUNTAINS.skirt, C = MOUNTAINS.cloudSea;
  const m = createPeakRangeMaterial({ cfg: MOUNTAINS, tier: 'medium' }), lo = createPeakRangeMaterial({ cfg: MOUNTAINS, tier: 'low' });
  assert.equal(m.transparent, true); assert.match(m.fragmentShader, /gl_FragColor = vec4\(jjHaze\(c, vWorld\), alpha\)/);
  assert.equal(m.defines.SKIRT_SEA, 1); assert.equal(lo.defines.SKIRT_SEA, 0); // (low: taps 0, the texture is never asked for)
  assert.ok(K.mist.tint > K.mist.fade[0] && K.mist.fade[0] > K.mist.fade[1] && K.mist.fade[1] >= 0, 'white first, then gone, all above the deck');
  assert.ok(K.forestAbove >= K.mist.fade[0], 'no forest card stands where the skirt is letting go');
  assert.ok(C.y + K.mist.tint + K.mist.billow / 2 < 0 && C.view[0] < C.view[1]);
  // the painting's foot is at -18 degrees: the apron is fully in by there
  assert.ok(C.view[1] <= Math.sin(21 * Math.PI / 180));
});

test('horizon round 3: no forest cards on the skirt (they stood as dark darts in front of the painted cloud sea)', () => {
  assert.equal(MOUNTAINS.only.forest, false); assert.equal(MOUNTAINS.layers.forest, false);
});
