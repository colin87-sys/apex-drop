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
  const scene = new THREE.Scene(), lc = createLandCircle(scene);
  const lv = { x: 3, y: 10, z: 20, rail: false };
  const land = { u: 0.9, good: [0.6, 0.85], gold: [0.85, 1.05], in: true, state: null };
  let r = lc.update(land, lv, { dt: 1 / 60 });
  assert.ok(r.shown && !r.fallback && lc.mesh.visible);
  assert.ok(Math.abs(lc.mesh.position.x - 3) < 0.1 && Math.abs(lc.mesh.position.z + 20) < 0.1, 'at the landing point (three z = -sim z)');
  const u = lc.mesh.material.uniforms;
  assert.ok(Math.abs(u.uGrow.value - 0.9 * CIRCLES.LAND_R) < 1e-6 && Math.abs(u.uGold1.value - 1.05 * CIRCLES.LAND_R) < 1e-6);
  r = lc.update({ ...land, state: 'STOMPED' }, lv, { dt: 1 / 60 });
  assert.equal(u.uState.value, 1);
  for (let i = 0; i < 30; i++) r = lc.update(null, null, { dt: 1 / 60, gone: true });
  assert.ok(!lc.mesh.visible, 'gone after its flash');
  r = lc.update(null, null, { dt: 1 / 60 });
  assert.ok(!r.shown && !lc.mesh.visible);
});
