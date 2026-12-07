// Gameplay zones: gold pop zones, named gaps, bonk targets, the hoop, tag spots, tow gates and respawns.
// Pure: no three.js. Positions are park axes [x = px, y up, z = pz].
import { rotFrame } from './footprints.js';
import { kickerSpan, KICKERS, BONKS, HOOP, TOWS, GAPS, RESPAWNS, TAG_SPOTS, PARK, CHECKPOINTS, ZONES, LINES, LINE_TAGS } from './layout.js';
import { baseAt, groundAt, boxTop, limitsAt } from './terrain.js';
import { RAIL_BY_ID } from './rails.js';
import { RIDE, GRIND, TAGS } from '../config.js';

// Kicker gold zones: the last POP_ZONE_LEN metres before the lip (or POP_ZONE_TIME s at the kicker's design
// speed v, when that is longer), the kicker's width.
export const popZoneLength = (k) => Math.max(RIDE.POP_ZONE_LEN, k.v ? RIDE.POP_ZONE_TIME * k.v : 0);
export const POP_ZONES = KICKERS.map((k) => {
  const { lip } = kickerSpan(k);
  return { id: k.id, px0: k.c[0] + (k.popU ? k.popU[0] : -k.W / 2), px1: k.c[0] + (k.popU ? k.popU[1] : k.W / 2), pz0: lip - popZoneLength(k), pz1: lip, lipY: baseAt(k.c[0], lip) + k.H, fr: k.turned && k.rot ? rotFrame(k) : null };
});

// Rail gold zones are time based (the last GRIND.POP_ZONE_TIME seconds of the rail): the sim decides at runtime.
export const RAIL_POP_ZONE_TIME = GRIND.POP_ZONE_TIME;

export const BONK_TARGETS = BONKS.map((b) => {
  const y0 = b.on ? boxTop(b.on) : groundAt(b.at[0], b.at[1]);
  return { id: b.id, kind: b.kind, x: b.at[0], z: b.at[1], y0, y1: y0 + b.height, r: b.r };
});

// (a map without the Garden's tyre hoop has none: null)
export const HOOP_ZONE = HOOP ? {
  id: HOOP.id, x: HOOP.at[0], z: HOOP.at[1], y: baseAt(HOOP.refPx, HOOP.refPz) + HOOP.heightAbove, innerR: HOOP.innerR, from: HOOP.from,
} : null;

export const GAP_ZONES = GAPS.map((g) => ({ ...g }));

export const TOW_LINES = TOWS.map((t) => {
  const pts = t.pts.map(([px, pz]) => [px, groundAt(px, pz), pz]);
  let length = 0;
  for (let i = 1; i < pts.length; i++) length += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]);
  return { id: t.id, gate: pts[0], release: pts[pts.length - 1], pts, length, speed: t.speed, releaseSpeed: t.release, aim: t.aim || null };
});

export const RESPAWN_POINTS = RESPAWNS.map(([px, pz, h]) => ({ x: px, z: pz, y: groundAt(px, pz), heading: h || 0 })); // (a point may carry its heading: the Glacier's)
const spawnOf = (s) => ({ x: s.px, z: s.pz, y: groundAt(s.px, s.pz), heading: s.heading });
/** The summit pad, where a run starts. */
export const SPAWN = spawnOf(PARK.SPAWN);
/** Today's start pad, now the Scrap Garden deck. */
export const GARDEN_SPAWN = spawnOf(PARK.GARDEN_SPAWN);
export const CHECKPOINT_POINTS = CHECKPOINTS.map((c) => ({ id: c.id, name: c.name, x: c.at[0], z: c.at[1], y: groundAt(c.at[0], c.at[1]), heading: 0 }));

/** The name of the zone a point is in (section 5), or null. */
export function zoneNameAt(px, pz) {
  for (const zn of ZONES) if (px >= zn.px[0] && px <= zn.px[1] && pz >= zn.pz[0] && pz < zn.pz[1] && (!zn.test || zn.test(px, pz))) return zn.name; // (`test`: a polygon rule, Frozen Wood)
  return null;
}

// Tag spots: the panel and the point that triggers it. Riding within TAG_RADIUS of the panel sprays it; a panel
// beyond the rider's reach (outside limitsAt) triggers from the nearest point the rider can reach.
export const TAG_RADIUS = 2.5;
export const TAG_ZONES = TAG_SPOTS.map(([px, pz, facing, h], i) => {
  const [l, r] = limitsAt(pz);
  return { id: `TAG${i + 1}`, x: px, z: pz, facing, height: h || null, y: groundAt(px, pz), tx: Math.max(l + 0.5, Math.min(r - 0.5, px)), tz: pz };
});
// Fun pass 1f: the lines' tags (layout LINE_TAGS), a list of their own: a panel beside the trigger, facing it, at
// the trigger's height. They spray only to a trick (tagHitAt), never by riding past (tagZoneAt is the Garden's).
const FACE = (side) => (side > 0 ? 'west' : 'east');
const LANE_COUNT = {};
export const LINE_TAG_ZONES = [];
for (const t of LINE_TAGS) {
  const n = (LANE_COUNT[t.lane] = (LANE_COUNT[t.lane] || 0) + 1);
  const [x, z] = t.at;
  LINE_TAG_ZONES.push({ id: `${t.lane[0].toUpperCase()}T${n}`, x: x + t.side * TAGS.PANEL_OFF, z, facing: FACE(t.side), height: t.h, y: groundAt(x, z),
    tx: x, tz: z, ty: baseAt(x, z) + t.h, lane: t.lane, on: t.on, trick: true, scale: TAGS.PANEL_SCALE });
}
/** How many tags each lane has: { yard: 5, main: 5, courts: 5 }. */
export const LANE_TAG_COUNT = LANE_COUNT;
/** The tag zone a rider at (px, pz) is inside, among those not yet sprayed (the Garden's ride-past tags). */
export function tagZoneAt(px, pz, done = new Set()) {
  for (const t of TAG_ZONES) if (!done.has(t.id) && Math.hypot(px - t.tx, pz - t.tz) <= TAG_RADIUS) return t;
  return null;
}
/** A line tag the rider { x, y, z } hits now, doing a trick (`tricking`), among those not yet sprayed. */
export function tagHitAt(r, tricking, done = new Set()) {
  if (!tricking) return null;
  for (const t of LINE_TAG_ZONES) {
    if (done.has(t.id)) continue;
    if (Math.abs(r.x - t.tx) <= TAGS.BOX_X && Math.abs(r.z - t.tz) <= TAGS.BOX_Z && Math.abs(r.y - t.ty) <= TAGS.BOX_Y) return t;
  }
  return null;
}
/** Is the rider doing a trick a line tag counts: a flick trick or grab in the air, or riding a rail. */
export function tricking(r) {
  if (r.mode === 'GRIND') return !!(r.grind && r.grind.kind === 'rail');
  if (r.mode !== 'AIR' || !r.tricks) return false;
  const st = r.tricks.state;
  return st.list.some((t) => t.kind !== 'shifty') || st.grabBlend > 0.5;
}

// Fun pass 1e: the three lanes from the summit. A point is in the lane whose line (LINES yard, main, courts) is
// nearest at its pz; where they run together (the summit, the Garden, the Last Send) it is the main lane.
export const LANES = ['yard', 'main', 'courts'];
const LANE_PTS = LANES.map((k) => LINES[k]);
function lineXAt(pts, pz) {
  if (pz <= pts[0][1]) return pts[0][0];
  for (let i = 1; i < pts.length; i++) {
    if (pts[i][1] >= pz) { const a = pts[i - 1], b = pts[i], t = (pz - a[1]) / ((b[1] - a[1]) || 1); return a[0] + (b[0] - a[0]) * t; }
  }
  return pts[pts.length - 1][0];
}
/** 'yard', 'main' or 'courts' for a point. */
export function laneAt(px, pz) {
  if (!LANE_PTS[0] || !LANE_PTS[2]) return 'main'; // a map without the yard and courts lanes (the Glacier) has one lane
  const xs = LANE_PTS.map((p) => lineXAt(p, pz));
  // lines within 8 m of the main one are the main lane there
  let best = 1, bd = Math.abs(px - xs[1]);
  for (const i of [0, 2]) { if (Math.abs(xs[i] - xs[1]) < 8) continue; const d = Math.abs(px - xs[i]); if (d < bd) { bd = d; best = i; } }
  return LANES[best];
}

export { RAIL_BY_ID };

// ---- Zone identity (junkyard-proto/v2-zones/FABLE-ZONE-THEMES-PLAN.md, section 5.3) ----
import { ZONE_IDENTITY } from './layout.js';
const ZONE_CARDS = ZONES.map((zn) => ({ ...zn, ...ZONE_IDENTITY[zn.name], name: zn.name }));
/** The zone a point is in, with its identity card (layout/identity.js), or null. */
export function zoneAt(px, pz) {
  for (const zn of ZONE_CARDS) if (px >= zn.px[0] && px <= zn.px[1] && pz >= zn.pz[0] && pz < zn.pz[1] && (!zn.test || zn.test(px, pz))) return zn;
  return null;
}
/** How far (m) before a boundary the next zone starts to blend in. */
export const ZONE_BLEND = 40;
/**
 * The zone a point is in (a), the nearest other zone within ZONE_BLEND m (b, or a when there is none) and b's weight
 * w: 0 at ZONE_BLEND m or more from the boundary, 0.5 on it, so lerp(a, b, w) is continuous across a boundary.
 */
export function zoneBlend(px, pz) {
  const a = zoneAt(px, pz);
  if (!a) return { a: null, b: null, w: 0 };
  let b = a, bd = ZONE_BLEND;
  for (const zn of ZONE_CARDS) {
    if (zn === a) continue;
    const dx = Math.max(zn.px[0] - px, 0, px - zn.px[1]), dz = Math.max(zn.pz[0] - pz, 0, pz - zn.pz[1]);
    const d = Math.hypot(dx, dz);
    if (d < bd) { bd = d; b = zn; }
  }
  return { a, b, w: b === a ? 0 : 0.5 * (1 - bd / ZONE_BLEND) };
}
/** A feature's lip skin: its own `skin` field, else 'park'. The zone's skin (zoneAt().skin) is the default a layout
 * stage applies when it marks a zone's features; it is not inferred here, so an unmarked park draws as before. */
export const skinOf = (f) => (f && f.skin) || 'park';
