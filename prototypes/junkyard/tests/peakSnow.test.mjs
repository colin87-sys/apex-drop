// PEAK PARK AAA look, WP2 (PLAN.md 2.5, PLAN_REV2.md R2.3): the signed terrain-shadow bake and the snow program's source rules
// (no jjNoise3, no screen-derivative facet normal, no texture tap inside a branch, taps per tier as PLAN.md 3.5).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { computeSignedTShadow, encodeTShadow, decodeTShadow, tshadowMatches, TSHADOW_SIGNED } from '../src/render/peak/tshadow.js';

const { LO, HI } = TSHADOW_SIGNED;
const dec = (v) => (v / 255) * (HI - LO) + LO;
const rect = { x0: -60, z0: 0, x1: 60, z1: 300 };
const e = 25 * Math.PI / 180;
const sun = [0, Math.sin(e), Math.cos(e)]; // toward +pz
// bilinear margin at a park point (texel centres at x0 + (i + 0.5) cell)
const marginAt = (s, px, pz) => {
  const gx = (px - s.rect.x0) / s.cell - 0.5, gz = (pz - s.rect.z0) / s.cell - 0.5;
  const i = Math.max(0, Math.min(s.nx - 2, Math.floor(gx))), j = Math.max(0, Math.min(s.nz - 2, Math.floor(gz))), fx = gx - i, fz = gz - j;
  const m = (a, b) => dec(s.data[b * s.nx + a]);
  return (m(i, j) * (1 - fx) + m(i + 1, j) * fx) * (1 - fz) + (m(i, j + 1) * (1 - fx) + m(i + 1, j + 1) * fx) * fz;
};
// the shader's decode
const litAt = (s, px, pz) => { const m = marginAt(s, px, pz), t = Math.min(1, Math.max(0, (m + 0.05) / (0.25 + 0.08 * Math.max(m, 0)))); return 1 - t * t * (3 - 2 * t); };

test('signed bake: a wall throws height / tan(elevation) of shadow, its top and the open snow stay lit', () => {
  const wall = (px, pz) => (pz > 150 ? 8 : 0);
  const s = computeSignedTShadow(wall, rect, sun, 1.5);
  const L = 8 / Math.tan(e); // ~17.2 m
  assert.ok(litAt(s, 0, 150 - L * 0.5) < 0.05, 'inside the shadow');
  assert.ok(litAt(s, 0, 150 - L - 3) > 0.95, 'beyond the shadow');
  assert.ok(litAt(s, 0, 200) > 0.95, 'on top of the wall');
  // the edge (lit 0.5) within a metre of the analytic one
  let edge = null; for (let z = 150 - L - 6; z < 150 - L + 6; z += 0.05) if (edge === null && litAt(s, 0, z) < 0.5) edge = z;
  assert.ok(edge !== null && Math.abs(edge - (150 - L)) < 1.0, `edge at ${edge}, expected ${(150 - L).toFixed(2)}`);
  const flat = computeSignedTShadow(() => 3, rect, sun, 1.5);
  assert.ok(flat.data.every((v) => dec(v) < 0), 'flat ground: lit everywhere (negative margin)');
});

test('signed bake: a diagonal wall gives a straight shadow edge (no cell stair steps), straighter than the 3 m runtime field', async () => {
  // a 6 m wall whose foot runs at 30 degrees across the grid; the shadow edge is a straight line, L along pz from the foot
  const { computeTerrainShadow } = await import('../src/render/terrainShadow.js');
  const k = Math.tan(30 * Math.PI / 180), L = 6 / Math.tan(e);
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const oldLit = (s, px, pz) => { const gx = (px - s.rect.x0) / s.cell - 0.5, gz = (pz - s.rect.z0) / s.cell - 0.5, i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j;
    const m = (a, b) => s.data[b * s.nx + a] / 255 * 16, v = (m(i, j) * (1 - fx) + m(i + 1, j) * fx) * (1 - fz) + (m(i, j + 1) * (1 - fx) + m(i + 1, j + 1) * fx) * fz; return 1 - ss(0.06, 0.16 + 0.06 * v, v); };
  const edges = (lit, s, wallFoot) => { const d = []; for (let px = -30; px <= 30; px += 0.37) { let edge = null; for (let z = wallFoot(px) - L - 8; z < wallFoot(px) - L + 8; z += 0.02) if (edge === null && lit(s, px, z) < 0.5) edge = z; d.push(edge - (wallFoot(px) - L)); } return d; };
  const dev = (d) => { const mean = d.reduce((a, b) => a + b) / d.length; return { mean, dev: Math.max(...d.map((v) => Math.abs(v - mean))) }; };
  for (const ramp of [0.01, 1]) {
    const wall = (px, pz) => 6 * ss(0, ramp, pz - 150 - px * k), foot = (px) => 150 + px * k;
    const nw = dev(edges(litAt, computeSignedTShadow(wall, rect, sun, 1.5), foot)), od = dev(edges(oldLit, computeTerrainShadow(wall, rect, sun), foot));
    assert.ok(nw.dev < 0.85, `ramp ${ramp}: edge strays ${nw.dev.toFixed(2)} m from a straight line`);
    assert.ok(nw.dev < od.dev * 0.65, `ramp ${ramp}: ${nw.dev.toFixed(2)} m vs the runtime field's ${od.dev.toFixed(2)} m`);
    assert.ok(Math.abs(nw.mean) < 1.5, `ramp ${ramp}: shadow length off by ${nw.mean.toFixed(2)} m`);
  }
});

test('tshadow file: header round trip, mismatch refused', () => {
  const s = computeSignedTShadow((px, pz) => Math.sin(px * 0.1) * 3 + pz * 0.05, rect, sun, 1.5);
  const h = decodeTShadow(encodeTShadow(s, sun));
  assert.equal(h.nx, s.nx); assert.equal(h.nz, s.nz); assert.equal(h.cell, 1.5); assert.deepEqual([...h.data], [...s.data]);
  assert.ok(tshadowMatches(h, rect, sun));
  assert.ok(!tshadowMatches(h, { ...rect, x1: 61 }, sun));
  assert.ok(!tshadowMatches(h, rect, [0, Math.sin(0.5), Math.cos(0.5)]));
  assert.equal(decodeTShadow(new Uint8Array(10)), null);
});

test('the shipped bake matches Peak Park\'s rect and sun', () => {
  const url = new URL('../public/assets/peak/tshadow.bin', import.meta.url);
  const out = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', `
    const { LIGHT } = await import(${JSON.stringify(new URL('../src/config.js', import.meta.url).href)});
    const { LOOK } = await import(${JSON.stringify(new URL('../src/render/look.js', import.meta.url).href)});
    const { FIELD_RANGE } = await import(${JSON.stringify(new URL('../src/park/layout.js', import.meta.url).href)});
    const e = LIGHT.SUN_ELEVATION, a = LIGHT.SUN_AZIMUTH, R = LOOK.tshadowRange || FIELD_RANGE;
    process.stdout.write(JSON.stringify({ rect: { x0: R[0], z0: R[1], x1: R[2], z1: R[3] }, sun: [-Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], cell: LOOK.aaa.snow.tshadow.cell }));`],
  { env: { ...process.env, JJ_MAP: 'peakpark' } }).toString());
  const h = decodeTShadow(new Uint8Array(fs.readFileSync(url)));
  assert.ok(tshadowMatches(h, out.rect, out.sun), 're-run tools/peakpark/bake-tshadow.mjs');
  assert.equal(h.cell, out.cell);
});

// ---- the program source, per tier ----
const programs = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', `
  const { createPeakSnowMaterial } = await import(${JSON.stringify(new URL('../src/render/peak/snowMaterial.js', import.meta.url).href)});
  const out = {};
  for (const tier of ['low', 'medium', 'high']) { const m = createPeakSnowMaterial({ tier, sparkle: tier !== 'low', cheapShadow: tier !== 'high' }); out[tier] = { frag: m.fragmentShader, defines: m.defines, name: m.name, uniforms: Object.keys(m.uniforms) }; }
  process.stdout.write(JSON.stringify(out));`], { env: { ...process.env, JJ_MAP: 'peakpark' }, maxBuffer: 1 << 26 }).toString());

/** A small GLSL preprocessor for #ifdef / #ifndef / #if A >= n / #if A == n / #elif / #else / #endif over the material's defines. */
function preprocess(src, defines) {
  const D = { ...defines };
  const cond = (expr) => {
    const m = expr.trim().match(/^(\w+)\s*(>=|==|<=|>|<)\s*(\d+)$/);
    if (m) { const v = Number(D[m[1]] ?? 0), n = Number(m[3]); return { '>=': v >= n, '==': v === n, '<=': v <= n, '>': v > n, '<': v < n }[m[2]]; }
    if (/^\w+$/.test(expr.trim())) return !!Number(D[expr.trim()] ?? 0);
    throw new Error('unsupported #if ' + expr);
  };
  const out = [], stack = [];
  const active = () => stack.every((s) => s.on);
  for (const line of src.split('\n')) {
    const t = line.trim();
    let m;
    if ((m = t.match(/^#ifdef\s+(\w+)/))) { const on = m[1] in D; stack.push({ on, done: on }); continue; }
    if ((m = t.match(/^#ifndef\s+(\w+)/))) { const on = !(m[1] in D); stack.push({ on, done: on }); continue; }
    if ((m = t.match(/^#if\s+(.*)$/))) { const on = cond(m[1]); stack.push({ on, done: on }); continue; }
    if ((m = t.match(/^#elif\s+(.*)$/))) { const s = stack[stack.length - 1]; s.on = !s.done && cond(m[1]); s.done ||= s.on; continue; }
    if (t.startsWith('#else')) { const s = stack[stack.length - 1]; s.on = !s.done; s.done = true; continue; }
    if (t.startsWith('#endif')) { stack.pop(); continue; }
    if (active()) out.push(line);
  }
  return out.join('\n');
}
// the body of a GLSL function by name
const body = (src, sig) => { const i = src.indexOf(sig); assert.ok(i >= 0, sig); let d = 0, j = src.indexOf('{', i); const s0 = j; for (; j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}' && --d === 0) break; } return src.slice(s0, j + 1); };
const taps = (s) => (s.match(/texture(2D|Grad)\s*\(/g) || []).length; // (textureGrad: the rock's side taps, their gradients given)
// every texture2D in `s` not inside an if / for / while block
function tapsInBranches(s) {
  const toks = s.replace(/\/\/.*$/gm, '');
  const stack = []; let bad = 0, pendingBranch = false;
  for (let i = 0; i < toks.length; i++) {
    if (/^(if|for|while|else)\b/.test(toks.slice(i, i + 6)) && !/\w/.test(toks[i - 1] || ' ')) pendingBranch = true;
    if (toks[i] === ';' ) pendingBranch = false;
    if (toks[i] === '{') { stack.push(pendingBranch); pendingBranch = false; }
    if (toks[i] === '}') stack.pop();
    if (toks.startsWith('texture2D', i) && stack.some(Boolean)) bad++;
  }
  return bad;
}

test('snow program: no jjNoise3, no screen-derivative facet normal', () => {
  for (const tier of ['low', 'medium', 'high']) {
    const P = programs[tier], src = preprocess(P.frag, P.defines);
    assert.equal(P.name, 'Snow');
    assert.ok(!/jjNoise3|jjFbm3/.test(src), `${tier}: jjNoise3`);
    assert.ok(!/cross\s*\(\s*dFdx\s*\(\s*vWorld\s*\)\s*,\s*dFdy\s*\(\s*vWorld\s*\)\s*\)/.test(src), `${tier}: facet normal`);
    assert.ok(!/normalize\s*\(\s*cross\s*\(\s*dFdx/.test(src), `${tier}: facet normal`);
  }
});

test('snow program: no texture tap inside a branch (main and the terrain shadow), taps per tier (PLAN.md 3.5)', () => {
  const want = { low: 6, medium: 9, high: 14 }; // surface map, macro, detail 1-2, rock 1-4, glitter 0-2, ground 1-3, terrain shadow 1
  for (const tier of ['low', 'medium', 'high']) {
    const P = programs[tier], src = preprocess(P.frag, P.defines);
    const main = body(src, 'void main()'), ts = body(src, 'float peakTerrainShadow');
    assert.equal(tapsInBranches(main), 0, `${tier}: a tap inside a branch in main`);
    assert.equal(tapsInBranches(ts), 0, `${tier}: a tap inside a branch in the terrain shadow`);
    assert.equal(taps(main) + taps(ts), want[tier], `${tier}: ${taps(main) + taps(ts)} own taps`);
  }
  // the attributes and uniforms the terrain needs: same as snow.js's material
  for (const u of ['uGround', 'uGroundRect', 'uPaint', 'uStripe', 'uTShadow', 'uSunDir', 'uShadowMap']) assert.ok(programs.medium.uniforms.includes(u), u);
});
