// Helper (not a test): rides line V (the owner's video, src/park/layout/glacier/data/videoline.js) with a steering follower and optional scripted taps.
// Needs process.env.JJ_MAP = 'glacier' set before this is imported (JJ_GLACIER_PLAY=0 etc. are read at import, so `play` here only records what the caller imported).
import { createRider } from '../src/sim/rider.js';
import { groundAt } from '../src/park/terrain.js';
import { RAILS_Q, railAt } from '../src/sim/railQuery.js';
import { VIDEO_LINE } from '../src/park/layout/glacier/data/videoline.js';

export { VIDEO_LINE };
const DT = 1 / 120;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** The end of a rail the video enters at: the stored vertex nearest the mark ('start' = s 0, 'end' = s length). Computed, not hard-coded. */
export function railEntryEnd(id, mark) {
  const q = RAILS_Q.find((r) => r.id === id);
  if (!q) return null;
  const a = railAt(q, 0, {}), b = railAt(q, q.length, {});
  return Math.hypot(a.x - mark.px, a.z - mark.pz) <= Math.hypot(b.x - mark.px, b.z - mark.pz) ? 'start' : 'end';
}
export const MARKS = VIDEO_LINE.marks.map((m) => (m.kind === 'rail-on' ? { ...m, from: railEntryEnd(m.id, m) } : { ...m }));

/** Ride line V. opts: from (index into pts, default 0), speed (start speed m/s), inputs 'none' | 'scripted', maxT, sled (callback hook, S3: { on: tMark, off: tMark } in line seconds is handled by the caller via `onStep`), onStep(rider, t, input) -> input patch. */
export function rideLine({ inputs = 'none', from = 0, speed = null, maxT = 90, onStep = null, stopAt = null } = {}) {
  const pts = VIDEO_LINE.pts;
  const p0 = pts[from], p1 = pts[from + 1];
  const h0 = Math.atan2(p1[0] - p0[0], p1[1] - p0[1]);
  const r = createRider({ spawn: { x: p0[0], z: p0[1], y: groundAt(p0[0], p0[1]), heading: h0 } });
  if (speed != null) r.speed = speed;
  const scripted = inputs === 'scripted';
  const tapped = new Set();
  const out = { events: [], airs: [], grinds: [], samples: [], respawns: 0, reached: from, finishT: null, t: 0, nan: false, taps: [] };
  let idx = from + 1, seen = 0, air = null, grind = null, maxH = 0;
  let t = 0;
  while (t < maxT && out.finishT === null) {
    while (idx < pts.length - 1 && Math.hypot(pts[idx][0] - r.x, pts[idx][1] - r.z) < 8) idx++;
    out.reached = Math.max(out.reached, idx - 1);
    const tgt = pts[idx];
    let steer = clamp(2.5 * wrap(Math.atan2(tgt[0] - r.x, tgt[1] - r.z) - r.heading), -1, 1);
    let pop = false;
    if (scripted && r.mode === 'RIDE') {
      for (let i = 0; i < MARKS.length; i++) {
        const m = MARKS[i];
        if (tapped.has(i) || !(m.kind === 'rail-on' || m.kind === 'kicker' || m.kind === 'natural')) continue;
        // a tap waits for an earlier mark of the line (< 2 s before it) that is still ahead: the rail-on lead grows with speed and would otherwise fire before the kicker in front of the rail
        if (MARKS.some((q, j) => j < i && !tapped.has(j) && (q.kind === 'rail-on' || q.kind === 'kicker' || q.kind === 'natural') && m.t - q.t < 2 && Math.abs(wrap(Math.atan2(q.px - r.x, q.pz - r.z) - r.heading)) < 1.2)) continue;
        const d = Math.hypot(m.px - r.x, m.pz - r.z);
        const lead = m.kind === 'rail-on' ? 0.45 * r.speed + 0.5 : 1.5;
        if (d <= lead && Math.abs(wrap(Math.atan2(m.px - r.x, m.pz - r.z) - r.heading)) < 1.2) { tapped.add(i); pop = true; out.taps.push({ t, mark: i }); break; }
      }
    }
    let inp = { steer, pop };
    if (onStep) { const patch = onStep(r, t, inp); if (patch) inp = { ...inp, ...patch }; }
    r.step(DT, inp);
    t += DT;
    if (!Number.isFinite(r.x + r.y + r.z + r.speed)) { out.nan = true; break; }
    if (Math.floor(t * 2) !== Math.floor((t - DT) * 2)) out.samples.push([+t.toFixed(1), r.speed]);
    if (grind && r.grind && r.grind.s != null) { if (grind.s0 == null) grind.s0 = r.grind.s; grind.sLast = r.grind.s; }
    if (air) maxH = Math.max(maxH, r.y - groundAt(r.x, r.z));
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      out.events.push({ t, ...e });
      if (e.type === 'takeoff') { air = { t, x: r.x, z: r.z, speed: r.speed, from: e.from || null, natural: e.natural || null }; maxH = 0; }
      else if (e.type === 'land' && air) { out.airs.push({ ...air, dur: t - air.t, len: Math.hypot(r.x - air.x, r.z - air.z), maxH }); air = null; }
      else if (e.type === 'grind') grind = { rail: e.rail, how: e.how, dir: e.dir, t0: t, s0: r.grind ? r.grind.s : null, x: r.x, z: r.z, speed: e.speed };
      else if (e.type === 'grind-end' && grind) {
        const q = RAILS_Q.find((k) => k.id === grind.rail);
        out.grinds.push({ ...grind, dur: t - grind.t0, s1: grind.sLast ?? null, frac: q && grind.sLast != null && grind.s0 != null ? Math.abs(grind.sLast - grind.s0) / q.length : null, end: e.how });
        grind = null;
      } else if (e.type === 'respawn') out.respawns++;
      else if (e.type === 'finish') out.finishT = t;
    }
    if (stopAt && stopAt(r, t)) break;
  }
  out.t = t; out.rider = r;
  out.speedAt = (ts) => { let best = null; for (const [s, v] of out.samples) if (best === null || Math.abs(s - ts) < Math.abs(best[0] - ts)) best = [s, v]; return best ? best[1] : null; };
  return out;
}
