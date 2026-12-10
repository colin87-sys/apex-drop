// PEAK PARK AAA scenery (PLAN_REV2 R2.4, owner WP5b): the census classes, the class id in the junk `rust` slot, the classify split, fir v2, the
// groomed lane, the stream options. Byte-identity of the other maps' buffers is checked against the base commit by hand (WP5b report).
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.JJ_MAP = 'peakpark';
globalThis.document = { createElement: () => ({ getContext: () => new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : () => {}), set: () => true }) }) };
const THREE = await import('three');
const { PROPS } = await import('../src/render/peak/tables/props.js');
const { CLASS_IDS, classValue, classOfPart, peakStreamOpts, peakPropDefines } = await import('../src/render/peak/propsShading.js');
const { classify } = await import('../src/render/props/threelines.js');
const { VISUALS, MANIFEST } = await import('../src/park/layout/threelines/index.js');
const { firV2Geometry } = await import('../src/render/trees.js');
const { LOOK } = await import('../src/render/look.js');

test('class ids survive the compact Uint8 junk', () => {
  for (const [k, id] of Object.entries(CLASS_IDS)) {
    const back = Math.round(classValue(k) * 255) / 255 * 8;
    assert.equal(Math.floor(back + 0.5), id, k);
  }
});

test('classOfPart: part id, then record id, then manifest name, then the default', () => {
  const cfg = { classes: { 'A.1': 'rock', B: 'wood' }, classByName: [['^Rail', 'metal']], classDefault: 'painted' };
  assert.equal(classOfPart(cfg, 'A.1'), 'rock');
  assert.equal(classOfPart(cfg, 'B.7'), 'wood');
  assert.equal(classOfPart(cfg, 'C.0', 'Rails 02'), 'metal');
  assert.equal(classOfPart(cfg, 'C.0', 'Thing'), 'painted');
});

test('the census: the top records pinned in PROPS.classes, every VISUALS triangle kept by classify, no part left grey', () => {
  const names = new Map(MANIFEST.map((m) => [m.id, m.name || '']));
  const tris = new Map(); for (const v of VISUALS) tris.set(v.rec, (tris.get(v.rec) || 0) + v.tri.length / 9);
  const top = [...tris.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([r]) => r);
  for (const r of top) assert.ok(PROPS.classes[r], `${r} (${names.get(r)}) tagged`);
  const shader = new Set(['rock', 'wood', 'roof', 'metal', 'painted']);
  let total = 0, kept = 0; const seen = new Set();
  for (const v of VISUALS) {
    total += v.tri.length;
    for (const [t, hex, cls] of classify(PROPS, v, names.get(v.rec))) { kept += t.length; assert.ok(shader.has(cls), cls); assert.notEqual(hex, '#6a6f7a'); seen.add(cls); }
  }
  assert.equal(kept, total);
  for (const c of ['rock', 'wood', 'roof', 'metal', 'painted']) assert.ok(seen.has(c), `some ${c}`);
});

test('the stream options and the material defines follow PROPS', () => {
  assert.deepEqual(peakStreamOpts(PROPS), { ink: false, compact: true });
  assert.deepEqual(peakStreamOpts(null), {});
  assert.deepEqual(peakPropDefines(PROPS, 'medium'), { JJ_AAA: 1, PROP_TAPS: 1 });
  assert.equal(peakPropDefines(PROPS, 'low').PROP_TAPS, 0);
  assert.ok(PROPS.taps.high <= 1, 'one material tap (+ the terrain shadow): <= 2 taps');
  assert.deepEqual(peakPropDefines({ ...PROPS, shading: 'old' }), {});
  assert.equal(PROPS.firCap, 0.38);
  assert.ok(LOOK.aaa?.props, 'Peak Park profile carries the props table');
});

test('fir v2: in budget, foliage class, a dark-to-light spread, no white vertex colour', () => {
  const hi = firV2Geometry({ green: PROPS.firGreen, deep: PROPS.firDeep }), lo = firV2Geometry({ tiers: 4, sides: 8, under: false, trunk: false, skirt: false });
  const n = (g) => g.getAttribute('position').count / 3;
  assert.ok(n(hi) <= 600, `hi ${n(hi)} triangles`); assert.ok(n(lo) <= 100, `lo ${n(lo)} triangles`);
  const col = hi.getAttribute('color'), junk = hi.getAttribute('junk');
  let lo_ = 1, hi_ = 0, foliage = 0;
  for (let i = 0; i < col.count; i++) {
    const L = 0.2126 * col.getX(i) + 0.7152 * col.getY(i) + 0.0722 * col.getZ(i);
    lo_ = Math.min(lo_, L); hi_ = Math.max(hi_, L);
    if (Math.abs(junk.getX(i) - classValue('foliage')) < 1e-6) foliage++;
  }
  assert.ok(hi_ < 0.3, 'no white vertex: the snow comes from the caps');
  assert.ok(hi_ / Math.max(lo_, 1e-4) > 2, `green to deep spread ${lo_.toFixed(3)}..${hi_.toFixed(3)}`);
  assert.ok(foliage > col.count * 0.9, 'foliage class');
});

// horizon round 3: the far firs
test('the far fir is a solid 14-triangle form (not a card), foliage class, its skirts marked for the hem / snow / under bands', async () => {
  const { firV3Geometry, FIR } = await import('../src/render/peak/fir.js');
  const far = firV3Geometry({ lod: 2, green: PROPS.firGreen, deep: PROPS.firDeep, tip: PROPS.firTip }), low = firV3Geometry({ lod: 1 });
  const n = (g) => g.getAttribute('position').count / 3;
  assert.equal(n(far), 14); assert.ok(n(far) < n(low) / 4);
  const p = far.getAttribute('position'), j = far.getAttribute('junk');
  let r = 0, top = 0, ang = new Set();
  for (let i = 0; i < p.count; i++) {
    r = Math.max(r, Math.hypot(p.getX(i), p.getZ(i))); top = Math.max(top, p.getY(i));
    if (Math.hypot(p.getX(i), p.getZ(i)) > 0.5) ang.add(Math.round(Math.atan2(p.getZ(i), p.getX(i)) * 8));
    assert.ok(Math.abs(j.getX(i) - classValue('foliage')) < 1e-6); assert.ok(j.getZ(i) >= 2 && j.getZ(i) <= 3, 'junk.z: 2 + the way up the skirt');
  }
  assert.ok(ang.size >= 9, 'corners all round the trunk: a form, not two crossed planes');
  assert.ok(r > 2 && r < FIR.R0 && Math.abs(top - FIR.H) < 1e-6, `radius ${r.toFixed(2)}: no wider than the low fir, as tall`);
  const F = PROPS.firSnow.far; assert.ok(F[0] < F[1] && F[1] < F[2] && F[2] < F[3] && F[3] < 0.62, 'green, snow, then dark before the skirt above covers it');
});

test('the far firs thin out with distance, the lone ones first; none goes before the far level starts', async () => {
  const { firThin } = await import('../src/render/trees.js');
  const F = PROPS.firFar, list = [{ px: 0, pz: 0 }]; // one lone tree, and a stand of 16 a long way off
  for (let i = 0; i < 16; i++) list.push({ px: 500 + (i % 4) * 5, pz: 500 + Math.floor(i / 4) * 5 });
  const T = firThin(list, F), d = [...T.gone2].map(Math.sqrt);
  assert.ok(d[0] <= F.lone * (1 + F.jitter) && d[0] >= F.lone * (1 - F.jitter));
  for (let i = 1; i < d.length; i++) assert.ok(d[i] >= F.stand * (1 - F.jitter) - 1e-3 && d[i] > d[0], `stand tree ${i}: ${d[i].toFixed(0)} m`);
  assert.ok(new Set(d.slice(1).map((v) => Math.round(v))).size > 8, 'a stand thins tree by tree');
  assert.ok(F.lone * (1 - F.jitter) * T.from > PROPS.firLod[1], 'a far fir is whole where it takes over from the low fir');
  assert.ok(T.min > 0 && T.min < 1 && PROPS.firAir.from >= PROPS.firLod[1] && PROPS.firAir.amount <= 0.6);
});
