// The launch model (physics audit, FABLE-PHYSICS-AUDIT.md B.2): one law for every take-off from the snow, and the
// snow-wall rule that keeps a rider from riding up a feature's near-vertical side. Pure: no three.js, no DOM.
//
//   designSpeed(k)                  the speed a kicker is built for (its `v`, else its `design`, else by size)
//   shapeLaunch(v, vyGround, k, o)  -> { vy, speed }: the launch's upward speed and its speed across the ground
//   snowWall(ox, oz, nx, nz, y)     -> null, or { x, z, id }: the step slid along a snow wall it would climb
//
// The law. With v the speed across the ground and theta the slope under the board (never steeper than the
// feature's own lip + LAUNCH.LIP_MARGIN; LAUNCH.FLAT_LIP for anything that is not a kicker), up to the knee
// K = LAUNCH.KNEE x the design speed the launch is a ramp's: upward v sin(theta), forward v cos(theta). Above the
// knee the upward part grows only with (v / K)^LAUNCH.P, and the speed is kept: what does not go up goes forward.
// So more speed into a small feature mostly means more distance, not more height.
import { LAUNCH, RIDE } from '../config.js';
import { KICKERS, kickerSpan } from '../park/layout.js';
import { rotFrame, toLocal, toWorldFrame } from '../park/footprints.js';
import { groundAt, shapeInfo, inGarden } from '../park/terrain.js';
import { solidAt } from '../park/solids.js';
import { hyp } from './hyp.js';

const DEG = Math.PI / 180;

/** A kicker's size class: its field size (S, M, L, XL, TABLE, WEDGE) or, for a line kicker, by its height. */
export function sizeOf(k) {
  if (k.size) return k.size;
  if (k.H <= 0.7) return 'WEDGE';
  if (k.H <= 1.25) return 'S';
  if (k.H <= 2.0) return 'M';
  if (k.H <= 3.0) return k.deck ? 'TABLE' : 'L';
  return 'XL';
}

/** The one source of a kicker's design speed (the run-in governor uses `v` for the same number). */
export const designSpeed = (k) => (k ? k.v ?? k.design ?? LAUNCH.DESIGN_V[sizeOf(k)] : LAUNCH.FLAT_V);

/** The built lip: the steepest slope along a kicker's run over its last 2 m, on its centre line, measured once.
 *  (The shape sits on ground that itself rises or falls, so `lip` is not always the launch angle.) */
export const LIP_SLOPE = Object.fromEntries(KICKERS.map((k) => {
  const fr = k.rot ? rotFrame(k) : null, h = (k.rot || 0) * DEG;
  const dx = Math.sin(h) * 0.05, dz = Math.cos(h) * 0.05;
  let most = 0;
  for (let s = -2; s <= 0.001; s += 0.1) {
    const p = fr ? toWorldFrame(fr, k.c[0], k.c[1] + s) : [k.c[0], k.c[1] + s];
    const sl = Math.atan2(groundAt(p[0] + dx, p[1] + dz) - groundAt(p[0] - dx, p[1] - dz), 0.1);
    if (sl > most) most = sl;
  }
  return [k.id, most / DEG];
}));

/** The steepest launch angle a feature gives (radians). */
export const thetaMax = (k) => (k ? Math.max(k.lip || 0, LIP_SLOPE[k.id] || 0) + LAUNCH.LIP_MARGIN : LAUNCH.FLAT_LIP) * DEG;

/**
 * The launch off the snow. v: speed across the ground; vyGround: the ground's upward speed under the board (so
 * tan(slope) = vyGround / v); k: the kicker it leaves (null for anything else); garden: the Scrap Garden keeps its
 * tangent law (upward v tan(slope), the speed kept) and its angles, and takes only the knee.
 * Returns { vy, speed } (speed: across the ground). Pops add their upward speed on top of vy.
 */
export function shapeLaunch(v, vyGround, k, garden = false, nat = null) {
  if (!(vyGround > 0) || !(v > 0)) return { vy: vyGround, speed: v };
  // S4: off a natural hit of the real terrain the lip angle and the design speed are the map's own (PARAMS.play.natural.launch)
  const K = LAUNCH.KNEE * (nat ? nat.v : designSpeed(k));
  const over = v > K ? Math.pow(v / K, LAUNCH.P) : 1;
  if (garden) {
    // today's tangent law up to the knee; above it the upward speed is the knee's, grown by (v / K)^P
    const vy = v > K ? vyGround * (K / v) * over : vyGround;
    return { vy, speed: v };
  }
  const theta = Math.min(Math.atan2(vyGround, v), nat ? nat.lip * DEG : thetaMax(k));
  const u = v > K ? K * Math.sin(theta) * over : v * Math.sin(theta);
  // never under half the speed in, nor under the slowest a rider rolls (a slow rider off a steep face keeps that much)
  return { vy: u, speed: Math.max(0.5 * v, Math.min(v, RIDE.SPEED_MIN), Math.sqrt(Math.max(0, v * v - u * u))) };
}

/**
 * A pop's take-off off a mountain kicker (phone test 3): vy0 the kicker's own launch, up the pop's upward speed. The
 * pop adds at most LAUNCH.POP_GAIN metres of apex by size (a share for a pop out of the gold zone), never more than
 * adding `up` did, and a popped apex never goes over LAUNCH.POP_APEX_MAX (never under the kicker's own launch).
 */
export function popLaunch(vy0, up, k, perfect, g) {
  const cls = k.H >= LAUNCH.GIANT_H ? 'GIANT' : sizeOf(k);
  const gain = LAUNCH.POP_GAIN[cls] * (perfect ? 1 : LAUNCH.PLAIN_POP_GAIN);
  const base = Math.max(0, vy0);
  const vy = Math.min(vy0 + up, Math.sqrt(base * base + 2 * g * gain));
  return Math.max(vy0, Math.min(vy, Math.sqrt(2 * g * LAUNCH.POP_APEX_MAX[cls])));
}

/** The upward speed a PERFECT POP adds off a mountain kicker of this size (a small feature pops smaller). */
export const perfectPopUp = (k) => LAUNCH.PERFECT_POP_UP[sizeOf(k)] ?? LAUNCH.PERFECT_POP_UP.XL;

// ---- The snow-wall rule ----
// Every kicker (clusters have their own seam rule in rider.js), in its own unturned frame, from its foot to the end
// of its shape, as wide as its sides fall (SHAPES.KICKER_SIDE_FALL 0.6 m, the Garden's 1.5 m).
const WALL_BOXES = KICKERS.filter((k) => !k.cluster).map((k) => {
  const s = kickerSpan(k);
  return { k, cx: k.c[0], half: k.W / 2 + 1.6, z0: s.z0 - 0.5, z1: s.z1 + 0.5, fr: k.rot ? rotFrame(k) : null, h: (k.rot || 0) * DEG };
});
const _l = [0, 0];
function wallBoxAt(x, z) {
  for (const b of WALL_BOXES) {
    let u = x, v = z;
    if (b.fr) { toLocal(b.fr, x, z, _l); u = _l[0]; v = _l[1]; }
    if (Math.abs(u - b.cx) <= b.half && v >= b.z0 && v <= b.z1) return b;
  }
  return null;
}

/** Would a step from (ox, oz) to (nx, nz) with the feet at y climb a snow wall: steeper than LAUNCH.WALL_SLOPE along
 *  the travel and standing LAUNCH.WALL_HEIGHT or more LAUNCH.WALL_LOOK ahead? (Pipe and quarter walls are ridden.) */
export function isSnowWall(ox, oz, nx, nz, y) {
  const run = hyp(nx - ox, nz - oz);
  if (run < 1e-6) return false;
  const rise = groundAt(nx, nz) - y;
  if (rise <= run * Math.tan(LAUNCH.WALL_SLOPE * DEG)) return false;
  const ux = (nx - ox) / run, uz = (nz - oz) / run;
  if (groundAt(ox + ux * LAUNCH.WALL_LOOK, oz + uz * LAUNCH.WALL_LOOK) - y <= LAUNCH.WALL_HEIGHT) return false;
  if (shapeInfo(nx, nz).kind === 'quarter') return false;
  return true;
}

/**
 * The snow-wall rule (outside the Scrap Garden, off boxes): a step that would climb a snow wall is slid along it.
 * Beside a kicker the wall is its side, so the step keeps only its part along the kicker's run; anywhere else the
 * step keeps only its x part, or only its z part, whichever is not a wall. Returns null when the step is not into a
 * wall, else { x, z, id } (the end of the slid step, x = ox and z = oz when no slide is free; id: the kicker or null).
 */
export function snowWall(ox, oz, nx, nz, y) {
  if (inGarden(nx, nz) || solidAt(nx, nz) || solidAt(ox, oz)) return null;
  if (!isSnowWall(ox, oz, nx, nz, y)) return null;
  const b = wallBoxAt(nx, nz) || wallBoxAt(ox, oz);
  const tries = [];
  if (b) {
    const dx = Math.sin(b.h), dz = Math.cos(b.h), al = (nx - ox) * dx + (nz - oz) * dz;
    tries.push([ox + dx * al, oz + dz * al]);
  }
  tries.push([nx, oz], [ox, nz]);
  for (const [x, z] of tries) {
    if (hyp(x - ox, z - oz) < 1e-6) continue;
    if (!isSnowWall(ox, oz, x, z, y)) return { x, z, id: b ? b.k.id : null };
  }
  return { x: ox, z: oz, id: b ? b.k.id : null };
}
