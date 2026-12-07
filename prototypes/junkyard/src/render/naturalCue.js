// S4 (backcountry flow): the cue of a natural hit. A white-blue strip of chevrons on the snow just before every natural lip (layout/glacier/data/natural.real.js), marching toward the lip,
// one instanced-style merged mesh and ONE draw call for all of them. Fades in inside 40 m of the rider and out beyond 70 m. Glacier only (PARAMS.play.natural); null elsewhere.
import * as THREE from 'three';
import { NAT } from '../park/natural.js';
import { groundAt } from '../park/terrain.js';

function texture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  const shape = () => { g.beginPath(); g.moveTo(8, 48); g.lineTo(32, 20); g.lineTo(56, 48); g.lineTo(56, 35); g.lineTo(32, 7); g.lineTo(8, 35); g.closePath(); };
  g.lineJoin = 'round';
  shape(); g.lineWidth = 6; g.strokeStyle = 'rgba(40,90,150,0.55)'; g.stroke();
  shape(); g.fillStyle = '#EAF6FF'; g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}

/** The merged strip geometry of every natural lip (exported for the triangle budget test). A strip is 4 m deep (uphill of the lip line, along the fall direction) over each lip segment. */
export function naturalCueGeometry() {
  const pos = [], uv = [], idx = [], DEEP = 4;
  for (const rec of NAT.list) {
    const ROWS = rec.stamp ? 1 : 2, STEP = rec.stamp ? 3 : 2; // (S7: the invented hits' strips are one row of 3 m cells: the cue budget holds for about 200 lips)
    const f = [Math.sin(rec.rot * Math.PI / 180), Math.cos(rec.rot * Math.PI / 180)];
    for (let s = 0; s + 1 < rec.lip.length; s++) {
      const a = rec.lip[s], b = rec.lip[s + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / STEP));
      const base = pos.length / 3;
      for (let j = 0; j <= ROWS; j++) for (let i = 0; i <= n; i++) {
        const t = i / n, d = DEEP * (1 - j / ROWS), x = a[0] + (b[0] - a[0]) * t - f[0] * d, z = a[1] + (b[1] - a[1]) * t - f[1] * d;
        pos.push(x, groundAt(x, z) + 0.05, -z); uv.push(t * len / 2, j / ROWS);
      }
      for (let j = 0; j < ROWS; j++) for (let i = 0; i < n; i++) { const p = base + j * (n + 1) + i, q = p + 1, r = p + n + 1, w = r + 1; idx.push(p, r, q, q, r, w); }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  return geo;
}

export function buildNaturalCues() {
  if (!NAT || !NAT.list.length) return null;
  const mat = new THREE.ShaderMaterial({
    name: 'NaturalCue', transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    uniforms: { map: { value: texture() }, uRider: { value: new THREE.Vector2() }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec2 vXZ;
      void main() { vUv = uv; vXZ = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D map; uniform vec2 uRider; uniform float uTime; varying vec2 vUv; varying vec2 vXZ;
      void main() {
        float d = distance(vXZ, uRider);
        float fade = 1.0 - smoothstep(40.0, 70.0, d);
        vec4 c = texture2D(map, vec2(vUv.x, vUv.y - uTime * 0.7));
        float pulse = 0.8 + 0.2 * sin(uTime * 7.0);
        gl_FragColor = vec4(c.rgb, c.a * fade * 0.85 * pulse);
        if (gl_FragColor.a < 0.01) discard;
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(naturalCueGeometry(), mat);
  mesh.name = 'naturalCues'; mesh.renderOrder = 3; mesh.frustumCulled = false;
  return { mesh, update(r, dt) { mat.uniforms.uTime.value += dt; mat.uniforms.uRider.value.set(r.x, -r.z); } };
}
