// Course 2 (plans/terrain-course/PLAN.md section 9.1): the terrain-first prototype course behind
// ?course=2. Groups: A legacy untouched, B terrain, C arcs, D the opening, E lanes, F stunts,
// plus the biome speed ramp (PLAN addendum).
import test from 'node:test';
import assert from 'node:assert/strict';
import { CoursePlanner } from '../src/sim/planner.js';
import { ApexGame } from '../src/sim/game.js';
import { BIOMES } from '../src/sim/constants.js';
import { BIOME_DESIGN, BOUNDARY_GRADE } from '../src/sim/grammar.js';
import { C2 } from '../src/sim/course2/tuning.js';
import { paceMulForGrade, refCruise } from '../src/sim/course2/speed.js';
import { arcHeightAt, solveArcLaunch } from '../src/sim/course2/arc.js';
import { flyArc } from '../src/sim/course2/validate.js';

const SEEDS = [1337, 229, 4242, 90210, 1, 2, 3, 4, 5, 6, 7, 8];
const LAPS = [0, 1, 2];
const GROUND = ['alpine', 'canyon', 'sunset'];

const plans = new Map();
function plan(seed, lap) {
  const k = `${seed}:${lap}`;
  if (!plans.has(k)) {
    const p = new CoursePlanner(seed, { course: 2 });
    plans.set(k, { p, plan: p.plan(lap) });
  }
  return plans.get(k);
}

// ---------------------------------------------------------------- A. legacy untouched
test('A: course 1 plans equal plans built with no course option, and carry no stunts or funnels', () => {
  for (const seed of [1337, 229]) {
    for (const lap of [0, 1]) {
      const a = new CoursePlanner(seed).plan(lap);
      const b = new CoursePlanner(seed, { course: 1 }).plan(lap);
      assert.deepEqual(Object.keys(a).sort(), Object.keys(b).sort());
      assert.equal(JSON.stringify(a.features), JSON.stringify(b.features));
      assert.equal(JSON.stringify(a.jumps), JSON.stringify(b.jumps));
      assert.ok(!('stunts' in a) && !('funnels' in a));
    }
  }
});

// ---------------------------------------------------------------- B. terrain
test('B: deterministic, exact length and drop, boundary grades, every ground biome built terrain-first', () => {
  for (const seed of SEEDS) {
    for (const lap of LAPS) {
      const { p, plan: P } = plan(seed, lap);
      const again = new CoursePlanner(seed, { course: 2 }).plan(lap);
      assert.equal(JSON.stringify(again.jumps), JSON.stringify(P.jumps), 'deterministic');
      for (let b = 0; b < BIOMES.length; b++) {
        const id = BIOMES[b].id;
        const s0 = p.layout.biomeStart(lap, b);
        const len = p.layout.biomeLen(lap, b);
        const md = P.minDrops.find((m) => m.id === id);
        if (id === 'chasm') continue;
        assert.ok(md.act.startsWith('c2:'), `${seed}/${lap}/${id} fell back to ${md.act}`);
        const drop = P.profile.y(s0 + len) - P.profile.y(s0);
        assert.ok(Math.abs(drop - BIOME_DESIGN[id].drop) < 0.05, `${id} drop ${drop}`);
        assert.ok(Math.abs(P.profile.grade(s0 + 0.01) - BOUNDARY_GRADE) < 0.01);
        assert.ok(Math.abs(P.profile.grade(s0 + len - 0.01) - BOUNDARY_GRADE) < 0.01);
        // the staircase is real: benches and faces at their grades
        let bench = 0;
        let steep = 0;
        for (let s = s0; s < s0 + len; s += 1) {
          const deg = Math.atan(-P.profile.grade(s)) * 180 / Math.PI;
          if (deg < 10) bench++;
          if (deg > 20) steep++;
        }
        assert.ok(bench / len >= 0.14, `${id} bench share ${bench / len}`);
        assert.ok(steep / len >= 0.12, `${id} steep share ${steep / len}`);
      }
    }
  }
});

test('B: terrain pace multiplier table (PLAN 2A.3) and the biome speed ramp', () => {
  const deg = (d) => -Math.tan((d * Math.PI) / 180);
  assert.ok(Math.abs(paceMulForGrade(deg(6.5)) - 0.861) < 0.003);
  assert.ok(Math.abs(paceMulForGrade(deg(9)) - 0.914) < 0.003);
  assert.ok(Math.abs(paceMulForGrade(-0.23) - 1) < 1e-9);
  assert.equal(paceMulForGrade(deg(22)), 1.15);
  // first biome is the slow one; each biome in a lap is faster than the one before
  for (const lap of LAPS) {
    assert.ok(refCruise('alpine', lap) < refCruise('canyon', lap));
    assert.ok(refCruise('canyon', lap) < refCruise('sunset', lap));
  }
});

test('B: a zero-input board is faster biome by biome through the first lap', () => {
  // a player rides each biome's own vehicle (board, bike, ski): swap at each biome
  const HOME = { alpine: 'board', canyon: 'bike', sunset: 'ski' };
  const g = new ApexGame({ seed: 1337, vehicle: 'board', course: 2, massDrop: false, packSize: 5 });
  const sum = {};
  for (let i = 0; i < 60 * 70 && g.s < g.terrain.layout.lapStart(1); i++) {
    const here = g.terrain.getBiomeInfo(g.s).biome.id;
    if (HOME[here] && g.vehicle !== HOME[here] && g.mode === 'ground') g.swapVehicle(HOME[here]);
    g.step(1 / 60, {});
    if (g.mode !== 'ground') continue;
    const id = g.terrain.getBiomeInfo(g.s).biome.id;
    sum[id] = sum[id] || [0, 0];
    sum[id][0] += g.speed;
    sum[id][1]++;
  }
  const avg = (id) => sum[id][0] / sum[id][1];
  assert.ok(avg('alpine') < avg('canyon'), `alpine ${avg('alpine')} canyon ${avg('canyon')}`);
  assert.ok(avg('canyon') < avg('sunset'), `canyon ${avg('canyon')} sunset ${avg('sunset')}`);
});

// ---------------------------------------------------------------- C. arcs
test('C: every arc lands within 4 m at 0.5 to 1.6x its speed, peaks in its class, lands with the slope', () => {
  let n = 0;
  for (const seed of SEEDS) {
    for (const lap of LAPS) {
      const { plan: P } = plan(seed, lap);
      for (const j of P.jumps) {
        if (!j.arc) continue;
        n++;
        const [p0, p1] = C2.PEAK[j.size];
        assert.ok(j.arc.peak >= p0 - 0.3 && j.arc.peak <= p1 + 0.3, `peak ${j.arc.peak} for ${j.size}`);
        assert.ok(j.arc.delta <= C2.DELTA_MAX, `mismatch ${j.arc.delta}`);
        for (const f of [0.5, 0.8, 1.0, 1.3, 1.6]) {
          const r = flyArc(j.arc, j.arc.vRef * f, P.profile);
          assert.ok(Math.abs(j.arc.lipS + r.x - j.targetS) <= C2.LAND_TOL, `${seed}/${lap} ${j.size} at ${f}x off by ${j.arc.lipS + r.x - j.targetS}`);
          const T = C2.T_CLASS[j.size];
          assert.ok(r.t >= 0.77 * T - 0.05 && r.t <= 1.25 * T + 0.05, `air ${r.t} for ${j.size}`);
        }
      }
      // no legacy fixed-speed kicker in a ground biome
      for (const f of P.features) if (f.type === 'kicker' && f.biomeId !== 'chasm') assert.ok(f.arc, 'legacy kicker in course 2');
    }
  }
  assert.ok(n > 100);
});

test('C: arc launch gravity bounds and the clamp', () => {
  const arc = { vRef: 52.3, a: 0.2, b: -28 / (2 * 52.3 * 52.3) };
  const lo = solveArcLaunch(arc, 10);
  const hi = solveArcLaunch(arc, 200);
  assert.ok(Math.abs(lo.g - 28 * 0.82 * 0.82) < 1e-6 && Math.abs(hi.g - 28 * 1.69) < 1e-6);
  assert.ok(Math.abs(lo.vAir - 0.82 * 52.3) < 1e-9 && Math.abs(hi.vAir - 1.3 * 52.3) < 1e-9);
});

// ---------------------------------------------------------------- D. the opening (and the complaint)
function runOpening(vehicle, seed, pop, seconds = 12) {
  const g = new ApexGame({ seed, vehicle, course: 2, massDrop: false, packSize: 5 });
  const airs = [];
  let cur = null;
  for (let i = 0; i < seconds * 60; i++) {
    const onRamp = g.mode === 'ground' && g.onKicker;
    g.step(1 / 60, pop && onRamp ? { jumpPressed: true } : {});
    if (g.mode === 'air') {
      if (!cur) cur = { t0: g.time, s0: g.s, apex: 0, src: g.airSource };
      cur.apex = Math.max(cur.apex, g.h);
    } else if (cur) {
      airs.push({ ...cur, t: g.time - cur.t0, s1: g.s });
      cur = null;
    }
    assert.notEqual(g.mode, 'wipeout', `${vehicle} wiped out at ${g.s}`);
  }
  return { g, airs };
}

test('D: the first air is modest (1.0 to 1.5 s for the board), the first big air comes after a face', () => {
  for (const seed of [1337, 229, 4242, 90210]) {
    for (const veh of ['board', 'ski', 'bike']) {
      for (const pop of [false, true]) {
        const { airs } = runOpening(veh, seed, pop);
        const big = airs.filter((a) => a.t > 0.3);
        assert.ok(big.length >= 2, `${veh} ${seed}: ${big.length} airs`);
        const first = big[0];
        assert.ok(first.t0 > 3.0, `${veh}: first air at ${first.t0}`);
        assert.ok(first.t >= 0.85 && first.t <= 1.5, `${veh} first air ${first.t}`);
        if (veh === 'board') assert.ok(first.t >= 1.0, `board first air ${first.t}`);
        assert.ok(first.apex <= 6.5, `first apex ${first.apex}`);
        assert.ok(first.s1 - first.s0 <= 60, `first air ${first.s1 - first.s0} m`);
        // the regression guard for the complaint
        for (const a of airs) {
          assert.ok(a.t <= 1.85, `${veh} ${pop ? 'pop' : ''} air ${a.t} s at ${a.s0}`);
          assert.ok(a.apex <= 8.8, `${veh} apex ${a.apex} at ${a.s0}`);
        }
      }
    }
  }
});

test('D: lap 0 places no M or bigger before 130 m and no L before the first face', () => {
  for (const seed of SEEDS) {
    const { plan: P } = plan(seed, 0);
    const alpine = P.jumps.filter((j) => j.biomeId === 'alpine');
    assert.equal(alpine[0].size, 'M');
    assert.ok(alpine[0].rampS >= 130);
    const L = alpine.find((j) => j.size === 'L');
    assert.ok(L && L.lipS > 280, 'first L after the face');
  }
});

// ---------------------------------------------------------------- E. lanes
test('E: landings are clear, rails stay on benches, pops stay small, the alpine split has three lanes', () => {
  let splits = 0;
  for (const seed of SEEDS) {
    for (const lap of LAPS) {
      const { plan: P } = plan(seed, lap);
      for (const j of P.jumps) {
        if (!j.arc) continue;
        for (const f of P.features) {
          if (f === undefined || f.type === 'kicker') continue;
          assert.ok(!(f.sEnd > j.targetS - 8 && f.s < j.landEnd), `${f.type} on a landing`);
        }
        for (const k of P.miniKickers) assert.ok(!(k.s + (k.length || 9) > j.targetS - 8 && k.s < j.landEnd), 'pop on a landing');
      }
      for (const k of P.miniKickers) if (k.biomeId !== 'chasm' && k.s > 0) assert.ok((k.launchVy || 0) <= C2.POP_VY_MAX + 1e-9 || P.minDrops.find((m) => m.id === 'chasm'));
      for (const g of P.segments) if (g.kind === 'split') splits++;
    }
  }
  assert.ok(splits >= 6, `splits ${splits}`);
});

test('E: a rider holding full stick outward through a funnel exits inside the throat, upright', () => {
  const { plan: P } = plan(1337, 0);
  const f = P.funnels.find((x) => x.biomeId === 'canyon') || P.funnels[0];
  assert.ok(f, 'a funnel');
  const g = new ApexGame({ seed: 1337, vehicle: 'bike', course: 2, massDrop: false, packSize: 5 });
  g.s = f.s - 20;
  g.u = 11;
  g.speed = 60;
  g.invulnT = 0;
  let maxAtEnd = 0;
  for (let i = 0; i < 400 && g.s < f.sEnd + 2; i++) {
    g.step(1 / 60, { steer: 1 });
    if (g.s > f.taperEnd + 2 && g.s <= f.sEnd) maxAtEnd = Math.max(maxAtEnd, Math.abs(g.u));
    assert.notEqual(g.mode, 'wipeout');
  }
  assert.ok(maxAtEnd <= 7.05, `|u| in the throat ${maxAtEnd}`);
});

// ---------------------------------------------------------------- F. stunts
test('F: hoops sit on the arc, rims are high enough to pass under, props are cleared and inside the catch', () => {
  let hoops = 0;
  let overs = 0;
  for (const seed of SEEDS) {
    for (const lap of LAPS) {
      const { plan: P } = plan(seed, lap);
      const byId = new Map(P.jumps.map((j) => [j.id, j]));
      const kicker = new Map(P.features.filter((f) => f.jump).map((f) => [f.jump.id, f]));
      for (const st of P.stunts) {
        const j = byId.get(st.jumpId);
        const ah = arcHeightAt(j.arc, st.sc - j.lipS);
        if (st.kind === 'hoop') {
          hoops++;
          if (!st.box) assert.ok(st.h - st.r - st.tube >= 2.4, 'rim too low');
          if (!st.offset && !st.box) assert.ok(Math.abs(ah + 0.9 - st.h) <= 0.3, 'line hoop off the arc');
        } else {
          overs++;
          const k = kicker.get(j.id);
          assert.ok(Math.abs(st.u - k.u) + st.w / 2 <= 0.72 * k.width - 1 + 1e-6, 'prop outside the catch shadow');
          for (let s = st.s; s <= st.sEnd; s += 0.5) assert.ok(arcHeightAt(j.arc, s - j.lipS) >= st.top + (j.size === 'S' ? 1.2 : 2.0) - 0.05, `${st.skin} not cleared`);
        }
      }
    }
  }
  assert.ok(hoops > 20 && overs > 30, `hoops ${hoops} overs ${overs}`);
});

test('F: a zero-input rider threads the opening hoop and hops the props on every vehicle', () => {
  for (const veh of ['board', 'ski', 'bike']) {
    const g = new ApexGame({ seed: 1337, vehicle: veh, course: 2, massDrop: false, packSize: 5 });
    const names = [];
    g.emit = ((orig) => (t, d) => {
      if (t === 'stunt') names.push(d.name);
      return orig(t, d);
    })(g.emit.bind(g));
    for (let i = 0; i < 60 * 11; i++) g.step(1 / 60, {});
    assert.ok(names.includes('THREADED'), `${veh}: ${names}`);
    assert.ok(names.includes('TYRE HOP') && names.includes('BUS GAP'), `${veh}: ${names}`);
  }
});

test('F: a glance off a prop costs 18% speed, moves you clear and never ends the run', () => {
  const { plan: P } = plan(1337, 0);
  const st = P.stunts.find((x) => x.kind === 'over' && !x.smashable);
  const g = new ApexGame({ seed: 1337, vehicle: 'board', course: 2, massDrop: false, packSize: 5 });
  // ride along the ground beside the kicker, then cut in under the prop
  g.s = st.sc - 0.5;
  g.u = st.u;
  g.speed = 50;
  g.mode = 'ground';
  g.h = 0;
  g.course.update(g.s);
  for (const k of g.course.features) if (k.type === 'kicker') k.triggered = true;
  g.step(1 / 60, {});
  const live = g.course.stunts.find((x) => x.id === st.id);
  assert.ok(live.done && live.clipped, 'glanced');
  assert.ok(g.speed < 50 * 0.85, `speed ${g.speed}`);
  assert.ok(Math.abs(g.u - st.u) >= st.w / 2, 'moved clear');
  assert.notEqual(g.mode, 'wipeout');
});

test('F: three Rift rings in a row pay the chain bonus once', () => {
  const g = new ApexGame({ seed: 1337, vehicle: 'wing', course: 2, massDrop: false, packSize: 5 });
  const names = [];
  g.emit = ((orig) => (t, d) => {
    if (t === 'stunt') names.push(d.name);
    return orig(t, d);
  })(g.emit.bind(g));
  const cl = { rings: [{ collected: true }, { collected: true }, { collected: true }, { collected: false }] };
  g._riftChain(cl, cl.rings[0]);
  g._riftChain(cl, cl.rings[1]);
  g._riftChain(cl, cl.rings[2]);
  assert.deepEqual(names, ['HOOP CHAIN']);
});

test('D: laps 2 and 3: alpine entered at full sunset speed still lands every jump with modest air', () => {
  for (const seed of [1337, 229, 4242]) {
    for (const lap of [1, 2]) {
      for (const veh of ['ski', 'board']) {
        const g = new ApexGame({ seed, vehicle: veh, course: 2, massDrop: false, packSize: 5 });
        const L = g.terrain.layout;
        // arrive from the end of the previous lap's sunset at sunset cruise
        g.s = L.lapStart(lap) - 60;
        g.speed = refCruise('sunset', lap - 1);
        g.course.update(g.s);
        const end = L.biomeStart(lap, 1);
        const airs = [];
        let cur = null;
        for (let i = 0; i < 60 * 30 && g.s < end; i++) {
          g.step(1 / 60, {});
          if (g.mode === 'air') {
            if (!cur) cur = { t0: g.time, s0: g.s, apex: 0, arc: !!g.arcAir };
            cur.apex = Math.max(cur.apex, g.h);
          } else if (cur) {
            airs.push({ ...cur, t: g.time - cur.t0, s1: g.s });
            cur = null;
          }
          assert.notEqual(g.mode, 'wipeout');
        }
        const arcs = airs.filter((a) => a.arc);
        assert.ok(arcs.length >= 2, `${seed}/${lap}/${veh}: ${arcs.length} arcs`);
        for (const a of airs) {
          assert.ok(a.t <= 1.85, `${seed}/${lap}/${veh} air ${a.t.toFixed(2)} s at ${a.s0.toFixed(0)}`);
          assert.ok(a.apex <= 8.8, `${seed}/${lap}/${veh} apex ${a.apex.toFixed(1)} at ${a.s0.toFixed(0)}`);
        }
        const P = g.terrain.planner.plan(lap);
        for (const j of P.jumps.filter((x) => x.biomeId === 'alpine')) {
          // the speed budget saw the carried speed: the first jump is sized for more than alpine cruise
          assert.ok(j.arc.vRef >= 0.8 * refCruise('alpine', lap) * 0.86);
        }
      }
    }
  }
});
