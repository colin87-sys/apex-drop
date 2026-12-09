// Air contacts with the park's colliders (physics audit C.4): the rider's body is a capsule turned by the trick
// director's rotation, tested each air step against the colliders near it (park/colliders.js). Pure: no three.js.
//
// Outcomes, once per collider per air (the body is always pushed out of a solid or overhead object, every step):
//   TAP     an overhead object (or the hoop ring) touched with the board end, closing slower than COLLIDE.TAP_CLOSE:
//           the board slides on it. Inverted: an UPSIDE-DOWN TAP, and on an underside a CEILING SLIDE held along it.
//   WIRE    a cable, flag line or thin post brushed (speed x COLLIDE.WIRE_SPEED).
//   ROOF    a solid object's top met from above: a small bounce.
//   SMACK   a solid or overhead object hit with the body (or the board, fast): the normal part of the velocity is
//           reversed at COLLIDE.RESTITUTION, the rest kept at COLLIDE.SMACK_KEEP; the trick turning is cancelled.
//   CLOSE   no contact, within COLLIDE.CLOSE m: a CLOSE CALL.
//   brush   a soft object (flags, nets): a wobble only.
// Events: { type: 'graze', how: 'tap' | 'slide' | 'wire' | 'roof' | 'close', id, inverted, ... }, { type: 'graze-end' },
//         { type: 'smack', id, part, speed, lost, cancelled, ... }, { type: 'brush', id }.
import { COLLIDE, RIDE, DEFLECT } from '../config.js';
import { deflect } from './deflect.js';
import { collidersNear } from '../park/colliders.js';
import { hyp } from './hyp.js';
import { obbQuery, hullQuery } from './convex.js';

const HALF = COLLIDE.BODY_LEN / 2, R = COLLIDE.BODY_R;
const AIR_OPTS = { air: true }, AIR_OUT = { vx: 0, vy: 0, vz: 0, speed: 0, kept: 1, turned: 0, th: 90, I: 0, sev: 'none', leaving: true };
const SAMPLES = 9;

/** The body's up axis from the heading and the trick director's rotation (riderView: YXZ, pitch, -yaw, tilt). */
export function bodyUp(heading, rot) {
  const p = rot ? rot.pitch : 0, t = rot ? rot.tilt : 0, a = heading - (rot ? rot.yaw : 0);
  const x = -Math.sin(t), y = Math.cos(t) * Math.cos(p), z = Math.cos(t) * Math.sin(p);
  return [x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)];
}

/** The body segment: board end B and head end H, the body's centre COLLIDE.BODY_LEN / 2 above the feet when upright. */
export function bodySegment(x, y, z, U) {
  const cy = y + HALF;
  return { B: [x - U[0] * HALF, cy - U[1] * HALF, z - U[2] * HALF], H: [x + U[0] * HALF, cy + U[1] * HALF, z + U[2] * HALF] };
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Closest points between segments p1-q1 and p2-q2: { d, s, P (on the first), Q (on the second) }. */
function segSeg(p1, q1, p2, q2) {
  const d1 = [q1[0] - p1[0], q1[1] - p1[1], q1[2] - p1[2]], d2 = [q2[0] - p2[0], q2[1] - p2[1], q2[2] - p2[2]];
  const r = [p1[0] - p2[0], p1[1] - p2[1], p1[2] - p2[2]];
  const a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r);
  let s, t;
  if (a <= 1e-9 && e <= 1e-9) { s = t = 0; } else if (a <= 1e-9) { s = 0; t = Math.min(1, Math.max(0, f / e)); } else {
    const c = dot(d1, r);
    if (e <= 1e-9) { t = 0; s = Math.min(1, Math.max(0, -c / a)); } else {
      const b = dot(d1, d2), den = a * e - b * b;
      s = den > 1e-9 ? Math.min(1, Math.max(0, (b * f - c * e) / den)) : 0;
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = Math.min(1, Math.max(0, -c / a)); } else if (t > 1) { t = 1; s = Math.min(1, Math.max(0, (b - c) / a)); }
    }
  }
  const P = [p1[0] + d1[0] * s, p1[1] + d1[1] * s, p1[2] + d1[2] * s], Q = [p2[0] + d2[0] * t, p2[1] + d2[1] * t, p2[2] + d2[2] * t];
  return { d: hyp(P[0] - Q[0], P[1] - Q[1], P[2] - Q[2]), s, P, Q };
}

const _cq = { d: 0, nx: 0, ny: 0, nz: 0 }, _cn = [0, 0, 0];
/**
 * The contact of the body segment B-H with a collider: { clear (distance minus radii, < 0 inside), s (0 at the
 * board end .. 1 at the head), n (unit normal from the collider toward the body) }.
 */
export function contact(c, B, H) {
  if (c.shape === 'capsule') {
    const k = segSeg(B, H, c.a, c.b);
    let n = [k.P[0] - k.Q[0], k.P[1] - k.Q[1], k.P[2] - k.Q[2]];
    const l = Math.hypot(...n);
    n = l > 1e-6 ? [n[0] / l, n[1] / l, n[2] / l] : [0, 1, 0];
    return { clear: k.d - c.r - R, s: k.s, n };
  }
  if (c.shape === 'obb' || c.shape === 'hull') { // E4 (540 INDY): an oriented box or a convex hull, the body's nearest sample (signed distance, outward normal)
    const q = c.shape === 'obb' ? obbQuery : hullQuery;
    let bd = Infinity, bs = 0;
    for (let i = 0; i < SAMPLES; i++) {
      const s = i / (SAMPLES - 1);
      q(c, B[0] + (H[0] - B[0]) * s, B[1] + (H[1] - B[1]) * s, B[2] + (H[2] - B[2]) * s, _cq);
      if (_cq.d < bd) { bd = _cq.d; bs = s; _cn[0] = _cq.nx; _cn[1] = _cq.ny; _cn[2] = _cq.nz; }
    }
    return { clear: bd - R, s: bs, n: [_cn[0], _cn[1], _cn[2]] };
  }
  const b = c.box;
  let best = null;
  for (let i = 0; i < SAMPLES; i++) {
    const s = i / (SAMPLES - 1), P = [B[0] + (H[0] - B[0]) * s, B[1] + (H[1] - B[1]) * s, B[2] + (H[2] - B[2]) * s];
    const qx = Math.min(b.x1, Math.max(b.x0, P[0])), qy = Math.min(b.y1, Math.max(b.y0, P[1])), qz = Math.min(b.z1, Math.max(b.z0, P[2]));
    let d = hyp(P[0] - qx, P[1] - qy, P[2] - qz), n;
    if (d > 1e-9) n = [(P[0] - qx) / d, (P[1] - qy) / d, (P[2] - qz) / d];
    else {
      // inside: out through the nearest face
      const f = [[P[0] - b.x0, -1, 0, 0], [b.x1 - P[0], 1, 0, 0], [P[1] - b.y0, 0, -1, 0], [b.y1 - P[1], 0, 1, 0], [P[2] - b.z0, 0, 0, -1], [b.z1 - P[2], 0, 0, 1]];
      f.sort((u, v) => u[0] - v[0]);
      d = -f[0][0]; n = [f[0][1], f[0][2], f[0][3]];
    }
    if (!best || d < best.d) best = { d, s, n };
  }
  return { clear: best.d - R, s: best.s, n: best.n };
}

/**
 * How far down the body must move to clear an overhead object it meets from below, or null when it does not meet it
 * from below (its lowest touching point is above the object's middle: a side or a top).
 */
function ceilingDrop(c, seg) {
  if (c.shape === 'obb' || c.shape === 'hull') return null; // (an oriented solid has no ceiling slide: its underside is a plain contact)
  const { B, H } = seg;
  let drop = 0, any = false;
  for (let i = 0; i < SAMPLES; i++) {
    const s = i / (SAMPLES - 1), P = [B[0] + (H[0] - B[0]) * s, B[1] + (H[1] - B[1]) * s, B[2] + (H[2] - B[2]) * s];
    let bottom, mid;
    if (c.shape === 'box') {
      const b = c.box;
      if (P[0] < b.x0 - R || P[0] > b.x1 + R || P[2] < b.z0 - R || P[2] > b.z1 + R) continue;
      bottom = b.y0; mid = (b.y0 + b.y1) / 2;
    } else {
      // a lying capsule (a crane's jib): its axis height over the point, from below its radius
      const ex = c.b[0] - c.a[0], ez = c.b[2] - c.a[2], L2 = ex * ex + ez * ez;
      if (L2 < 1e-6) return null;
      const t = Math.max(0, Math.min(1, ((P[0] - c.a[0]) * ex + (P[2] - c.a[2]) * ez) / L2));
      const qx = c.a[0] + ex * t, qz = c.a[2] + ez * t, qy = c.a[1] + (c.b[1] - c.a[1]) * t;
      if (hyp(P[0] - qx, P[2] - qz) > c.r + R) continue;
      bottom = qy - c.r; mid = qy;
    }
    if (P[1] > mid) return null;
    const need = P[1] + R - bottom;
    if (need > 0) { drop = Math.max(drop, need); any = true; }
  }
  // deeper than a step's rise could reach from below: the body came in through a side, which is not a ceiling
  return any && drop <= 0.35 ? drop : null;
}

const near = (c, x, z, m) => x >= c.aabb.x0 - m && x <= c.aabb.x1 + m && z >= c.aabb.z0 - m && z <= c.aabb.z1 + m;

/**
 * One air step's contacts. `r` is the rider (x, y, z, vx, vy, vz, heading, time, air contact state), `rot` the trick
 * director's rotation now, `emit` the rider's event sink, `cb` { smack(), tapRecent() }. Moves the rider out of what
 * it touches and changes its velocity; returns the outcomes of this step (for tests).
 */
export function airContacts(r, rot, emit, cb) {
  const U = bodyUp(r.heading, rot);
  const inverted = U[1] < COLLIDE.INVERTED_UP;
  const st = r.contacts;
  const done = [];
  // a ceiling slide in progress: held against the underside while under it and inverted, for at most SLIDE_MAX s
  if (st.slide) {
    const sl = st.slide, b = sl.c.box;
    sl.t += r.dt;
    const B = bodySegment(r.x, r.y, r.z, U).B; // the board end is what slides along the underside
    const under = B[0] >= b.x0 - R && B[0] <= b.x1 + R && B[2] >= b.z0 - R && B[2] <= b.z1 + R;
    if (!under || !inverted || sl.t > COLLIDE.SLIDE_MAX) {
      emit({ type: 'graze-end', id: sl.c.id, time: sl.t });
      st.slide = null; r.contact = null;
    } else {
      // the board end stays on the underside
      r.y += b.y0 - R - B[1];
      r.vy = 0; // held: the underside takes the rider's weight while the slide lasts
      emit({ type: 'graze-slide', id: sl.c.id, dt: r.dt });
      done.push('slide');
      return done;
    }
  }
  let seg = bodySegment(r.x, r.y, r.z, U);
  // a set piece (the Plumb's block over YDK5): an inverted rider whose board passes under its underside within
  // COLLIDE.SET_PIECE_REACH is pulled up onto it (the board meets it), as the rail and hoop magnets help a line
  if (inverted) {
    for (const c of collidersNear(r.x, r.z)) {
      // (phone test 2: every overhead box pulls an inverted board up from COLLIDE.TAP_REACH, a set piece from further)
      if (c.cls !== 'overhead' || c.shape !== 'box' || st.seen.has(c.group || c.id)) continue;
      const b = c.box, B = seg.B, gap = b.y0 - R - B[1];
      if (B[0] < b.x0 || B[0] > b.x1 || B[2] < b.z0 || B[2] > b.z1 || gap < 0 || gap > (c.setPiece ? COLLIDE.SET_PIECE_REACH : COLLIDE.TAP_REACH)) continue;
      r.y += gap + 0.01;
      seg = bodySegment(r.x, r.y, r.z, U);
    }
  }
  for (const c of collidersNear(r.x, r.z)) {
    if (!near(c, r.x, r.z, COLLIDE.CLOSE + HALF + R + 0.4)) continue;
    const k = contact(c, seg.B, seg.H);
    if (k.clear > COLLIDE.CLOSE) continue;
    // an overhead object over the rail the rider is coming down onto (Peak's billboard over RailPlacer go5887): the rail is ridden under it
    if ((c.cls === 'overhead' || c.cls === 'solid') && cb.underRail && cb.underRail(c)) continue;
    const key = c.group || c.id, seen = st.seen.has(key);
    const v = [r.vx, r.vy, r.vz], vn = dot(v, k.n), closing = -vn;
    const boardEnd = k.s * COLLIDE.BODY_LEN <= COLLIDE.BOARD_END;
    if (c.cls === 'soft') {
      if (k.clear <= 0 && !seen) { st.seen.add(key); emit({ type: 'brush', id: key }); done.push('brush'); }
      continue;
    }
    if (c.cls === 'thin') {
      if (k.clear <= 0 && !seen) {
        st.seen.add(key);
        // collisions stage C4: an upright post (a sign's, a tent's) is a POLE: the law's nudge and cost (still a
        // WIRE TAP for the points); a cable or a flag line keeps the plain WIRE cost
        if (DEFLECT.LAW && c.thick === 'pole' && c.shape === 'capsule' && hyp(c.a[0] - c.b[0], c.a[2] - c.b[2]) < 1e-6 && vn < 0) {
          const o = deflect(r.vx, r.vy, r.vz, k.n[0], k.n[1], k.n[2], 'pole', AIR_OPTS, AIR_OUT);
          r.vx = o.vx; r.vy = o.vy; r.vz = o.vz;
        } else { r.vx *= COLLIDE.WIRE_SPEED; r.vz *= COLLIDE.WIRE_SPEED; }
        emit({ type: 'graze', how: 'wire', id: key, inverted, x: r.x, y: r.y, z: r.z });
        done.push('wire');
      }
      continue;
    }
    if (k.clear > 0) {
      // no contact: a close call with a solid or overhead object (once per object per air)
      if (!seen && c.cls !== 'bonk' && k.clear <= COLLIDE.CLOSE && !st.close.has(key)) {
        st.close.add(key);
        emit({ type: 'graze', how: 'close', id: key, inverted, trick: !!(rot && rot.active), x: r.x, y: r.y, z: r.z, clear: k.clear });
        done.push('close');
      }
      continue;
    }
    // phone test 1: met from below (the body under the object's middle), an overhead object is a ceiling: the body is
    // pushed straight down out of it and only the upward speed is taken, so a touch never throws the rider backwards
    if (c.cls === 'overhead') {
      const drop = ceilingDrop(c, seg);
      if (drop !== null) {
        r.y -= drop + 1e-3;
        const up = Math.max(0, r.vy);
        const smack = !boardEnd && !cb.tapRecent() && up > COLLIDE.CEILING_SMACK;
        if (smack) {
          // the head or the body driven up into it fast: a smack, the upward speed turned down, the speed along kept
          const hs0 = hyp(r.vx, r.vz), sp0 = hyp(r.vx, r.vy, r.vz);
          r.vy = -COLLIDE.RESTITUTION * up - 1;
          r.vx *= COLLIDE.SMACK_KEEP; r.vz *= COLLIDE.SMACK_KEEP;
          const hs = hyp(r.vx, r.vz);
          if (hs < RIDE.SPEED_MIN && hs0 >= RIDE.SPEED_MIN) { r.vx *= RIDE.SPEED_MIN / hs; r.vz *= RIDE.SPEED_MIN / hs; }
          if (!(r.time < (st.smackAt[key] ?? -1e9) + COLLIDE.SMACK_AGAIN)) {
            st.smackAt[key] = r.time; st.seen.add(key);
            const cancelled = cb.smack();
            const part = k.s * COLLIDE.BODY_LEN >= COLLIDE.BODY_LEN - 0.35 ? 'head' : 'body';
            emit({ type: 'smack', id: key, kind: c.cls, part, inverted, speed: up, lost: sp0 - hyp(r.vx, r.vy, r.vz), cancelled, x: r.x, y: r.y, z: r.z, nx: 0, ny: -1, nz: 0 });
            done.push('smack');
          }
          continue;
        }
        r.vy = Math.min(r.vy, 0);
        if (!seen) {
          st.seen.add(key);
          r.vx *= COLLIDE.TAP_SPEED; r.vz *= COLLIDE.TAP_SPEED; // the speed along is kept, in its direction
          if (inverted && c.shape === 'box') {
            st.slide = { c, t: 0 };
            r.vx *= COLLIDE.SLIDE_SPEED; r.vz *= COLLIDE.SLIDE_SPEED;
            r.contact = { id: c.id, how: 'slide', nx: 0, ny: -1, nz: 0 };
          }
          emit({ type: 'graze', how: 'tap', id: key, kind: c.cls, inverted, underside: true, slide: !!st.slide, setPiece: c.setPiece || null, part: boardEnd ? 'board' : 'body', x: r.x, y: r.y, z: r.z, nx: 0, ny: -1, nz: 0, speed: up });
          done.push('tap');
        }
        continue;
      }
    }
    // contact: push the body out along the normal, every step
    const push = -k.clear + 1e-3;
    r.x += k.n[0] * push; r.y += k.n[1] * push; r.z += k.n[2] * push;
    const fromAbove = c.cls === 'solid' && k.n[1] > COLLIDE.ROOF_COS && r.vy <= 0;
    const tapLike = (c.cls === 'overhead' || c.cls === 'bonk') && (boardEnd && closing < COLLIDE.TAP_CLOSE || cb.tapRecent());
    // a GLANCE object (540 INDY's ball): any side contact in the air is a tap, board or body, at any closing speed: a rider clearing it mid-trick brushes it and rides on
    const glance = !!c.glance && !fromAbove;
    if (c.cls === 'bonk' || tapLike || glance) {
      // (phone test 1: a tap off an overhead object's side takes the speed into it, never the speed along the travel:
      // the across-the-ground velocity keeps its direction)
      const h0x = r.vx, h0z = r.vz;
      if (vn < 0) { r.vx -= vn * k.n[0]; r.vy -= vn * k.n[1]; r.vz -= vn * k.n[2]; }
      if (c.cls === 'overhead' && r.vx * h0x + r.vz * h0z < 0.5 * (h0x * h0x + h0z * h0z)) { r.vx = h0x; r.vz = h0z; }
      if (!seen) {
        st.seen.add(key);
        r.vx *= COLLIDE.TAP_SPEED; r.vz *= COLLIDE.TAP_SPEED;
        const underside = k.n[1] < -0.7;
        if (underside && inverted && c.shape === 'box') {
          st.slide = { c, t: 0 };
          r.vx *= COLLIDE.SLIDE_SPEED; r.vz *= COLLIDE.SLIDE_SPEED;
          r.contact = { id: c.id, how: 'slide', nx: k.n[0], ny: k.n[1], nz: k.n[2] };
        }
        emit({ type: 'graze', how: 'tap', id: key, kind: c.cls, ...(glance ? { glance: true } : {}), inverted, underside, slide: !!st.slide, setPiece: c.setPiece || null, part: glance && !boardEnd ? 'body' : 'board', x: r.x, y: r.y, z: r.z, nx: k.n[0], ny: k.n[1], nz: k.n[2], speed: closing });
        done.push('tap');
      }
      continue;
    }
    if (fromAbove) {
      r.vy = Math.max(r.vy, COLLIDE.ROOF_UP);
      if (!seen) {
        st.seen.add(key);
        r.vx *= COLLIDE.ROOF_SPEED; r.vz *= COLLIDE.ROOF_SPEED;
        emit({ type: 'graze', how: 'roof', id: key, inverted, x: r.x, y: r.y, z: r.z });
        done.push('roof');
      }
      continue;
    }
    // collisions stage C4 (FABLE-OBJECT-COLLISION-PLAN.md 2.4): a solid object's side answers with the law (the AIR
    // numbers for walls and trunks, the pole's for a pole): CLIP (the speed only), BUMP (the trick keeps turning) or
    // SMACK (today's: the trick cancelled). A dead-on hit comes back at most AIR_BACK m/s and the landing leaves
    // along the face. Leaving the face: pushed out only.
    if (DEFLECT.LAW && c.cls === 'solid') {
      if (!(vn < 0)) continue;
      const hs0 = hyp(r.vx, r.vz), sp0 = hyp(r.vx, r.vy, r.vz), vin = { x: r.vx, z: r.vz };
      const o = deflect(r.vx, r.vy, r.vz, k.n[0], k.n[1], k.n[2], c.thick, AIR_OPTS, AIR_OUT);
      r.vx = o.vx; r.vy = o.vy; r.vz = o.vz;
      if (k.n[1] < -0.7) r.vy = Math.min(r.vy, -1);
      const hs = hyp(r.vx, r.vz);
      if (o.turned >= DEFLECT.KNOCK_TURN) {
        if (hs > DEFLECT.AIR_BACK) { r.vx *= DEFLECT.AIR_BACK / hs; r.vz *= DEFLECT.AIR_BACK / hs; }
        const nh = hyp(k.n[0], k.n[2]) || 1, nx = k.n[0] / nh, nz = k.n[2] / nh, tang = vin.x * -nz + vin.z * nx;
        r.airKnock = { nx, nz, side: Math.abs(tang) > 0.05 * hs0 ? Math.sign(tang) : 0 };
      } else if (hs < RIDE.SPEED_MIN && hs0 >= RIDE.SPEED_MIN) {
        const m = hs > 1e-3 ? RIDE.SPEED_MIN / hs : 0;
        if (m) { r.vx *= m; r.vz *= m; } else { r.vx = k.n[0] * RIDE.SPEED_MIN; r.vz = k.n[2] * RIDE.SPEED_MIN; }
      }
      if (r.time < (st.smackAt[key] ?? -1e9) + COLLIDE.SMACK_AGAIN) continue;
      st.smackAt[key] = r.time;
      st.seen.add(key);
      const part = boardEnd ? 'board' : k.s * COLLIDE.BODY_LEN >= COLLIDE.BODY_LEN - 0.35 ? 'head' : 'body';
      // stage C6 (plan 2.4): a tap just before a BUMP or SMACK on a wall or trunk saves it: a WALL BONK, off along
      // the law's direction at TAP_SAVE_KEEP of the speed, the trick still turning (a dead-on hit is never saved)
      const wb = (o.sev === 'smack' || o.sev === 'bump') && o.turned < DEFLECT.KNOCK_TURN && DEFLECT.TAP_SAVE_THICK.includes(c.thick) && cb.wallBonk ? cb.wallBonk(key) : null;
      if (wb) {
        const hs = hyp(r.vx, r.vz), keep = DEFLECT.TAP_SAVE_KEEP * hs0;
        if (hs > 1e-3) { r.vx *= keep / hs; r.vz *= keep / hs; }
        r.vy = Math.max(r.vy, wb.vy);
        emit({ type: 'wall-tap', solid: key, air: true, points: wb.points, saved: o.sev, thick: c.thick, mat: c.mat, x: r.x, y: r.y, z: r.z });
        done.push('wall-tap');
        continue;
      }
      if (o.sev === 'smack') {
        const cancelled = cb.smack();
        emit({ type: 'smack', id: key, kind: c.cls, part, inverted, speed: closing, sev: 'smack', I: o.I, turned: o.turned, thick: c.thick, mat: c.mat, lost: sp0 - hyp(r.vx, r.vy, r.vz), cancelled, x: r.x, y: r.y, z: r.z, nx: k.n[0], ny: k.n[1], nz: k.n[2] });
        done.push('smack');
      } else if (o.sev === 'bump' || o.sev === 'clip') {
        if (o.sev === 'bump') r.airBump = true;
        emit({ type: 'air-hit', id: key, kind: c.cls, sev: o.sev, part, inverted, I: o.I, turned: o.turned, thick: c.thick, mat: c.mat, lost: sp0 - hyp(r.vx, r.vy, r.vz), x: r.x, y: r.y, z: r.z, nx: k.n[0], ny: k.n[1], nz: k.n[2] });
        done.push(o.sev);
      }
      continue;
    }
    // a smack: the normal part of the velocity reversed at RESTITUTION, the tangential part kept at SMACK_KEEP
    const hs0 = hyp(r.vx, r.vz), sp0 = hyp(r.vx, r.vy, r.vz);
    if (vn < 0) {
      const tx = r.vx - vn * k.n[0], ty = r.vy - vn * k.n[1], tz = r.vz - vn * k.n[2];
      const kn = -COLLIDE.RESTITUTION * vn;
      r.vx = tx * COLLIDE.SMACK_KEEP + kn * k.n[0]; r.vy = ty * COLLIDE.SMACK_KEEP + kn * k.n[1]; r.vz = tz * COLLIDE.SMACK_KEEP + kn * k.n[2];
    }
    if (k.n[1] < -0.7) r.vy = Math.min(r.vy, -1);
    const hs = hyp(r.vx, r.vz);
    if (hs < RIDE.SPEED_MIN && hs0 >= RIDE.SPEED_MIN) {
      // never slower than the floor across the ground: along the surface, or straight back out
      const m = hs > 1e-3 ? RIDE.SPEED_MIN / hs : 0;
      if (m) { r.vx *= m; r.vz *= m; } else { r.vx = k.n[0] * RIDE.SPEED_MIN; r.vz = k.n[2] * RIDE.SPEED_MIN; }
    }
    if (!(r.time < (st.smackAt[key] ?? -1e9) + COLLIDE.SMACK_AGAIN)) {
      st.smackAt[key] = r.time;
      st.seen.add(key);
      const cancelled = cb.smack();
      const part = boardEnd ? 'board' : k.s * COLLIDE.BODY_LEN >= COLLIDE.BODY_LEN - 0.35 ? 'head' : 'body';
      emit({ type: 'smack', id: key, kind: c.cls, part, inverted, speed: closing, lost: sp0 - hyp(r.vx, r.vy, r.vz), cancelled, x: r.x, y: r.y, z: r.z, nx: k.n[0], ny: k.n[1], nz: k.n[2] });
      done.push('smack');
    }
  }
  return done;
}

/** A fresh per-air contact state. */
export const newContacts = () => ({ seen: new Set(), close: new Set(), smackAt: {}, slide: null });

/** Is (x, y, z), with the body along U (upright unless given), inside a solid or overhead collider? (tests, the predictor) */
export function bodyInside(x, y, z, margin = 0, U = [0, 1, 0]) {
  const seg = bodySegment(x, y, z, U);
  for (const c of collidersNear(x, z)) {
    if (c.cls !== 'solid' && c.cls !== 'overhead') continue;
    if (!near(c, x, z, HALF + R)) continue;
    const k = contact(c, seg.B, seg.H);
    if (k.clear < -margin) return c;
  }
  return null;
}
