// THREE LINES kick-to-rail probe: a small kicker that points into a rail (a rail too high to reach from the snow) is ridden from 25 m back on its own
// axis, steering along the axis, at a range of speeds, with no tap, a pop at the lip, and a pop at the lip plus a tap on the way to the rail.
//   node tools/threelines/kick2rail.mjs <kickerId:railId> ...   (prints, per pair, the speeds at which the rail is ground)
process.env.JJ_MAP = process.env.JJ_MAP || 'threelines';
const L = await import('../../src/park/layout.js');
const { createRider } = await import('../../src/sim/rider.js');
const { groundAt } = await import('../../src/park/terrain.js');
const { ADAPT } = await import('../../src/park/layout/threelines/adapt.js');
const DT = 1 / 120, SF = ADAPT.SPEED_FACTOR, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export function kickToRail(kid, rid, v, mode) {
  const k = L.KICKERS.find((q) => q.id === kid), rl = L.RAILS.find((q) => q.id === rid);
  const h = k.rot * Math.PI / 180, back = 25 + (k.L || 0);
  const x0 = k.c[0] - Math.sin(h) * back, z0 = k.c[1] - Math.cos(h) * back;
  const r = createRider({ spawn: { x: x0, z: z0, y: groundAt(x0, z0), heading: h } });
  r.speed = v * SF;
  let t = 0, popped = false, tapped = false, seen = 0, ground = false, vLip = null;
  const lip = [k.c[0] + Math.sin(h) * (k.L || 0) * 0.5, k.c[1] + Math.cos(h) * (k.L || 0) * 0.5];
  while (t < 6 && !ground) {
    const inp = { steer: 0 };
    if (r.mode === 'RIDE') {
      // keep on the kicker's axis: steer at a point 8 m ahead on it
      const along = (r.x - k.c[0]) * Math.sin(h) + (r.z - k.c[1]) * Math.cos(h);
      const ax = k.c[0] + Math.sin(h) * (along + 8), az = k.c[1] + Math.cos(h) * (along + 8);
      inp.steer = Math.max(-1, Math.min(1, wrap(Math.atan2(ax - r.x, az - r.z) - r.heading) * 2.2));
      if (mode !== 'none' && !popped && along > -1.5 && along < 2) { inp.pop = true; popped = true; vLip = r.speedNow / SF; }
    } else if (mode === 'pop+tap' && !tapped) {
      const e = rl.pts.reduce((b, p) => Math.min(b, Math.hypot(p[0] - r.x, p[1] - r.z)), 1e9);
      if (e < 3) { inp.pop = true; tapped = true; }
    }
    r.step(DT, inp); t += DT;
    for (; seen < r.events.length; seen++) { const e = r.events[seen]; if (e.type === 'grind' && String(e.rail).split('.')[0] === rid) ground = true; if (e.type === 'takeoff' && vLip == null) vLip = Math.hypot(r.vx, r.vz) / SF; }
  }
  return { ground, vLip };
}
if (process.argv[1].endsWith('kick2rail.mjs')) for (const pair of process.argv.slice(2)) {
  const [kid, rid] = pair.split(':');
  const row = {};
  for (const mode of ['none', 'pop', 'pop+tap']) row[mode] = [];
  for (let v = 4; v <= 16; v += 1) for (const mode of ['none', 'pop', 'pop+tap']) if (kickToRail(kid, rid, v, mode).ground) row[mode].push(v);
  console.log(pair, JSON.stringify(row));
}
