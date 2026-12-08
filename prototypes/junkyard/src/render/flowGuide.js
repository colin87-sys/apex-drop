// FLOW_r1 (Frozen Wood): the line guide. Pale-blue chevrons on the snow lead from each line start to its first feature, between the features of each of the real map's chained
// lines (layout FLOW, data/flow.real.js), and down each lift-top route into its line (FLOW_ROUTES). A segment's chevrons run from clear of the feature behind to 6 m before the next,
// so they point at the next feature; none within 3 m of a rideable record or 1.2 m of a rail (FLOW_AVOID). One merged mesh, ONE draw call; fades in inside 70 m of the rider, a wave runs along them toward the next feature.
// Off with ?guide=0 or the map menu's LINE ARROWS switch (saved). Null on maps without FLOW.
import * as THREE from 'three';
import { FLOW, FLOW_ROUTES, FLOW_AVOID } from '../park/layout.js';
import { groundAt } from '../park/terrain.js';

export const GUIDE_KEY = 'junkyard-jam-line-arrows';
const STEP = 4.5, SIZE = 1.5;

/** Is the guide on? ?guide=0|1 (saved), else the saved choice, else on. */
export function guideOn({ search, storage } = {}) {
  try { const q = new URLSearchParams(search || '').get('guide'); if (q === '0' || q === '1') { storage?.setItem(GUIDE_KEY, q); return q === '1'; } } catch (e) { /* no URL */ }
  try { return storage?.getItem(GUIDE_KEY) !== '0'; } catch (e) { return true; }
}

/** The chevron centres: [{ x, z, h (heading), s (m along its path) }]. Exported for the tests. */
export function guidePoints(lines = FLOW, routes = FLOW_ROUTES, avoid = FLOW_AVOID) {
  const out = [];
  const clear = (x, z) => {
    for (const [ax, az, r] of avoid.pts) if (Math.abs(ax - x) < r && Math.abs(az - z) < r && Math.hypot(ax - x, az - z) < r) return false;
    for (const [ax, az, bx, bz, r] of avoid.segs) {
      if (Math.min(ax, bx) - r > x || Math.max(ax, bx) + r < x || Math.min(az, bz) - r > z || Math.max(az, bz) + r < z) continue;
      const vx = bx - ax, vz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1)));
      if (Math.hypot(ax + vx * t - x, az + vz * t - z) < r) return false;
    }
    return true;
  };
  const lay = (a, b, from, to, s0) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 1e-6) return s0;
    const h = Math.atan2(b[0] - a[0], b[1] - a[1]);
    for (let d = from; d <= len - to; d += STEP) if (clear(a[0] + (b[0] - a[0]) * d / len, a[1] + (b[1] - a[1]) * d / len)) out.push({ x: a[0] + (b[0] - a[0]) * d / len, z: a[1] + (b[1] - a[1]) * d / len, h, s: s0 + d });
    return s0 + len;
  };
  for (const l of lines) {
    const p = [l.start, ...l.pts, ...(l.exit?.pts || [])]; // the line, then its exit to a lift bottom station
    let s = 0;
    for (let i = 0; i + 1 < p.length; i++) {
      const len = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]);
      s = lay(p[i], p[i + 1], i === 0 ? 2 : Math.min(12, 0.4 * len), Math.min(6, 0.2 * len), s);
    }
  }
  for (const r of Object.values(routes)) { let s = 0; for (let i = 0; i + 1 < r.pts.length; i++) s = lay(r.pts[i], r.pts[i + 1], i === 0 ? 4 : 0, i + 2 === r.pts.length ? 3 : 0, s); }
  return out;
}

function texture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  const shape = () => { g.beginPath(); g.moveTo(8, 50); g.lineTo(32, 22); g.lineTo(56, 50); g.lineTo(56, 36); g.lineTo(32, 8); g.lineTo(8, 36); g.closePath(); };
  g.lineJoin = 'round';
  shape(); g.lineWidth = 6; g.strokeStyle = 'rgba(20,70,140,0.6)'; g.stroke();
  shape(); g.fillStyle = '#9FE6FF'; g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export function buildFlowGuide() {
  const P = guidePoints();
  if (!P.length) return null;
  const pos = [], uv = [], sv = [], idx = [];
  for (const p of P) {
    const f = [Math.sin(p.h), Math.cos(p.h)], r = [f[1], -f[0]], b = pos.length / 3;
    for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const x = p.x + r[0] * (u - 0.5) * SIZE + f[0] * (v - 0.5) * SIZE, z = p.z + r[1] * (u - 0.5) * SIZE + f[1] * (v - 0.5) * SIZE;
      pos.push(x, groundAt(x, z) + 0.06, -z); uv.push(u, v); sv.push(p.s);
    }
    idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('aS', new THREE.Float32BufferAttribute(sv, 1));
  geo.setIndex(idx); geo.computeBoundingSphere();
  const mat = new THREE.ShaderMaterial({
    name: 'FlowGuide', transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    uniforms: { map: { value: texture() }, uRider: { value: new THREE.Vector2() }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute float aS; varying vec2 vUv; varying vec2 vXZ; varying float vS;
      void main() { vUv = uv; vXZ = position.xz; vS = aS; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D map; uniform vec2 uRider; uniform float uTime; varying vec2 vUv; varying vec2 vXZ; varying float vS;
      void main() {
        float d = distance(vXZ, uRider);
        float fade = (1.0 - smoothstep(45.0, 70.0, d)) * smoothstep(2.0, 6.0, d);
        vec4 c = texture2D(map, vUv);
        float wave = 0.6 + 0.4 * smoothstep(0.7, 1.0, fract(vS / 22.0 - uTime * 0.9));
        gl_FragColor = vec4(c.rgb, c.a * fade * 0.8 * wave);
        if (gl_FragColor.a < 0.01) discard;
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'flowGuide'; mesh.renderOrder = 3; mesh.frustumCulled = false;
  return { mesh, count: P.length, update(r, dt) { mat.uniforms.uTime.value += dt; mat.uniforms.uRider.value.set(r.x, -r.z); } };
}
