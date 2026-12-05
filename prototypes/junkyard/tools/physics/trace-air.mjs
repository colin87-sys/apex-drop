// Re-ride a line as lines-audit.mjs does and print the steps before the take-off nearest (px, pz).
// JJ_ROOT=... node trace-air.mjs <line> <style idle|tricks|hot|wander> <seed> <px> <pz> [steps before = 40]
import { R, L, T, C, AP, SOL, DT } from './launch-lib.mjs';
const [line, style, seedS, pxS, pzS, nS] = process.argv.slice(2);
const seed = +seedS, PX = +pxS, PZ = +pzS, N = +(nS || 40);
const o = { idle: { wob: 0.04 }, tricks: { wob: 0.04, tricks: true }, hot: { wob: 0.04, tricks: true, hot: true }, wander: { wob: 0.3 } }[style];
const r = R.createRider();
const ap = AP.createAutopilot({ line, tricks: !!o.tricks, pops: o.hot ? (q) => q.mode === 'RIDE' && !!R.popZoneAt(q.x, q.z) : null, railPops: !!o.hot });
const rnd = L.mulberry32(seed * 7919 + 13);
let wobble = 0, target = 0, t = 0;
const buf = [];
while (t < 300 && r.z < 2290) {
  if (seed && Math.floor(t * 2) !== Math.floor((t - DT) * 2)) target = (rnd() * 2 - 1) * o.wob;
  wobble += (target - wobble) * 0.05;
  const inp = ap.input(r);
  r.step(DT, { ...inp, steer: Math.max(-1, Math.min(1, (inp.steer || 0) + (seed ? wobble : 0))), boost: !!o.hot && r.meter >= 1 });
  t += DT;
  const sh = T.shapeInfo(r.x, r.z), so = SOL.solidAt(r.x, r.z);
  const ev = r.events.splice(0).filter((q) => ['takeoff', 'land', 'hop', 'wall', 'grind', 'grind-end', 'pop', 'boost'].includes(q.type));
  buf.push(`${t.toFixed(3)} ${r.mode.padEnd(5)} x ${r.x.toFixed(2)} z ${r.z.toFixed(2)} y ${r.y.toFixed(2)} hdg ${(r.heading * 57.3).toFixed(0)} sp ${r.speed.toFixed(1)} vy ${r.vy.toFixed(1)} snow ${T.snowAt(r.x, r.z).toFixed(2)} shape ${sh.id || '-'}:${sh.h.toFixed(2)} solid ${so ? so.id : '-'} ${ev.map((q) => `[${q.type} ${q.kind || q.grade || ''} ${q.from || q.solid || q.rail || ''} vy=${(q.vy ?? 0).toFixed(1)} sp=${(q.speed ?? 0).toFixed(1)}]`).join('')}`);
  if (buf.length > N && !globalThis.__after) buf.shift();
  const tk = ev.find((q) => q.type === 'takeoff' && Math.hypot(q.x - PX, q.z - PZ) < 4);
  if (tk && !globalThis.__after) { globalThis.__after = +(process.argv[8] || 0) + 1; }
  if (globalThis.__after && --globalThis.__after === 0) { console.log(buf.join("\n")); break; }
}
