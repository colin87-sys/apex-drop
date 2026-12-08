// For each spawn of JJ_MAP: the heading that faces its line, i.e. aims at the approach of the nearest feature whose own run direction agrees with the bearing (within 40 degrees),
// checked by a no-input ride that must meet a feature within 14 s with no respawn. Prints old and proposed headings (degrees). node tools/spawn-fit.mjs
const MAP = process.env.JJ_MAP; process.env.JJ_MAP = MAP;
const L = await import('../src/park/layout.js');
const { spawnsOf, spawnAt } = await import('../src/park/spawnList.js');
const { groundAt } = await import('../src/park/terrain.js');
const { createRider } = await import('../src/sim/rider.js');
const D = Math.PI / 180, T = 14, DT = 1 / 60;
const list = spawnsOf(MAP, { layoutSpawns: L.SPAWNS || [], park: L.PARK });
const norm = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const cands = [];
for (const k of L.KICKERS) { const h = k.rot * D, ax = k.c[0] - Math.sin(h) * (k.L / 2 + 4), az = k.c[1] - Math.cos(h) * (k.L / 2 + 4); cands.push({ id: k.id, x: ax, z: az, dir: h }); }
for (const r of L.RAILS) { const p = r.pts; if (!p || p.length < 2) continue; const a = p[0], b = p[p.length - 1]; const ax = a[0] ?? a.x, az = a[1] ?? a.z, bx = b[0] ?? b.x, bz = b[1] ?? b.z; if (![ax, az, bx, bz].every(Number.isFinite)) continue; cands.push({ id: r.id, x: ax, z: az, dir: Math.atan2(bx - ax, bz - az) }); }
export function ride(s, h) {
  const r = createRider({ spawn: { ...spawnAt(s, groundAt), heading: h } }); let seen = 0;
  for (let t = 0; t < T; t += DT) { r.step(DT, { steer: 0 }); for (; seen < r.events.length; seen++) { const e = r.events[seen]; if (e.type === 'respawn') return { bad: true }; if (e.type === 'takeoff' && e.from || e.type === 'grind') return { t, id: e.from || e.rail }; } }
  return { none: true };
}
const out = {};
for (const s of list) {
  const cur = ride(s, s.heading); const opts = [];
  for (const c of cands) { const dx = c.x - s.px, dz = c.z - s.pz, d = Math.hypot(dx, dz); if (d < 6 || d > 160) continue; const brg = Math.atan2(dx, dz); if (Math.abs(norm(brg - c.dir)) > 40 * D) continue; opts.push({ c, d, brg }); }
  opts.sort((a, b) => a.d - b.d);
  let pick = null;
  for (const o of opts.slice(0, 8)) { const r = ride(s, o.brg); if (r.t !== undefined) { pick = { ...o, r }; break; } }
  const ok = cur.t !== undefined && opts.some((o) => Math.abs(norm(o.brg - s.heading)) < 20 * D);
  out[s.id] = pick ? +(pick.brg / D).toFixed(1) : null;
  console.log(MAP, s.id.padEnd(14), 'now', (s.heading / D).toFixed(0).padStart(5), cur.t !== undefined ? `${cur.id} ${cur.t.toFixed(1)}s` : cur.bad ? 'RESPAWN' : 'none', '| proposed', pick ? `${(pick.brg / D).toFixed(1)} -> ${pick.r.id} ${pick.r.t.toFixed(1)}s (target ${pick.c.id} ${pick.d.toFixed(0)}m)` : 'NONE', ok ? '(current already faces its line)' : '');
}
console.log(JSON.stringify(out));
