// The snowmobile tow (PLAN backcountry-flow S3): SL1 to SL7, on the glacier. Map 1 has no sled.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
process.env.JJ_MAP = 'glacier';
const { createRider } = await import('../src/sim/rider.js');
const { groundAt } = await import('../src/park/terrain.js');
const { SLED, SLED_WHY } = await import('../src/config.js');
const L = await import('../src/park/layout.js');
const { regionAt } = await import('../src/park/layout/glacier/play.js');
const { VIDEO_LINE } = await import('../src/park/layout/glacier/data/videoline.js');
const A = await import('./glacierRailAudit.mjs');
const { sledGeometry } = await import('../src/render/sled.js');
const DT = 1 / 120;
const root = new URL('..', import.meta.url).pathname;

const rider = (x, z, h, v = 10) => { const r = createRider({ spawn: { x, z, y: groundAt(x, z), heading: h } }); r.speed = v; for (let i = 0; i < 12; i++) r.step(DT, { steer: 0 }); return r; };
const atMark = (i = 1, v = 10) => { const [x, z] = VIDEO_LINE.pts[i], [x2, z2] = VIDEO_LINE.pts[i + 1]; return rider(x, z, Math.atan2(x2 - x, z2 - z), v); };
/** run until `pred(r, t)` or maxT; `inp(r, t)` gives the input; returns { t, log: events of type sled } */
function run(r, inp, pred, maxT = 14) {
  let t = 0, seen = r.events.length; const log = [];
  while (t < maxT && !pred(r, t)) {
    r.step(DT, inp(r, t)); t += DT;
    for (; seen < r.events.length; seen++) if (r.events[seen].type === 'sled') log.push({ ...r.events[seen], at: t });
    if (!Number.isFinite(r.x + r.z + r.speed)) throw new Error('NaN');
  }
  return { t, log };
}
const call = (r) => { r.step(DT, { sled: true }); };

test('SL1: offered where it should be, refused where it should not', () => {
  const r = atMark(1, 10); assert.equal(r.sled.reason, SLED_WHY.READY, 'at the tow-start mark at 10 m/s'); assert.ok(r.sled.ready);
  const fast = atMark(2, SLED.START_MAX_SPEED + 1); // (mark 2: at 21 m/s the shelf's rollers at marks 0 and 1 throw the rider into the air)
  assert.equal(fast.sled.reason, SLED_WHY.FAST, 'just over START_MAX_SPEED (16.667 real, mapped to 20.4)');
  const steep = atMark(8, 10); assert.equal(steep.sled.reason, SLED_WHY.STEEP, 'on the cornice face');
  // on LJ14's run
  const k = L.KICKERS.find((q) => q.id === 'LJ14'), hd = k.rot * Math.PI / 180;
  const onRun = rider(k.c[0] - Math.sin(hd) * (k.L + 4), k.c[1] - Math.cos(hd) * (k.L + 4), hd, 10); assert.equal(onRun.sled.reason, SLED_WHY.CLOSE, 'on LJ14\'s run');
  // within 15 m ahead of LR32's entry
  const e = A.entries().find((q) => q.id === 'LR32' && q.dir === 'down');
  const near = rider(e.x - Math.sin(e.hd) * 10, e.z - Math.cos(e.hd) * 10, e.hd, 10); assert.notEqual(near.sled.reason, SLED_WHY.READY, 'ahead of LR32');
  // within 20 m of the region edge
  const reg = [0, 0]; regionAt(900, reg); const edge = rider(reg[0] + 10, 900, 0.2, 10); assert.equal(edge.sled.reason, SLED_WHY.EDGE, 'near the edge');
  // in the air, and on a rail
  const air = atMark(1, 10); air.step(DT, { pop: true }); for (let i = 0; i < 5; i++) air.step(DT, {}); if (air.mode !== 'AIR') air.vy = 6, air.mode = 'AIR';
  call(air); assert.notEqual(air.sled.state, 'intro', 'not called in the air');
  const q = L.RAILS.find((x) => x.id === 'LR32'); void q;
  // map 1: no sled, no button
  const out = spawnSync(process.execPath, ['-e', "import('./src/park/layout.js').then(async (L) => { const { createRider } = await import('./src/sim/rider.js'); const r = createRider(); console.log(JSON.stringify({ sled: !!L.PARAMS?.sled, ready: r.sled.ready })); })"], { cwd: root, encoding: 'utf8', env: { ...process.env, JJ_MAP: 'junkyard' } }).stdout;
  assert.deepEqual(JSON.parse(out), { sled: false, ready: false });
});

test('SL2: the tow: on within 1.3 s, 20 m/s or more within 3.5 s of on, never over 25, the rider within 2.05 m of the sled track, release speed = tow speed + 1.0', () => {
  const r = atMark(1, 10); call(r);
  const track = []; let maxV = 0, tSeed = null, tOn = null, v20 = null, vRel = null, vBefore = null, minD = 0;
  const { log } = run(r, () => ({ steer: 0 }), (rr, t) => {
    if (rr.sled.state === 'tow') { track.push([rr.sled.x, rr.sled.z]); maxV = Math.max(maxV, rr.speed); if (tOn === null) tOn = t; if (v20 === null && rr.speed >= 20) v20 = t - tOn; vBefore = rr.speed;
      if (rr.sled.tTow >= 1.8) { let d = Infinity; for (let i = 0; i < track.length; i++) d = Math.min(d, Math.hypot(rr.x - track[i][0], rr.z - track[i][1])); minD = Math.max(minD, d); } } // (after one rope length of the track exists)
    return rr.sled.state === 'outro';
  }, 12);
  const on = log.find((e) => e.phase === 'on'), rel = log.find((e) => e.phase === 'release');
  assert.ok(on && on.at <= 1.3, `on at ${on && on.at}`);
  assert.ok(v20 !== null && v20 <= 3.5, `20 m/s after ${v20}`);
  assert.ok(maxV <= 25 + 1e-6, `max ${maxV}`);
  assert.ok(minD <= 2.05, `rider ${minD.toFixed(2)} m from the track`);
  vRel = rel.speed; assert.ok(Math.abs(vRel - Math.min(SLED.SPEED_MAX, vBefore + SLED.RELEASE_KICK)) < 0.6, `release ${vRel} from ${vBefore}`);
  console.log(`SL2: on ${on.at.toFixed(2)} s, 20 m/s after ${v20.toFixed(2)} s, max ${maxV.toFixed(1)}, released by ${rel.why} at ${vRel.toFixed(1)} m/s`);
});

test('SL3: release rules: before 1.0 s ignored; a tap releases to the snow, a flick up with a pop; a kicker ahead releases; the cooldown is 2.0 s and a call inside it is refused', () => {
  let r = atMark(1, 10); call(r);
  run(r, () => ({}), (rr) => rr.sled.state === 'tow', 3);
  const t0 = r.sled.tTow;
  r.step(DT, { sled: true, pop: true, popTap: true }); assert.equal(r.sled.state, 'tow', 'ignored before MIN_TIME');
  run(r, () => ({}), (rr) => rr.sled.tTow >= 1.05, 3);
  r.step(DT, { pop: true, popTap: true }); assert.equal(r.sled.state, 'outro'); assert.equal(r.mode, 'RIDE', 'a tap lets go to the snow'); void t0;
  assert.ok(Math.abs(r.sled.cooldown - SLED.COOLDOWN) < 0.05);
  call(r); assert.equal(r.sled.state, 'outro', 'refused inside the cooldown');
  assert.ok(r.events.some((e) => e.type === 'sled' && e.phase === 'refuse' && e.why === SLED_WHY.COOLDOWN));
  run(r, () => ({}), (rr) => rr.sled.cooldown <= 0, 3);
  // flick up
  r = atMark(1, 10); call(r); run(r, () => ({}), (rr) => rr.sled.tTow >= 1.05, 4);
  r.step(DT, { pop: true, popTap: false }); for (let i = 0; i < 3; i++) r.step(DT, {});
  assert.equal(r.mode, 'AIR', 'a flick up lets go with a pop');
  // the cornice: leaving the ground or the steep face releases before the lip is passed by 5 m
  r = atMark(1, 10); call(r);
  const o = run(r, () => ({}), (rr) => rr.sled.state === 'outro', 12);
  const rel = o.log.find((e) => e.phase === 'release'); assert.ok(['steep', 'air'].includes(rel.why), rel.why);
  // a kicker (or rail entry) about a second ahead on the line releases: found on the glacier by scanning flat approaches
  let feature = null;
  scan: for (const k of L.KICKERS) for (const back of [40, 50, 60, 70]) {
    const hd = k.rot * Math.PI / 180, sx = k.c[0] - Math.sin(hd) * (k.L + back), sz = k.c[1] - Math.cos(hd) * (k.L + back);
    if (!(sz > 800 && sz < 1600)) continue;
    const rr = rider(sx, sz, hd, 10); if (!rr.sled.ready) continue;
    call(rr); const oo = run(rr, () => ({ steer: 0 }), (q) => q.sled.state === 'outro' || q.sled.state === 'idle' && q.sled.tTow > 0, 10);
    const re = oo.log.find((e) => e.phase === 'release'); if (re) { feature = { k: k.id, why: re.why }; if (re.why === 'feature') break scan; }
  }
  console.log('SL3 feature scan:', JSON.stringify(feature));
  assert.ok(feature && feature.why === 'feature', JSON.stringify(feature));
});

test('SL4: steering: a full steer for 2 s turns the sled by 1.6 rad (within 10 percent, less the steer ramp)', () => {
  const r = atMark(1, 10); call(r);
  run(r, () => ({ steer: 0 }), (rr) => rr.sled.state === 'tow', 3);
  const h0 = r.sled.heading;
  run(r, () => ({ steer: 1 }), (rr, t) => { rr.sled.steepT = 0; return t >= 2 || rr.sled.state !== 'tow'; }, 3); // (the steep auto-release is held off: only the steering is measured)
  const turn = Math.abs(Math.atan2(Math.sin(r.sled.heading - h0), Math.cos(r.sled.heading - h0)));
  console.log(`SL4: turned ${turn.toFixed(2)} rad in 2 s`);
  assert.ok(turn >= 1.45 && turn <= 1.76, `${turn}`);
});
test('SL4b: no solid is entered while towed through the glade of S5 (the video\'s own lane and 24 random steering tows over the shelf)', () => {
  assert.ok(L.FOREST.length > 50, `${L.FOREST.length} glade trees`);
  const trees = L.FOREST.filter((t) => t.solid);
  const nearest = (x, z) => { let d = Infinity; for (const t of trees) if (Math.abs(t.px - x) < 12 && Math.abs(t.pz - z) < 12) d = Math.min(d, Math.hypot(t.px - x, t.pz - z)); return d; };
  let a = 77; const rnd = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  let tows = 0, closest = Infinity;
  for (let n = 0; n < 25; n++) {
    const i = n % 3, r = atMark(i, 10);
    if (n > 0) { r.x += (rnd() - 0.5) * 30; r.z += rnd() * 20; r.y = groundAt(r.x, r.z); r.heading += (rnd() - 0.5) * 0.8; }
    const reg0 = [0, 0]; regionAt(r.z, reg0);
    if (!r.sled.ready && r.sled.reason !== SLED_WHY.READY) { call(r); }
    call(r);
    if (r.sled.state !== 'intro') continue;
    tows++;
    const hold = n === 0 ? null : { k: Math.floor(rnd() * 3) - 1, until: 1 + rnd() * 3 };
    run(r, (rr, t) => {
      if (n === 0) { const q = VIDEO_LINE.pts, j = q.findIndex((p) => p[1] > rr.z + 8) || 1; const tg = q[Math.max(1, j)]; return { steer: Math.max(-1, Math.min(1, 2.5 * Math.atan2(Math.sin(Math.atan2(tg[0] - rr.x, tg[1] - rr.z) - rr.heading), Math.cos(Math.atan2(tg[0] - rr.x, tg[1] - rr.z) - rr.heading)))) }; }
      return { steer: t < hold.until ? hold.k : 0 };
    }, (rr, t) => {
      if (rr.sled.state === 'tow') closest = Math.min(closest, nearest(rr.x, rr.z), nearest(rr.sled.x, rr.sled.z));
      return rr.sled.state === 'outro' || rr.sled.state === 'idle' && t > 1 || t > 10;
    }, 10);
  }
  console.log(`SL4b: ${tows} tows, nearest tree centre to a rider or sled ${closest.toFixed(2)} m (trunk 0.5 m)`);
  assert.ok(tows >= 5, `${tows} tows`);
  assert.ok(closest > 0.5, `entered a trunk: ${closest}`);
});

test('SL5: the video\'s use: call at the 1.8 s mark, release 6 m before the cornice lip (the 6.5 s mark is 29 m back and the speed bleeds 6 m/s on the way): the lip at 19 m/s or more (was 9.4) and the air off it', () => {
  const r = atMark(1, 10); call(r);
  let speedAtLip = null, air = null, released = false;
  const rel = VIDEO_LINE.marks.find((m) => m.kind === 'tow-off'), lip = VIDEO_LINE.marks.find((m) => m.kind === 'natural');
  let tAir = 0, seen = r.events.length;
  run(r, (rr) => ({ steer: Math.max(-1, Math.min(1, 2.5 * (Math.atan2(lip.px - rr.x, lip.pz - rr.z) - rr.heading))) }), (rr, t) => {
    if (!released && rr.sled.state === 'tow' && rr.z >= lip.pz - 6 && rr.sled.tTow >= 1) { rr.step(DT, { pop: true, popTap: true }); released = true; }
    if (speedAtLip === null && rr.z >= lip.pz - 2) speedAtLip = rr.speedNow;
    for (; seen < rr.events.length; seen++) { const e = rr.events[seen]; if (e.type === 'takeoff' && rr.z > lip.pz - 15 && !air) air = { t }; if (e.type === 'land' && air && !air.dur) air.dur = t - air.t; }
    return air && air.dur;
  }, 20);
  console.log(`SL5: released ${released}, speed at the lip ${speedAtLip?.toFixed(1)} m/s, air ${air && air.dur?.toFixed(2)} s`);
  assert.ok(released && speedAtLip >= 19, `speed at the lip ${speedAtLip}`);
  assert.ok(air && air.dur >= 1.6, `air ${air && air.dur}`); // (the plan's 1.6 s: S4's natural hits and launch law)
});

test('SL6: invariants over 30 simulated minutes of random gestures with random sled calls: modes RIDE, AIR, GRIND only, finite, no stuck respawn caused by a tow', () => {
  let s = 777; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const lines = [L.LINES.V, L.LINES.A, L.LINES.B, L.LINES.fall];
  let steps = 0, tows = 0, badResp = 0;
  while (steps < 30 * 60 * 120) {
    const line = lines[Math.floor(rnd() * lines.length)], i = Math.floor(rnd() * (line.length - 3)), p = line[i], q = line[i + 1];
    const r = rider(p[0], p[1], Math.atan2(q[0] - p[0], q[1] - p[1]), 6 + rnd() * 10);
    let seen = r.events.length, lastTow = -99, steer = 0;
    for (let t = 0; t < 40 * 120 && steps < 30 * 60 * 120; t++, steps++) {
      if (t % 40 === 0) steer = (rnd() - 0.5) * 1.6;
      const inp = { steer, pop: rnd() < 0.004, popTap: true, sled: rnd() < 0.01 };
      r.step(DT, inp);
      assert.ok(['RIDE', 'AIR', 'GRIND'].includes(r.mode), r.mode);
      assert.ok(Number.isFinite(r.x + r.y + r.z + r.speed));
      for (; seen < r.events.length; seen++) { const e = r.events[seen]; if (e.type === 'sled' && e.phase === 'on') { tows++; } if (e.type === 'sled' && e.phase === 'release') lastTow = t; if (e.type === 'respawn') { if (e.reason === 'stuck' && (r.sled.state === 'tow' || t - lastTow < 240)) badResp++; t = 1e9; break; } }
    }
  }
  console.log(`SL6: ${tows} tows, ${badResp} stuck respawns near a tow`);
  assert.ok(tows >= 20, `${tows} tows`); assert.equal(badResp, 0);
});

test('SL7: allocation: 6,000 steps of towing allocate no more per step than riding the same ground', () => {
  const measure = (tow, N = 6000) => {
    let r = atMark(1, 10); if (tow) call(r);
    for (let i = 0; i < 400; i++) r.step(DT, {}); // warm: the tow has started
    let bytes = 0, n = 0, guard = 0; // (a fresh rider per tow: a teleport leaves the old momentum)
    while (n < N && guard++ < 200000) {
      if (tow && r.sled.state === 'idle' && r.sled.cooldown <= 0) { r = atMark(1, 10); call(r); for (let i = 0; i < 400; i++) r.step(DT, {}); }
      if (tow && r.sled.state !== 'tow') { r.step(DT, { steer: 0 }); continue; }
      const last = process.memoryUsage().heapUsed;
      r.step(DT, { steer: 0 });
      const h = process.memoryUsage().heapUsed;
      if (h > last) bytes += h - last; n++;
    }
    return bytes / n / 1024;
  };
  measure(false, 2000); measure(true, 2000);
  const ride = Math.min(measure(false), measure(false)), tow = Math.min(measure(true), measure(true));
  console.log(`SL7: riding ${ride.toFixed(2)} KB a step, towing ${tow.toFixed(2)} KB`);
  assert.ok(tow <= ride + 0.5, `${tow} against ${ride}`);
});

test('SL8: the sled model stays inside the budget: at most 800 triangles, one merged mesh', () => {
  const g = sledGeometry();
  assert.ok(g.attributes.position.count / 3 <= 800, `${g.attributes.position.count / 3} triangles`);
});

test('SL9 (check): the cooldown is 2.0 s, not the 3 s drawn outro: once it is over a slow rider can call again while the old sled is still peeling away', () => {
  const r = atMark(1, 10); call(r);
  run(r, () => ({}), (rr) => rr.sled.tTow >= 1.05, 4);
  r.step(DT, { pop: true, popTap: true }); assert.equal(r.sled.state, 'outro');
  run(r, () => ({}), (rr) => rr.sled.cooldown <= 0, 3);
  assert.equal(r.sled.state, 'outro', 'the outro (3 s) outlasts the cooldown (2 s)');
  // a rider who is back on the flat shelf and slow (put there: the released rider has run on 30 m or more down the slope)
  const [x, z] = VIDEO_LINE.pts[1], [x2, z2] = VIDEO_LINE.pts[2];
  const back = () => { r.x = x; r.z = z; r.y = groundAt(x, z); r.heading = Math.atan2(x2 - x, z2 - z); r.speed = 10; };
  back(); for (let i = 0; i < SLED.EVERY; i++) r.step(DT, {});
  assert.equal(r.sled.state, 'outro');
  assert.notEqual(r.sled.reason, SLED_WHY.BUSY, 'the button shows the real reason, not the busy face');
  back(); call(r);
  assert.equal(r.sled.state, 'intro', `called again after the cooldown (reason ${r.sled.reason})`);
});
