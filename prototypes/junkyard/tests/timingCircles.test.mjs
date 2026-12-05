// The two timing circles (CIRCLES, src/ui/timingCircles.js): the bar's windows drawn as circles by the rider. The
// PEAK circle's inner circle reaches the border at the middle of the lime block; the LAND circle's at the touchdown;
// never both at once; the PEAK circle in view and never top centre.
import test from 'node:test';
import assert from 'node:assert/strict';
import { barLayout } from '../src/sim/timingBar.js';
import { landWindow } from '../src/sim/rider.js';
import { circleTimes, circlesAt, circleRadius, peakSpot, circleR, U0 } from '../src/ui/timingCircles.js';
import { createBarController } from '../src/ui/timingBar.js';
import { BAR, CIRCLES } from '../src/config.js';

const eps = 1e-6;
function* lays() {
  for (let T = 0.8; T <= 5.0001; T += 0.05) for (let k = 0.3; k <= 0.5501; k += 0.05) for (const vy of [0, 20]) {
    const { W } = landWindow(T, vy);
    yield { T, lay: barLayout(T, k * T, W) };
  }
}

test('circleRadius: U0 at the start, 1 on the border at `at`, growing on at the same pace', () => {
  assert.ok(Math.abs(circleRadius(0.5, 0.5, 1.5) - U0) < eps);
  assert.ok(Math.abs(circleRadius(1.5, 0.5, 1.5) - 1) < eps);
  assert.ok(circleRadius(1.6, 0.5, 1.5) > 1);
  assert.ok(Math.abs(U0 - 8 / 34) < eps);
});

test('PEAK: only with a lime block (airs of GRAB_MIN_T or more); on the border at the middle of the block; the band is the block', () => {
  let n = 0;
  for (const { T, lay } of lays()) {
    const ct = circleTimes(lay);
    if (!lay.grab) { assert.equal(ct.peak, null, `T ${T}`); continue; }
    assert.ok(T >= BAR.GRAB_MIN_T - eps);
    n++;
    const mid = (lay.grab[0] + lay.grab[1]) / 2;
    const at = circlesAt(lay, mid).peak;
    assert.ok(at && Math.abs(at.u - 1) < 1e-6, `T ${T}: u ${at && at.u} at the block's middle`);
    assert.ok(at.band[0] < 1 && at.band[1] > 1, `T ${T}: the band straddles the border`);
    assert.ok(Math.abs(circlesAt(lay, lay.grab[0]).peak.u - at.band[0]) < 1e-6 && Math.abs(circlesAt(lay, lay.grab[1]).peak.u - at.band[1]) < 1e-6);
    assert.ok(Math.abs(circlesAt(lay, lay.show).peak.u - U0) < 1e-6, 'it starts small when it appears');
  }
  assert.ok(n > 300, `a PEAK circle on most long airs (${n})`);
});

test('LAND: on the border at the touchdown; the gold band is the STOMP window; at most LAND_LEAD before it', () => {
  for (const { T, lay } of lays()) {
    const ct = circleTimes(lay);
    assert.ok(ct.land, `T ${T}: a LAND circle on every air with a bar`);
    assert.ok(ct.land.from >= T - CIRCLES.LAND_LEAD - eps, `T ${T}`);
    assert.ok(ct.land.from <= lay.land.bright[0] + eps, `T ${T}: it is up before the STOMP window opens`);
    const c = circlesAt(lay, T).land;
    assert.ok(Math.abs(c.u - 1) < 1e-6, `T ${T}`);
    assert.ok(c.gold[0] < 1 && c.gold[1] > 1, `T ${T}: the gold band straddles the border`);
    assert.ok(Math.abs(circlesAt(lay, lay.land.bright[0]).land.u - c.gold[0]) < 1e-6);
    assert.ok(circlesAt(lay, lay.end).land, 'still up at the end of the late window');
  }
});

test('never both circles at once, with or without a grab', () => {
  for (const { T, lay } of lays()) for (const grabAt of [null, lay.grab ? (lay.grab[0] + lay.grab[1]) / 2 : null, lay.grab ? lay.grab[1] : null]) {
    const ct = circleTimes(lay, grabAt);
    if (ct.peak && ct.land) assert.ok(ct.land.from >= ct.peak.to + CIRCLES.GAP - eps, `T ${T}: ${ct.peak.to} then ${ct.land.from}`);
    for (let t = 0; t <= lay.end; t += 0.01) { const c = circlesAt(lay, t, grabAt); assert.ok(!(c.peak && c.land), `T ${T} t ${t}`); }
  }
});

test('a grab taken: the PEAK circle holds its radius for its flash, then goes; a grab before it shows: no PEAK circle', () => {
  const T = 2.5, lay = barLayout(T, 1.25, landWindow(T).W), g = lay.grab[0] + 0.1;
  const ct = circleTimes(lay, g);
  assert.ok(Math.abs(ct.peak.to - (g + CIRCLES.HIT_HOLD)) < eps);
  assert.ok(Math.abs(circlesAt(lay, g + 0.2, g).peak.u - circlesAt(lay, g).peak.u) < eps, 'frozen at the tap');
  assert.equal(circlesAt(lay, g + CIRCLES.HIT_HOLD + 0.01, g).peak, null);
  assert.equal(circleTimes(lay, lay.show - 0.05).peak, null);
});

test('peakSpot: above and ahead of the rider, in view, never top centre', () => {
  for (const [w, h] of [[844, 390], [390, 844], [1280, 720]]) {
    const R = circleR(w, h);
    assert.ok(R >= CIRCLES.R_MIN && R <= CIRCLES.R_MAX);
    for (let x = 0; x <= w; x += w / 10) for (let y = 0; y <= h; y += h / 10) for (const dir of [-1, 0, 1]) {
      const [cx, cy] = peakSpot([x, y], dir, w, h, R);
      assert.ok(cx - R >= 0 && cx + R <= w && cy - R >= 0 && cy + R <= h, `${w}x${h} at ${x},${y}: ${cx},${cy}`);
      assert.ok(!(cy < CIRCLES.TOP_BAND * h - eps && Math.abs(cx - w / 2) < CIRCLES.TOP_HALF * w - eps), `top centre: ${cx},${cy}`);
    }
    const mid = peakSpot([w / 2, h * 0.6], 1, w, h, R);
    assert.ok(mid[1] < h * 0.6 && mid[0] > w / 2, 'above and ahead');
  }
  assert.ok(Math.abs(circleR(844, 390) - 34) < eps, '34 px at 390 px tall');
});

test('controller: the circles in its draw; a PERFECT GRAB flashes gold; a landing touch freezes the LAND circle', () => {
  const ctl = createBarController();
  const T = 2.5, W = landWindow(T).W;
  const lv = (t, extra = {}) => ({ T, left: T - t, W, Wd: W, d: 1, touched: false, hit: false, ...extra });
  const lay = barLayout(T, 1.25, W);
  const mid = (lay.grab[0] + lay.grab[1]) / 2;
  let out;
  for (let t = 0; t < mid; t += 1 / 60) out = ctl.frame({ air: true, key: 'a', t, lv: lv(t), top: 1.25 });
  assert.ok(out.draw.circles.peak && !out.draw.circles.land);
  assert.ok(out.draw.circles.peak.in, 'in the lime band');
  ctl.grab(true);
  out = ctl.frame({ air: true, key: 'a', t: mid + 0.01, lv: lv(mid + 0.01), top: 1.25 });
  assert.equal(out.draw.circles.peak.state, 'perfect');
  let t = mid + 0.01;
  for (; t < T - 0.08; t += 1 / 60) out = ctl.frame({ air: true, key: 'a', t, lv: lv(t), top: 1.25 });
  assert.ok(!out.draw.circles.peak && out.draw.circles.land, 'the LAND circle near the touchdown');
  out = ctl.frame({ air: true, key: 'a', t, lv: lv(t, { touched: true }), top: 1.25 });
  ctl.land('STOMPED');
  out = ctl.frame({ air: true, key: 'a', t: t + 0.05, lv: lv(t + 0.05, { touched: true }), top: 1.25 });
  assert.equal(out.draw.circles.land.state, 'STOMPED');
  assert.ok(out.draw.circles.land.u < 1, 'frozen where the tap was');
});

test('the LAND circle on the snow: placed at the landing point, its radii from the controller, a STOMP flash, then gone', async () => {
  const THREE = await import('three');
  const { createLandCircle } = await import('../src/render/landCircle.js');
  const scene = new THREE.Scene(), lc = createLandCircle(scene, { colour: '#12C8B4' });
  const lv = { x: 3, y: 10, z: 20, rail: false };
  const land = { u: 0.9, good: [0.6, 0.85], gold: [0.85, 1.05], in: true, state: null };
  let r = lc.update(land, lv, { dt: 1 / 60 });
  assert.ok(r.shown && !r.fallback && lc.mesh.visible);
  assert.ok(Math.abs(lc.mesh.position.x - 3) < 0.1 && Math.abs(lc.mesh.position.z + 20) < 0.1, 'at the landing point (three z = -sim z)');
  const u = lc.mesh.material.uniforms;
  assert.ok(Math.abs(u.uGrow.value - 0.9 * CIRCLES.LAND_R) < 1e-6 && Math.abs(u.uGate.value - 0.85 * CIRCLES.LAND_R) < 1e-6, 'the gate arcs where the window opens');
  assert.equal(u.uPhase.value, 2, 'in the window: the gold phase');
  assert.ok(u.uPop.value > 0, 'it pops as the window opens');
  for (let i = 0; i < 10; i++) lc.update(land, lv, { dt: 1 / 60 });
  assert.equal(u.uPop.value, 0, '... and settles');
  lc.update({ ...land, u: 0.7, in: false }, lv, { dt: 1 / 60 });
  assert.equal(u.uPhase.value, 1, 'in the GOOD block: the skin colour');
  lc.update({ ...land, u: 0.4, in: false }, lv, { dt: 1 / 60 });
  assert.equal(u.uPhase.value, 0);
  assert.ok(Math.abs(u.uSkin.value.x - 0x12 / 255) < 1e-3 && Math.abs(u.uSkin.value.y - 0xC8 / 255) < 1e-3, 'the skin\'s secondary');
  for (const k of ['uGold0', 'uGold1', 'uGood0']) assert.ok(!(k in u) && !lc.mesh.material.fragmentShader.includes(k), `${k} gone`);
  assert.ok(/fwidth/.test(lc.mesh.material.fragmentShader), 'strokes a constant width on screen');
  r = lc.update({ ...land, state: 'STOMPED' }, lv, { dt: 1 / 60 });
  assert.equal(u.uState.value, 1);
  assert.ok(Math.abs(u.uFlash.value - CIRCLES.FLASH.STOMPED) < 1e-9);
  let n = 1;
  for (; n < 60 && lc.mesh.visible; n++) r = lc.update(null, null, { dt: 1 / 60, gone: true });
  assert.ok(Math.abs(n / 60 - CIRCLES.FLASH.STOMPED) < 2 / 60, `the STOMP plays out over FLASH.STOMPED (${n} frames)`);
  assert.equal(scene.children.filter((c) => c.isMesh).length, 1, 'one mesh');
  for (let i = 0; i < 30; i++) r = lc.update(null, null, { dt: 1 / 60, gone: true });
  assert.ok(!lc.mesh.visible, 'gone after its flash');
  r = lc.update(null, null, { dt: 1 / 60 });
  assert.ok(!r.shown && !lc.mesh.visible);
});

// ---- the restyle (v2-circles2 plan 1.3, 1.4, 3.2): the PEAK sweep, the LAND phases, the views ----
import { sweepAngles, landPhase, CIRCLE_CSS, circleHtml, createSweepView, createRingView } from '../src/ui/timingCircles.js';
import { barZone } from '../src/sim/timingBar.js';
import { GOLD, INK } from '../src/render/skins.js';

const peakOf = (lay, t, grabAt = null) => circlesAt(lay, t, grabAt).peak;

test('sweep: the head is at 12 o\'clock exactly at the middle of the lime block, on every layout', () => {
  let n = 0;
  for (const { T, lay } of lays()) {
    if (!lay.grab) continue;
    const mid = (lay.grab[0] + lay.grab[1]) / 2, p = peakOf(lay, mid);
    const a = sweepAngles(p.u, p.band, p.lead);
    assert.ok(Math.abs(a.head) < 1e-6, `T ${T}: head ${a.head}`);
    assert.ok(Math.abs(p.lead - (mid - circleTimes(lay).peak.from)) < 1e-9);
    const p0 = peakOf(lay, circleTimes(lay).peak.from);
    assert.ok(Math.abs(sweepAngles(p0.u, p0.band, p0.lead).head - a.start) < 1e-6, 'it starts at `start`');
    n++;
  }
  assert.ok(n > 300);
});

test('sweep: the head is inside the window arc exactly when the marker is in the lime block', () => {
  for (const { T, lay } of lays()) {
    if (!lay.grab) continue;
    const ct = circleTimes(lay).peak;
    for (let t = ct.from; t <= ct.to; t += 1 / 120) {
      const p = peakOf(lay, t);
      if (!p || Math.min(Math.abs(t - lay.grab[0]), Math.abs(t - lay.grab[1])) < 1e-6) continue; // (on an edge: float noise)
      const a = sweepAngles(p.u, p.band, p.lead);
      const inArc = a.head >= a.win[0] - 1e-9 && a.head <= a.win[1] + 1e-9;
      assert.equal(inArc, barZone(lay, t) === 'grab', `T ${T} t ${t.toFixed(3)}`);
    }
  }
});

test('sweep: the window arc is long enough to see, and the sweep never laps itself', () => {
  for (const { T, lay } of lays()) {
    if (!lay.grab) continue;
    const ct = circleTimes(lay).peak, p = peakOf(lay, ct.to);
    const a = sweepAngles(p.u, p.band, p.lead);
    const deg = a.win[1] - a.win[0];
    assert.ok((deg * Math.PI / 180) * 34 >= BAR.MIN_PX - 1e-6, `T ${T}: window arc ${(deg * Math.PI / 180 * 34).toFixed(1)} px at R 34`);
    assert.ok((deg * Math.PI / 180) * CIRCLES.R_MIN >= 17.5 - 1e-6, `T ${T}: at R_MIN`);
    assert.ok(a.win[1] - a.start < 300, `T ${T}: travel ${a.win[1] - a.start}`);
  }
});

test('sweep: monotonic, at a constant rate within an air', () => {
  const T = 2.5, lay = barLayout(T, 1.25, landWindow(T).W), ct = circleTimes(lay).peak;
  let prev = -Infinity, rate = null;
  for (let t = ct.from; t <= ct.to; t += 0.02) {
    const p = peakOf(lay, t), h = sweepAngles(p.u, p.band, p.lead).head;
    assert.ok(h > prev);
    if (prev > -Infinity) { const r = (h - prev) / 0.02; if (rate === null) rate = r; assert.ok(Math.abs(r - rate) < 1e-3 * rate, `${r} vs ${rate}`); }
    prev = h;
  }
});

test('landPhase: gold exactly in the STOMP window, good in the GOOD block, else early', () => {
  for (const { T, lay } of lays()) {
    const ct = circleTimes(lay).land;
    for (let t = ct.from; t <= ct.to; t += 1 / 120) {
      const l = circlesAt(lay, t).land;
      if (!l || [lay.land.good[0], lay.land.bright[0], lay.land.bright[1]].some((e) => Math.abs(t - e) < 1e-6)) continue;
      const z = barZone(lay, t), ph = landPhase(l);
      assert.equal(ph === 'gold', z === 'land', `T ${T} t ${t}: ${ph} vs ${z}`);
      if (z === 'good') assert.equal(ph, 'good', `T ${T} t ${t}`);
      if (ph === 'early') assert.ok(z !== 'good' && z !== 'land');
    }
  }
});

test('the gate radius is where the STOMP window opens, always visibly inside the ring', () => {
  for (const { T, lay } of lays()) {
    const l = circlesAt(lay, lay.T).land;
    assert.ok(Math.abs(l.gold[0] - circlesAt(lay, lay.land.bright[0]).land.u) < 1e-9);
    assert.ok(l.gold[0] >= 0.6 && l.gold[0] <= 0.9, `T ${T}: gate at ${l.gold[0].toFixed(3)} R`);
  }
});

// a minimal DOM: querySelector(All) over the markup's classes, setAttribute recorded
function stubRoot(html) {
  const writes = [];
  const mk = (cls) => {
    const classes = new Set(cls.split(/\s+/).filter(Boolean));
    const e = { attrs: {}, style: {}, children: [], classes,
      setAttribute(k, v) { writes.push([cls, k, v]); this.attrs[k] = v; },
      classList: { add: (...c) => c.forEach((x) => classes.add(x)), remove: (...c) => c.forEach((x) => classes.delete(x)), toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)), contains: (c) => classes.has(c) },
      get className() { return [...classes].join(' '); }, set className(v) { classes.clear(); v.split(/\s+/).filter(Boolean).forEach((x) => classes.add(x)); },
      querySelector(s) { return this.querySelectorAll(s)[0] || null; },
      querySelectorAll(s) { const want = s.split('.').filter(Boolean); const out = []; const walk = (n) => { for (const c of n.children) { if (want.every((w) => c.classes.has(w))) out.push(c); walk(c); } }; walk(this); return out; } };
    return e;
  };
  const root = mk('root'); const stack = [root];
  for (const m of html.matchAll(/<(\/?)(\w+)([^>]*?)(\/?)>/g)) {
    if (m[1]) { stack.pop(); continue; }
    const c = /class="([^"]*)"/.exec(m[3]); const e = mk(`${c ? c[1] : ''} ${m[2]}`);
    stack[stack.length - 1].children.push(e);
    if (!m[4]) stack.push(e);
  }
  return { root, writes };
}

test('views: one attribute written a frame while only u changes; no filters; only our colours in the CSS', () => {
  const T = 2.5, lay = barLayout(T, 1.25, landWindow(T).W), ct = circleTimes(lay).peak;
  const { root, writes } = stubRoot(circleHtml('sweep'));
  const sw = createSweepView(root), lc = createRingView(root, '.pcirc.lc');
  let p = peakOf(lay, ct.from + 0.05);
  sw.draw({ x: 100, y: 100, R: 34, ...p, in: false, state: null, labels: false });
  for (let t = ct.from + 0.1; t < lay.grab[0] - 0.05; t += 0.05) {
    p = peakOf(lay, t); writes.length = 0;
    sw.draw({ x: 100, y: 100, R: 34, ...p, in: false, state: null, labels: false });
    assert.equal(writes.length, 1, `PEAK: ${JSON.stringify(writes)}`);
  }
  const lt = circleTimes(lay).land;
  let l = circlesAt(lay, lt.from + 0.01).land;
  lc.draw({ x: 100, y: 100, R: 34, u: l.u, band: l.gold, good: l.good, in: false, state: null, labels: false });
  for (let t = lt.from + 0.05; t < lt.from + 0.2; t += 0.05) {
    l = circlesAt(lay, t).land; writes.length = 0;
    lc.draw({ x: 100, y: 100, R: 34, u: l.u, band: l.gold, good: l.good, in: false, state: null, labels: false });
    assert.equal(writes.length, 2, `LAND: the inner ring and its ink edge (${JSON.stringify(writes)})`);
  }
  // the ring style for the PEAK circle (?peak=ring) builds too
  const r2 = stubRoot(circleHtml('ring'));
  createRingView(r2.root, '.pcirc.pk').draw({ x: 1, y: 1, R: 34, ...peakOf(lay, ct.from + 0.1), in: true, state: null, labels: true });
  assert.ok(!/filter|drop-shadow|blur/.test(CIRCLE_CSS), 'no filters');
  const colours = new Set(CIRCLE_CSS.match(/#[0-9A-Fa-f]{3,6}\b/g));
  for (const c of colours) assert.ok([GOLD, INK, '#fff', '#8A8FA3', '#FFE08A'].includes(c), `colour ${c}`);
  assert.ok(colours.has(GOLD) && !colours.has('#FFC83D'), 'the circles use GOLD from skins.js');
  assert.ok(/var\(--skin-secondary/.test(CIRCLE_CSS), 'the moving part is the skin\'s secondary colour');
});

test('D1: a late STOMP (judged after the touchdown with no touch seen) shows on the LAND circle', () => {
  const ctl = createBarController();
  const T = 2.5, W = landWindow(T).W;
  const lv = (t, extra = {}) => ({ T, left: T - t, W, Wd: W, d: 1, touched: false, hit: false, ...extra });
  let out, t = 0;
  for (; t < T - 0.01; t += 1 / 60) out = ctl.frame({ air: true, key: 'a', t, lv: lv(t), top: 1.25 });
  assert.ok(out.draw.circles.land);
  out = ctl.frame({ air: false, key: null, t, lv: null, dt: 1 / 60 }); // the touchdown, no tap
  ctl.land('STOMPED'); // the late STOMP (LANDING.AFTER)
  out = ctl.frame({ air: false, key: null, t, lv: null, dt: 1 / 60 });
  assert.equal(out.draw.circles.land.state, 'STOMPED');
  assert.equal(out.draw.landHit, 'STOMPED');
});
