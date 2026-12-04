// Rides the natural skin's fixture (natural-fixture.js) with one skin on every twin's right-hand kicker, so the two
// skins are ridden at the same spot on the same snow: `node tests/fixtures/natural-ride.mjs natural|park` prints
// JSON { id: { straight: [{ v, vy, air }], side: { worst, worstAt, named, bad: [] } } }: worst, the hardest take-off
// (vy, m/s) of the side crossings; named, the hardest one the sim names after the kicker (a launch off its lip). Run by tests/naturalSkin.test.mjs.
process.env.JJ_BARE_LANE = '1';
const skin = process.argv[2] === 'natural' ? 'natural' : undefined;
const { NATURAL_TWINS } = await import('./natural-fixture.js');
const RIDDEN = NATURAL_TWINS.map((t) => ({ ...t.natural, skin }));
globalThis.JJ_FIXTURE_KICKERS = RIDDEN;
const T = await import('../../src/park/terrain.js');
const { createRider, MODE } = await import('../../src/sim/rider.js');
const DT = 1 / 120, DEG = Math.PI / 180;

function rideStraight(k, v, run = 16) {
  const r = createRider({ spawn: { x: k.c[0], z: k.c[1] - k.L - run, heading: 0 } });
  r.speed = v;
  let off = null, land = null, seen = 0;
  for (let t = 0; t < 8 && !land; t += DT) {
    r.step(DT, { steer: 0 });
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (!off && e.type === 'takeoff' && e.from === k.id) off = e;
      else if (off && !land && e.type === 'land') land = e;
    }
  }
  return { v, vy: off ? off.vy : null, air: land ? land.airTime : null };
}

const out = {};
for (const k of RIDDEN) {
  const straight = [12, 16, 20].map((v) => rideStraight(k, v));
  const top = Math.max(...straight.map((s) => s.vy ?? 0));
  const bad = [];
  let worst = 0, worstAt = null, named = 0;
  for (const dir of [-1, 1]) for (const ang of [30, 45, 60, 75]) for (const fz of [0.3, 0.6, 0.9, 1.05]) for (const sp of [8, 12, 16]) {
    const ze = k.c[1] - k.L + k.L * fz, xe = k.c[0] - dir * k.W / 2;
    const r = createRider({ spawn: { x: xe - dir * 10 * Math.sin(ang * DEG), z: ze - 10 * Math.cos(ang * DEG), heading: dir * ang * DEG } });
    r.speed = sp;
    let seen = 0;
    const tag = `${dir > 0 ? 'from the left' : 'from the right'} ${ang} deg, ${fz} up, ${sp} m/s`;
    for (let t = 0; t < 3; t += DT) {
      r.step(DT, { steer: Math.max(-1, Math.min(1, (dir * ang * DEG - r.heading) * 3)) });
      for (; seen < r.events.length; seen++) {
        const e = r.events[seen];
        if (e.type === 'respawn') bad.push(`${tag}: respawn (${e.reason})`);
        if (e.type === 'takeoff' && e.from === k.id && e.vy > named) named = e.vy;
        if (e.type === 'takeoff' && e.vy > worst) { worst = e.vy; worstAt = { tag, from: e.from || null, x: +(e.x - k.c[0]).toFixed(1), z: +(e.z - k.c[1]).toFixed(1) }; }
      }
      if (r.mode === MODE.RIDE && r.y < T.groundAt(r.x, r.z) - 0.3) { bad.push(`${tag}: under the snow`); break; }
    }
  }
  out[k.id] = { straight, side: { worst, worstAt, named, bad } };
}
console.log(JSON.stringify(out));
