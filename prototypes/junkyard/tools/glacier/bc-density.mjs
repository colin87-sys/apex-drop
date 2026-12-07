// S7 dense (backcountry flow): the density measure. Rides line V's backcountry leg (and lines parallel to it, shifted in px) with the steering follower of tests/glacierVideoLine.mjs,
// a tap at every natural hit it meets (as N4 does), and reports: airs of 0.5 s or more per minute, the longest stretch (s) between "events" (an air of 0.5 s or more, or a hittable feature:
// the first moment a natural hit's lip is within `REACH` m ahead along the heading), respawns. The leg starts at line point 1 (z 889, after the shelf's start) at 20 m/s and ends at z 1215 (the tent).
// usage: node tools/glacier/bc-density.mjs   (JJ_GLACIER_BC_STAMPS=0 is the sparse "before")
process.env.JJ_MAP = process.env.JJ_MAP || 'glacier';
const { createRider } = await import('../../src/sim/rider.js');
const { groundAt } = await import('../../src/park/terrain.js');
const { naturalAt } = await import('../../src/park/natural.js');
const { VIDEO_LINE } = await import('../../tests/glacierVideoLine.mjs');
const { FOREST } = await import('../../src/park/layout.js');
const DT = 1 / 120, REACH = 6;
export const LEG = { from: 3, speed: 22, zEnd: 1215, offsets: [0, -25, 25, 50] };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const _o = { id: '', kind: '', size: '', dist: 0, rec: null };

/** Ride one line (line V shifted `off` m in px) from line point `from` to z `zEnd`. Returns { airs, events (t, kind, id), gap (longest stretch s), perMin, t, respawns, speeds, features (ids met) }. */
export function rideLeg({ off = 0, from = LEG.from, speed = LEG.speed, zEnd = LEG.zEnd, tap = true, maxT = 60, avoid = true } = {}) {
  const pts = VIDEO_LINE.pts.map((p) => [p[0] + off, p[1]]);
  const p0 = pts[from], p1 = pts[from + 1];
  const r = createRider({ spawn: { x: p0[0], z: p0[1], y: groundAt(p0[0], p0[1]), heading: Math.atan2(p1[0] - p0[0], p1[1] - p0[1]) } });
  r.speed = speed;
  let idx = from + 1, seen = 0, tk = null, lastTap = -9, t = 0, respawns = 0, minSpeed = 99, curFeat = null;
  const airs = [], ev = [], feats = [];
  while (t < maxT && r.z < zEnd) {
    while (idx < pts.length - 1 && Math.hypot(pts[idx][0] - r.x, pts[idx][1] - r.z) < 8) idx++;
    const tgt = pts[idx];
    let steer = 2.5 * wrap(Math.atan2(tgt[0] - r.x, tgt[1] - r.z) - r.heading);
    if (avoid) { // a rider steers round the glade's trunks: away from any within 3.2 m of the heading line in the next 14 m
      const sh = Math.sin(r.heading), ch = Math.cos(r.heading);
      for (const tr of FOREST) {
        const dx = tr.px - r.x, dz = tr.pz - r.z;
        if (dx > 16 || dx < -16 || dz > 16 || dz < -16) continue;
        const ah = dx * sh + dz * ch, lat = dx * ch - dz * sh;
        if (ah > 0 && ah < 14 && Math.abs(lat) < 3.2) steer += (lat > 0 ? -1 : 1) * 3 * (1 - ah / 14);
      }
    }
    steer = clamp(steer, -1, 1);
    let pop = false;
    const near = r.mode === 'RIDE' && naturalAt(r.x, r.z, r.heading, _o, 0);
    if (near) {
      if (curFeat !== _o.id && _o.dist <= REACH) { curFeat = _o.id; feats.push(_o.id); ev.push({ t, kind: 'feature', id: _o.id, x: r.x, z: r.z }); }
      if (tap && _o.dist < 5.9 && t - lastTap > 0.8) { pop = true; lastTap = t; }
    } else if (r.mode === 'RIDE') curFeat = null;
    r.step(DT, { steer, pop });
    t += DT;
    if (!Number.isFinite(r.x + r.y + r.z + r.speed)) break;
    if (r.mode === 'RIDE') minSpeed = Math.min(minSpeed, r.speed);
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (e.type === 'takeoff') tk = { t, id: e.natural || e.from || null };
      else if (e.type === 'land' && tk) { const dur = t - tk.t; airs.push({ t: tk.t, dur, id: tk.id }); if (dur >= 0.5) ev.push({ t: tk.t, te: t, kind: 'air', id: tk.id, x: r.x, z: r.z }); tk = null; }
      else if (e.type === 'respawn') respawns++;
    }
  }
  ev.sort((a, b) => a.t - b.t);
  let gap = 0, last = 0, gapZ = [LEG.from, 0], lastZ = p0[1];
  for (const e of ev) { if (e.t - last > gap) { gap = e.t - last; gapZ = [lastZ, e.z]; } last = Math.max(last, e.te ?? e.t); lastZ = e.z; }
  if (t - last > gap) { gap = t - last; gapZ = [lastZ, r.z]; }
  const long = airs.filter((a) => a.dur >= 0.5);
  return { off, gapZ, airs, long: long.length, perMin: long.length / (t / 60), airTime: airs.reduce((s, a) => s + a.dur, 0), gap, events: ev, t, respawns, minSpeed, features: feats, end: { x: r.x, z: r.z } };
}
export function measureAll(opts = {}) { return LEG.offsets.map((off) => rideLeg({ off, ...opts })); }

if (process.argv[1] && process.argv[1].endsWith('bc-density.mjs')) {
  for (const m of measureAll()) {
    console.log(`off ${String(m.off).padStart(3)}: ${m.t.toFixed(1)} s, airs>=0.5s ${m.long} (${m.perMin.toFixed(1)}/min, ${m.airTime.toFixed(1)} s of air), features met ${m.features.length}, longest gap ${m.gap.toFixed(1)} s (z ${m.gapZ.map((v) => v.toFixed(0)).join(' to ')}), min speed ${m.minSpeed.toFixed(1)}, respawns ${m.respawns}, ends z ${m.end.z.toFixed(0)}`);
  }
}
