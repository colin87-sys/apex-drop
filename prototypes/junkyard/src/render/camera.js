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
  };
  const want = new THREE.Vector3(), tmp = new THREE.Vector3();

  function travelYaw(r) { return r.mode === 'AIR' ? Math.atan2(r.vx, r.vz) : r.heading; }

  return {
    state: st,
    /** Snap to the rider (on spawn or respawn). */
    reset(r) { st.yaw = null; st.pos = null; st.hold = null; st.lookInit = false; st.blend = r.mode === 'AIR' ? 1 : 0; st.rail = r.mode === 'GRIND' ? 1 : 0; st.rise = 0; this.update(r, 1 / 60); },
    onLand() { st.dipT = 0; },
    update(r, dt, { portrait = false } = {}) {
      const yawT = travelYaw(r);
      st.yaw = st.yaw === null ? yawT : wrap(st.yaw + wrap(yawT - st.yaw) * follow(CAMERA.DIR_HALF_LIFE, dt));
      const air = r.mode === 'AIR' ? 1 : 0, rail = r.mode === 'GRIND' ? 1 : 0;
      st.blend += clamp(air - st.blend, -dt / CAMERA.BLEND, dt / CAMERA.BLEND);
      st.rail += clamp(rail - st.rail, -dt / CAMERA.BLEND, dt / CAMERA.BLEND);
      const b = st.blend, rb = st.rail * (1 - b);
      const dist = (CAMERA.RIDE.dist + (CAMERA.AIR.dist - CAMERA.RIDE.dist) * b) * (1 - rb) + CAMERA.RAIL.dist * rb;
      const height = (CAMERA.RIDE.height + (CAMERA.AIR.height - CAMERA.RIDE.height) * b) * (1 - rb) + CAMERA.RAIL.height * rb;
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
      let cy = fy + height + st.dip;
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
      // lens: base by orientation, wider with speed
      const base = portrait ? CAMERA.FOV_PORTRAIT : CAMERA.FOV_LANDSCAPE;
      const k = clamp((r.speedNow - CAMERA.FOV_SPEED_FROM) / (CAMERA.FOV_SPEED_TO - CAMERA.FOV_SPEED_FROM), 0, 1);
      const fov = base + CAMERA.FOV_SPEED_ADD * k;
      if (Math.abs(camera.fov - fov) > 0.01) { camera.fov += (fov - camera.fov) * follow(0.3, dt); camera.updateProjectionMatrix(); }
    },
  };
}
