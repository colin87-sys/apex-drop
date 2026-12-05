// Tails: the strands that hang from the rider and stream in the wind (rider and trail look plan, section 4). The
// scarf is the first: two strands from the back of the collar (bone acc0). The same code later carries a ponytail,
// bandana tails or coat tails per character. Pure: no three.js and no DOM, fixed memory, no allocation per call, so
// tests run it in Node.
//
//   const tails = createTails(TAILS)            // { STRANDS: [{ n, seg, splay }, ...], ...numbers below }
//   tails.update(dt, input)                     // input: see makeTailsInput(); steps at 1/HZ, at most MAX_STEPS a call
//   tails.strands[s].pos                         // Float32Array(n * 3), world space (three.js axes, y up)
//   tails.active(s), tails.count(s)              // the governor's levels: setLevel(0..3)
//
// Each fixed step, for each point after the anchor: Verlet with the motion relative to the anchor damped; the force
// is a drag toward the felt wind plus a share of gravity. The felt wind is the air the rider meets, turned about the
// up axis by the strand's splay (so the two strands form a V) and tilted up by the lift (so they ride above the
// shoulders: the chase camera looks along the wind, and a strand that streams straight back shows as a blob), with a
// travelling flutter. Then one follow-the-leader pass from the anchor (each segment exactly `seg` long, no
// iteration, unconditionally stable), the collision spheres (head, chest), the ground plane, and a speed clamp.
// An anchor that jumps more than RESET m in a step (respawn, restart) lays the strands out along the wind.

export const TAILS_DEFAULTS = {
  STRANDS: [{ n: 12, seg: 0.09, splay: 18 }, { n: 9, seg: 0.09, splay: -18 }], // splay: degrees about the up axis
  HZ: 60, MAX_STEPS: 3,
  DAMP: 0.92, // the motion relative to the anchor kept per step
  DRAG: 6, // 1/s: how fast a point takes the felt wind's velocity
  GRAVITY: 0.35, // share of g
  LIFT_DEG: 30, LIFT_FROM: 2, LIFT_FULL: 12, // degrees the felt wind is tilted up, ramping in from LIFT_FROM to LIFT_FULL m/s
  MAX_ELEV: 55, // degrees: the steepest the felt wind may climb (falling out of an air would stand the strands up)
  FLUTTER_DEG: 14, FLUTTER_FULL: 15, FLUTTER_HZ: 14, FLUTTER_K: 0.9, // a travelling wave: degrees of swing, phase time*HZ - i*K
  AMBIENT: 1.5, AMBIENT_BELOW: 3, AMBIENT_DIR: [0.8, 0, 0.6], // m/s of air when the rider is slower than AMBIENT_BELOW
  STEP_MAX: 0.5, // m a point may move against its anchor in one step
  RESET: 3, // m: an anchor jump this long lays the strands out again
  GROUND_GAP: 0.03, // m kept above the ground plane
  SPHERES: 2, // collision spheres (at most 4)
};

const G = 9.81, DEG = Math.PI / 180;
// (Math.hypot allocates in V8 for three arguments; these do not)
const len3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
const len2 = (x, z) => Math.sqrt(x * x + z * z);

/** The input object, created once by the caller and refilled every frame (no allocation per frame). */
export function makeTailsInput(strands = 2, spheres = 2) {
  return {
    anchors: new Float32Array(strands * 3), // each strand's first point, world
    vel: new Float32Array(3), // the rider's velocity, world m/s
    spheres: new Float32Array(spheres * 4), // centre xyz, radius
    groundP: new Float32Array([0, -1e9, 0]), groundN: new Float32Array([0, 1, 0]), // the plane under the rider
  };
}

export function createTails(cfg = TAILS_DEFAULTS) {
  const c = { ...TAILS_DEFAULTS, ...cfg };
  const S = c.STRANDS.length;
  const strands = c.STRANDS.map((d) => ({ n: d.n, seg: d.seg, splay: d.splay * DEG, pos: new Float32Array(d.n * 3), prev: new Float32Array(d.n * 3), len: (d.n - 1) * d.seg }));
  // the anchors at the start of this frame's steps (interpolated across the steps) and the last step's
  const a0 = new Float32Array(S * 3), aLast = new Float32Array(S * 3);
  const nSph = Math.min(4, c.SPHERES);
  // the clock and the accumulator live in a typed array: a double in a closure is boxed again on every write
  const T = new Float64Array(2); // [time, accumulator]
  let fresh = true, level = 0, lowN = 0, lowHz = 0;
  const step = 1 / c.HZ;
  const W = new Float32Array(3); // scratch: the felt wind

  const count = (s) => (s === 0 && lowN ? Math.min(lowN, strands[0].n) : strands[s].n);
  const active = (s) => s === 0 || (level < 2 && !lowN);

  function layout(s, ax, ay, az, dx, dy, dz) {
    const st = strands[s], n = st.n, p = st.pos, q = st.prev;
    let l = len3(dx, dy, dz);
    if (l < 1e-6) { dx = 0; dy = -1; dz = 0; l = 1; }
    dx /= l; dy /= l; dz /= l;
    for (let i = 0; i < n; i++) {
      p[i * 3] = q[i * 3] = ax + dx * st.seg * i;
      p[i * 3 + 1] = q[i * 3 + 1] = ay + dy * st.seg * i;
      p[i * 3 + 2] = q[i * 3 + 2] = az + dz * st.seg * i;
    }
  }

  function stepOnce(h, k, input) {
    T[0] += h;
    const time = T[0];
    const v = input.vel, vx = v[0], vy = v[1], vz = v[2];
    const speed = len2(vx, vz);
    // the air: still, plus the ambient breeze below AMBIENT_BELOW m/s (so the strands never hang dead)
    const amb = c.AMBIENT * Math.max(0, 1 - speed / c.AMBIENT_BELOW), ad = c.AMBIENT_DIR, al = len3(ad[0], ad[1], ad[2]) || 1;
    // the air as the rider meets it (relative), horizontal part
    const rx = ad[0] / al * amb - vx, rz = ad[2] / al * amb - vz, ry = ad[1] / al * amb - vy;
    const rh = len2(rx, rz), rm = len3(rx, ry, rz);
    const lift = c.LIFT_DEG * DEG * Math.min(1, Math.max(0, (speed - c.LIFT_FROM) / (c.LIFT_FULL - c.LIFT_FROM)));
    const flut = c.FLUTTER_DEG * DEG * Math.min(1, speed / c.FLUTTER_FULL);
    const gy = -G * c.GRAVITY, drag = c.DRAG, h2 = h * h;
    for (let s = 0; s < S; s++) {
      const st = strands[s], n = count(s), p = st.pos, q = st.prev, seg = st.seg;
      // this step's anchor, interpolated from the frame's start to its end
      const ax = a0[s * 3] + (input.anchors[s * 3] - a0[s * 3]) * k;
      const ay = a0[s * 3 + 1] + (input.anchors[s * 3 + 1] - a0[s * 3 + 1]) * k;
      const az = a0[s * 3 + 2] + (input.anchors[s * 3 + 2] - a0[s * 3 + 2]) * k;
      const dax = ax - aLast[s * 3], day = ay - aLast[s * 3 + 1], daz = az - aLast[s * 3 + 2];
      aLast[s * 3] = ax; aLast[s * 3 + 1] = ay; aLast[s * 3 + 2] = az;
      if (fresh || dax * dax + day * day + daz * daz > c.RESET * c.RESET) {
        layout(s, ax, ay, az, rh > 0.1 ? rx : 0, rh > 0.1 ? Math.tan(Math.min(lift, c.MAX_ELEV * DEG)) * rh : -1, rh > 0.1 ? rz : 0);
        continue;
      }
      p[0] = q[0] = ax; p[1] = q[1] = ay; p[2] = q[2] = az;
      for (let i = 1; i < n; i++) {
        const o = i * 3;
        // the felt wind for this point: the relative air turned by the splay and the flutter, tilted up by the lift
        const yaw = st.splay + flut * Math.sin(time * c.FLUTTER_HZ - i * c.FLUTTER_K) * (s === 0 ? 1 : -1);
        const cy = Math.cos(yaw), sy = Math.sin(yaw);
        const hx = rx * cy + rz * sy, hz = -rx * sy + rz * cy; // about +y
        if (rh > 0.05) {
          // tilt up by the lift, but never steeper than MAX_ELEV (a fall would stand the strands straight up)
          const e = Math.min(Math.atan2(ry, rh) + lift, c.MAX_ELEV * DEG), ce = Math.cos(e) * rm / rh;
          W[0] = vx + hx * ce; W[2] = vz + hz * ce; W[1] = vy + Math.sin(e) * rm;
        } else { W[0] = vx + rx; W[1] = vy + ry; W[2] = vz + rz; }
        // Verlet: the motion against the anchor is damped (a world damping would drag the strand back at speed)
        let dx = p[o] - q[o], dy = p[o + 1] - q[o + 1], dz = p[o + 2] - q[o + 2];
        dx = dax + (dx - dax) * c.DAMP; dy = day + (dy - day) * c.DAMP; dz = daz + (dz - daz) * c.DAMP;
        // drag toward the felt wind's velocity, and gravity
        dx += (drag * (W[0] - dx / h)) * h2;
        dy += (drag * (W[1] - dy / h) + gy) * h2;
        dz += (drag * (W[2] - dz / h)) * h2;
        // the speed clamp (against the anchor's own motion, so a fast rider is not held back)
        const ex = dx - dax, ey = dy - day, ez = dz - daz, el = len3(ex, ey, ez);
        if (el > c.STEP_MAX) { const f = c.STEP_MAX / el; dx = dax + ex * f; dy = day + ey * f; dz = daz + ez * f; }
        q[o] = p[o]; q[o + 1] = p[o + 1]; q[o + 2] = p[o + 2];
        p[o] += dx; p[o + 1] += dy; p[o + 2] += dz;
      }
      // follow the leader, the spheres and the ground, from the anchor out
      const sp = input.spheres, gp = input.groundP, gn = input.groundN;
      for (let i = 1; i < n; i++) {
        const o = i * 3, b = o - 3;
        for (let j = 0; j < nSph; j++) {
          const r = sp[j * 4 + 3];
          if (!(r > 0)) continue;
          const cx = p[o] - sp[j * 4], cyy = p[o + 1] - sp[j * 4 + 1], cz = p[o + 2] - sp[j * 4 + 2], d2 = cx * cx + cyy * cyy + cz * cz;
          if (d2 < r * r && d2 > 1e-10) { const f = r / Math.sqrt(d2); p[o] = sp[j * 4] + cx * f; p[o + 1] = sp[j * 4 + 1] + cyy * f; p[o + 2] = sp[j * 4 + 2] + cz * f; }
        }
        const gd = (p[o] - gp[0]) * gn[0] + (p[o + 1] - gp[1]) * gn[1] + (p[o + 2] - gp[2]) * gn[2] - c.GROUND_GAP;
        if (gd < 0) { p[o] -= gn[0] * gd; p[o + 1] -= gn[1] * gd; p[o + 2] -= gn[2] * gd; }
        let dx = p[o] - p[b], dy = p[o + 1] - p[b + 1], dz = p[o + 2] - p[b + 2];
        let l = len3(dx, dy, dz);
        if (l < 1e-6) { dx = 0; dy = -1; dz = 0; l = 1; }
        const f = seg / l;
        p[o] = p[b] + dx * f; p[o + 1] = p[b + 1] + dy * f; p[o + 2] = p[b + 2] + dz * f;
      }
      // the points past a low level's count follow the last one (the view draws only `count`)
      for (let i = n; i < st.n; i++) { const o = i * 3; p[o] = q[o] = p[o - 3]; p[o + 1] = q[o + 1] = p[o - 2]; p[o + 2] = q[o + 2] = p[o - 1]; }
    }
    fresh = false;
  }

  return {
    strands, cfg: c,
    get time() { return T[0]; },
    count, active,
    /**
     * The governor's level (perf plan stage 1): 0 and 1 as built, 2 hides strand B, 3 (and the low tier, with
     * `low`) keeps one strand of 8 points stepped at 30 Hz. Never removed: it is part of the character.
     */
    setLevel(l, low = false) {
      level = l;
      const lo = low || l >= 3;
      lowN = lo ? 8 : 0; lowHz = lo ? 30 : 0;
    },
    get level() { return level; },
    /** Advance by dt (0 holds: the hit pause and the pause menu freeze the strands with the rider). */
    update(dt, input) {
      if (fresh) { for (let i = 0; i < S * 3; i++) a0[i] = aLast[i] = input.anchors[i]; }
      if (!(dt > 0)) return 0;
      const h = lowHz ? 1 / lowHz : step;
      T[1] = Math.min(T[1] + dt, h * c.MAX_STEPS);
      const steps = Math.floor(T[1] / h + 1e-9);
      for (let i = 1; i <= steps; i++) stepOnce(h, i / steps, input);
      T[1] -= steps * h;
      for (let i = 0; i < S * 3; i++) a0[i] = input.anchors[i];
      return steps;
    },
    /** Lay the strands out again at the next update (a restart). */
    reset() { fresh = true; T[1] = 0; },
  };
}
