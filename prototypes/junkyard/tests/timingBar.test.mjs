// The timing bar (FABLE-ACTIVE-RELOAD-AND-ANIMATION-PLAN 1.5, stage R1): its layout's four guarantees over every air
// it can show, the plan's tuning table, and the HUD controller (what shows when, the ticks, the hits).
import test from 'node:test';
import assert from 'node:assert/strict';
import { barLayout, barZone } from '../src/sim/timingBar.js';
import { landWindow } from '../src/sim/rider.js';
import { createBarController } from '../src/ui/timingBar.js';
import { BAR } from '../src/config.js';

const eps = 1e-6;
function* airs() {
  for (let T = 0.8; T <= 5.0001; T += 0.05) for (let k = 0.3; k <= 0.5501; k += 0.05) for (const vy of [0, 20]) for (const portrait of [false, true]) for (const armK of [2, 3]) {
    const { W } = landWindow(T, vy);
    yield { T, top: k * T, W, portrait, armK, lay: barLayout(T, k * T, W, { portrait, armK }) };
  }
}

test('guarantee 1: the gold block ends AFTER past the touchdown, is at least 0.16 s long, and always ahead of the bar start', () => {
  for (const a of airs()) {
    const { lay, T } = a;
    assert.ok(Math.abs(lay.land.bright[1] - (T + BAR.AFTER)) < eps, `T ${T}`);
    assert.ok(lay.land.bright[1] - lay.land.bright[0] >= 0.16 - eps, `T ${T}: ${lay.land.bright}`);
    assert.ok(lay.land.bright[0] > lay.show, `T ${T}: the gold block is on the bar`);
    assert.ok(Math.abs(lay.px(lay.end) - lay.L) < 1e-6, 'the marker reaches the right end at the end of the late window');
  }
});

test('guarantee 2: the lime block starts GRAB_LEAD after the bar appears and is at least 0.30 s long (else no block)', () => {
  let some = 0;
  for (const { lay, T } of airs()) {
    if (T < BAR.GRAB_MIN_T) { assert.equal(lay.grab, null, `no grab block on ${T.toFixed(2)} s`); continue; }
    if (!lay.grab) continue;
    some++;
    assert.ok(lay.grab[0] >= lay.show + BAR.GRAB_LEAD - eps, `T ${T}`);
    assert.ok(lay.grab[1] - lay.grab[0] >= BAR.GRAB_MIN - eps, `T ${T}`);
    assert.ok(lay.grab[1] <= lay.cut + eps, `T ${T}: ends by the cut-off`);
  }
  assert.ok(some > 1000, `a grab block on most long airs (${some})`);
});

test('guarantee 3: at least GAP s from the end of the lime block to the pale LAND block', () => {
  for (const { lay, T } of airs()) if (lay.grab) assert.ok(lay.land.good[0] - lay.grab[1] >= BAR.GAP - eps, `T ${T}: ${lay.grab[1]} to ${lay.land.good[0]}`);
});

test('guarantee 4: the bright blocks are never narrower than MIN_PX, and the bar fits the screen', () => {
  for (const { lay, T, portrait } of airs()) {
    const px = (a) => (a[1] - a[0]) * lay.speed;
    assert.ok(px(lay.land.bright) >= BAR.MIN_PX - eps, `T ${T}: gold ${px(lay.land.bright).toFixed(1)} px`);
    if (lay.grab) assert.ok(px(lay.grab) >= BAR.MIN_PX - eps, `T ${T}: lime ${px(lay.grab).toFixed(1)} px`);
    assert.ok(lay.L >= BAR.L_MIN && lay.L <= (portrait ? BAR.L_MAX_PORTRAIT : BAR.L_MAX), `T ${T}: ${lay.L}`);
  }
});

test('no bar under MIN_AIR', () => {
  assert.equal(barLayout(0.79, 0.4, 0.11), null);
  assert.ok(barLayout(0.8, 0.4, 0.115));
});

test("the plan's tuning table (top 0.5 T, d 1, ARM 3 W, top clamp 0.40): within 10 ms and 2 px", () => {
  // T: [show, S, L, speed, grab, cut, pale from, bright]
  // (two-thumb bot test, 9 Dec: the cut-off scales on short airs, grabLastOf: 0.8 s cuts at 0.48, was 0.25; 1.5 s at 0.975, was 0.95)
  const TABLE = {
    0.8: [0.25, 0.61, 140, 230, null, 0.48, 0.455, [0.685, 0.86]],
    1.5: [0.33, 1.23, 185, 150, [0.58, 0.955], 0.975, 1.10, [1.37, 1.56]],
    2.5: [0.55, 2.01, 300, 149, [0.98, 1.53], 1.95, 2.03, [2.34, 2.56]],
    4.0: [0.60, 3.46, 300, 87, [1.65, 2.35], 3.45, 3.46, [3.82, 4.06]],
  };
  const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a.toFixed(3)} against ${b}`);
  for (const [Ts, row] of Object.entries(TABLE)) {
    const T = +Ts, lay = barLayout(T, 0.5 * T, landWindow(T).W, { armK: 3, topMin: 0.4 });
    const [show, S, L, speed, grab, cut, pale, bright] = row;
    near(lay.show, show, 0.01, `${T} show`); near(lay.S, S, 0.01, `${T} sweep`); near(lay.L, L, 2, `${T} length`); near(lay.speed, speed, 2, `${T} speed`);
    near(lay.cut, cut, 0.01, `${T} cut-off`); near(lay.land.good[0], pale, 0.01, `${T} pale`);
    near(lay.land.bright[0], bright[0], 0.01, `${T} gold from`); near(lay.land.bright[1], bright[1], 0.01, `${T} gold to`);
    if (grab === null) assert.equal(lay.grab, null); else { near(lay.grab[0], grab[0], 0.01, `${T} grab from`); near(lay.grab[1], grab[1], 0.01, `${T} grab to`); }
  }
});

test("BAR.MODE 'land': the last 0.6 to 1.2 s, the LAND blocks only", () => {
  const T = 2.5, lay = barLayout(T, 1.2, landWindow(T).W, { mode: 'land' });
  assert.equal(lay.grab, null);
  assert.ok(Math.abs(T - lay.show - 1.2) < eps);
});

test('barZone names the block the marker is in', () => {
  const lay = barLayout(2.5, 1.25, landWindow(2.5).W, { armK: 3 });
  assert.equal(barZone(lay, 0.3), null);
  assert.equal(barZone(lay, 1.2), 'grab');
  assert.equal(barZone(lay, 1.8), null);
  assert.equal(barZone(lay, 2.2), 'good');
  assert.equal(barZone(lay, 2.5), 'land');
});

// ---- the controller, on a modelled air: T s, the prediction exact, a touch at `touchAt` (the sim's landTouch)
function fly(T, { touchAt = null, hit = false, grabAt = null, peaked = false, dt = 1 / 60, after = 0.5 } = {}) {
  const ctl = createBarController();
  const { W, arm } = landWindow(T);
  const out = [];
  for (let t = 0; t < T + after; t += dt) {
    const air = t < T;
    if (grabAt !== null && t >= grabAt && t - dt < grabAt) ctl.grab(peaked);
    const lv = air ? { T, W, arm, left: T - t, touched: touchAt !== null && t >= touchAt, hit } : null;
    out.push({ t, ...ctl.frame({ air, key: 'a', t, lv, top: T / 2, dt }) });
  }
  return out;
}

test('the bar appears at show, the marker moves at a constant speed, and it fades at the touchdown', () => {
  const T = 2.27, f = fly(T), lay = barLayout(T, T / 2, landWindow(T).W);
  const first = f.find((x) => x.draw);
  assert.ok(Math.abs(first.t - lay.show) <= 1 / 60 + eps, `appears at ${first.t.toFixed(3)} (show ${lay.show.toFixed(3)})`);
  const on = f.filter((x) => x.draw && !x.draw.gone);
  const steps = on.slice(1).map((x, i) => x.draw.marker - on[i].draw.marker);
  assert.ok(Math.max(...steps) - Math.min(...steps) < 0.01, 'constant speed');
  const gone = f.find((x) => x.draw && x.draw.gone);
  assert.ok(gone && gone.t >= T - eps && gone.t < T + 1 / 60 + eps, 'fades from the touchdown');
  assert.ok(!f.at(-1).draw, 'gone 0.4 s later');
});

test('no bar on a short hop or with a smack ahead', () => {
  assert.ok(fly(0.7).every((x) => !x.draw));
  assert.ok(fly(2.0, { hit: true }).every((x) => !x.draw));
});

test('the ticks: the lime block once, then three rising ticks at 3 W, 2 W and W; the gold haptic on entering the block', () => {
  const T = 2.5, f = fly(T), cues = f.flatMap((x) => x.cues.map((c) => [c, x.t]));
  assert.deepEqual(cues.map((c) => c[0]), ['peak-open', 'tick1', 'tick2', 'tick3', 'land-open']);
  const { W } = landWindow(T);
  const at = (c) => cues.find((x) => x[0] === c)[1];
  assert.ok(Math.abs(T - at('tick1') - 3 * W) <= 1 / 60 + eps && Math.abs(T - at('tick3') - W) <= 1 / 60 + eps);
});

test('a landing touch in the gold block stops the marker and flashes STOMPED; in the pale block GOOD; no ticks after it', () => {
  const T = 2.0, { W } = landWindow(T);
  const f = fly(T, { touchAt: T - 0.08 }), on = f.filter((x) => x.draw && !x.draw.gone);
  const last = on.at(-1).draw;
  assert.equal(last.landHit, 'STOMPED');
  const stopped = on.filter((x) => x.t >= T - 0.08);
  assert.ok(stopped.every((x) => Math.abs(x.draw.marker - stopped[0].draw.marker) < eps), 'the marker stops');
  const g = fly(T, { touchAt: T - 1.5 * W }).filter((x) => x.draw && !x.draw.gone).at(-1).draw;
  assert.equal(g.landHit, 'GOOD');
  assert.ok(!fly(T, { touchAt: T - 1.5 * W }).some((x) => x.cues.includes('tick3') || x.cues.includes('land-open')));
});

test('the rim glows lime in the lime block, gold in the gold block, and stops when the block is taken', () => {
  const T = 2.5, f = fly(T);
  assert.ok(f.some((x) => x.rim === 'lime') && f.some((x) => x.rim === 'gold'));
  const g = fly(T, { grabAt: 1.1, peaked: true });
  assert.ok(!g.some((x) => x.rim === 'lime' && x.t > 1.1 + 1 / 60));
  assert.equal(g.find((x) => x.draw && x.t > 1.2).draw.grabbed, 'perfect');
});

test('R2: the ticks follow the gold block when the tricks shrink it (d); a jam greys the bar', () => {
  const ctl = createBarController(), T = 2.5, { W, arm } = landWindow(T), d = 0.8, Wd = Math.max(0.1, W * d);
  const cues = [];
  let last = null;
  for (let t = 0; t < T; t += 1 / 60) {
    const lv = { T, W, arm, d, Wd, left: T - t, touched: false, hit: false, jam: t > T - 0.5 ? 'EARLY' : null };
    const o = ctl.frame({ air: true, key: 'a', t, lv, top: T / 2 });
    for (const c of o.cues) cues.push([c, T - t]);
    last = o.draw;
  }
  const t3 = cues.find((c) => c[0] === 'tick3');
  assert.ok(Math.abs(t3[1] - Wd) <= 1 / 60 + 1e-6, `tick 3 at ${t3[1].toFixed(3)} left (gold from ${Wd.toFixed(3)})`);
  assert.equal(last.jam, 'EARLY');
  const g = createBarController();
  g.frame({ air: true, key: 'b', t: 1, lv: { T, W, arm, left: T - 1, touched: false, hit: false }, top: T / 2 });
  g.jam('GRAB');
  assert.equal(g.frame({ air: true, key: 'b', t: 1.02, lv: { T, W, arm, left: T - 1.02, touched: false, hit: false }, top: T / 2 }).draw.grabbed, 'jam');
});

test('A4: no bar off a pipe push-off or a wall hop; a wall air (a lip pop) gets it', () => {
  const T = 1.3, { W, arm } = landWindow(T);
  for (const [kind, want] of [['push', false], ['wall-hop', false], ['wall', true], ['lip', true]]) {
    const ctl = createBarController();
    let shown = false;
    for (let t = 0; t < T; t += 1 / 60) shown = shown || !!ctl.frame({ air: true, key: kind, t, lv: { T, W, arm, left: T - t, touched: false, hit: false, kind }, top: T / 2 }).draw;
    assert.equal(shown, want, kind);
  }
});
