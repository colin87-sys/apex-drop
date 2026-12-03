// Interactive rails, phase 1 (plans/course-pacing/JIB-PLAN.md 3.2a, 3.3, 6): pop zones with grades,
// the line bonus, hop off anytime, and jib=1 unchanged. Rides real planned jib lines with the v2 flags.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ApexGame } from '../src/sim/game.js';
import { JIB, PHYSICS, TICK } from '../src/sim/constants.js';
import { BIOME_DESIGN } from '../src/sim/grammar.js';
import { popZoneStart, railU } from '../src/sim/rails.js';

const FLAGS = { handling: 2, balance: 2, boss: true };

/** Jib lines (2+ segments, board biomes) of a seed's first lap, each sorted by chainIdx. */
function boardLines(seed, lap = 0, minSegs = 2) {
  const plan = new ApexGame({ seed, ...FLAGS }).terrain.planner.plan(lap);
  const byId = new Map();
  for (const f of plan.features) {
    if (f.type !== 'rail' || f.chainId === undefined || f.alt) continue;
    (byId.get(f.chainId) || byId.set(f.chainId, []).get(f.chainId)).push(f);
  }
  return [...byId.values()]
    .map((segs) => segs.sort((a, b) => a.chainIdx - b.chainIdx))
    .filter((segs) => segs.length >= minSegs && segs[0].biomeId === 'alpine');
}

const follow = (g, segs) => {
  const nxt = segs.find((r) => r.sEnd > g.s + 2) || segs[segs.length - 1];
  const tu = railU(nxt, Math.min(1, Math.max(0, (g.s - nxt.s) / nxt.length)));
  return Math.max(-1, Math.min(1, (tu - g.u) * 0.5));
};

/**
 * Ride one line. `pilot(g, ctx)` returns extra input for the tick (ctx: the segment the rider is
 * on, its index, seconds to its end after this tick). Returns events, segments entered, speeds.
 */
function ride(seed, segs, { jib = 2, pilot = null, after = 2.5 } = {}) {
  const g = new ApexGame({ seed, vehicle: 'board', jib, ...FLAGS });
  const v = BIOME_DESIGN[segs[0].biomeId].paceSpeed;
  g.s = segs[0].s - 40;
  g.u = segs[0].u;
  g.speed = v;
  g.course.update(g.s);
  const out = { g, events: [], got: [], wipe: false, entrySpeed: null, lineSpeed: null, ticks: [] };
  const last = segs[segs.length - 1];
  for (let i = 0; i < 60 * 10 && g.s < last.sEnd + after * v; i++) {
    if (g.s < segs[0].s - 5) g.speed = v;
    const seg = g.mode === 'rail' ? g.activeRail : null;
    const ctx = seg ? { seg, idx: segs.findIndex((x) => x.id === seg.id), toEnd: (seg.sEnd - (g.s + g.speed * TICK)) / g.speed } : null;
    const input = { steer: follow(g, segs), ...(pilot ? pilot(g, ctx, i) : {}) };
    g.shields = 3;
    g.step(TICK, input);
    out.ticks.push({ t: g.time, s: g.s, u: g.u, mode: g.mode, rail: g.activeRail ? g.activeRail.id : null });
    if (g.mode === 'wipeout') out.wipe = true;
    for (const e of g.consumeEvents()) {
      out.events.push({ ...e, t: g.time, s: g.s });
      if (e.type === 'railStart') {
        out.got.push(e.feature.id);
        if (out.entrySpeed === null) out.entrySpeed = g.speed;
      }
      if (e.type === 'railLine' && out.lineSpeed === null) out.lineSpeed = g.speed;
      if (e.type === 'wipeout') out.wipe = true;
    }
  }
  return out;
}

/** Pops each segment once `toEnd` (seconds left after this tick) drops to `at`. */
const popAt = (at) => {
  const done = new Set();
  return (g, ctx) => {
    if (!ctx || done.has(ctx.seg.id) || ctx.toEnd > at) return {};
    done.add(ctx.seg.id);
    return { jumpPressed: true };
  };
};

const LINES = [1337, 229, 77, 12].flatMap((seed) => [0, 1].flatMap((lap) => boardLines(seed, lap).map((segs) => ({ seed, segs })))).slice(0, 8);

test('jib lines to ride exist', () => {
  assert.ok(LINES.length >= 6, `board jib lines: ${LINES.length}`);
  assert.ok(LINES.some((l) => l.segs.length >= 3), 'a three-segment line');
});

test('1. jib=1: a scripted rail ride gives the same score and events as before (golden)', () => {
  const golden = JSON.parse(fs.readFileSync(new URL('./golden/jib1-rail.json', import.meta.url), 'utf8'));
  const got = LINES.slice(0, 3).map(({ seed, segs }) => {
    // a tap mid-segment (jib=1: a switch-up) and a jump near the end of the second segment
    const taps = new Set();
    const r = ride(seed, segs, {
      jib: 1,
      pilot: (g, ctx) => {
        if (!ctx) return {};
        const k = `${ctx.seg.id}`;
        if (ctx.idx === 0 && !taps.has(k) && ctx.toEnd < 0.5) { taps.add(k); return { tapPressed: true, grabPressed: true }; }
        if (ctx.idx === 1 && !taps.has(k) && ctx.toEnd < 0.1) { taps.add(k); return { jumpPressed: true }; }
        return {};
      },
    });
    return {
      score: Math.round(r.g.score), combo: Math.round(r.g.comboPts), mult: r.g.comboMult, speed: +r.g.speed.toFixed(3),
      events: r.events.filter((e) => /^rail|^air|^land/.test(e.type)).map((e) => e.type),
    };
  });
  if (process.env.JIB_GOLDEN_WRITE) fs.writeFileSync(new URL('./golden/jib1-rail.json', import.meta.url), JSON.stringify(got, null, 1));
  assert.deepEqual(got, golden);
});

test('2. jib=2 passive ride: every segment in order, no wipeout, exit speed >= entry speed', () => {
  for (const { seed, segs } of LINES) {
    const r = ride(seed, segs);
    const tag = `seed ${seed} line ${segs[0].chainId}`;
    assert.deepEqual(r.got.slice(0, segs.length), segs.map((f) => f.id), `${tag}: segments`);
    assert.ok(!r.wipe, `${tag}: wipeout`);
    const pops = r.events.filter((e) => e.type === 'railPop');
    assert.ok(pops.every((e) => e.grade === 'auto'), `${tag}: passive pops are AUTO`);
    const line = r.events.find((e) => e.type === 'railLine');
    assert.ok(line && line.grade === null, `${tag}: no line bonus when passive`);
    // (balance v2 pulls rail speed to the pace, so "at least entry speed" allows the settle from the run-in)
    assert.ok(r.lineSpeed >= r.entrySpeed - 1.5, `${tag}: exit ${r.lineSpeed} < entry ${r.entrySpeed}`);
  }
});

test('3. pop grades: 0.10 s PERFECT, 0.25 s GOOD, 0.05 s late GOOD, 0.5 s hops off, buffered fires GOOD at the zone', () => {
  const { seed, segs } = LINES[0];
  const first = (r) => r.events.find((e) => e.type === 'railPop' || e.type === 'railHopOff');
  const a = first(ride(seed, segs, { pilot: popAt(0.1) }));
  assert.equal(a.type, 'railPop');
  assert.equal(a.grade, 'perfect');
  const b = first(ride(seed, segs, { pilot: popAt(0.25) }));
  assert.equal(b.grade, 'good');
  // late: a tap 0.05 s after the auto hop off the first segment
  let autoT = null;
  const late = ride(seed, segs, {
    pilot: (g) => {
      if (autoT === null && g.mode === 'air' && g.airFromRail) autoT = g.time;
      if (autoT !== null && g.time >= autoT + 0.05 - 1e-6 && g.time < autoT + 0.05 + TICK - 1e-6) return { tapPressed: true };
      return {};
    },
  });
  const lp = late.events.filter((e) => e.type === 'railPop');
  assert.equal(lp[0].grade, 'auto');
  assert.ok(lp[1] && lp[1].late && lp[1].grade === 'good', 'late pop graded GOOD');
  assert.equal(lp[1].feature.id, segs[0].id);
  // 0.5 s to the end: outside the zone and its buffer, so the rider hops off
  const c = first(ride(seed, segs, { pilot: popAt(0.5) }));
  assert.equal(c.type, 'railHopOff');
  // buffered: pressed 0.08 s before the zone starts (inside JIB.popHoldT), fires at the zone's first tick as GOOD
  let pressT = null;
  const buf = ride(seed, segs, {
    pilot: (g, ctx) => {
      if (!ctx || pressT !== null) return {};
      const s1 = g.s + g.speed * TICK;
      const zone = popZoneStart(ctx.seg, g.speed);
      if ((zone - s1) / g.speed <= 0.08) {
        pressT = g.time + TICK;
        return { jumpPressed: true };
      }
      return {};
    },
  });
  const bp = first(buf);
  assert.equal(bp.type, 'railPop');
  assert.equal(bp.grade, 'good');
  assert.ok(bp.t - pressT >= 0.05 && bp.t - pressT <= 0.1, `held ${(bp.t - pressT).toFixed(3)} s`);
  const zoneAtPop = popZoneStart(bp.feature, buf.g.speed);
  assert.ok(bp.s - zoneAtPop < buf.g.speed * TICK * 1.5, 'fires at the zone start');
});

test('4. all-perfect line: PERFECT LINE, exit speed >= passive + 9 m/s, never over maxSpeed', () => {
  for (const { seed, segs } of LINES) {
    const tag = `seed ${seed} line ${segs[0].chainId}`;
    const passive = ride(seed, segs);
    let maxV = 0;
    const r = ride(seed, segs, {
      pilot: (g, ctx) => {
        maxV = Math.max(maxV, g.speed);
        return popAt(0.08)(g, ctx);
      },
    });
    const pp = popAt(0.08);
    const r2 = ride(seed, segs, { pilot: pp });
    const line = r2.events.find((e) => e.type === 'railLine');
    assert.equal(line.grade, 'perfect', `${tag}: ${JSON.stringify(r2.events.filter((e) => e.type === 'railPop').map((e) => e.grade))}`);
    assert.equal(line.segs, segs.length);
    assert.ok(!r2.wipe, `${tag}: wipeout`);
    assert.ok(r2.lineSpeed >= passive.lineSpeed + 9, `${tag}: perfect ${r2.lineSpeed.toFixed(1)} vs passive ${passive.lineSpeed.toFixed(1)}`);
    assert.ok(r2.lineSpeed <= passive.lineSpeed + JIB.lineSpeedCap + 0.5, `${tag}: capped`);
    assert.ok(maxV <= PHYSICS.maxSpeed && r.g.speed <= PHYSICS.maxSpeed);
  }
});

test('hop off (3.2a): a tap mid-segment leaves within 1 tick, lands on snow beside the line, no re-attach, no bonus', () => {
  for (const { seed, segs } of LINES) {
    for (const idx of [0, 1]) {
      const tag = `seed ${seed} line ${segs[0].chainId} seg ${idx}`;
      let tapT = null;
      const r = ride(seed, segs, {
        pilot: (g, ctx) => {
          // mid-segment, and clear of the pop zone and its hold (short segments: earlier than the middle)
          const mid = ctx ? Math.min(ctx.seg.s + ctx.seg.length * 0.5, popZoneStart(ctx.seg, g.speed) - (JIB.popHoldT + 0.05) * g.speed) : 0;
          if (tapT === null && ctx && ctx.idx === idx && g.s + g.speed * TICK >= mid) {
            tapT = g.time + TICK;
            return { tapPressed: true, grabPressed: true };
          }
          return tapT !== null ? { steer: 0 } : {}; // thumbs off after the hop (no steering back onto the line)
        },
      });
      const off = r.events.find((e) => e.type === 'railHopOff');
      assert.ok(off, `${tag}: hopped off`);
      assert.ok(off.t - tapT < 1e-6, `${tag}: left ${(off.t - tapT).toFixed(3)} s after the tap`);
      assert.equal(off.kind, 'tap');
      assert.ok(!r.wipe, `${tag}: wipeout`);
      const after = r.events.filter((e) => e.t > off.t);
      const reattach = after.filter((e) => e.type === 'railStart' && segs.some((f) => f.id === e.feature.id));
      assert.equal(reattach.length, 0, `${tag}: re-attached to ${reattach.map((e) => e.feature.chainIdx)}`);
      assert.ok(!after.some((e) => e.type === 'railStart' && e.t < off.t + JIB.bailMagnetOffT), `${tag}: a rail caught the rider inside 0.6 s`);
      assert.ok(!r.events.some((e) => e.type === 'railLine' && e.grade), `${tag}: no line bonus`);
      assert.ok(!r.events.some((e) => e.type === 'switchUp' || e.type === 'railSwitch'), `${tag}: a tap is not a switch-up`);
      const land = r.ticks.find((k) => k.t > off.t && k.mode === 'ground');
      assert.ok(land, `${tag}: lands on snow`);
      // beside the line: at least 2 m off the rail where it lands (or past the line's end)
      const segAt = segs.find((f) => land.s >= f.s && land.s <= f.sEnd);
      if (segAt) assert.ok(Math.abs(land.u - railU(segAt, (land.s - segAt.s) / segAt.length)) >= 2, `${tag}: lands ${Math.abs(land.u - railU(segAt, (land.s - segAt.s) / segAt.length)).toFixed(2)} m from the rail`);
    }
  }
});

test('hop off (3.2a): a held full side drag leaves toward that side; a 0.5 steer never leaves', () => {
  for (const { seed, segs } of LINES) {
    for (const dir of [-1, 1]) {
      const tag = `seed ${seed} line ${segs[0].chainId} dir ${dir}`;
      let startT = null;
      let u0 = null;
      const r = ride(seed, segs, {
        pilot: (g, ctx) => {
          if (startT === null && ctx && ctx.idx === 1 && g.s >= ctx.seg.s + ctx.seg.length * 0.3) { startT = g.time; u0 = g.u; }
          return startT !== null ? { steer: dir } : {};
        },
      });
      const off = r.events.find((e) => e.type === 'railHopOff');
      assert.ok(off, `${tag}: hopped off`);
      assert.equal(off.kind, 'side');
      assert.equal(off.dir, dir);
      assert.ok(off.t - startT <= JIB.bailHoldT + 2 * TICK, `${tag}: after ${(off.t - startT).toFixed(3)} s`);
      assert.ok(!r.wipe, `${tag}: wipeout`);
      const k = r.ticks.find((x) => x.t >= off.t + 0.4);
      assert.ok((k.u - u0) * dir > 2, `${tag}: moved ${(k.u - u0).toFixed(2)} m toward the drag`);
      assert.ok(!r.events.some((e) => e.type === 'railStart' && e.t > off.t && segs.some((f) => f.id === e.feature.id)), `${tag}: re-attached`);
    }
    // a lighter lean (phase 2 stances use 0.35-0.8) never leaves the rail
    const half = ride(seed, segs, { pilot: (g, ctx) => (ctx ? { steer: 0.5 } : {}) });
    assert.ok(!half.events.some((e) => e.type === 'railHopOff'), `seed ${seed}: a 0.5 steer hopped off`);
    // a full drag held from before the rail (lining up) does not bail on entry: the stick must pass under it first
    const held = ride(seed, segs, { pilot: (g, ctx) => (ctx && ctx.idx === 0 ? { steer: 1 } : {}) });
    assert.ok(!held.events.some((e) => e.type === 'railHopOff' && e.feature.id === segs[0].id), `seed ${seed}: a drag held onto the rail hopped off`);
  }
});

test('hop off (owner 2026-12-03): a plain drag up (no flick) leaves like a tap; a thumb held up onto the rail does not', () => {
  for (const { seed, segs } of LINES) {
    const tag = `seed ${seed} line ${segs[0].chainId}`;
    let upT = null;
    const r = ride(seed, segs, {
      pilot: (g, ctx) => {
        const mid = ctx ? Math.min(ctx.seg.s + ctx.seg.length * 0.5, popZoneStart(ctx.seg, g.speed) - (JIB.popHoldT + 0.05) * g.speed) : 0;
        if (upT === null && ctx && ctx.idx === 0 && g.s + g.speed * TICK >= mid) upT = g.time + TICK;
        return upT !== null ? { steer: 0, pitch: 0.45 } : {};
      },
    });
    const off = r.events.find((e) => e.type === 'railHopOff');
    assert.ok(off, `${tag}: hopped off`);
    assert.equal(off.kind, 'tap');
    assert.ok(off.t - upT < 1e-6, `${tag}: left ${(off.t - upT).toFixed(3)} s after the drag`);
    assert.ok(!r.wipe, `${tag}: wipeout`);
    // a thumb already up when the rider lands on the line never hops off until it comes back down
    const held = ride(seed, segs, { pilot: (g, ctx) => ({ pitch: 1 }) });
    assert.ok(!held.events.some((e) => e.type === 'railHopOff'), `${tag}: a thumb held up onto the rail hopped off`);
  }
});
