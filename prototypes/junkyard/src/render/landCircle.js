// The LAND timing circle on the snow (coin's feedback, CIRCLES in src/config.js; the ground logic of the old air plan
// L2 landing ring): a white border ring lying on the snow at the predicted landing point, tilted to the surface,
// with an inner disc that fills it at the touchdown. The gold band across the border is the STOMP window, the pale
// band inside it GOOD. Its radii come from the timing controller (src/ui/timingBar.js `circles.land`); this only
// places and draws it. One plane, one shader, one draw call while shown; nothing drawn otherwise.
//
//   const lc = createLandCircle(scene)
//   lc.update(land, lv, { dt, camera, portrait, viewW, viewH, groundAt, gone }) -> { shown, fallback }
//     land: the controller's circles.land ({ u, good, gold, in, state }) or null; lv: rider.landView() (the point).
//     `fallback` true when the ground circle cannot be seen (off screen, behind the camera, hidden behind terrain or
//     under CIRCLES.LAND_MIN_PX wide): the caller draws it on the HUD by the rider instead.
import * as THREE from 'three';
import { CIRCLES } from '../config.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const VERT = `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAG = `
uniform float uSize, uR, uGrow, uGold0, uGold1, uGood0, uIn, uState, uK, uAlpha;
varying vec2 vUv;
float band(float d, float r0, float r1, float aa) { return smoothstep(r0 - aa, r0 + aa, d) * (1.0 - smoothstep(r1 - aa, r1 + aa, d)); }
void main() {
  float d = length(vUv - 0.5) * uSize;
  float aa = max(fwidth(d), 0.004);
  const vec3 INK = vec3(0.106, 0.122, 0.231), GOLD = vec3(1.0, 0.784, 0.239), WHITE = vec3(1.0), GREY = vec3(0.54, 0.56, 0.64);
  // the hit's scale (a STOMP and a jam open the whole circle up a little as it fades)
  float s = 1.0 + (uState > 0.5 ? 0.3 * uK : 0.0);
  d /= s;
  vec4 c = vec4(INK, 0.28 * (1.0 - smoothstep(uR - aa, uR + aa, d)));
  // the pale GOOD band and the gold STOMP band across the border
  if (uGood0 < uGold0) c = mix(c, vec4(WHITE, 0.4), band(d, uGood0, uGold0, aa));
  c = mix(c, vec4(GOLD, 0.55 + 0.4 * uIn), band(d, uGold0, uGold1, aa));
  // the border: white with an ink edge (gold while the disc is in the STOMP band)
  c = mix(c, vec4(INK, 0.85), band(d, uR - 0.09, uR + 0.09, aa));
  c = mix(c, vec4(mix(WHITE, GOLD, uIn), 1.0), band(d, uR - 0.05, uR + 0.05, aa));
  // the growing inner disc: translucent white with a white edge
  float disc = 1.0 - smoothstep(uGrow - aa, uGrow + aa, d);
  c = mix(c, vec4(WHITE, 0.55), disc * 0.8);
  c = mix(c, vec4(WHITE, 1.0), band(d, uGrow - 0.05, uGrow, aa));
  // the result: STOMPED fills it gold, GOOD white, a jam greys it
  vec3 tint = uState > 2.5 ? GREY : uState > 1.5 ? WHITE : GOLD;
  if (uState > 0.5) c.rgb = mix(c.rgb, tint, uState > 2.5 ? 1.0 : 0.85);
  c.a *= uAlpha;
  if (c.a < 0.004) discard;
  gl_FragColor = c;
}`;

const STATE = { STOMPED: 1, GOOD: 2, jam: 3 };

export function createLandCircle(scene) {
  const uniforms = {
    uSize: { value: 1 }, uR: { value: 1.6 }, uGrow: { value: 0 }, uGold0: { value: 1.5 }, uGold1: { value: 1.7 }, uGood0: { value: 1.5 },
    uIn: { value: 0 }, uState: { value: 0 }, uK: { value: 0 }, uAlpha: { value: 0 },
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

  const st = { x: 0, y: 0, z: 0, has: false, state: null, k: 0, fade: 1 };
  const _n = new THREE.Vector3(), _up = new THREE.Vector3(0, 0, 1), _p = new THREE.Vector3(), _q = new THREE.Vector3(), _r = new THREE.Vector3();

  /** World normal of the ground at sim (x, z), in three's frame (sim z is three's -z). */
  function normalAt(groundAt, x, z) {
    const e = 0.5, hx = groundAt(x + e, z) - groundAt(x - e, z), hz = groundAt(x, z + e) - groundAt(x, z - e);
    _n.set(-hx / (2 * e), 1, hz / (2 * e)).normalize();
    if (!Number.isFinite(_n.x)) _n.set(0, 1, 0);
    return _n;
  }

  /** Whether the ground circle can be seen this frame (see the header). */
  function visible(camera, viewW, groundAt, R) {
    _p.set(st.x, st.y + 0.05, -st.z).project(camera);
    if (!(_p.z < 1) || Math.abs(_p.x) > 0.95 || Math.abs(_p.y) > 0.95) return false;
    _r.setFromMatrixColumn(camera.matrixWorld, 0).normalize().multiplyScalar(R);
    _q.set(st.x, st.y + 0.05, -st.z).add(_r).project(camera);
    const b = _q.x;
    _q.set(st.x, st.y + 0.05, -st.z).sub(_r).project(camera);
    const wPx = Math.abs(_q.x - b) * 0.5 * viewW;
    if (!(wPx >= CIRCLES.LAND_MIN_PX)) return false;
    // hidden behind terrain (a knuckle, a roll): the snow along the line from the camera rises above it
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
    /** Every frame. Returns { shown, fallback }. `gone`: the air is over (the touchdown): what was shown fades. */
    update(land, lv, { dt = 1 / 60, camera = null, portrait = false, viewW = 844, groundAt = null, gone = false } = {}) {
      const R = (lv && lv.rail ? CIRCLES.LAND_RAIL_SCALE : 1) * (portrait ? CIRCLES.LAND_R_PORTRAIT : CIRCLES.LAND_R);
      // a result plays out where the circle was (STOMPED 0.3 s, GOOD 0.15 s, a jam 0.3 s), then it is gone
      const flash = land && land.state ? land.state : gone && st.state ? st.state : null;
      if (flash && st.has) {
        if (st.state !== flash) { st.state = flash; st.k = 0; }
        st.k += dt / (flash === 'GOOD' ? 0.15 : 0.3);
        uniforms.uState.value = STATE[flash] || 0;
        uniforms.uK.value = clamp(st.k, 0, 1);
        uniforms.uIn.value = 0;
        uniforms.uAlpha.value = clamp(1 - st.k * st.k, 0, 1);
        mesh.visible = st.k < 1;
        return { shown: mesh.visible, fallback: false };
      }
      if (!land || gone || !lv) {
        // touched down with no tap: fades over 0.15 s
        if (mesh.visible && st.fade > 0) { st.fade -= dt / 0.15; uniforms.uAlpha.value = Math.max(0, st.fade); return { shown: true, fallback: false }; }
        mesh.visible = false; st.has = false; st.state = null;
        return { shown: false, fallback: false };
      }
      // follow the predicted point, eased over ~60 ms (steering in the air moves it)
      const y = Number.isFinite(lv.y) ? lv.y : groundAt ? groundAt(lv.x, lv.z) : 0;
      if (!st.has) { st.x = lv.x; st.y = y; st.z = lv.z; st.has = true; st.fade = 0; st.state = null; }
      else { const e = 1 - Math.exp(-dt / 0.06); st.x += (lv.x - st.x) * e; st.y += (y - st.y) * e; st.z += (lv.z - st.z) * e; }
      const see = camera ? visible(camera, viewW, groundAt, R) : true;
      if (!see) { mesh.visible = false; return { shown: false, fallback: true }; }
      const n = lv.rail || !groundAt ? _n.set(0, 1, 0) : normalAt(groundAt, st.x, st.z);
      mesh.position.set(st.x, st.y, -st.z).addScaledVector(n, 0.03);
      mesh.quaternion.setFromUnitVectors(_up, n);
      const size = R * 3.4;
      mesh.scale.set(size, size, 1);
      uniforms.uSize.value = size;
      uniforms.uR.value = R;
      uniforms.uGrow.value = land.u * R;
      uniforms.uGold0.value = land.gold[0] * R; uniforms.uGold1.value = land.gold[1] * R;
      uniforms.uGood0.value = (land.good ? land.good[0] : land.gold[0]) * R;
      uniforms.uIn.value = land.in ? 1 : 0;
      uniforms.uState.value = 0; uniforms.uK.value = 0;
      st.fade = Math.min(1, st.fade + dt / 0.08); // fades in over 0.08 s
      uniforms.uAlpha.value = st.fade;
      mesh.visible = true;
      return { shown: true, fallback: false };
    },
    dispose() { scene.remove(mesh); mesh.geometry.dispose(); mat.dispose(); },
  };
}
