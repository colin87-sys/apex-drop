// Effects. Step 5: the gold pop zones, chevrons painted on the last 3 m of every kicker that glow and pulse as
// the rider approaches. (Spray, sparks, ribbons and streaks arrive in step 10.)
import * as THREE from 'three';
import { POP_ZONES } from '../park/zones.js';
import { groundAt } from '../park/terrain.js';

const GOLD = '#FFC21A';

function chevronTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 128, 128);
  // one solid chevron pointing up the texture (toward the lip), with a dark edge so it reads on white snow
  const shape = () => {
    g.beginPath();
    g.moveTo(16, 96); g.lineTo(64, 40); g.lineTo(112, 96); g.lineTo(112, 70); g.lineTo(64, 14); g.lineTo(16, 70);
    g.closePath();
  };
  g.lineJoin = 'round';
  shape(); g.lineWidth = 10; g.strokeStyle = 'rgba(110,60,0,0.6)'; g.stroke();
  shape(); g.fillStyle = GOLD; g.fill();
  g.beginPath(); g.moveTo(24, 74); g.lineTo(64, 27); g.lineTo(104, 74);
  g.lineWidth = 4; g.strokeStyle = 'rgba(255,250,215,0.95)'; g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

export function buildPopZones() {
  const pos = [], uv = [], zone = [], idx = [];
  const NX = 8, NZ = 10;
  POP_ZONES.forEach((p, k) => {
    const base = pos.length / 3;
    const W = p.px1 - p.px0, L = p.pz1 - p.pz0;
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
      const px = p.px0 + 0.3 + (W - 0.6) * (i / NX), pz = p.pz0 + L * (j / NZ);
      pos.push(px, groundAt(px, pz) + 0.035, -pz);
      // chevrons about 1 m wide, two rows over the 3 m zone; v runs downhill
      // v grows toward the lip; the texture's chevron points to +v
      uv.push((px - p.px0) / 1.4, (pz - p.pz0) / 1.5);
      zone.push(k);
    }
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const a = base + j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('zone', new THREE.Float32BufferAttribute(zone, 1));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  const glow = new Float32Array(8);
  const mat = new THREE.ShaderMaterial({
    name: 'PopZones',
    transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), map: { value: chevronTexture() }, uGlow: { value: glow }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute float zone;
      varying vec2 vUv;
      varying float vGlow;
      uniform float uGlow[8];
      #include <fog_pars_vertex>
      void main() {
        vUv = uv;
        int z = int(zone + 0.5);
        float gl = 0.0;
        for (int i = 0; i < 8; i++) if (i == z) gl = uGlow[i];
        vGlow = gl;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D map;
      uniform float uTime;
      varying vec2 vUv;
      varying float vGlow;
      #include <fog_pars_fragment>
      void main() {
        // chevrons march toward the lip
        vec4 c = texture2D(map, vec2(vUv.x, vUv.y - uTime * 0.9));
        float pulse = 0.75 + 0.25 * sin(uTime * 9.0);
        float a = c.a * mix(0.35, 1.0, vGlow) * mix(1.0, pulse, vGlow);
        vec3 col = c.rgb * (1.0 + 0.35 * vGlow);
        gl_FragColor = vec4(col, a);
        #include <fog_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'popZones';
  mesh.renderOrder = 3;
  return {
    mesh,
    /** Glow each zone by how close the rider is to it, coming toward it. */
    update(r, dt) {
      mat.uniforms.uTime.value += dt;
      POP_ZONES.forEach((p, k) => {
        const cx = (p.px0 + p.px1) / 2;
        const ahead = p.pz0 - r.z; // metres before the zone starts
        const inside = r.x >= p.px0 - 1 && r.x <= p.px1 + 1 && r.z >= p.pz0 - 0.5 && r.z <= p.pz1;
        const lateral = Math.abs(r.x - cx) - (p.px1 - p.px0) / 2;
        let g = 0;
        if (inside) g = 1;
        else if (ahead > 0 && ahead < 30 && lateral < 6) g = (1 - ahead / 30) * (1 - Math.max(0, lateral) / 6);
        glow[k] += (g - glow[k]) * Math.min(1, dt * 8);
      });
    },
  };
}
