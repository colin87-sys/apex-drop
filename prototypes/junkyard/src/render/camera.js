// The chase camera: follows the direction of travel, never the board, so spins and flips never turn the view.
// Three poses, riding, air and rail (rails, pipes and the tow), blended over CAMERA.BLEND seconds. On a rail it
// swings 25 degrees toward the open side of the park and looks 8 m ahead along the rail. On the way to a rail (feel
// pass R2, CAMERA.RAIL_APPROACH) it swings a little, rises and aims toward the rail so the rail is not behind the rider.
// Position follows with a POS_HALF_LIFE half-life and the facing with DIR_HALF_LIFE. It stays MIN_CLEARANCE
// above the snow or box top beneath it, rises (up to RISE_MAX) when a box hides the rider, dips on landing,
// and widens the lens with speed. Over a quarter pipe it holds its position on the centre side and only tilts
// up to follow the rider. Reads the rider state only; park axes are converted to world (z = -pz).
//
// Flow camera (feel plan F1 and F2, junkyard-proto/v2-feel/FABLE-FEEL-AND-CAMERA-PLAN.md 3.1, 3.2; CAMERA.FLOW,
// on unless the feel profile is 'arcade'): the view pitch follows the travel (down the slope, up the ramp, a sky
// reveal at the lip and down toward the landing in the air), the distance grows with speed, the camera closes in
// through a long air and lets go after the landing, and a landing drops the rider in the frame through a soft
// spring ("sink") instead of a shake. The aim is smoothed as an offset from the rider, so a fast fall does not drag
// the rider down the screen.
import * as THREE from 'three';
import { CAMERA, HITFX } from '../config.js';
import { groundAt } from '../park/terrain.js';
import { QUARTERS, PARAMS } from '../park/layout.js';
// (PARAMS.camera, Shredders movement port B4: a map that replicates Shredders' (Three Lines) sets its chase camera to the developer ghost's own camera, one
// camera for both screen shapes as in Shredders; ?cam=old keeps the game's)
const SHRED_CAM = PARAMS?.camera && !(typeof location !== 'undefined' && /[?&]cam=old\b/.test(location.search || '')) ? PARAMS.camera : null;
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

const smooth = (x) => { const t = x < 0 ? 0 : x > 1 ? 1 : x; return t * t * (3 - 2 * t); };
export function createChaseCamera(camera, { high = true } = {}) {
  const st = {
    yaw: null, // smoothed travel direction (park heading)
    pos: null, // smoothed world position
    look: new THREE.Vector3(),
    blend: 0, // 0 = riding pose, 1 = air pose
    rail: 0, // 0..1 weight of the rail pose
    swing: 0, // smoothed swing angle
    approach: 0, apHold: 0, apX: 0, apY: 0, apZ: 0, // feel pass R2: 0..1 weight of the rail approach, its hold (s) and the rail point it frames (park axes)
    rise: 0,
    dip: 0, dipT: 1,
    fovBase: CAMERA.FOV_LANDSCAPE,
    drop: 0, // fun pass: 0..1, how steeply the rider is dropping (smoothed)
    shake: 0, shakeT: 9, shakeSeed: 0,
    kickX: 0, kickZ: 0, kickT: 9, // collisions stage C7: the knockback's camera push
    lead: null, // smoothed velocity for the position lead (park axes)
    trick: 0, // 0..1 trick framing
    pitch: null, // flow: smoothed view pitch (rad)
    dsp: null, // flow: smoothed 0..1 speed for the distance
    close: 1, // flow: air close-in factor on the distance
    sink: 0, sinkV: 0, // flow: landing sink spring (m, m/s)
    coil: 0, popT: 9, // animation plan A1: the duck's charge (smoothed), and the time since a pop's take-off
    high: high && CAMERA.HIGH && CAMERA.HIGH.ON ? 1 : 0, hp: null, // the high chase camera option (CAMERA.HIGH): its 0..1 weight, and its smoothed view pitch
  };
  const want = new THREE.Vector3(), tmp = new THREE.Vector3(), _ap = new THREE.Vector3();

  /** Turns the aim point `at` (world) about the camera's vertical axis so the rider's hips (park x, y, z) sit at most
   *  `share` of the half screen width off centre. */
  function frameRider(at, hx, hy, hz, share) {
    const px = camera.position.x, pz = camera.position.z;
    const ax = at.x - px, az = at.z - pz, rx = hx - px, rz = -hz - pz;
    const la = Math.hypot(ax, az), lr = Math.hypot(rx, rz);
    if (la < 1e-3 || lr < 0.5) return;
    const halfH = Math.atan(Math.tan((camera.fov * Math.PI) / 360) * (camera.aspect || 1));
    const lim = Math.atan(share * Math.tan(halfH));
    const d = wrap(Math.atan2(ax, az) - Math.atan2(rx, rz));
    if (Math.abs(d) <= lim) return;
    const a = Math.atan2(rx, rz) + Math.sign(d) * lim;
    at.x = px + Math.sin(a) * la; at.z = pz + Math.cos(a) * la;
  }

  /** The high chase camera (CAMERA.HIGH): turns the aim point `at` (world) up or down about the camera so the level
   *  line (the horizon) sits HIGH.HORIZON of the half screen height above centre, unless that would put the rider's
   *  hips (park x, y, z) more than HIGH.RIDER_LOW of the half height below centre; then it looks down just enough.
   *  The pitch is eased with HIGH.PITCH_HL and blended in by `w`. The yaw is kept. */
  function highPitch(at, hx, hy, hz, w, dt, H) {
    const p = camera.position;
    const vx = at.x - p.x, vy = at.y - p.y, vz = at.z - p.z, hl = Math.hypot(vx, vz);
    if (hl < 1e-3) return;
    const th0 = Math.atan2(vy, hl), tv = Math.tan((camera.fov * Math.PI) / 360);
    const phi = Math.atan2(hy - p.y, Math.max(0.5, Math.hypot(hx - p.x, -hz - p.z)));
    const thT = Math.min(-Math.atan(H.HORIZON * tv), phi + Math.atan(H.RIDER_LOW * tv));
    st.hp = st.hp === null ? thT : st.hp + (thT - st.hp) * follow(H.PITCH_HL, dt);
    const th = th0 + (st.hp - th0) * w, L = Math.hypot(hl, vy);
    at.set(p.x + (vx / hl) * Math.cos(th) * L, p.y + Math.sin(th) * L, p.z + (vz / hl) * Math.cos(th) * L);
  }

  function travelYaw(r) { return r.mode === 'AIR' ? Math.atan2(r.vx, r.vz) : r.heading; }

  return {
    state: st,
    /** The held air camera's weight now (0..1): the rider's warm rim follows it (riderView RIM_AIR). */
    get held() { return st.held || 0; },
    /** Snap to the rider (on spawn or respawn). */
    reset(r) { st.yaw = null; st.offV = null; st.pos = null; st.off = null; st.lead = null; st.pitch = null; st.dsp = null; st.close = 1; st.sink = 0; st.sinkV = 0; st.sinkT = 0; st.trick = 0; st.hold = null; st.lookInit = false; st.blend = r.mode === 'AIR' ? 1 : 0; st.rail = r.mode === 'GRIND' ? 1 : 0; st.rise = 0; st.approach = 0; st.apHold = 0; st.hp = null; st.high = high && CAMERA.HIGH && CAMERA.HIGH.ON ? 1 : 0; st.hy = null; st.held = 0; this.update(r, 1 / 60); },
    /** A landing: the dip, and a shake that grows with the drop (m). */
    onLand(drop = 0, { portrait = st.portrait } = {}) {
      const F = CAMERA.FLOW;
      if (F && F.ON) {
        // flow: a kick down to the sink spring, bigger with the drop; the dip is not used
        const sink = portrait ? F.PORTRAIT.SINK : F.SINK, w = 2 * Math.PI * F.SINK_HZ;
        // the kick is pushed in over SINK_PUSH s rather than at once, so the view's turn rate does not step
        st.sinkA = -sink * w * F.SINK_KICK * (F.SINK_MIN + (1 - F.SINK_MIN) * clamp(drop / F.SINK_DROP_FULL, 0, 1)) / F.SINK_PUSH;
        st.sinkT = F.SINK_PUSH;
        st.dipT = 9;
        if (!(F.LAND_SHAKE > 0)) return;
      } else st.dipT = 0;
      const k = clamp(drop / CAMERA.SHAKE_DROP_FULL, 0, 1);
      st.shake = Math.max(st.shakeT < CAMERA.SHAKE_TIME ? st.shake : 0, CAMERA.SHAKE_LAND + (CAMERA.SHAKE_MAX - CAMERA.SHAKE_LAND) * k * k);
      st.shakeT = 0; st.shakeSeed = Math.random() * 10;
    },
    /** A kick of shake without a landing (a big hit). */
    shake(amount) {
      const F = CAMERA.FLOW;
      const s = F && F.ON ? amount * F.HIT_SHAKE_SCALE : amount;
      if (!(s > 0)) return;
      st.shake = Math.max(st.shakeT < CAMERA.SHAKE_TIME ? st.shake : 0, s); st.shakeT = 0;
    },
    /** Collisions stage C7: a knockback pushes the camera HITFX.KICK m along (nx, nz) (park axes: away from the object),
     *  decaying over HITFX.KICK_T s. */
    kick(nx, nz) { const h = Math.hypot(nx, nz); if (!(h > 0)) return; st.kickX = nx / h; st.kickZ = nz / h; st.kickT = 0; },
    /** Animation plan A1: a pop left the snow; the lens opens CAMERA.POP_FOV and settles. */
    onPop() { st.popT = 0; },
    update(r, dt, { portrait = false, coil = 0 } = {}) {
      st.portrait = portrait;
      const F0 = CAMERA.FLOW, flow = !!(F0 && F0.ON);
      const F = flow ? { ...F0, ...(portrait ? F0.PORTRAIT : null), ...(SHRED_CAM ? SHRED_CAM.flow : null) } : null;
      const yawT = travelYaw(r);
      // the high chase camera option eases in and out over HIGH.EASE s when it is switched (flow camera only)
      const HI = high && CAMERA.HIGH && (portrait ? CAMERA.HIGH : { ...CAMERA.HIGH, ...CAMERA.HIGH.LANDSCAPE });
      st.high += clamp((flow && HI && HI.ON ? 1 : 0) - st.high, -dt / ((HI && HI.EASE) || 0.5), dt / ((HI && HI.EASE) || 0.5));
      const hw0 = flow && HI ? smooth(st.high) : 0;
      let yawHL = flow && r.mode !== 'AIR' ? F.YAW_HL : CAMERA.DIR_HALF_LIFE;
      // carve framing: past YAW_LAG_SOFT of YAW_LAG_MAX the yaw catches up faster, and it never trails more than the max
      const LAG = flow && r.mode !== 'GRIND' ? F.YAW_LAG_MAX || 0 : 0;
      if (LAG && st.yaw !== null) {
        const u = clamp((Math.abs(wrap(yawT - st.yaw)) / LAG - F.YAW_LAG_SOFT) / (1 - F.YAW_LAG_SOFT), 0, 1);
        yawHL *= 1 - (1 - F.YAW_CATCH) * u * u * (3 - 2 * u);
      }
      st.yaw = st.yaw === null ? yawT : wrap(st.yaw + wrap(yawT - st.yaw) * follow(yawHL, dt));
      if (LAG) st.yaw = wrap(yawT - clamp(wrap(yawT - st.yaw), -2 * LAG, 2 * LAG)); // (a hard stop well past the soft catch-up)
      let yawV = st.yaw;
      // the view's whole yaw off the travel (the lag, and a ride profile's look-into-turn) stays within YAW_OFF_MAX
      if (flow && F.YAW_OFF_MAX && r.mode !== 'GRIND') {
        // a soft limit (tanh): no step in the view's turn rate as the limit is reached
        const off = F.YAW_OFF_MAX * Math.tanh(wrap(yawV - yawT) / F.YAW_OFF_MAX);
        st.offV = off;
        yawV = wrap(yawT + off);
      } else st.offV = null;
      const air = r.mode === 'AIR' ? 1 : 0, rail = r.mode === 'GRIND' ? 1 : 0;
      st.blend += clamp(air - st.blend, -dt / CAMERA.BLEND, dt / CAMERA.BLEND);
      st.rail += clamp(rail - st.rail, -dt / CAMERA.BLEND, dt / CAMERA.BLEND);
      const b = st.blend, rb = st.rail * (1 - b);
      const RIDE = SHRED_CAM ? SHRED_CAM.ride : portrait ? CAMERA.PORTRAIT.RIDE : CAMERA.RIDE, AIR = SHRED_CAM ? SHRED_CAM.air : portrait ? CAMERA.PORTRAIT.AIR : CAMERA.AIR;
      // trick framing: closer and tighter while a trick turns or a grab is held
      const ts = r.tricks && r.tricks.state;
      const tricking = r.mode === 'AIR' && ts && ((ts.active && !ts.active.done) || ts.grabBlend > 0.5) ? 1 : 0;
      st.trick += clamp(tricking - st.trick, -dt / CAMERA.TRICK_EASE, dt / CAMERA.TRICK_EASE);
      const tk = st.trick * st.trick * (3 - 2 * st.trick);
      let dist = ((RIDE.dist + ((flow ? RIDE.dist : AIR.dist) - RIDE.dist) * b) * (1 - rb) + CAMERA.RAIL.dist * rb) * (1 + (CAMERA.TRICK_DIST - 1) * tk);
      if (flow) {
        // distance follows the speed (smoothed), off on rails; through a long air the camera closes in, and after
        // the landing it lets the rider run away from it
        const spd = r.mode === 'AIR' ? Math.hypot(r.vx || 0, r.vz || 0) : (r.speedNow || 0);
        const sk = clamp((spd - F.DIST_SPEED_FROM) / (F.DIST_SPEED_TO - F.DIST_SPEED_FROM), 0, 1);
        st.dsp = st.dsp === null ? sk : st.dsp + (sk - st.dsp) * follow(F.DIST_HL, dt);
        let closeT = 1;
        if (r.mode === 'AIR' && r.landing && Number.isFinite(r.landing.time)) {
          const left = Math.max(0, r.landing.time - (r.time - (r.landingAt ?? r.time))), tot = (r.airTime || 0) + left;
          const pr = tot > 0 ? clamp((r.airTime || 0) / tot, 0, 1) : 0, wA = clamp((tot - F.CLOSE_FROM_AIR) / F.CLOSE_RAMP_AIR, 0, 1);
          closeT = 1 - (1 - F.AIR_CLOSE) * wA * pr * pr;
        }
        st.close += (closeT - st.close) * follow(r.mode === 'AIR' ? F.CLOSE_HL : F.CLOSE_RELEASE_HL, dt);
        dist *= (1 + (F.DIST_SLOW + (F.DIST_FAST - F.DIST_SLOW) * st.dsp - 1) * (1 - rb)) * st.close;
      }
      const height = (RIDE.height + (AIR.height - RIDE.height) * b) * (1 - rb) + CAMERA.RAIL.height * rb;
      // feel pass R2: a rail ahead (the view's railAhead) eases the approach weight up; the rail pose takes over at the lock
      const RA = CAMERA.RAIL_APPROACH, ra = r.railAhead;
      if (RA && ra && r.mode !== 'GRIND' && ra.eta <= RA.TIME) { st.apHold = RA.HOLD; st.apX = ra.mx; st.apY = ra.my; st.apZ = ra.mz; } else st.apHold -= dt;
      const apT = RA && r.mode !== 'GRIND' && st.apHold > 0 ? 1 : 0;
      st.approach += (apT - st.approach) * (RA ? follow(RA.HL, dt) : 1);
      // the approach fades as the rail's point turns off the travel (a carve away from the rail lets the view go)
      let apAlign = 1;
      if (RA && RA.ALIGN_OFF && st.approach > 0) {
        const bear = Math.abs(wrap(Math.atan2(st.apX - r.x, st.apZ - r.z) - yawT));
        apAlign = 1 - smooth((bear - RA.ALIGN_FULL) / (RA.ALIGN_OFF - RA.ALIGN_FULL));
      }
      st.apAlign = (st.apAlign ?? apAlign) + (apAlign - (st.apAlign ?? apAlign)) * follow(0.08, dt);
      const ap = RA ? smooth(st.approach) * st.apAlign * (1 - rb) : 0;
      // swing toward the open side of the park (the centre line), on rails and the tow, and on a rail approach
      const open = r.x > 0 ? -1 : 1; // which way the centre lies, as a turn direction (+1 = to the right)
      const side = open * Math.sign(Math.cos(st.yaw) || 1);
      const swingT = r.mode === 'GRIND' ? CAMERA.RAIL.swing * side : ap > 0 ? RA.SWING * side * ap : 0;
      st.swing += (swingT - st.swing) * follow(0.3, dt);
      const dx = Math.sin(yawV), dz = Math.cos(yawV);
      const sx = Math.sin(yawV - st.swing), sz = Math.cos(yawV - st.swing);
      // in the air, "the feet" for framing is the rider itself; the camera height is above that
      const fx = r.x, fz = r.z, fy = r.y;
      // landing dip: down over LAND_DIP_TIME, back over twice that
      st.dipT += dt;
      const dd = CAMERA.LAND_DIP_TIME;
      st.dip = st.dipT < dd ? -CAMERA.LAND_DIP * (st.dipT / dd) : st.dipT < 3 * dd ? -CAMERA.LAND_DIP * (1 - (st.dipT - dd) / (2 * dd)) : 0;
      // desired position in park axes
      // behind the rider, turned about it by the swing (a positive swing puts the camera on the right)
      // fun pass: dropping off a steep face (on the snow or in the air) dips the camera and kicks the lens
      const hsp = r.mode === 'AIR' ? Math.hypot(r.vx || 0, r.vz || 0) : (r.speedNow || 0);
      const down = Math.atan2(-(r.vy || 0), Math.max(1, hsp));
      const dropT = r.mode === 'GRIND' ? 0 : clamp((down - CAMERA.DROP_FROM) / (CAMERA.DROP_FULL - CAMERA.DROP_FROM), 0, 1);
      st.drop += (dropT - st.drop) * follow(CAMERA.DROP_HALF_LIFE, dt);
      let cx, cz, cy;
      if (flow) {
        // the view pitch follows the travel pitch: the slope on the snow, the velocity in the air
        const tp = Math.atan2(r.vy || 0, Math.max(3, hsp));
        const rideLaw = (t) => clamp(F.PITCH_BASE + F.PITCH_K_RIDE * t, F.PITCH_MIN, F.PITCH_MAX);
        let pT;
        if (r.mode === 'AIR') {
          pT = clamp(F.PITCH_BASE_AIR + F.PITCH_K_AIR * tp, F.PITCH_MIN_AIR, F.PITCH_MAX_AIR);
          // over the last LAND_BLEND s of the air the target turns to the landing slope's, so the view arrives
          // already looking down the landing and does not whip back at touchdown
          const L = r.landing;
          if (L && Number.isFinite(L.time) && Number.isFinite(L.x)) {
            const left = Math.max(0, L.time - (r.time - (r.landingAt ?? r.time)));
            const u = clamp(1 - left / F.LAND_BLEND, 0, 1), uu = u * u * (3 - 2 * u);
            if (uu > 0) {
              const ls = Math.atan2(groundAt(L.x + dx * 1.5, L.z + dz * 1.5) - groundAt(L.x - dx * 1.5, L.z - dz * 1.5), 3);
              pT += (rideLaw(ls) - pT) * uu;
            }
          }
        } else pT = r.mode === 'GRIND' ? F.PITCH_BASE * F.PITCH_RAIL : rideLaw(tp);
        // two chained eases of PITCH_HL / 2: the view's turn rate never steps, so a mode change does not jolt
        if (st.pitch === null) { st.pitch = pT; st.pitch1 = pT; }
        const kp = follow(F.PITCH_HL / 2, dt);
        st.pitch1 += (pT - st.pitch1) * kp;
        st.pitch += (st.pitch1 - st.pitch) * kp;
        // on a rail the old height frames the rail; blend toward it by the rail weight
        const cp = Math.cos(st.pitch) * (1 - rb) + rb;
        // the high chase camera: further back and higher (off on a rail)
        const hwr = hw0 * (1 - rb);
        if (hwr > 0) dist *= 1 + (HI.DIST_K - 1) * hwr;
        cx = fx - sx * dist * cp; cz = fz - sz * dist * cp;
        cy = (fy + F.HIP - dist * Math.sin(st.pitch)) * (1 - rb) + (fy + height) * rb;
        if (hwr > 0) cy += HI.RISE * hwr;
        // the held air camera (trick and backdrop plan 3.2 step 1): on a long air the camera's height lags the rider,
        // so as the rider climbs off the lip the camera stays low and looks up at it against the sky and the far
        // ranges (as in the reference clips); it never sits above the flow height, and hands back to the flow camera
        // before the landing window opens
        const HD = CAMERA.FLOW.HELD;
        if (HD && HD.ON && !hwr) {
          let wT = 0;
          if (r.mode === 'AIR' && r.landing && Number.isFinite(r.landing.time)) {
            const left = Math.max(0, r.landing.time - (r.time - (r.landingAt ?? r.time))), tot = (r.airTime || 0) + left;
            if (tot >= HD.MIN_AIR) wT = smooth((r.airTime || 0) / HD.IN) * smooth((left - HD.OUT_AT) / HD.OUT);
          }
          // the held height: ELEV under the level line from the hips, at this distance (never above the flow height)
          const hT = Math.min(cy, fy + F.HIP - Math.tan(HD.ELEV) * dist * cp);
          if (st.hy === null || st.hy === undefined || r.mode !== 'AIR') st.hy = cy;
          else st.hy += (hT - st.hy) * follow(HD.HL, dt);
          st.held = wT;
          cy += (st.hy - cy) * wT;
        } else st.held = 0;
        // the landing sink: a damped spring on the aim, kicked by onLand
        const w = 2 * Math.PI * F.SINK_HZ;
        // in steps of at most 1/120 s, so a long frame (dt is allowed up to 0.25 s) cannot blow the spring up
        for (let left = dt; left > 1e-6;) {
          const h = Math.min(left, 1 / 120); left -= h;
          const push = st.sinkT > 0 ? st.sinkA * Math.min(1, st.sinkT / h) : 0;
          st.sinkT = Math.max(0, (st.sinkT || 0) - h);
          st.sinkV += (push - w * w * st.sink - 2 * F.SINK_ZETA * w * st.sinkV) * h; st.sink += st.sinkV * h;
        }
      } else {
        cx = fx - sx * dist; cz = fz - sz * dist;
        cy = fy + height + st.dip - CAMERA.DROP_DIP * st.drop;
      }
      if (ap > 0) cy += RA.RISE * ap; // feel pass R2: over the rider's figure to the rail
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
      if (b > 0 && !flow) {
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
      if (!flow) { cx += st.lead.x * lead; cz += st.lead.z * lead; cy += st.lead.y * lead; }
      const clear = flow ? F.CLEAR : CAMERA.MIN_CLEARANCE;
      if (flow) {
        // a soft floor: within CLEAR_SOFT m of the clearance the camera is eased up, never pinned with a kink
        const g = groundAt(cx, cz) + clear, d = cy - g, M = F.CLEAR_SOFT;
        if (d < M) cy = g + M * Math.exp((d - M) / M);
      } else cy = Math.max(cy, groundAt(cx, cz) + clear);
      want.set(cx, cy, -cz);
      // quarter-pipe hold: keep the spot the camera had when the rider reached the transition (the centre side)
      const held = overQuarter(r) && r.mode !== 'GRIND';
      if (held) { if (!st.hold) st.hold = (st.pos || want).clone(); want.copy(st.hold); } else st.hold = null;
      if (flow) {
        // the flow camera holds its offset from the rider (smoothed with OFF_HL), not a world position: a world
        // follow trails a fast fall and then swings the view at touchdown. Every term of the offset (yaw, pitch,
        // distance, close-in) is eased already
        tmp.set(want.x - fx, want.y - fy, want.z + fz);
        if (!st.off || !st.wasFlow || st.wasHeld) st.off = st.pos && !st.wasHeld ? tmp.clone().set(st.pos.x - fx, st.pos.y - fy, st.pos.z + fz) : tmp.clone();
        if (st.wasHeld && st.pos) st.off.set(st.pos.x - fx, st.pos.y - fy, st.pos.z + fz);
        st.off.lerp(tmp, follow(F.OFF_HL, dt));
        if (!st.pos) st.pos = new THREE.Vector3();
        if (held) st.pos.copy(want); else st.pos.set(fx + st.off.x, fy + st.off.y, -fz + st.off.z);
      } else if (!st.pos) st.pos = want.clone();
      else st.pos.lerp(want, follow(CAMERA.POS_HALF_LIFE, dt));
      st.wasFlow = flow; st.wasHeld = held;
      // never under the snow, even mid-smoothing
      const gUnder = groundAt(st.pos.x, -st.pos.z) + CAMERA.MIN_CLEARANCE;
      if (st.pos.y < gUnder) st.pos.y = gUnder;
      camera.position.copy(st.pos);
      // animation plan A1: the camera sinks with the duck's charge (the look below stays on the rider)
      st.coil += ((r.mode === 'RIDE' ? clamp(coil, 0, 1) : 0) - st.coil) * follow(0.08, dt);
      camera.position.y -= CAMERA.COIL_DROP * st.coil;
      // look at 1.1 m above the feet, 3.5 m ahead; in the air blend 35% toward the predicted landing
      if (flow) {
        // aim above the hips and a little ahead, tilted with the pitch; held as an offset from the rider
        const ah = F.LOOK_AHEAD + (CAMERA.RAIL.ahead - F.LOOK_AHEAD) * rb;
        const tilt = clamp(st.pitch - (r.mode === 'AIR' ? F.PITCH_BASE_AIR : F.PITCH_BASE), -0.7, 0.7);
        const bs = b * b * (3 - 2 * b); // eased, so the aim's lift starts and ends without a step in rate
        const up = F.HIP + F.LOOK_RAISE + F.AIM_AIR * bs * (1 - rb) * (1 - (CAMERA.FLOW.HELD ? CAMERA.FLOW.HELD.AIM_KEEP : 0) * (st.held || 0)) + (CAMERA.FLOW.HELD ? CAMERA.FLOW.HELD.AIM_UP * (st.held || 0) : 0) + ah * Math.tan(tilt) * (1 - rb) - st.sink;
        tmp.set(dx * ah, up * (1 - rb) + CAMERA.LOOK_UP * rb, -dz * ah);
        if (ap > 0) tmp.lerp(_ap.set(st.apX - fx, st.apY - fy, -(st.apZ - fz)), RA.AIM * ap); // feel pass R2: toward the rail
        if (!st.lookInit || !st.lookFlow) { st.look.copy(tmp); st.lookInit = true; } else st.look.lerp(tmp, follow(F.AIM_HL, dt));
        tmp.set(fx + st.look.x, fy + st.look.y, -fz + st.look.z);
        // held air camera: the aim is drawn onto the rider's chest, so a fast climb never leaves the figure at the top edge
        if (st.held > 0) tmp.lerp(_ap.set(fx, fy + F.HIP + CAMERA.FLOW.HELD.AIM_UP, -fz), CAMERA.FLOW.HELD.CENTRE * st.held);
        if (F.FRAME_MAX) frameRider(tmp, fx, fy + F.HIP, fz, F.FRAME_MAX);
        const hwl = hw0 * (1 - rb);
        if (hwl > 0) highPitch(tmp, fx, fy + F.HIP, fz, hwl, dt, HI);
        else st.hp = null;
        camera.lookAt(tmp);
      } else {
        const ahead = CAMERA.LOOK_AHEAD + (CAMERA.RAIL.ahead - CAMERA.LOOK_AHEAD) * rb;
        tmp.set(fx + dx * ahead, fy + CAMERA.LOOK_UP, -(fz + dz * ahead));
        if (r.landing && Number.isFinite(r.landing.time) && b > 0) {
          const L = new THREE.Vector3(r.landing.x, r.landing.y + CAMERA.LOOK_UP, -r.landing.z);
          tmp.lerp(L, CAMERA.AIR.toLanding * b);
        }
        if (ap > 0) tmp.lerp(_ap.set(st.apX, st.apY, -st.apZ), RA.AIM * ap); // feel pass R2: toward the rail
        if (st.lookFlow || !st.lookInit) { st.look.copy(tmp); st.lookInit = true; } else st.look.lerp(tmp, follow(0.08, dt));
        camera.lookAt(st.look);
      }
      st.lookFlow = flow;
      // landing shake: a decaying wobble of the position and a little roll
      st.shakeT += dt;
      if (st.shakeT < CAMERA.SHAKE_TIME && st.shake > 0) {
        const f = 1 - st.shakeT / CAMERA.SHAKE_TIME, a = st.shake * f * f, w = 2 * Math.PI * (flow ? F.SHAKE_FREQ : CAMERA.SHAKE_FREQ) * st.shakeT + st.shakeSeed;
        camera.position.x += a * Math.sin(w * 1.07);
        camera.position.y += a * Math.sin(w * 0.93 + 1.3);
        camera.rotateZ(CAMERA.SHAKE_ROLL * (a / CAMERA.SHAKE_MAX) * Math.sin(w * 0.71 + 2.1));
      }
      // collisions stage C7: the knockback's push (three.js z is the park's -z)
      if (st.kickT < HITFX.KICK_T) {
        st.kickT += dt;
        const a = HITFX.KICK * Math.max(0, 1 - st.kickT / HITFX.KICK_T);
        camera.position.x += st.kickX * a; camera.position.z -= st.kickZ * a;
      }
      // lens: base by orientation, wider with speed
      // portrait: the lens is at least HFOV_MIN across (a tall screen otherwise shows a narrow strip of the park)
      let base = portrait ? CAMERA.FOV_PORTRAIT : CAMERA.FOV_LANDSCAPE;
      if (portrait && CAMERA.PORTRAIT.HFOV_MIN && camera.aspect > 0) base = Math.max(base, portraitFov(camera.aspect));
      const k = clamp((r.speedNow - CAMERA.FOV_SPEED_FROM) / (CAMERA.FOV_SPEED_TO - CAMERA.FOV_SPEED_FROM), 0, 1);
      st.burst = (st.burst || 0) + ((r.burstT > 0 ? 1 : 0) - (st.burst || 0)) * follow(0.15, dt);
      const P = portrait ? CAMERA.PORTRAIT : CAMERA;
      // animation plan A1: narrower as the duck charges; the pop opens it over POP_FOV_T, then it settles
      st.popT += dt;
      const pk = st.popT < CAMERA.POP_FOV_T ? smooth(st.popT / CAMERA.POP_FOV_T) : Math.exp(-(st.popT - CAMERA.POP_FOV_T) / 0.4);
      const fov = base + P.FOV_SPEED_ADD * k + P.DROP_FOV_KICK * st.drop + CAMERA.BURST_FOV * st.burst + CAMERA.TRICK_FOV * tk - CAMERA.COIL_FOV * st.coil + CAMERA.POP_FOV * pk;
      if (Math.abs(camera.fov - fov) > 0.01) { camera.fov += (fov - camera.fov) * follow(flow ? F.FOV_HL : 0.3, dt); camera.updateProjectionMatrix(); }
    },
  };
}
