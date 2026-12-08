// Every spawn of the chosen map (JJ_MAP): ride straight with no input and report what the rider meets first. node tools/spawn-check.mjs
const MAP = process.env.JJ_MAP || 'glacier'; process.env.JJ_MAP = MAP;
const L = await import('../src/park/layout.js');
const { spawnsOf, spawnAt } = await import('../src/park/spawnList.js');
const { groundAt } = await import('../src/park/terrain.js');
const { createRider } = await import('../src/sim/rider.js');
const list = spawnsOf(MAP, { layoutSpawns: L.SPAWNS || [], park: L.PARK });
const feats = [...(L.KICKERS || []).map((k) => ({ id: k.id, x: k.c[0], z: k.c[1], kind: 'kicker' })), ...(L.RAILS || []).map((r) => ({ id: r.id, x: r.a?.[0] ?? r.pts?.[0]?.[0] ?? r.x0, z: r.a?.[1] ?? r.pts?.[0]?.[1] ?? r.z0, kind: 'rail' }))].filter((f) => Number.isFinite(f.x + f.z));
for (const s of list) {
  const sp = spawnAt(s, groundAt); const r = createRider({ spawn: sp });
  let first = null, seen = 0, t = 0, minSpeed = 99, resp = 0;
  const x0 = sp.x, z0 = sp.z;
  for (; t < 25 && !first; t += 1 / 120) {
    r.step(1 / 120, { steer: 0 }); minSpeed = Math.min(minSpeed, r.speedNow);
    for (; seen < r.events.length; seen++) { const e = r.events[seen]; if (e.type === 'respawn') resp++; if (!first && (e.type === 'takeoff' && e.from || e.type === 'grind')) first = { type: e.type, id: e.from || e.rail, t: +t.toFixed(1), x: +r.x.toFixed(0), z: +r.z.toFixed(0) }; }
  }
  // the nearest feature within 60 deg of the heading and 150 m
  let best = null;
  for (const f of feats) { const dx = f.x - sp.x, dz = f.z - sp.z, d = Math.hypot(dx, dz); if (d > 150 || d < 3) continue; let a = Math.atan2(dx, dz) - sp.heading; a = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(a) < 1.05 && (!best || d < best.d)) best = { id: f.id, d: +d.toFixed(0), off: +(a * 180 / Math.PI).toFixed(0) }; }
  console.log(MAP, s.id.padEnd(14), `heading ${(sp.heading * 180 / Math.PI).toFixed(0)}`.padEnd(14), 'straight ride ->', first ? `${first.type} ${first.id} at ${first.t}s (${first.x},${first.z})` : 'NO FEATURE in 25 s', `| nearest ahead: ${best ? `${best.id} ${best.d}m off ${best.off}deg` : 'none within 150 m'}`, resp ? `RESPAWNS ${resp}` : '');
}
