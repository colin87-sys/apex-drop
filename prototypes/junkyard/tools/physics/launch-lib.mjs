// Junkyard Jam physics audit: shared helpers for the headless launch measurements. Pure sim, no rendering.
// Usage: JJ_ROOT=<path to prototypes/junkyard> node tools/launch-audit.mjs   (default: the shared tree)
import { pathToFileURL } from 'node:url';
import path from 'node:path';

export const ROOT = process.env.JJ_ROOT || path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const imp = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
export const R = await imp('src/sim/rider.js');
export const L = await imp('src/park/layout.js');
export const T = await imp('src/park/terrain.js');
export const C = await imp('src/config.js');
export const AP = await imp('src/sim/autopilot.js');
export const FP = await imp('src/park/footprints.js');
export const SOL = await imp('src/park/solids.js');
export const DT = 1 / 120, G = C.AIR.GRAVITY, DEG = Math.PI / 180;
export const KICKER_BY_ID = Object.fromEntries(L.KICKERS.map((k) => [k.id, k]));

/** Size class of a kicker: its field size (S, M, L, XL, TABLE, WEDGE) or, for a line kicker, by its height. */
export function sizeOf(k) {
  if (k.size) return k.size;
  if (k.H <= 0.7) return 'WEDGE';
  if (k.H <= 1.25) return 'S';
  if (k.H <= 2.0) return 'M';
  if (k.H <= 3.0) return k.deck ? 'TABLE' : 'L';
  return 'XL';
}
/** A design speed for a class with none of its own (the middle of the arrival speeds the layout names). */
export const DESIGN_V = { WEDGE: 14, S: 12, M: 14, TABLE: 15, L: 17, XL: 20 };
export const designV = (k) => k.v || DESIGN_V[sizeOf(k)];

/**
 * Ride from `spawn` ({x, z, heading}) at ground speed v (pinned every step while on the ground when `pin`) with no
 * input, and measure the first take-off that `want(e)` accepts. Returns null if none within T seconds, else the
 * launch and the flight: { from, kind, x, z, vGround (before the take-off), vyGround, vh, vy, v, angle (deg),
 * apexUp (above the take-off point), apexGround (greatest height above the ground beneath), apexLand (above the
 * landing point), air, dist, drop, surface, landSpeed, preAirs (take-offs skipped before it) }.
 */
export function measure(spawn, v, { pin = true, want = () => true, T: maxT = 6, input = null, rider = null } = {}) {
  const r = rider || R.createRider({ spawn });
  if (!rider) { r.speed = v; r.vy = -Math.tan(T.slopeAlong(r.x, r.z, r.heading, 0.25)) * v; if (!Number.isFinite(r.vy) || Math.abs(r.vy) > 3 * v) r.vy = 0; }
  let seen = r.events.length, preAirs = 0, m = null, t = 0, pv = r.speed, pvy = r.vy, apexY = -Infinity, apexG = 0;
  while (t < maxT + 8) {
    if (!m && t > maxT) return null;
    if (pin && !m && r.mode === 'RIDE') r.speed = v;
    pv = r.speed; pvy = r.vy;
    const wasRide = r.mode === 'RIDE';
    r.step(DT, (input && input(r)) || {});
    t += DT;
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (e.type === 'respawn') return m ? { ...m, respawn: true } : null;
      if (!m && e.type === 'takeoff') {
        if (!want(e, r)) { if (e.air > 0.3) preAirs++; continue; }
        m = { from: e.from, tkind: e.kind, x: e.x, z: e.z, y0: r.takeoffY, vGround: wasRide ? pv : null, vyGround: wasRide ? pvy : null,
          vh: e.speed, vy: e.vy, v: Math.hypot(e.speed, e.vy), angle: Math.atan2(e.vy, e.speed) / DEG, predicted: e.air, preAirs };
        apexY = r.y; apexG = 0;
      } else if (m && (e.type === 'land' || e.type === 'grind')) {
        if (e.type === 'grind' && m.done) continue;
        m.done = true;
        m.air = e.airTime ?? r.airTime; m.surface = e.type === 'land' ? e.surface : e.rail;
        m.dist = Math.hypot(r.x - m.x, r.z - m.z); m.landY = r.y; m.drop = m.y0 - r.y; m.landSpeed = r.speed; m.grade = e.grade;
        m.apexUp = apexY - m.y0; m.apexGround = apexG; m.apexLand = apexY - r.y; m.lx = r.x; m.lz = r.z;
        return m;
      }
    }
    if (m && r.mode === 'AIR') { apexY = Math.max(apexY, r.y); apexG = Math.max(apexG, r.y - T.groundAt(r.x, r.z)); }
  }
  return m ? { ...m, unfinished: true } : null;
}

export const f1 = (x) => (x == null || !Number.isFinite(x) ? '-' : x.toFixed(1));
export const f2 = (x) => (x == null || !Number.isFinite(x) ? '-' : x.toFixed(2));
export function table(head, rows) {
  return [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');
}
