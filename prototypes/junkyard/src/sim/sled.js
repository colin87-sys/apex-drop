// The snowmobile tow (backcountry flow S3; Glacier only, `PARAMS.sled`). Pure and allocation-free after the first availability check.
// createSled(r, host) -> { reset(), tick(dt, input), stepTow(dt, input), available() }, wired in sim/rider.js. The sled state is one mutated object, `r.sled`:
//   { state: 'idle' | 'intro' | 'grab' | 'tow' | 'outro', ready, reason (SLED_WHY), t (s in the state), x, y, z, heading, speed, side (+1 right, -1 left), off (m of swing), rope (m), cooldown, tTow (s of the tow), why }
// The tow is `r.mode = 'GRIND'`, `r.grind = { kind: 'sled' }`, so the rider's modes stay RIDE, AIR and GRIND. A sled tow is not a lap, banks no line and scores nothing.
import { SLED, SLED_WHY as W, RIDE, AIR } from '../config.js';
import { PARAMS, KICKERS, TREES, POLES, FENCES, OBSTACLES, RAILS } from '../park/layout.js';
import { groundAt } from '../park/terrain.js';
import { COLLIDERS } from '../park/colliders.js';
import { RAILS_Q, railAt } from './railQuery.js';
import { hyp } from './hyp.js';
import { NAT } from '../park/natural.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const DEG = Math.PI / 180;
const _p = { x: 0.5, y: 0.5, z: 0.5, tx: 0.5, ty: 0.5, tz: 0.5 };

// The obstacle points the clearance rule looks for: [x, z, kind] flat arrays (kind 0 feature (rail entry, kicker foot), 1 solid (tree, pole, fence post, box, collider)). Built once, on the first check.
let OBS = null;
function obstacles() {
  if (OBS) return OBS;
  const xs = [], zs = [], ks = [];
  const add = (x, z, k) => { xs.push(x); zs.push(z); ks.push(k); };
  for (const q of RAILS_Q) for (const [a, b] of (q.spans || [[0, q.length]])) { if (b - a < 1.5) continue; for (const s of [a, b]) { railAt(q, s, _p); add(_p.x, _p.z, 0); } }
  for (const k of KICKERS) { const hd = k.rot * DEG; add(k.c[0] - Math.sin(hd) * k.L, k.c[1] - Math.cos(hd) * k.L, 0); add(k.c[0], k.c[1], 0); }
  // S7 dense: an invented backcountry shape (a stamped hit) is a feature like a kicker: its lip (both ends and the middle) and the point 8 m before each on its own heading refuse the offer and release the tow
  if (NAT) for (const h of NAT.list) { if (!h.stamp) continue; const rot = h.rot * DEG, sx = Math.sin(rot) * 8, sz = Math.cos(rot) * 8; for (const q of [h.lip[0], h.lip[h.lip.length >> 1], h.lip[h.lip.length - 1]]) { add(q[0], q[1], 0); add(q[0] - sx, q[1] - sz, 0); } }
  for (const t of TREES) add(t.px, t.pz, 1);
  for (const p of POLES) add(p.px, p.pz, 1);
  for (const f of FENCES) for (const q of f.posts) add(q[0], q[1], 1);
  for (const o of OBSTACLES) { add(o.x0, o.z0, 1); add(o.x1, o.z1, 1); add(o.x0, o.z1, 1); add(o.x1, o.z0, 1); add((o.x0 + o.x1) / 2, (o.z0 + o.z1) / 2, 1); }
  for (const c of COLLIDERS) if (c.cls === 'solid') { const a = c.aabb; add((a.x0 + a.x1) / 2, (a.z0 + a.z1) / 2, 1); add(a.x0, a.z0, 1); add(a.x1, a.z1, 1); }
  OBS = { x: Float64Array.from(xs), z: Float64Array.from(zs), k: Uint8Array.from(ks), n: xs.length };
  return OBS;
}

export function createSled(r, host) {
  const P = PARAMS && PARAMS.sled ? PARAMS.sled : null;
  const s = { state: 'idle', ready: false, reason: P ? W.MODE : W.BUSY, t: 0, x: 0, y: 0, z: 0, heading: 0, speed: 0, side: 1, off: 0, rope: SLED.ROPE, cooldown: 0, tTow: 0, why: '', airT: 0, steepT: 0, steerS: 0, vyPrev: 0, n: 0, hx: new Float64Array(160), hz: new Float64Array(160), hn: 0, hi: 0 };
  r.sled = s;
  const reg = [0, 0];
  let step = 0, ox = 0, oz = 0;

  /** The reason code for a call at the rider's state now (0 = ready). Cheap rules first. */
  function check() {
    if (r.mode !== 'RIDE' || r.wallRide || r.wallZone) return W.MODE;
    if (s.cooldown > 0) return W.COOLDOWN;
    if (r.speed > SLED.START_MAX_SPEED) return W.FAST;
    if (host.kickerAt(r.x, r.z) || host.govZoneAt(r.x, r.z) || host.onSolid()) return W.CLOSE;
    const h = r.heading, dx = Math.sin(h), dz = Math.cos(h);
    // the slope: mean along the heading over the next 20 m, downhill positive
    const gA = groundAt(r.x, r.z), gB = groundAt(r.x + dx * 20, r.z + dz * 20);
    if (Math.atan2(gA - gB, 20) > SLED.FLAT_MAX_DOWN * DEG) return W.STEEP;
    // the region's edge (the play layer's polygon): not offered within EDGE m
    if (PARAMS.play && PARAMS.play.regionAt) {
      PARAMS.play.regionAt(r.z, reg);
      if (r.x - reg[0] < SLED.EDGE || reg[1] - r.x < SLED.EDGE) return W.EDGE;
    }
    const o = obstacles(), cc = Math.cos(SLED.CLEAR_CONE * DEG);
    for (let i = 0; i < o.n; i++) {
      const ex = o.x[i] - r.x, ez = o.z[i] - r.z;
      if (ex > SLED.CLEAR_AHEAD || ex < -SLED.CLEAR_AHEAD || ez > SLED.CLEAR_AHEAD || ez < -SLED.CLEAR_AHEAD) continue;
      const d = Math.sqrt(ex * ex + ez * ez);
      if (d < SLED.CLEAR_ROUND) return W.CLOSE;
      if (d <= SLED.CLEAR_AHEAD && (ex * dx + ez * dz) / d >= cc) return W.CLOSE;
    }
    return W.READY;
  }
  function recheck() { s.reason = P ? (s.state === 'idle' || s.state === 'outro' ? check() : W.BUSY) : W.BUSY; s.ready = s.reason === W.READY; } // (the outro is drawn only: once the cooldown is over the sled can be called again)

  function reset() {
    s.state = 'idle'; s.t = 0; s.tTow = 0; s.cooldown = 0; s.ready = false; s.why = ''; s.hn = 0; s.hi = 0; s.off = 0; step = 0;
  }
  function release(why, pop) {
    if (s.state !== 'tow') return;
    const wasGround = r.grind;
    r.grind = null; r.mode = 'RIDE';
    r.speed = Math.min(SLED.SPEED_MAX, r.speed + SLED.RELEASE_KICK);
    s.state = 'outro'; s.t = 0; s.why = why; s.cooldown = SLED.COOLDOWN;
    host.emit({ type: 'sled', phase: 'release', why, speed: r.speed, t: s.tTow });
    void wasGround;
    if (pop) host.takeoff(r.vy + RIDE.POP_UP, 'pop');
  }
  function push(x, z) { // the sled's path as a ring of positions (fixed size, no allocation)
    s.hi = (s.hi + 1) % s.hx.length; s.hx[s.hi] = x; s.hz[s.hi] = z; if (s.hn < s.hx.length) s.hn++;
  }
  /** The point `back` m of path behind the sled's head (the ring is dense, a sample at least every 0.15 m). */
  const _pt = [0, 0];
  function behind(back) {
    let i = s.hi, acc = 0, px = s.hx[i], pz = s.hz[i];
    for (let k = 1; k < s.hn; k++) {
      const j = (s.hi - k + s.hx.length) % s.hx.length, d = Math.hypot(s.hx[j] - px, s.hz[j] - pz);
      if (acc + d >= back) { const t = d > 1e-9 ? (back - acc) / d : 0; _pt[0] = px + (s.hx[j] - px) * t; _pt[1] = pz + (s.hz[j] - pz) * t; return _pt; }
      acc += d; px = s.hx[j]; pz = s.hz[j];
    }
    _pt[0] = px; _pt[1] = pz; return _pt;
  }

  /** Called once per step with the rider's input, whatever the mode. States intro, grab, outro, the availability cache and the button's edge. */
  function tick(dt, input) {
    if (!P) return;
    s.cooldown = Math.max(0, s.cooldown - dt);
    if (s.state === 'tow') return; // (stepTow runs in the grind branch)
    if (++step >= SLED.EVERY || s.state === 'idle' && input.sled) { step = 0; recheck(); }
    if (s.state === 'idle') {
      if (input.sled) {
        if (s.ready) {
          s.state = 'intro'; s.t = 0; s.side = -1; // (the sled comes from behind on the left: the video's side)
          host.emit({ type: 'sled', phase: 'call' });
        } else host.emit({ type: 'sled', phase: 'refuse', why: s.reason });
      }
      return;
    }
    s.t += dt;
    if (s.state === 'intro' || s.state === 'grab') {
      // cancelled if the rider leaves the snow or the place is no longer free
      if (r.mode !== 'RIDE' || input.pop) { s.state = 'idle'; s.t = 0; return; }
      if (step === 0) { const c = check(); if (c !== W.READY && c !== W.FAST) { s.state = 'idle'; s.t = 0; return; } } // (the place is no longer free)
      const h = r.heading, dx = Math.sin(h), dz = Math.cos(h);
      if (s.state === 'intro') {
        const u = clamp(s.t / SLED.INTRO_TIME, 0, 1), e = u * u * (3 - 2 * u), along = -SLED.INTRO_DIST + (SLED.INTRO_DIST + s.rope) * e, lat = s.side * 3 * (1 - e);
        s.x = r.x + dx * along + dz * lat; s.z = r.z + dz * along - dx * lat; s.heading = h; s.speed = r.speed;
        if (u >= 1) { s.state = 'grab'; s.t = 0; }
      } else {
        s.x = r.x + dx * s.rope; s.z = r.z + dz * s.rope; s.heading = h; s.speed = r.speed;
        if (s.t >= SLED.GRAB_TIME) { // the rope is taut: the tow starts
          s.state = 'tow'; s.t = 0; s.tTow = 0; s.off = 0; s.steerS = 0; s.airT = 0; s.steepT = 0; s.hn = 0; s.hi = 0;
          for (let k = Math.ceil((s.rope + 2) / 0.15); k >= 0; k--) push(s.x - dx * k * 0.15, s.z - dz * k * 0.15);
          r.mode = 'GRIND'; r.grind = { kind: 'sled' }; r.wall = null; r.vy = 0; r.stats.tows = (r.stats.tows || 0) + 1;
          ox = r.x; oz = r.z; s.vyPrev = 0;
          host.emit({ type: 'sled', phase: 'on', speed: r.speed });
        }
      }
      s.y = groundAt(s.x, s.z);
      return;
    }
    if (s.state === 'outro') { // the sled peels away (drawn only)
      if (input.sled) {
        // the cooldown (2 s) is shorter than the drawn outro (3 s): after it a press calls the sled again, as from idle
        if (s.cooldown <= 0) { recheck(); if (s.ready) { s.state = 'intro'; s.t = 0; s.side = -1; host.emit({ type: 'sled', phase: 'call' }); return; } }
        host.emit({ type: 'sled', phase: 'refuse', why: s.cooldown > 0 ? W.COOLDOWN : s.reason });
      }
      s.x += Math.sin(s.heading) * s.speed * dt; s.z += Math.cos(s.heading) * s.speed * dt; s.y = groundAt(s.x, s.z);
      if (s.t >= SLED.OUTRO_TIME) { s.state = 'idle'; s.t = 0; }
    }
  }

  /** The tow itself, in the grind branch of the step. */
  function stepTow(dt, input) {
    s.t += dt; s.tTow += dt;
    const steer = clamp(input.steer || 0, -1, 1);
    r.steer += clamp(steer - r.steer, -RIDE.STEER_FOLLOW * dt, RIDE.STEER_FOLLOW * dt);
    r.lean = RIDE.LEAN_MAX * 0.4 * r.steer;
    s.steerS += clamp(steer - s.steerS, -30 * dt, 30 * dt); // (the sled's own steer: it follows the finger quickly)
    // release by the player (after MIN_TIME): the button again, a tap, a flick up (with a pop)
    if (s.tTow >= SLED.MIN_TIME) {
      if (input.sled) { release('button', false); return; }
      if (input.pop) { release(input.popTap ? 'tap' : 'flick', !input.popTap); return; }
    }
    // the sled: heading follows the steer, speed to the target
    s.heading = wrap(s.heading + s.steerS * SLED.TURN * dt);
    const target = input.press ? SLED.SPEED_MIN : SLED.SPEED;
    s.speed += clamp(target - s.speed, -SLED.ACCEL * dt, SLED.ACCEL * dt);
    const hx = Math.sin(s.heading), hz = Math.cos(s.heading);
    s.x += hx * s.speed * dt; s.z += hz * s.speed * dt; s.y = groundAt(s.x, s.z);
    if (hyp(s.x - s.hx[s.hi], s.z - s.hz[s.hi]) >= 0.15) push(s.x, s.z);
    // the rider: the rope's length behind the sled on its path, plus the swing
    const b = behind(s.rope);
    const offT = s.steerS * SLED.LATERAL; s.off += clamp(offT - s.off, -SLED.LATERAL_RATE * dt, SLED.LATERAL_RATE * dt);
    const dxs = s.x - b[0], dzs = s.z - b[1], dl = hyp(dxs, dzs) || 1;
    let nx = b[0] + (dzs / dl) * s.off, nz = b[1] - (dxs / dl) * s.off;
    const ox0 = r.x, oz0 = r.z;
    const cl = host.clampEdges(nx, nz); nx = cl[0]; nz = cl[1];
    const bl = host.blockSolids(ox0, oz0, nx, nz, r.y);
    const blocked = bl[2]; nx = bl[0]; nz = bl[1];
    const ny = groundAt(nx, nz);
    const vy = (ny - r.y) / dt;
    r.x = nx; r.z = nz;
    // the speed eases to the sled's (rider inertia), never over RiderMaxSpeed
    r.speed = Math.min(SLED.SPEED_MAX, r.speed + (s.speed - r.speed) * Math.min(1, dt / SLED.RIDER_INERTIA));
    r.heading = Math.atan2(s.x - r.x, s.z - r.z);
    // off the ground: the ground drops away faster than a fall (ReleaseOnJump), or too steep for too long
    const fall = s.vyPrev - AIR.GRAVITY * dt;
    if (ny < r.y + fall * dt - 0.15) s.airT += dt; else s.airT = 0;
    s.vyPrev = vy; r.y = ny; r.vy = vy;
    const downhill = Math.atan2(groundAt(s.x - hx, s.z - hz) - groundAt(s.x + hx, s.z + hz), 2) / DEG * 1; // degrees over 2 m
    if (downhill > SLED.AUTO_STEEP) s.steepT += dt; else s.steepT = 0;
    if (s.tTow >= SLED.MAX_TIME) { release('time', false); return; }
    // S5: a solid (trunk, pole, post, box) within SOLID_R of the sled: let go (the sled never carries the rider into one). Checked from the first second
    { const ob = obstacles(); for (let i = 0; i < ob.n; i++) { if (ob.k[i] !== 1) continue; const ex = ob.x[i] - s.x, ez = ob.z[i] - s.z; if (ex * ex + ez * ez < SLED.SOLID_R * SLED.SOLID_R) { release('solid', false); return; } } }
    if (s.tTow < SLED.MIN_TIME) return;
    if (s.airT >= SLED.AUTO_AIR) { release('air', false); return; }
    if (s.steepT >= SLED.AUTO_STEEP_TIME) { release('steep', false); return; }
    if (blocked) { release('blocked', false); return; }
    if (PARAMS.play && PARAMS.play.regionAt) { PARAMS.play.regionAt(r.z, reg); if (r.x - reg[0] < SLED.EDGE * 0.5 || reg[1] - r.x < SLED.EDGE * 0.5) { release('edge', false); return; } }
    // a rail entry or a kicker foot within AUTO_FEATURE_TIME of travel ahead, on the sled's line
    const o = obstacles(), reach = Math.max(8, s.speed * SLED.AUTO_FEATURE_TIME), cc = Math.cos(14 * DEG);
    for (let i = 0; i < o.n; i++) {
      if (o.k[i] !== 0) continue;
      const ex = o.x[i] - r.x, ez = o.z[i] - r.z, ah = ex * hx + ez * hz;
      if (ah < 0 || ah > reach) continue;
      const d = Math.sqrt(ex * ex + ez * ez);
      if (d > 0.5 && ah / d >= cc) { release('feature', false); return; }
    }
  }
  return { reset, tick, stepTow, available: () => { recheck(); return s.ready; }, check };
}
