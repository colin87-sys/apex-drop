// The rider: a point with a heading and a speed, never a physics body, so nothing can tip it over. Three states
// only, RIDE, AIR and GRIND (GRIND and the tow rope arrive in step 6). No fall, crash or bail state exists.
// Pure: no three.js, no DOM. Park axes: x = px (rider's right facing downhill), y up, z = pz (down the hill).
// Heading 0 faces straight downhill (+z); positive heading turns toward +x. Steer +1 turns right.
//
//   const r = createRider();
//   r.step(dt, { steer, pop });   // input from gestures or the autopilot; pop is a one-step trigger
//   r.events                      // [{ type: 'takeoff' | 'land' | 'pop' | 'respawn' | 'lap' | 'wall' | 'hop', ... }]
import { RIDE, AIR, KMH } from '../config.js';
import { KICKERS, RAMPS, RAILS, PARK, kickerSpan } from '../park/layout.js';
import { groundAt, snowAt, slopeAlong } from '../park/terrain.js';
import { SOLIDS, solidAt } from '../park/solids.js';
import { POP_ZONES, RESPAWN_POINTS, SPAWN } from '../park/zones.js';
import { predictAir } from './predict.js';

export const MODE = { RIDE: 'RIDE', AIR: 'AIR', GRIND: 'GRIND' };

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

// Line-magnet entries: a kicker's uphill edge, a rail's first point, a ramp's foot. Each also has the
// direction the feature is ridden (`dir`, a heading) and its run (from the entry to `z1`, within `half` of its
// centre line): once on the run the magnet straightens the rider onto that direction instead of the entry.
export const MAGNET_ENTRIES = [
  ...KICKERS.map((k) => ({ id: k.id, x: k.c[0], z: kickerSpan(k).z0, dir: 0, z1: kickerSpan(k).lip, half: k.W / 2 })),
  ...RAILS.map((r) => ({ id: r.id, x: r.pts[0][0], z: r.pts[0][1], dir: Math.atan2(r.pts[1][0] - r.pts[0][0], r.pts[1][1] - r.pts[0][1]), z1: r.pts[0][1] + 1, half: 0.6 })),
  ...RAMPS.map((r) => ({ id: r.id, x: r.px, z: r.pz0, dir: 0, z1: r.pz1, half: r.W / 2 })),
];

/** The kicker a takeoff at (x, z) left from (within its width, between its run-up start and 1 m past the lip). */
function kickerAt(x, z) {
  for (const k of KICKERS) {
    const s = kickerSpan(k);
    if (Math.abs(x - k.c[0]) <= k.W / 2 + 0.5 && z >= s.z0 && z <= s.lip + 1) return k.id;
  }
  return null;
}

/** The gold pop zone under (x, z), or null. */
export function popZoneAt(x, z) {
  for (const p of POP_ZONES) if (x >= p.px0 && x <= p.px1 && z >= p.pz0 && z <= p.pz1) return p;
  return null;
}

export function createRider({ spawn = SPAWN, lapReset = false } = {}) {
  const r = {
    mode: MODE.RIDE,
    x: spawn.x, y: groundAt(spawn.x, spawn.z), z: spawn.z,
    heading: spawn.heading || 0,
    speed: RIDE.CRUISE,
    vx: 0, vy: 0, vz: 0, // vy always; vx, vz in the air
    steer: 0, // the smoothed steer actually applied (-1..1), before assists
    lean: 0, // visual: radians, LEAN_MAX * steer
    boost: 0, // cruise boost (Flow, step 7)
    switch: false,
    time: 0,
    airTime: 0,
    landing: null, // the last air prediction
    predictIn: 0,
    takeoffFrom: null,
    stuckT: 0,
    wall: null, // { target, left, id } while turning along a wall
    wallCooldown: 0,
    events: [],
    stats: { respawns: 0, laps: 0, takeoffs: 0, landings: 0, minSpeed: Infinity, invalid: 0, walls: 0, hops: 0 },
    lapReset,
  };

  const emit = (e) => { r.events.push({ t: r.time, ...e }); };

  function respawn(reason, to = null) {
    let p = to;
    if (!p) {
      // the nearest respawn point behind the rider
      let best = null, bd = Infinity;
      for (const q of RESPAWN_POINTS) {
        if (q.z > r.z + 1) continue;
        const d = Math.hypot(q.x - r.x, q.z - r.z);
        if (d < bd) { bd = d; best = q; }
      }
      p = best || SPAWN;
    }
    r.mode = MODE.RIDE;
    r.x = p.x; r.z = p.z; r.y = groundAt(p.x, p.z);
    r.heading = p.heading || 0;
    r.speed = RIDE.CRUISE; r.vx = r.vy = r.vz = 0;
    r.airTime = 0; r.stuckT = 0; r.wall = null; r.landing = null;
    emit({ type: reason === 'lap' ? 'lap' : 'respawn', reason, wipe: RIDE.RESPAWN_WIPE });
    if (reason === 'lap') r.stats.laps++; else r.stats.respawns++;
  }

  function edgeAssist() {
    // steer away from the hard edges, rising from 0 at EDGE_ASSIST_RANGE to full at the edge
    const R = RIDE.EDGE_ASSIST_RANGE;
    const dx = Math.sin(r.heading), dz = Math.cos(r.heading);
    let assist = 0;
    const edges = [
      [PARK.PX_LIMIT - r.x, -1, 0], // right edge, inward normal -x
      [r.x + PARK.PX_LIMIT, 1, 0], // left edge
      [r.z - PARK.PZ_MIN, 0, 1], // rear edge
      [PARK.PZ_MAX - r.z, 0, -1], // bottom edge
    ];
    for (const [d, nx, nz] of edges) {
      if (d >= R) continue;
      const toward = -(dx * nx + dz * nz); // > 0 when heading toward the edge
      if (toward < -0.2) continue;
      // turn toward the inward normal: the sign of cross(dir, normal) in this handedness
      const cross = dz * nx - dx * nz; // > 0: the normal lies to the right
      const s = Math.abs(cross) < 1e-3 ? (r.x >= 0 ? -1 : 1) * Math.sign(dz || 1) : Math.sign(cross);
      assist += s * (1 - d / R);
    }
    return assist;
  }

  function magnet(dt) {
    let best = null, bd = RIDE.MAGNET_RANGE;
    // on a feature's run: line up with it
    for (const e of MAGNET_ENTRIES) {
      if (r.z >= e.z && r.z <= e.z1 && Math.abs(r.x - e.x) <= e.half && Math.abs(wrap(e.dir - r.heading)) < Math.PI / 2) {
        const diff = wrap(e.dir - r.heading);
        r.heading = wrap(r.heading + clamp(diff, -RIDE.MAGNET_RATE * dt, RIDE.MAGNET_RATE * dt));
        return;
      }
    }
    for (const e of MAGNET_ENTRIES) {
      const dx = e.x - r.x, dz = e.z - r.z;
      const d = Math.hypot(dx, dz);
      if (d < 1.5 || d > bd) continue;
      const diff = wrap(Math.atan2(dx, dz) - r.heading);
      if (Math.abs(diff) > RIDE.MAGNET_CONE) continue;
      best = diff; bd = d;
    }
    if (best !== null) r.heading = wrap(r.heading + clamp(best, -RIDE.MAGNET_RATE * dt, RIDE.MAGNET_RATE * dt));
  }

  /** Look 0.35 s ahead for a box side: hop onto a low one, turn along a tall one. */
  function boxSide() {
    if (r.wall || r.wallCooldown > 0) return;
    const look = r.speed * RIDE.BOX_LOOKAHEAD;
    const dx = Math.sin(r.heading), dz = Math.cos(r.heading);
    const here = solidAt(r.x, r.z);
    for (const s of SOLIDS) {
      if (here && here.id === s.id) continue;
      // slab test: where does the look-ahead ray enter this box?
      let t0 = 0, t1 = look;
      const slab = (o, d, lo, hi) => {
        if (Math.abs(d) < 1e-9) return o >= lo && o <= hi;
        let a = (lo - o) / d, b = (hi - o) / d;
        if (a > b) [a, b] = [b, a];
        t0 = Math.max(t0, a); t1 = Math.min(t1, b);
        return t0 <= t1;
      };
      if (!slab(r.x, dx, s.px0, s.px1) || !slab(r.z, dz, s.pz0, s.pz1)) continue;
      const ex = r.x + dx * t0, ez = r.z + dz * t0;
      const dh = s.top - r.y;
      if (dh <= RIDE.BOX_HOP_MIN) continue; // rides straight on (or it is below us)
      if (dh <= RIDE.BOX_HOP_MAX) {
        // hop: enough upward speed to be above the top when we reach the edge, plus a little
        const tEdge = Math.max(0.12, t0 / Math.max(1, r.speed));
        const need = dh + 0.25;
        const vy = Math.max(Math.sqrt(2 * AIR.GRAVITY * need), (need + 0.5 * AIR.GRAVITY * tEdge * tEdge) / tEdge);
        takeoff(vy, 'hop');
        r.stats.hops++;
        emit({ type: 'hop', solid: s.id });
        return;
      }
      // too tall: turn along the wall within WALL_TURN_TIME and lose 15% of the speed
      const onX = Math.abs(ex - s.px0) < 1e-6 || Math.abs(ex - s.px1) < 1e-6;
      const tx = onX ? 0 : 1, tz = onX ? 1 : 0; // wall tangent
      // turn the short way round: along the travel direction, or toward the nearer end when head-on
      const along = dx * tx + dz * tz;
      const sgn = Math.abs(along) > 0.2 ? Math.sign(along) : onX ? (ez - s.pz0 < s.pz1 - ez ? -1 : 1) : (ex - s.px0 < s.px1 - ex ? -1 : 1);
      r.wall = { target: Math.atan2(tx * sgn, tz * sgn), left: RIDE.WALL_TURN_TIME, id: s.id };
      r.speed *= RIDE.WALL_SPEED_MUL;
      r.wallCooldown = 0.6;
      r.stats.walls++;
      emit({ type: 'wall', solid: s.id });
      return;
    }
  }

  /** Never move into a box whose top is out of reach: slide along its wall instead. */
  function blockSolids(ox, oz, nx, nz, footY) {
    const s = solidAt(nx, nz);
    if (!s || s.top === undefined || s.top - footY <= RIDE.BOX_HOP_MAX + 0.1) return [nx, nz, false];
    const inX = ox >= s.px0 && ox <= s.px1, inZ = oz >= s.pz0 && oz <= s.pz1;
    // keep the coordinate that does not cross into the box
    if (!inX && inZ) return [ox, nz, true];
    if (inX && !inZ) return [nx, oz, true];
    return [ox, oz, true];
  }

  function clampEdges(nx, nz) {
    let hit = false;
    if (nx > PARK.PX_LIMIT) { nx = PARK.PX_LIMIT; hit = 'x'; }
    if (nx < -PARK.PX_LIMIT) { nx = -PARK.PX_LIMIT; hit = 'x'; }
    if (nz < PARK.PZ_MIN) { nz = PARK.PZ_MIN; hit = 'z'; }
    if (nz > PARK.PZ_MAX) { nz = PARK.PZ_MAX; hit = 'z'; }
    return [nx, nz, hit];
  }

  function takeoff(vy, kind) {
    r.mode = MODE.AIR;
    r.vx = Math.sin(r.heading) * r.speed;
    r.vz = Math.cos(r.heading) * r.speed;
    r.vy = vy;
    r.airTime = 0;
    r.takeoffFrom = kickerAt(r.x, r.z);
    r.predictIn = 0;
    r.landing = predictAir(r);
    r.stats.takeoffs++;
    emit({ type: 'takeoff', kind, from: r.takeoffFrom, vy, speed: r.speed, x: r.x, z: r.z, air: r.landing.time });
  }

  function land(g) {
    r.y = g;
    const hs = Math.hypot(r.vx, r.vz);
    r.heading = Math.atan2(r.vx, r.vz);
    // how unfinished the rotation was (tricks arrive in step 7; without one it is 0)
    const e = clamp(r.unfinished || 0, 0, 1);
    let speed = hs * (1 - AIR.SLOPPY_COST * e);
    const grade = e < AIR.PERFECT_E && r.trickEndedEarly >= AIR.PERFECT_EARLY ? 'PERFECT' : e < AIR.CLEAN_E ? 'CLEAN' : 'SKETCHY';
    if (grade === 'PERFECT') speed *= AIR.PERFECT_SPEED;
    r.speed = clamp(speed, RIDE.SPEED_MIN, RIDE.SPEED_MAX);
    r.mode = MODE.RIDE;
    const solid = solidAt(r.x, r.z);
    const surface = solid && g > snowAt(r.x, r.z) + 1e-3 ? solid.id : 'snow';
    // carry on along the ground from here
    const sl = slopeAlong(r.x, r.z, r.heading, 0.25);
    r.vy = Math.abs(sl) < 0.7 ? -Math.tan(sl) * r.speed : 0; // a box edge under the board is not a slope
    r.stats.landings++;
    emit({ type: 'land', grade, airTime: r.airTime, from: r.takeoffFrom, surface, x: r.x, z: r.z, speed: r.speed, e });
    r.airTime = 0; r.landing = null; r.wall = null;
  }

  function stepRide(dt, input) {
    const target = clamp(input.steer || 0, -1, 1);
    r.steer += clamp(target - r.steer, -RIDE.STEER_FOLLOW * dt, RIDE.STEER_FOLLOW * dt);
    r.wallCooldown = Math.max(0, r.wallCooldown - dt);

    if (input.pop) {
      const zone = popZoneAt(r.x, r.z);
      const perfect = !!zone;
      if (perfect) r.speed = clamp(r.speed * RIDE.PERFECT_POP_SPEED, RIDE.SPEED_MIN, RIDE.SPEED_MAX);
      emit({ type: 'pop', perfect, zone: zone ? zone.id : null });
      takeoff(r.vy + (perfect ? RIDE.PERFECT_POP_UP : RIDE.POP_UP), perfect ? 'perfect-pop' : 'pop');
      return;
    }

    boxSide();
    if (r.mode !== MODE.RIDE) return;

    // heading: wall turn, else steer plus assists, plus the line magnet when the finger is nearly still
    if (r.wall) {
      const k = Math.min(1, dt / Math.max(dt, r.wall.left));
      r.heading = wrap(r.heading + wrap(r.wall.target - r.heading) * k);
      r.wall.left -= dt;
      if (r.wall.left <= 0) r.wall = null;
    } else {
      const st = clamp(r.steer + edgeAssist(), -1, 1);
      const scale = clamp(RIDE.TURN_SPEED_REF / Math.max(1, r.speed), RIDE.TURN_SCALE_MIN, RIDE.TURN_SCALE_MAX);
      r.heading = wrap(r.heading + st * RIDE.TURN_RATE * scale * dt);
      if (Math.abs(r.steer) < RIDE.MAGNET_STEER_MAX) magnet(dt);
    }
    r.lean = RIDE.LEAN_MAX * r.steer;

    // speed
    const slope = slopeAlong(r.x, r.z, r.heading);
    r.speed += ((RIDE.CRUISE + r.boost - r.speed) * RIDE.RELAX + RIDE.SLOPE_ACCEL * Math.sin(slope)) * dt;
    r.speed = clamp(r.speed, RIDE.SPEED_MIN, RIDE.SPEED_MAX);

    // move
    const ox = r.x, oz = r.z;
    let nx = ox + Math.sin(r.heading) * r.speed * dt, nz = oz + Math.cos(r.heading) * r.speed * dt;
    let hit;
    [nx, nz, hit] = clampEdges(nx, nz);
    if (hit === 'x') r.heading = Math.cos(r.heading) >= 0 ? 0 : Math.PI;
    if (hit === 'z') r.heading = (Math.sin(r.heading) >= 0 ? 1 : -1) * Math.PI / 2;
    let blocked;
    [nx, nz, blocked] = blockSolids(ox, oz, nx, nz, r.y);
    if (blocked) { const mx = nx - ox, mz = nz - oz; if (mx * mx + mz * mz > 1e-10) r.heading = Math.atan2(mx, mz); }

    const g1 = groundAt(nx, nz);
    const yb = r.y + r.vy * dt - 0.5 * AIR.GRAVITY * dt * dt;
    if (g1 < yb - RIDE.LEAVE_GROUND_GAP) {
      // the snow falls away: fly unless the hop would be tiny (glue)
      const p = predictAir({ x: ox, y: r.y, z: oz, vx: Math.sin(r.heading) * r.speed, vy: r.vy, vz: Math.cos(r.heading) * r.speed });
      if (!(p.time < RIDE.GLUE_TIME && p.maxAbove < RIDE.GLUE_HEIGHT)) {
        takeoff(r.vy, 'lip');
        stepAir(dt, input);
        return;
      }
    }
    // stay on the ground; vertical speed is the ground's. A step (onto or off a box top, steeper than 45
    // degrees) is not a slope and gives no vertical speed
    const rise = g1 - r.y, run = Math.hypot(nx - ox, nz - oz);
    r.vy = Math.abs(rise) > run * 1.0 + 1e-4 ? 0 : rise / dt;
    r.x = nx; r.z = nz; r.y = g1;
  }

  function stepAir(dt, input) {
    const target = clamp(input.steer || 0, -1, 1);
    r.steer += clamp(target - r.steer, -RIDE.STEER_FOLLOW * dt, RIDE.STEER_FOLLOW * dt);
    r.lean = RIDE.LEAN_MAX * r.steer * 0.5;
    if (input.pop) emit({ type: 'air-tap' }); // tricks arrive in step 7
    // sideways drift only
    const hs = Math.hypot(r.vx, r.vz) || 1;
    const rx = r.vz / hs, rz = -r.vx / hs;
    r.vx += rx * AIR.STEER_ACCEL * r.steer * dt;
    r.vz += rz * AIR.STEER_ACCEL * r.steer * dt;
    const nvy = r.vy - AIR.GRAVITY * dt;
    let ny = r.y + (r.vy + nvy) * 0.5 * dt;
    r.vy = nvy;
    const ox = r.x, oz = r.z;
    let nx = ox + r.vx * dt, nz = oz + r.vz * dt, hit;
    [nx, nz, hit] = clampEdges(nx, nz);
    if (hit === 'x') r.vx = 0;
    if (hit === 'z') r.vz = 0;
    // a box side met in the air: step up onto its top if nearly there (AIR_STEP_UP), else turn along the wall
    // keeping 85% of the speed, as on the ground, and fall beside it
    const s = solidAt(nx, nz);
    if (s && s.top !== undefined && ny < s.top && !solidAt(ox, oz)) {
      if (s.top - ny > AIR.STEP_UP) {
        const inX = ox >= s.px0 && ox <= s.px1; // crossed a z face: the wall runs along x
        const hs0 = Math.max(RIDE.SPEED_MIN, Math.hypot(r.vx, r.vz) * RIDE.WALL_SPEED_MUL);
        if (inX) {
          const sg = Math.abs(r.vx) > 0.2 * hs0 ? Math.sign(r.vx) : (ox - s.px0 < s.px1 - ox ? -1 : 1);
          nz = oz; r.vx = sg * hs0; r.vz = 0;
        } else {
          const sg = Math.abs(r.vz) > 0.2 * hs0 ? Math.sign(r.vz) : (oz - s.pz0 < s.pz1 - oz ? -1 : 1);
          nx = ox; r.vz = sg * hs0; r.vx = 0;
        }
        nx = r.x + r.vx * dt; nz = r.z + r.vz * dt;
        if (solidAt(nx, nz)) { nx = r.x; nz = r.z; }
        emit({ type: 'wall', solid: s.id, air: true });
      } else ny = s.top;
    }
    r.x = nx; r.z = nz; r.y = ny;
    r.heading = Math.atan2(r.vx, r.vz);
    r.airTime += dt;
    r.predictIn -= dt;
    if (r.predictIn <= 0) { r.landing = predictAir(r); r.predictIn = AIR.PREDICT_EVERY; }
    const g = groundAt(r.x, r.z);
    if (r.y <= g) land(g);
  }

  r.step = (dt, input = {}) => {
    r.time += dt;
    if (r.mode === MODE.AIR) stepAir(dt, input);
    else stepRide(dt, input);
    r.speedNow = r.mode === MODE.AIR ? Math.hypot(r.vx, r.vz) : r.speed;
    r.stats.minSpeed = Math.min(r.stats.minSpeed, r.speedNow);

    // stuck guard: too slow for 1 s, or an invalid position, or under the ground
    const g = groundAt(r.x, r.z);
    const valid = Number.isFinite(r.x + r.y + r.z + r.heading + r.speed)
      && Math.abs(r.x) <= PARK.PX_LIMIT + 0.01 && r.z >= PARK.PZ_MIN - 0.01 && r.z <= PARK.PZ_MAX + 0.01
      && r.y >= g - 0.3;
    if (!valid) { r.stats.invalid++; respawn('invalid'); return; }
    r.stuckT = r.speedNow < RIDE.STUCK_SPEED ? r.stuckT + dt : 0;
    if (r.stuckT >= RIDE.STUCK_TIME) { respawn('stuck'); return; }
    // until the tow ropes exist (step 6), reaching the berm takes you back to the start
    if (r.lapReset && r.mode === MODE.RIDE && r.z > 200) respawn('lap', SPAWN);
  };

  r.speedKmh = () => r.speedNow / KMH;
  r.respawn = respawn;
  return r;
}
