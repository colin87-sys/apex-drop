// Air plan L2 (FABLE-AIR-CONTROLS-AND-LANDING-PLAN section 2.3): the landing ring on the ground.
//
// One flat gold band at the predicted landing point, tilted to the surface, and a white ring inside it that grows
// from 0.35 R to R as the rider comes down: it meets the band when the STOMP window opens (left = W) and fills it at
// touchdown. "Tap when the white reaches the gold." Drawn only in the last RING_LEAD s of airs of RING_MIN_AIR or
// more, never after the landing touch (it bursts once), never when the prediction ends in a smack on a solid.
// One plane, one shader, one draw call while shown; nothing drawn otherwise.
//
//   const ring = createLandRing(scene)
//   ring.update(lv, { dt, camera, portrait, viewW, viewH, groundAt }) -> { shown, fallback }
//     lv: rider.landView() or null. `fallback` true when the ground ring cannot be seen (off screen, behind the
//     camera, hidden behind terrain or under RING_MIN_PX wide): the caller draws the ring around the rider instead.
//   ring.flash(kind)   'STOMPED' (fills gold, a 2 R shock ring opens over 0.3 s) or 'GOOD' (a white flash)
//
// Pure helpers (tests): ringRadius(left, lead, R), bandWidth(R, W, lead), ringLead(T), ringShown(lv).
import * as THREE from 'three';
import { LANDING } from '../config.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** RING_LEAD for an air of T s: clamp(RING_LEAD_K T, RING_LEAD_MIN, RING_LEAD_MAX). */
export const ringLead = (T) => clamp(LANDING.RING_LEAD_K * T, LANDING.RING_LEAD_MIN, LANDING.RING_LEAD_MAX);
/** The growing ring's radius with `left` s to touchdown: R (1 - 0.65 left / lead), from 0.35 R to R. */
export const ringRadius = (left, lead, R) => R * (1 - LANDING.RING_GROW * clamp(left / lead, 0, 1));
/** The band's width: exactly as long as the STOMP window (the white ring crosses it in W s). */
export const bandWidth = (R, W, lead) => (LANDING.RING_GROW * R * W) / lead;
/** Whether a landView has a ring to time: long enough, not yet touched, not ending in a smack, inside the lead. */
export function ringShown(lv) {
  if (!lv || lv.touched || lv.hit) return false;
  if (lv.T < LANDING.RING_MIN_AIR) return false;
  return lv.left <= lv.lead + 1e-9;
}

const VERT = `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAG = `
uniform float uSize, uR, uBand, uGrow, uFill, uShock, uShockA, uAlpha, uWhite;
varying vec2 vUv;
float band(float d, float r0, float r1, float aa) { return smoothstep(r0 - aa, r0 + aa, d) * (1.0 - smoothstep(r1 - aa, r1 + aa, d)); }
void main() {
  float d = length(vUv - 0.5) * uSize;
  float aa = max(fwidth(d), 0.004);
  const vec3 INK = vec3(0.106, 0.122, 0.231), GOLD = vec3(1.0, 0.76, 0.1), WHITE = vec3(1.0);
  vec4 c = vec4(0.0);
  // the target: a gold band with an ink edge either side
  float ink = band(d, uR - uBand - 0.05, uR + 0.05, aa), gold = band(d, uR - uBand, uR, aa);
  c = mix(c, vec4(INK, 0.85), ink);
  c = mix(c, vec4(mix(GOLD, WHITE, uWhite), 1.0), gold);
  // a STOMP fills the band's inside gold for a moment
  c = mix(c, vec4(GOLD, 0.55), uFill * (1.0 - smoothstep(uR - aa, uR + aa, d)) * (1.0 - gold));
  // the growing white ring (0.10 m) with its ink edge
  if (uGrow > 0.0) {
    float gi = band(d, uGrow - 0.15, uGrow + 0.05, aa), gw = band(d, uGrow - 0.10, uGrow, aa);
    c = mix(c, vec4(INK, 0.85), gi * (1.0 - gold * 0.6));
    c = mix(c, vec4(mix(WHITE, GOLD, uFill), 1.0), gw);
  }
  // the shock ring
  if (uShockA > 0.0) c = mix(c, vec4(GOLD, 1.0), band(d, uShock - 0.14, uShock, aa) * uShockA);
  c.a *= uAlpha;
  if (c.a < 0.004) discard;
  gl_FragColor = c;
}`;

export function createLandRing(scene) {
  const uniforms = {
    uSize: { value: 1 }, uR: { value: 1.6 }, uBand: { value: 0.22 }, uGrow: { value: 0 }, uFill: { value: 0 },
    uShock: { value: 0 }, uShockA: { value: 0 }, uAlpha: { value: 0 }, uWhite: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
    // on the snow, under the rider: depth-tested, pulled toward the camera a little so it never sinks into the snow
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 2;
  scene.add(mesh);

  const st = { key: null, x: 0, y: 0, z: 0, has: false, flash: null, flashT: 0, fade: 0, last: null };
  const _n = new THREE.Vector3(), _up = new THREE.Vector3(0, 0, 1), _p = new THREE.Vector3(), _q = new THREE.Vector3(), _r = new THREE.Vector3();

  /** World normal of the ground at sim (x, z), in three's frame (sim z is three's -z). */
  function normalAt(groundAt, x, z) {
    const e = 0.5, hx = groundAt(x + e, z) - groundAt(x - e, z), hz = groundAt(x, z + e) - groundAt(x, z - e);
    _n.set(-hx / (2 * e), 1, hz / (2 * e)).normalize();
    if (!Number.isFinite(_n.x)) _n.set(0, 1, 0);
    return _n;
  }

  /** Whether the ground ring can be seen this frame (see the header). */
  function visible(camera, viewW, viewH, groundAt, R) {
    _p.set(st.x, st.y + 0.05, -st.z).project(camera);
    if (!(_p.z < 1) || Math.abs(_p.x) > 1 || Math.abs(_p.y) > 1) return false;
    // its width on screen: the ring's two ends along the camera's right
    _r.setFromMatrixColumn(camera.matrixWorld, 0).normalize().multiplyScalar(R);
    _q.set(st.x, st.y + 0.05, -st.z).add(_r).project(camera);
    const a = _p.x, b = _q.x;
    _q.set(st.x, st.y + 0.05, -st.z).sub(_r).project(camera);
    const wPx = Math.abs(_q.x - b) * 0.5 * viewW;
    if (!(wPx >= LANDING.RING_MIN_PX) || !Number.isFinite(a)) return false;
    // hidden behind terrain (a knuckle, a roll): the snow along the line from the camera to the ring rises above it
    if (groundAt) {
      const cx = camera.position.x, cy = camera.position.y, cz = -camera.position.z;
      for (let i = 1; i < 12; i++) {
        const k = i / 12, x = cx + (st.x - cx) * k, z = cz + (st.z - cz) * k, y = cy + (st.y + 0.3 - cy) * k;
        if (groundAt(x, z) > y + 0.15) return false;
      }
    }
    return true;
  }

  return {
    mesh,
    /** Every frame. Returns { shown, fallback } (fallback: draw the ring around the rider instead). */
    update(lv, { dt = 1 / 60, camera = null, portrait = false, viewW = 844, viewH = 390, groundAt = null } = {}) {
      const R = (lv && lv.rail ? LANDING.RING_RAIL_SCALE : 1) * (portrait ? LANDING.RING_R_PORTRAIT : LANDING.RING_R);
      let out = { shown: false, fallback: false };
      const style = LANDING.RING_STYLE;
      // the result flash plays out where the ring was
      if (st.flash) {
        st.flashT += dt;
        const k = st.flashT / (st.flash === 'STOMPED' ? 0.3 : 0.15);
        if (k >= 1) { st.flash = null; mesh.visible = false; st.has = false; }
        else {
          uniforms.uGrow.value = uniforms.uR.value;
          uniforms.uFill.value = st.flash === 'STOMPED' ? 1 - k : 0;
          uniforms.uWhite.value = st.flash === 'GOOD' ? 1 - k : 0;
          uniforms.uShock.value = st.flash === 'STOMPED' ? uniforms.uR.value * (1 + k) : 0;
          uniforms.uShockA.value = st.flash === 'STOMPED' ? 1 - k : 0;
          uniforms.uAlpha.value = 1 - k * k;
          return { shown: true, fallback: false };
        }
      }
      if (style === 'rider') { mesh.visible = false; return { shown: false, fallback: ringShown(lv) }; }
      if (ringShown(lv)) {
        // follow the predicted point, eased over ~60 ms (steering in the air moves it)
        const y = Number.isFinite(lv.y) ? lv.y : groundAt ? groundAt(lv.x, lv.z) : 0;
        if (!st.has) { st.x = lv.x; st.y = y; st.z = lv.z; st.has = true; }
        else { const e = 1 - Math.exp(-dt / 0.06); st.x += (lv.x - st.x) * e; st.y += (y - st.y) * e; st.z += (lv.z - st.z) * e; }
        const see = camera ? visible(camera, viewW, viewH, groundAt, R) : true;
        out = { shown: see, fallback: !see || style === 'both' };
        if (see) {
          const n = lv.rail || !groundAt ? _n.set(0, 1, 0) : normalAt(groundAt, st.x, st.z);
          mesh.position.set(st.x, st.y, -st.z).addScaledVector(n, 0.03);
          mesh.quaternion.setFromUnitVectors(_up, n);
          const size = R * 4.2;
          mesh.scale.set(size, size, 1);
          uniforms.uSize.value = size;
          uniforms.uR.value = R;
          uniforms.uBand.value = clamp(bandWidth(R, lv.W, lv.lead), 0.06, R * 0.5);
          uniforms.uGrow.value = ringRadius(lv.left, lv.lead, R);
          uniforms.uFill.value = 0; uniforms.uShockA.value = 0; uniforms.uWhite.value = 0;
          // fades in over the first 0.08 s
          uniforms.uAlpha.value = clamp((lv.lead - lv.left) / 0.08, 0, 1);
          st.fade = uniforms.uAlpha.value;
          mesh.visible = true;
          return out;
        }
      } else if (st.has && !lv && mesh.visible) {
        // touched down with no landing touch: fade out over 0.15 s
        st.fade -= dt / 0.15;
        uniforms.uAlpha.value = Math.max(0, st.fade);
        uniforms.uGrow.value = uniforms.uR.value;
        if (st.fade > 0) return { shown: true, fallback: false };
      }
      if (!ringShown(lv)) st.has = false;
      mesh.visible = false;
      return out;
    },
    /** The landing touch's result on the ring: 'STOMPED' or 'GOOD'. */
    flash(kind) {
      if (!st.has && !mesh.visible) return;
      st.flash = kind === 'STOMPED' ? 'STOMPED' : 'GOOD';
      st.flashT = 0;
      mesh.visible = true;
    },
    dispose() { scene.remove(mesh); mesh.geometry.dispose(); mat.dispose(); },
  };
}
