// The chase camera: follows the direction of travel, never the board, so spins and flips never turn the view.
// Three poses, riding, air and rail (rails, pipes and the tow), blended over CAMERA.BLEND seconds. On a rail it
// swings 25 degrees toward the open side of the park and looks 8 m ahead along the rail.
// Position follows with a POS_HALF_LIFE half-life and the facing with DIR_HALF_LIFE. It stays MIN_CLEARANCE
// above the snow or box top beneath it, rises (up to RISE_MAX) when a box hides the rider, dips on landing,
// and widens the lens with speed. Over a quarter pipe it holds its position on the centre side and only tilts
// up to follow the rider. Reads the rider state only; park axes are converted to world (z = -pz).
import * as THREE from 'three';
import { CAMERA } from '../config.js';
import { groundAt } from '../park/terrain.js';
import { QUARTERS } from '../park/layout.js';
import { quarterExtent } from '../park/footprints.js';

const Q_ZONES = QUARTERS.map((q) => { const e = quarterExtent(q); return { x0: e.x0 - 0.3, x1: q.lipPx + e.deck, z0: q.pz0 - 0.5, z1: q.pz1 + 0.5 }; });
/** The quarter pipe the rider is over (on its transition or above its deck), or null. */
export const overQuarter = (r) => Q_ZONES.find((q) => r.x >= q.x0 && r.x <= q.x1 && r.z >= q.z0 && r.z <= q.z1) || null;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const follow = (halfLife, dt) => 1 - Math.pow(0.5, dt / halfLife);

/** The vertical lens (deg) that shows CAMERA.PORTRAIT.HFOV_MIN across on a screen of this aspect, capped at VFOV_MAX. */
export function portraitFov(aspect) {
  const h = (CAMERA.PORTRAIT.HFOV_MIN * Math.PI) / 360;
  return Math.min(CAMERA.PORTRAIT.VFOV_MAX, (2 * Math.atan(Math.tan(h) / aspect) * 180) / Math.PI);
}

export function createChaseCamera(camera) {
  const st = {
    yaw: null, // smoothed travel direction (park heading)
    pos: null, // smoothed world position
    look: new THREE.Vector3(),
    blend: 0, // 0 = riding pose, 1 = air pose
    rail: 0, // 0..1 weight of the rail pose
    swing: 0, // smoothed swing angle
    rise: 0,
    dip: 0, dipT: 1,
    fovBase: CAMERA.FOV_LANDSCAPE,
    drop: 0, // fun pass: 0..1, how steeply the rider is dropping (smoothed)
    shake: 0, shakeT: 9, shakeSeed: 0,
    lead: null, // smoothed velocity for the position lead (park axes)
    trick: 0, // 0..1 trick framing
  };
  const want = new THREE.Vector3(), tmp = new THREE.Vector3();

  function travelYaw(r) { return r.mode === 'AIR' ? Math.atan2(r.vx, r.vz) : r.heading; }

  return {
    state: st,
    /** Snap to the rider (on spawn or respawn). */
    reset(r) { st.yaw = null; st.pos = null; st.lead = null; st.trick = 0; st.hold = null; st.lookInit = false; st.blend = r.mode === 'AIR' ? 1 : 0; st.rail = r.mode === 'GRIND' ? 1 : 0; st.rise = 0; this.update(r, 1 / 60); },
    /** A landing: the dip, and a shake that grows with the drop (m). */
    onLand(drop = 0) {
      st.dipT = 0;
      const k = clamp(drop / CAMERA.SHAKE_DROP_FULL, 0, 1);
      st.shake = Math.max(st.shakeT < CAMERA.SHAKE_TIME ? st.shake : 0, CAMERA.SHAKE_LAND + (CAMERA.SHAKE_MAX - CAMERA.SHAKE_LAND) * k * k);
      st.shakeT = 0; st.shakeSeed = Math.random() * 10;
    },
    /** A kick of shake without a landing (a big hit). */
    shake(amount) { st.shake = Math.max(st.shakeT < CAMERA.SHAKE_TIME ? st.shake : 0, amount); st.shakeT = 0; },
    update(r, dt, { portrait = false } = {}) {
      const yawT = travelYaw(r);
      st.yaw = st.yaw === null ? yawT : wrap(st.yaw + wrap(yawT - st.yaw) * follow(CAMERA.DIR_HALF_LIFE, dt));
      const air = r.mode === 'AIR' ? 1 : 0, rail = r.mode === 'GRIND' ? 1 : 0;
      st.blend += clamp(air - st.blend, -dt / CAMERA.BLEND, dt / CAMERA.BLEND);
      st.rail += clamp(rail - st.rail, -dt / CAMERA.BLEND, dt / CAMERA.BLEND);
      const b = st.blend, rb = st.rail * (1 - b);
      const RIDE = portrait ? CAMERA.PORTRAIT.RIDE : CAMERA.RIDE, AIR = portrait ? CAMERA.PORTRAIT.AIR : CAMERA.AIR;
      // trick framing: closer and tighter while a trick turns or a grab is held
      const ts = r.tricks && r.tricks.state;
      const tricking = r.mode === 'AIR' && ts && ((ts.active && !ts.active.done) || ts.grabBlend > 0.5) ? 1 : 0;
      st.trick += clamp(tricking - st.trick, -dt / CAMERA.TRICK_EASE, dt / CAMERA.TRICK_EASE);
      const tk = st.trick * st.trick * (3 - 2 * st.trick);
      const dist = ((RIDE.dist + (AIR.dist - RIDE.dist) * b) * (1 - rb) + CAMERA.RAIL.dist * rb) * (1 + (CAMERA.TRICK_DIST - 1) * tk);
      const height = (RIDE.height + (AIR.height - RIDE.height) * b) * (1 - rb) + CAMERA.RAIL.height * rb;
      // swing toward the open side of the park (the centre line), on rails and the tow
      const open = r.x > 0 ? -1 : 1; // which way the centre lies, as a turn direction (+1 = to the right)
      const swingT = r.mode === 'GRIND' ? CAMERA.RAIL.swing * open * Math.sign(Math.cos(st.yaw) || 1) : 0;
      st.swing += (swingT - st.swing) * follow(0.3, dt);
      const dx = Math.sin(st.yaw), dz = Math.cos(st.yaw);
      const sx = Math.sin(st.yaw - st.swing), sz = Math.cos(st.yaw - st.swing);
      // in the air, "the feet" for framing is the rider itself; the camera height is above that
      const fx = r.x, fz = r.z, fy = r.y;
      // landing dip: down over LAND_DIP_TIME, back over twice that
      st.dipT += dt;
      const dd = CAMERA.LAND_DIP_TIME;
      st.dip = st.dipT < dd ? -CAMERA.LAND_DIP * (st.dipT / dd) : st.dipT < 3 * dd ? -CAMERA.LAND_DIP * (1 - (st.dipT - dd) / (2 * dd)) : 0;
      // desired position in park axes
      // behind the rider, turned about it by the swing (a positive swing puts the camera on the right)
      let cx = fx - sx * dist, cz = fz - sz * dist;
      // fun pass: dropping off a steep face (on the snow or in the air) dips the camera and kicks the lens
      const hsp = r.mode === 'AIR' ? Math.hypot(r.vx || 0, r.vz || 0) : (r.speedNow || 0);
      const down = Math.atan2(-(r.vy || 0), Math.max(1, hsp));
      const dropT = r.mode === 'GRIND' ? 0 : clamp((down - CAMERA.DROP_FROM) / (CAMERA.DROP_FULL - CAMERA.DROP_FROM), 0, 1);
      st.drop += (dropT - st.drop) * follow(CAMERA.DROP_HALF_LIFE, dt);
      let cy = fy + height + st.dip - CAMERA.DROP_DIP * st.drop;
      // a box between camera and rider: rise until the line clears it (up to RISE_MAX)
      let need = 0;
      for (let i = 1; i < 8; i++) {
        const t = i / 8;
        const sx = cx + (fx - cx) * t, sz = cz + (fz - cz) * t;
        const lineY = cy + (fy + 1.2 - cy) * t;
        const g = groundAt(sx, sz);
        if (g + 0.2 > lineY) need = Math.max(need, (g + 0.2 - lineY) / (1 - t));
      }
      st.rise += (clamp(need, 0, CAMERA.RISE_MAX) - st.rise) * follow(0.15, dt);
      cy += st.rise;
      // in the air the line to the hips stays within AIR_ELEV_MAX of level (no looking down on the figure)
      if (b > 0) {
        const hy = fy + CAMERA.HIP_Y, lim = Math.tan(CAMERA.AIR_ELEV_MAX) * Math.hypot(cx - fx, cz - fz);
        cy += (clamp(cy, hy - lim, hy + lim) - cy) * b * (1 - rb);
      }
      // velocity lead: the follow below lags v * POS_HALF_LIFE / ln 2; lead by POS_LEAD of that (vertical too)
      const vx = r.mode === 'AIR' ? r.vx || 0 : Math.sin(r.heading) * (r.speed || 0);
      const vz = r.mode === 'AIR' ? r.vz || 0 : Math.cos(r.heading) * (r.speed || 0);
      const vy = r.vy || 0;
      if (!st.lead) st.lead = { x: vx, y: vy, z: vz };
      else { const k = follow(CAMERA.LEAD_HALF_LIFE, dt); st.lead.x += (vx - st.lead.x) * k; st.lead.y += (vy - st.lead.y) * k; st.lead.z += (vz - st.lead.z) * k; }
      const lead = (CAMERA.POS_HALF_LIFE / Math.LN2) * CAMERA.POS_LEAD;
      cx += st.lead.x * lead; cz += st.lead.z * lead; cy += st.lead.y * lead;
      cy = Math.max(cy, groundAt(cx, cz) + CAMERA.MIN_CLEARANCE);
      want.set(cx, cy, -cz);
      // quarter-pipe hold: keep the spot the camera had when the rider reached the transition (the centre side)
      if (overQuarter(r) && r.mode !== 'GRIND') { if (!st.hold) st.hold = (st.pos || want).clone(); want.copy(st.hold); } else st.hold = null;
      if (!st.pos) st.pos = want.clone();
      else st.pos.lerp(want, follow(CAMERA.POS_HALF_LIFE, dt));
      // never under the snow, even mid-smoothing
      const gUnder = groundAt(st.pos.x, -st.pos.z) + CAMERA.MIN_CLEARANCE;
      if (st.pos.y < gUnder) st.pos.y = gUnder;
      camera.position.copy(st.pos);
      // look at 1.1 m above the feet, 3.5 m ahead; in the air blend 35% toward the predicted landing
      const ahead = CAMERA.LOOK_AHEAD + (CAMERA.RAIL.ahead - CAMERA.LOOK_AHEAD) * rb;
      tmp.set(fx + dx * ahead, fy + CAMERA.LOOK_UP, -(fz + dz * ahead));
      if (r.landing && Number.isFinite(r.landing.time) && b > 0) {
        const L = new THREE.Vector3(r.landing.x, r.landing.y + CAMERA.LOOK_UP, -r.landing.z);
        tmp.lerp(L, CAMERA.AIR.toLanding * b);
      }
      if (!st.lookInit) { st.look.copy(tmp); st.lookInit = true; } else st.look.lerp(tmp, follow(0.08, dt));
      camera.lookAt(st.look);
      // landing shake: a decaying wobble of the position and a little roll
      st.shakeT += dt;
      if (st.shakeT < CAMERA.SHAKE_TIME && st.shake > 0) {
        const f = 1 - st.shakeT / CAMERA.SHAKE_TIME, a = st.shake * f * f, w = 2 * Math.PI * CAMERA.SHAKE_FREQ * st.shakeT + st.shakeSeed;
        camera.position.x += a * Math.sin(w * 1.07);
        camera.position.y += a * Math.sin(w * 0.93 + 1.3);
        camera.rotateZ(CAMERA.SHAKE_ROLL * (a / CAMERA.SHAKE_MAX) * Math.sin(w * 0.71 + 2.1));
      }
      // lens: base by orientation, wider with speed
      // portrait: the lens is at least HFOV_MIN across (a tall screen otherwise shows a narrow strip of the park)
      let base = portrait ? CAMERA.FOV_PORTRAIT : CAMERA.FOV_LANDSCAPE;
      if (portrait && CAMERA.PORTRAIT.HFOV_MIN && camera.aspect > 0) base = Math.max(base, portraitFov(camera.aspect));
      const k = clamp((r.speedNow - CAMERA.FOV_SPEED_FROM) / (CAMERA.FOV_SPEED_TO - CAMERA.FOV_SPEED_FROM), 0, 1);
      st.burst = (st.burst || 0) + ((r.burstT > 0 ? 1 : 0) - (st.burst || 0)) * follow(0.15, dt);
      const P = portrait ? CAMERA.PORTRAIT : CAMERA;
      const fov = base + P.FOV_SPEED_ADD * k + P.DROP_FOV_KICK * st.drop + CAMERA.BURST_FOV * st.burst + CAMERA.TRICK_FOV * tk;
      if (Math.abs(camera.fov - fov) > 0.01) { camera.fov += (fov - camera.fov) * follow(0.3, dt); camera.updateProjectionMatrix(); }
    },
  };
}
