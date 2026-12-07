// Crouch-pop plan section 4.2: the crouch's speed law on one map (JJ_MAP is set by the thin per-map test file before it
// imports this). Rider level: pressDir 'down' is the crouch, nothing else is sent.
import test from 'node:test';
import assert from 'node:assert/strict';
const { createRider, govZoneAt } = await import('../src/sim/rider.js');
const L = await import('../src/park/layout/index.js');
const { KICKERS } = L;
const { rotFrame, toWorldFrame } = await import('../src/park/footprints.js');
const TERRAIN = await import('../src/park/terrain.js');
const { groundAt } = TERRAIN;
const { CROUCH, RIDE } = await import('../src/config.js');
const DT = 1 / 120, K = 3.6;
const med = (a) => { const s = a.filter(Number.isFinite).sort((p, q) => p - q); return s.length ? s[s.length >> 1] : NaN; };

/** Every governed run-in from 24 m before the ramp foot at the design speed: coast, crouch kept, slash then crouch. */
function runIns() {
  const variants = {
    coast: () => ({ steer: 0 }),
    hold: () => ({ steer: 0, pressDir: 'down' }),
    slashThenHold: (t) => (t < DT / 2 ? { steer: 0, slash: true } : { steer: 0, pressDir: 'down' }),
  };
  const rows = [];
  for (const k of KICKERS.filter((k) => k.v)) {
    const h = (k.rot || 0) * Math.PI / 180, foot = toWorldFrame(rotFrame(k), k.c[0], k.c[1] - k.L);
    const sx = foot[0] - Math.sin(h) * 24, sz = foot[1] - Math.cos(h) * 24;
    const out = { id: k.id, v: k.v };
    for (const [name, f] of Object.entries(variants)) {
      const r = createRider({ spawn: { x: sx, z: sz, y: groundAt(sx, sz), heading: h } }); r.heading = h; r.speed = k.v;
      let sFoot = NaN, sLip = r.speed, onRamp = false, air = false, dist = 0;
      const trace = [];
      for (let t = 0; t < 6; t += DT) {
        r.step(DT, f(t));
        if (r.mode !== 'RIDE') { air = true; break; }
        if (!onRamp && r.kickerRun) { onRamp = true; sFoot = r.speed; }
        sLip = r.speed; dist += r.speed * DT; trace.push([dist, r.speed]);
      }
      out[name] = { sFoot, sLip, onRamp, air, trace };
    }
    rows.push(out);
  }
  return rows.filter((x) => x.coast.onRamp && x.hold.onRamp && x.coast.air && x.hold.air);
}

/** An open stretch of snow: the first grid point where a rider settles and then rides 4.5 s at each of 12.5 to 28 m/s, crouched, on the snow with no kicker, governor or wall. */
const spotCache = {};
export function openSpot() {
  if (spotCache[RIDE.SLOPE_ACCEL]) return spotCache[RIDE.SLOPE_ACCEL];
  const { inGarden } = TERRAIN;
  for (let z = 200; z < 2500; z += 40) for (let x = -200; x <= 200; x += 20) {
    if (inGarden(x, z)) continue;
    let ok = true;
    for (const v of [12.5, 17, 20, 22, 27.78, 28]) {
      const r = mk([x, z, 0], 20, true); ok = ok && r.mode === 'RIDE';
      for (let t = 0; ok && t < 4.5; t += DT) {
        r.speed = v;
        r.step(DT, { steer: 0, pressDir: 'down' });
        // (a hit on something loses speed: the speed was just set)
        if (r.speed < v - 0.5 || r.mode !== 'RIDE' || r.crouchZone || govZoneAt(r.x, r.z) || r.wallRide) ok = false;
      }
    }
    if (ok) return (spotCache[RIDE.SLOPE_ACCEL] = [x, z, 0]);
  }
  return null;
}
/** A rider at c at speed v; with settle it has ridden at 20 m/s until it is on the snow (at least 0.5 s), as the spot scan did, so it is on the snow. */
export function mk(c, v = 20, settle = false) {
  const r = createRider({ spawn: { x: c[0], z: c[1], y: groundAt(c[0], c[1]), heading: c[2] } }); r.heading = c[2]; r.speed = v;
  if (settle) { for (let t = 0; t < 3 && !(t >= 0.5 && r.mode === 'RIDE'); t += DT) { r.speed = 20; r.step(DT, { steer: 0 }); } r.speed = v; }
  return r;
}

export function crouchLaw(map, { braking }) {
  const rows = runIns();
  test(`${map}: run-ins found (${rows.length})`, () => assert.ok(rows.length >= 5, `${rows.length} clean run-ins`));
  test(`${map} T1: a crouch kept to the lip is never slower than coasting; median at least 5 km/h faster at the lip`, () => {
    for (const x of rows) {
      // (compared at the same distance along the run: a faster rider is further up the ramp at the same time)
      let j = 0;
      for (const [d, v] of x.coast.trace) {
        while (j < x.hold.trace.length - 1 && x.hold.trace[j][0] < d) j++;
        if (x.hold.trace[j][0] < d) break;
        assert.ok(x.hold.trace[j][1] >= v - 0.3 / K, `${x.id} at ${d.toFixed(1)} m: crouched ${x.hold.trace[j][1] * K} < coasting ${v * K}`);
      }
    }
    const g = med(rows.map((x) => (x.hold.sLip - x.coast.sLip) * K));
    assert.ok(g >= 5, `median gain at the lip ${g.toFixed(2)} km/h`);
  });
  test(`${map} T2: between the ramp foot and the lip the crouch loses no more than coasting plus 0.5 km/h`, () => {
    const c = med(rows.map((x) => (x.coast.sLip - x.coast.sFoot) * K)), h = med(rows.map((x) => (x.hold.sLip - x.hold.sFoot) * K));
    assert.ok(h >= c - 0.5, `crouched ${h.toFixed(2)} vs coasting ${c.toFixed(2)} km/h`);
  });
  if (braking) {
    test(`${map} T3: crouched lip speed over design speed: median at most 1.10, none above 1.20`, () => {
      const q = rows.map((x) => x.hold.sLip / x.v), m = med(q);
      assert.ok(m <= 1.10, `median ${m.toFixed(3)}`);
      assert.ok(Math.max(...q) <= 1.20, `max ${Math.max(...q).toFixed(3)}`);
    });
  }
  test(`${map} T4: a slash, then a crouch, down a run-in: at the lip at most 12 km/h under coasting${map === 'indy540' ? '' : ', median above it'}`, () => {
    const d = rows.filter((x) => x.slashThenHold.air).map((x) => (x.slashThenHold.sLip - x.coast.sLip) * K);
    assert.ok(Math.min(...d) >= -12, `worst ${Math.min(...d).toFixed(2)}`);
    if (map !== 'indy540') assert.ok(med(d) > 0, `median ${med(d).toFixed(2)}`);
  });
  test(`${map} T5: open snow at 72 km/h, 2 s: crouched at least 10 km/h faster than coasting`, () => {
    const spot = openSpot();
    assert.ok(spot, 'an open spot');
    const sp = [0, 1].map((down) => { const r = mk(spot, 20, true); for (let t = 0; t < 2; t += DT) r.step(DT, { steer: 0, pressDir: down ? 'down' : null }); return r.speed * K; });
    assert.ok(sp[1] - sp[0] >= 10, `${(sp[1] - sp[0]).toFixed(1)} km/h (${sp[0].toFixed(1)} -> ${sp[1].toFixed(1)})`);
  });
  test(`${map} T7: from any state a crouched step is never slower than a coasting one (speeds 8 to 36 m/s, in and out of governors, with a check)`, () => {
    let n = 0;
    const starts = [...rows.map((x) => KICKERS.find((k) => k.id === x.id))];
    const spots = [];
    for (const k of starts) {
      const h = (k.rot || 0) * Math.PI / 180, foot = toWorldFrame(rotFrame(k), k.c[0], k.c[1] - k.L);
      for (const back of [30, 20, 10, 3, 0]) spots.push([foot[0] - Math.sin(h) * back, foot[1] - Math.cos(h) * back, h]);
    }
    for (const c of spots) for (const v of [8, 12, 18, 24, 28, 31, 33, 36]) for (const check of [0, 3]) for (const steer of [0, 0.8]) {
      const rr = [0, 1].map((down) => { const r = mk(c, v); r.checkGov = check; r.step(DT, { steer, pressDir: down ? 'down' : null }); return r.speed; });
      assert.ok(rr[1] >= rr[0] - 1e-9, `at ${c.map((q) => q.toFixed(1))} v ${v} check ${check}: crouched ${rr[1]} < coasting ${rr[0]}`);
      n++;
    }
    assert.ok(n > 100, `${n} states`);
  });
  // (last: it zeroes the slope term for the rest of this process, so every spot is flat)
  test(`${map} T6: flat groomed snow, crouched from 45, 60, 80 and 100 km/h: never slower over 4 s; at 2 s at least 51, 64, 81, 100`, () => {
    const g = RIDE.SLOPE_ACCEL; RIDE.SLOPE_ACCEL = 0;
    try {
      const spot = openSpot(); assert.ok(spot);
      for (const [v0, want] of [[45, 51], [60, 64], [80, 81], [100, 100]]) {
        const r = mk(spot, v0 / K, true); let prev = r.speed, at2 = NaN;
        for (let t = 0; t < 4; t += DT) {
          r.step(DT, { steer: 0, pressDir: 'down' });
          if (r.mode !== 'RIDE') break;
          assert.ok(r.speed >= prev - 1e-9, `from ${v0}: fell at ${t.toFixed(2)} s`);
          prev = r.speed; if (Math.abs(t - 2) < DT / 2) at2 = r.speed * K;
        }
        assert.ok(at2 >= want - 0.5, `from ${v0}: ${at2.toFixed(1)} at 2 s, wanted ${want}`);
      }
    } finally { RIDE.SLOPE_ACCEL = g; }
  });
  test(`${map} T8: with CROUCH.V2 off the push and the drag are the old ones, and the hold is off`, () => {
    const spot = openSpot(); assert.ok(spot);
    const was = CROUCH.V2; CROUCH.V2 = false;
    try {
      const old = mk(spot, 20, true); for (let t = 0; t < 2; t += DT) old.step(DT, { steer: 0, pressDir: 'down' });
      CROUCH.V2 = true;
      const neu = mk(spot, 20, true); for (let t = 0; t < 2; t += DT) neu.step(DT, { steer: 0, pressDir: 'down' });
      assert.ok(neu.speed > old.speed + 0.5, `V2 ${neu.speed * K} vs old ${old.speed * K}`);
    } finally { CROUCH.V2 = was; }
  });
}
