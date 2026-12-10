// 540 INDY C10: derives the run lines (the autopilot's polylines in map coordinates) from the built layout and keeps each that rides start to finish.
//   JJ_MAP=indy540 node tools/realmap/lines.mjs [--write]
// main: the centre line through the three big take-offs (JUMP1, AJ1, AJ2 lips); fall: straight down the arch-to-arch axis; left/right: the main line offset by
// -/+ 22 m between the jumps. A candidate is kept only if a ride along it finishes with no respawn.
import fs from 'node:fs';
process.env.JJ_MAP = 'indy540';
const L = await import('../../src/park/layout.js');
const { createRider } = await import('../../src/sim/rider.js');
const { createAutopilot } = await import('../../src/sim/autopilot.js');
const F = L.FINISH, S = L.PARK.SPAWN;
const lip = (id) => L.KICKERS.find((k) => k.id === id).c;
const densify = (pts, step = 20) => {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const [x0, z0] = pts[i - 1], [x1, z1] = pts[i], n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / step));
    for (let j = 1; j <= n; j++) out.push([+(x0 + ((x1 - x0) * j) / n).toFixed(2), +(z0 + ((z1 - z0) * j) / n).toFixed(2)]);
  }
  return out;
};
const fin = [(F.px0 + F.px1) / 2, F.pz + 12];
const J = lip('JUMP1'), A1 = lip('AJ1'), A2 = lip('AJ2');
const pre = (c, d = 30) => [c[0], c[1] - d];
const post = (c, d = 14) => [c[0], c[1] + d];
// the lanes: JUMP1's middle meets the ball 8 m past its lip (the ball's top is above any flight off a 40 degree lip: it is glanced, BALL TAP), so the line takes the kicker 6 m right of the ball;
// AJ2's big X stands across its table 18 m on (a wall over the whole lip but its last metre): AJ2's design speed is raised to clear its crossing (build.js clearTables), so the line takes the
// crossing's lane (k.clear.lane, the lateral offset from the lip's middle). AJ1 is clear in the middle.
const lane = (c, dx) => [c[0] + dx, c[1]];
const A2K = L.KICKERS.find((k) => k.id === 'AJ2'), A2lane = A2K.clear ? Math.cos(A2K.rot * Math.PI / 180) * A2K.clear.lane : 0; // (the lateral axis: build.js lx = cos(rot))
const JL = lane(J, 6), A2L = lane(A2, +A2lane.toFixed(2));
const through = [[S.px, S.pz], pre(J, 60), pre(JL, 25), JL, post(JL, 40), pre(A1, 30), A1, post(A1, 25), pre(A2L, 30), A2L, post(A2L, 25), fin];
const cand = {
  main: densify(through),
  fall: densify([[S.px, S.pz], [0, 200], [0, 400], fin]),
};
for (const [name, off] of [['left', -22], ['right', 22]]) cand[name] = densify([[S.px, S.pz], [off, 60], [off, 380], pre(JL, 60), JL, post(JL, 40), [off, 540], [off, 700], [off, 790], fin]);

function ride(pts) {
  const r = createRider(), ap = createAutopilot({ line: pts });
  let t = 0, seen = 0, finish = null; const resp = [];
  while (t < 240 && finish === null) {
    r.step(1 / 120, ap.input(r)); t += 1 / 120;
    if (!Number.isFinite(r.x + r.z)) return { ok: false, why: 'nan' };
    for (; seen < r.events.length; seen++) { const e = r.events[seen]; if (e.type === 'finish') finish = e.time; if (e.type === 'respawn') resp.push([+r.x.toFixed(0), +r.z.toFixed(0), e.reason]); }
  }
  return { ok: finish !== null && resp.length === 0, finish, resp };
}
const keep = {};
for (const [name, pts] of Object.entries(cand)) {
  const o = ride(pts);
  console.log(name, pts.length, 'points', o.ok ? `finish ${o.finish.toFixed(1)} s` : `FAILED ${JSON.stringify(o)}`);
  if (o.ok) keep[name] = { pts, finish: +o.finish.toFixed(1) };
}
if (process.argv.includes('--write')) {
  const body = `// 540 INDY run lines (map coordinates [px, pz]); derived and ride-checked by tools/realmap/lines.mjs (C10). The autopilot's lines; no ground truth.\nexport const RUN_LINES = ${JSON.stringify(keep)};\n`;
  fs.writeFileSync(new URL('../../src/park/layout/indy540/data/lines.real.js', import.meta.url), body);
  console.log('wrote', Object.keys(keep).join(', '));
}
