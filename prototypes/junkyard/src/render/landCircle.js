// The LAND timing circle on the snow (coin's feedback, CIRCLES in src/config.js; the ground logic of the old air plan
// L2 landing ring), restyled as thin lines (v2-circles2 plan 1.4): an ink-edged white ring lying on the snow at the
// predicted landing point, tilted to the surface; a thin inner ring grows to meet it at the touchdown; two short gold
// gate arcs (left and right as seen from the camera) sit where the STOMP window opens. The inner ring is white 60%
// early, the rider's secondary skin colour in the GOOD block and gold in the window, when the outer ring snaps gold and
// pops. A STOMP holds gold, then two thin pale gold rings expand and fade; GOOD one white ring; a jam greys and sinks.
// Strokes are a constant width on screen (fwidth), not in metres. Its radii come from the timing controller
// (src/ui/timingBar.js `circles.land`); this only places and draws it. One plane, one shader, one draw call while
// shown; nothing drawn otherwise; no backing disc, so most of the quad is discarded.
//
//   const lc = createLandCircle(scene, { colour })   (colour: the skin's secondary, the moving ring)
//   lc.update(land, lv, { dt, camera, portrait, viewW, viewH, groundAt, gone }) -> { shown, fallback }
//     land: the controller's circles.land ({ u, good, gold, in, state }) or null; lv: rider.landView() (the point).
//     `fallback` true when the ground circle cannot be seen (off screen, behind the camera, hidden behind terrain or
//     under CIRCLES.LAND_MIN_PX wide): the caller draws it on the HUD by the rider instead.
import * as THREE from 'three';
import { CIRCLES } from '../config.js';
import { GOLD, INK } from './skins.js';
import { landPhase } from '../ui/timingCircles.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const VERT = `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
// (the shader writes gl_FragColor as is, so colours go in as their sRGB values, not three's linear ones)
const rgb = (hex) => [0, 2, 4].map((i) => parseInt(hex.replace('#', '').slice(i, i + 2), 16) / 255);
const glc = (hex) => `vec3(${rgb(hex).map((v) => v.toFixed(3)).join(', ')})`;
const F = (v) => v.toFixed(4);
const FRAG = `
uniform float uSize, uR, uGrow, uGate, uIn, uState, uK, uAlpha, uCam, uPhase, uPop, uFlash;
uniform vec3 uSkin;
varying vec2 vUv;
const vec3 INK = ${glc(INK)}, GOLD = ${glc(GOLD)}, WHITE = vec3(1.0), GREY = ${glc('#8A8FA3')}, PALE = ${glc('#FFE08A')};
float px;
// 1 inside a stroke of 2 halfPx buffer pixels centred on radius r (capped in world units so a far ring does not clog)
float line(float d, float r, float halfPx) {
  float h = min(halfPx * px, ${F(0.05 / 1.5)} * uR * halfPx);
  return 1.0 - smoothstep(h - px, h + px, abs(d - r));
}
// 1 within hw radians of bearing a0 and of a0 + pi
float arc(vec2 p, float a0, float hw) {
  float a = abs(mod(atan(p.y, p.x) - a0 + 1.5708, 3.14159) - 1.5708);
  return 1.0 - smoothstep(hw - 0.02, hw + 0.02, a);
}
void over(inout vec4 c, vec3 col, float a) { c.rgb = mix(c.rgb, col, a); c.a = a + c.a * (1.0 - a); }
void main() {
  vec2 p = (vUv - 0.5) * uSize;
  float d0 = length(p);
  px = max(fwidth(d0), 1e-4);
  bool stomp = uState > 0.5 && uState < 1.5, good = uState > 1.5 && uState < 2.5, jam = uState > 2.5;
  // the pop as the window opens; a jam sinks
  float s = 1.0 + uPop - (jam ? 0.04 * uK : 0.0);
  float d = d0 / s;
  float t = uK * uFlash; // s into the result
  // the lines fade: after the hold for a STOMP, at once for GOOD and a jam
  float mainA = stomp ? 1.0 - smoothstep(${F(CIRCLES.HOLD)}, uFlash * 0.75, t) : uState > 0.5 ? 1.0 - uK : 1.0;
  bool hot = uIn > 0.5 || stomp;
  vec3 outerC = jam ? GREY : hot ? GOLD : WHITE;
  vec3 innerC = jam ? GREY : stomp || uPhase > 1.5 ? GOLD : good ? WHITE : uPhase > 0.5 ? uSkin : WHITE;
  float innerA = jam || stomp || good || uPhase > 0.5 ? 1.0 : 0.6;
  float innerH = uPhase > 1.5 || stomp ? 2.25 : 1.5;
  float gm = arc(p, uCam + 1.5708, ${F((CIRCLES.GATE_DEG / 2) * Math.PI / 180)});
  float gateA = (jam ? 0.0 : 0.6 + 0.4 * max(uIn, stomp ? 1.0 : 0.0)) * gm;
  vec4 c = vec4(INK, 0.0);
  // the ink under-strokes, then the lines on them
  float ink = max(max(line(d, uR, 2.75), line(d, uGrow, innerH + 1.5)), line(d, uGate, 3.0) * step(0.01, gateA));
  c.a = 0.85 * ink * mainA;
  over(c, outerC, line(d, uR, 1.25) * mainA);
  over(c, GOLD, line(d, uGate, 1.5) * gateA * mainA);
  over(c, innerC, line(d, uGrow, innerH) * innerA * mainA);
  // the result's expanding rings: a STOMP two pale gold ones (80 ms apart, after the hold), GOOD one white one
  if (stomp) {
    float span = uFlash - ${F(CIRCLES.HOLD)} - 0.08;
    for (int i = 0; i < 2; i++) {
      float k = clamp((t - ${F(CIRCLES.HOLD)} - float(i) * 0.08) / span, 0.0, 1.0);
      float a = k > 0.0 ? 1.0 - k : 0.0, r = uR * (1.0 + 0.65 * k);
      over(c, INK, 0.5 * a * line(d0, r, 2.25));
      over(c, PALE, a * line(d0, r, 1.25));
    }
  } else if (good) {
    float a = 1.0 - uK, r = uR * (1.0 + 0.25 * uK);
    over(c, INK, 0.5 * a * line(d0, r, 2.0));
    over(c, WHITE, a * line(d0, r, 1.0));
  }
  c.a *= uAlpha;
  if (c.a < 0.004) discard;
  gl_FragColor = c;
}`;

const STATE = { STOMPED: 1, GOOD: 2, jam: 3 };
const PHASE = { early: 0, good: 1, gold: 2 };

export function createLandCircle(scene, { colour = '#ffffff' } = {}) {
  const uniforms = {
    uSize: { value: 1 }, uR: { value: 1.6 }, uGrow: { value: 0 }, uGate: { value: 1.2 },
    uIn: { value: 0 }, uState: { value: 0 }, uK: { value: 0 }, uAlpha: { value: 0 }, uFlash: { value: 0.3 },
    uCam: { value: 0 }, uPhase: { value: 0 }, uPop: { value: 0 }, uSkin: { value: new THREE.Vector3(...rgb(colour)) },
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

  const st = { x: 0, y: 0, z: 0, has: false, state: null, k: 0, fade: 1, inWas: false, pop: 1 };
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
      // a result plays out where the circle was (CIRCLES.FLASH: STOMPED 0.36 s, GOOD 0.18 s, a jam 0.3 s), then it is gone
      const flash = land && land.state ? land.state : gone && st.state ? st.state : null;
      if (flash && st.has) {
        if (st.state !== flash) { st.state = flash; st.k = 0; }
        const len = CIRCLES.FLASH[flash] || 0.3;
        st.k += dt / len;
        uniforms.uState.value = STATE[flash] || 0;
        uniforms.uFlash.value = len;
        uniforms.uK.value = clamp(st.k, 0, 1);
        uniforms.uIn.value = 0; uniforms.uPop.value = 0;
        uniforms.uAlpha.value = 1; // (the shader fades the lines and the rings itself)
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
      if (!st.has) { st.x = lv.x; st.y = y; st.z = lv.z; st.has = true; st.fade = 0; st.state = null; st.inWas = false; st.pop = 1; }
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
      uniforms.uGate.value = Math.min(0.97, land.gold[0]) * R;
      uniforms.uIn.value = land.in ? 1 : 0;
      uniforms.uPhase.value = PHASE[landPhase(land)] ?? 0;
      // the pop as the window opens: POP, settling over POP_T
      if (land.in && !st.inWas) st.pop = 0;
      st.inWas = !!land.in;
      st.pop = Math.min(1, st.pop + dt / CIRCLES.POP_T);
      uniforms.uPop.value = land.in ? CIRCLES.POP * (1 - st.pop) : 0;
      // the camera's bearing in the ring's plane: the gate arcs go across it (left and right as seen)
      if (camera) {
        mesh.updateMatrixWorld();
        _q.copy(camera.position); mesh.worldToLocal(_q);
        uniforms.uCam.value = Math.atan2(_q.y, _q.x);
      }
      uniforms.uState.value = 0; uniforms.uK.value = 0;
      st.fade = Math.min(1, st.fade + dt / 0.08); // fades in over 0.08 s
      uniforms.uAlpha.value = st.fade;
      mesh.visible = true;
      return { shown: true, fallback: false };
    },
    dispose() { scene.remove(mesh); mesh.geometry.dispose(); mat.dispose(); },
  };
}
