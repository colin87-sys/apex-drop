// Sky dome with the three-colour gradient and the sun disc; the glare overlay (a hot core about 3 degrees
// wide, a tight halo, a faint wide bloom and a thin six-point star, drawn in one quad); nine painted cumulus billboards; two rings
// of low-poly mountains at 2,500 m and 4,000 m, hazed 35% and 65% toward the horizon colour.
//
// Park v2: the dome, the clouds and both rings follow the camera across the ground (x and z); their heights
// stay put, so from the summit the near ring lies below the eye and from the finish both rise above it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PALETTE } from '../config.js';
import { GARDEN } from '../park/layout.js';
import { SHARED, GLSL_COMMON } from './shaderLib.js';
import { LOOK } from './look.js';
import { sharedCirrus, cloudBankCanvas } from './skyTex.js';

// the glacier look's sky (PLAN.md PR 2): glow, horizon haze band, cirrus, cloud banks. Map 1 and `?look=v1` keep the old sky. `?clouds=0` drops the clouds.
const SKY = LOOK && !LOOK.v1 ? { glow: 0.4, g: 0.74, haze: 0.6, cirrus: 0.35, mass: 0.3, glowCol: '#F4F2F8', ...(LOOK.sky || {}) } : null;

// the rings' and clouds' ground level: today's (the Scrap Garden's) heights, centred on the camera
const PARK_CENTRE = new THREE.Vector3(0, -12 + GARDEN.DY, 0);
const followXZ = (mesh) => { mesh.onBeforeRender = (r, s, cam) => { mesh.position.x = cam.position.x; mesh.position.z = cam.position.z; mesh.updateMatrixWorld(); }; };

export function buildSkyDome({ cirrus = true } = {}) {
  const mat = new THREE.ShaderMaterial({
    name: 'Sky',
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uSunDir: SHARED.uSunDir,
      uTop: { value: new THREE.Color(PALETTE.skyTop) },
      uMid: { value: new THREE.Color(PALETTE.skyMid) },
      uHorizon: { value: new THREE.Color(PALETTE.skyHorizon) },
      uHaze: { value: new THREE.Color(SKY && LOOK.haze ? LOOK.haze.col : PALETTE.haze) }, // the glacier: the same colour as the depth haze, so far ground meets the sky without a line
      uSun: { value: new THREE.Color(PALETTE.sun) },
      ...(SKY ? { uGlow: { value: SKY.glow }, uGlowCol: { value: new THREE.Color(SKY.glowCol) }, uHazeBand: { value: SKY.haze }, uCirrusMap: { value: cirrus ? sharedCirrus() : null }, uCirrusAmt: { value: cirrus ? SKY.cirrus : 0 }, uMassAmt: { value: cirrus ? SKY.mass : 0 }, uSkyShape: { value: new THREE.Vector3(SKY.midEnd ?? 0.42, ...(SKY.massEdge || [0, 1])) }, uTime: SHARED.uTime } : {}),
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww; // on the far plane
      }`,
    fragmentShader: SKY ? /* glsl */ `
      uniform vec3 uSunDir, uTop, uMid, uHorizon, uHaze, uSun, uGlowCol;
      uniform float uGlow, uHazeBand, uCirrusAmt, uMassAmt, uTime;
      uniform vec3 uSkyShape; // x: elevation where the mid blue is reached; y, z: the cloud mass's soft edge (look.js sky.midEnd, massEdge)
      uniform sampler2D uCirrusMap;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float e = d.y;
        vec3 col = mix(uHaze, uHorizon, smoothstep(-0.05, 0.03, e));
        col = mix(col, uMid, smoothstep(0.03, uSkyShape.x, e));
        col = mix(col, uTop, smoothstep(0.35, 1.0, e));
        float c = dot(d, uSunDir);
        // the wide white bloom round the sun: a forward-scattering lobe (Henyey-Greenstein, g = 0.74), 1 at the sun
        const float G = 0.74;
        float hg = (1.0 - G * G) / pow(1.0 + G * G - 2.0 * G * clamp(c, -1.0, 1.0), 1.5) / 25.7;
        // high cloud: one texture read, projected on a plane, drifting slowly, gone below 4 degrees
        float fade = smoothstep(0.07, 0.2, e);
        if (uCirrusAmt > 0.0 && fade > 0.0) {
          vec2 uv = d.xz / (e + 0.15) * vec2(0.22, 0.34) + vec2(uTime * 0.0016, 0.0);
          vec2 t = texture2D(uCirrusMap, uv).rg;
          col = mix(col, uGlowCol, smoothstep(uSkyShape.y, uSkyShape.z, t.g) * uMassAmt * fade);
          col = mix(col, vec3(1.0), t.r * uCirrusAmt * fade);
        }
        col = mix(col, uGlowCol, clamp(uGlow * hg, 0.0, 0.9));
        // the horizon haze band: below 6 degrees it goes to the haze colour, brighter on the sun side
        float hb = 1.0 - smoothstep(0.0, 0.105, e);
        col = mix(col, mix(uHaze, uGlowCol, pow(max(c, 0.0), 4.0) * 0.5), hb * uHazeBand);
        // the disc: larger and softer than before, pure white
        col = mix(col, vec3(1.0), smoothstep(0.9990, 0.9997, c));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }` : /* glsl */ `
      uniform vec3 uSunDir, uTop, uMid, uHorizon, uHaze, uSun;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float e = d.y;
        vec3 col = mix(uHaze, uHorizon, smoothstep(-0.05, 0.03, e));
        col = mix(col, uMid, smoothstep(0.03, 0.42, e));
        col = mix(col, uTop, smoothstep(0.35, 1.0, e));
        float c = dot(d, uSunDir);
        // a little paler right around the sun only (about 10 degrees); the sky keeps its blue beyond that
        col = mix(col, uHorizon, pow(max(c, 0.0), 60.0) * 0.35);
        col += uSun * pow(max(c, 0.0), 900.0) * 0.35;
        // the disc (about 2 degrees across)
        float disc = smoothstep(0.99930, 0.99960, c);
        col = mix(col, vec3(1.0), disc);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2000, 48, 24), mat);
  dome.name = 'sky';
  dome.frustumCulled = false;
  dome.renderOrder = -10;
  dome.onBeforeRender = (r, s, cam) => { dome.position.copy(cam.position); dome.updateMatrixWorld(); };
  return dome;
}

/** Sun glare: additive, drawn over everything near the sun. */
export function buildGlare() {
  const mat = new THREE.ShaderMaterial({
    name: 'Glare',
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    defines: SKY ? { BLOOM_R: '22.0', BLOOM_K: '0.18', RAYS_K: '0.053' } : { BLOOM_R: '9.0', BLOOM_K: '0.035', RAYS_K: '0.16' },
    uniforms: { uSunDir: SHARED.uSunDir, uSun: { value: new THREE.Color(PALETTE.sun) } },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir, uSun;
      varying vec3 vWorld;
      void main() {
        vec3 d = normalize(vWorld - cameraPosition);
        float r = degrees(acos(clamp(dot(d, uSunDir), -1.0, 1.0)));
        // a hot core that falls off fast, a tight halo, and only a breath of wide bloom, so the sky and the
        // ridge lines keep their colour a few degrees from the sun
        float core = exp(-pow(r / 1.6, 2.0)) * 0.85;
        float halo = exp(-r / 2.2) * 0.22;
        float bloom = exp(-pow(r / BLOOM_R, 2.0)) * BLOOM_K * (1.0 - smoothstep(14.0, 28.0, r)); // windowed: the quad ends at 30 degrees
        // six-point star, thin and short
        vec3 up = vec3(0.0, 1.0, 0.0);
        vec3 ax = normalize(cross(up, uSunDir)), ay = cross(uSunDir, ax);
        float a = atan(dot(d, ay), dot(d, ax));
        float rays = pow(abs(cos(3.0 * a + 0.3)), 120.0) * exp(-r / 3.5) * RAYS_K;
        vec3 col = uSun * (core + halo + bloom + rays);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const size = 2 * 1000 * Math.tan(THREE.MathUtils.degToRad(30));
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
  quad.name = 'glare';
  quad.frustumCulled = false;
  quad.renderOrder = 100;
  quad.onBeforeRender = (r, s, cam) => {
    quad.position.copy(cam.position).addScaledVector(SHARED.uSunDir.value, 1000);
    quad.lookAt(cam.position);
    quad.updateMatrixWorld();
  };
  return quad;
}

// ---- clouds ----
function cloudCanvas() {
  const W = 1024, H = 512;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  let seed = 11;
  const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  // four variants in a 2 x 2 grid of 512 x 256 cells
  for (let v = 0; v < 4; v++) {
    const ox = (v % 2) * 512, oy = Math.floor(v / 2) * 256;
    ctx.save();
    ctx.beginPath(); ctx.rect(ox, oy, 512, 256); ctx.clip();
    const puffs = [];
    const n = 9 + Math.floor(r() * 6);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const x = ox + 70 + t * 372 + (r() - 0.5) * 30;
      const hump = Math.sin(t * Math.PI) * (0.6 + r() * 0.5);
      const rad = 34 + hump * 60 + r() * 18;
      const y = oy + 210 - rad * 0.75 - hump * 30;
      puffs.push([x, y, rad]);
    }
    ctx.filter = 'blur(3px)';
    // underside colour, then white tops offset upward
    for (const [x, y, rad] of puffs) { ctx.fillStyle = PALETTE.cloudShade; ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = PALETTE.cloudShade; ctx.fillRect(ox + 70, oy + 170, 372, 40);
    for (const [x, y, rad] of puffs) {
      const g = ctx.createRadialGradient(x - rad * 0.15, y - rad * 0.35, rad * 0.1, x, y - rad * 0.1, rad * 0.95);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.7, '#f6f8ff'); g.addColorStop(1, 'rgba(246,248,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - rad * 0.16, rad * 0.9, 0, Math.PI * 2); ctx.fill();
    }
    ctx.filter = 'none';
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** The glacier's cloud banks (PLAN.md PR 2): 12 wide layered banks in one mesh, low on the horizon (0 to 7 degrees), most on the valley side (downhill) and
 *  fewer behind the summit. They sit at the far plane (the sky's xyww trick) and follow the camera fully, so they are at infinity: any ridge in front cuts them. */
function buildCloudBanks() {
  const tex = cloudBankCanvas(PALETTE.cloudShade);
  const quads = [];
  let seed = 31;
  const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const DIST = 1800;
  for (let i = 0; i < 12; i++) {
    // 8 on the valley side (downhill is world -z, ang 0), 4 spread round the rest
    const ang = i < 8 ? (i / 7 - 0.5) * 2.4 + (r() - 0.5) * 0.15 : Math.PI * (0.55 + (i - 8) * 0.3) + r() * 0.2;
    const far = i < 8;
    const w = (far ? 700 + r() * 500 : 450 + r() * 300) * DIST / 3500 * (SKY.bankScale || 1), h = w * 0.38; // bankScale (look.js sky): review pass 2, big banks behind the ranges as in the clip // angular size of a 700 to 1600 m bank at 3.5 km
    const elev = THREE.MathUtils.degToRad((far ? 1 + r() * 7 : r() * 3) * (SKY.bankElev || 1)); // bankElev (look.js sky): the Yard lifts its banks higher above the ridges
    const g = new THREE.PlaneGeometry(w, h);
    const v = i % 4, uv = g.getAttribute('uv');
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (v % 2) * 0.5 + uv.getX(k) * 0.5, (1 - Math.floor(v / 2) * 0.5 - 0.5) + uv.getY(k) * 0.5);
    const x = Math.sin(ang) * DIST, z = -Math.cos(ang) * DIST;
    g.lookAt(new THREE.Vector3(-x, 0, -z));
    g.translate(x, Math.tan(elev) * DIST + h * 0.5, z);
    quads.push(g);
  }
  const mat = new THREE.ShaderMaterial({
    name: 'CloudBanks', transparent: true, depthWrite: false, fog: false,
    uniforms: { map: { value: tex }, uHorizon: { value: new THREE.Color(PALETTE.skyHorizon) } },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying float vElev;
      void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vElev = normalize(w.xyz - cameraPosition).y; vec4 p = projectionMatrix * viewMatrix * w; gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D map; uniform vec3 uHorizon;
      varying vec2 vUv; varying float vElev;
      void main() {
        vec4 t = texture2D(map, vUv);
        if (t.a < 0.01) discard;
        // the base fades to the horizon colour
        vec3 col = mix(uHorizon, t.rgb, smoothstep(0.0, 0.12, vElev) * 0.55 + 0.45);
        gl_FragColor = vec4(col, t.a * 0.96);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(mergeGeometries(quads), mat);
  mesh.name = 'clouds'; mesh.renderOrder = -5; mesh.frustumCulled = false;
  mesh.onBeforeRender = (rr, sc, cam) => { mesh.position.copy(cam.position); mesh.updateMatrixWorld(); };
  return mesh;
}

export function buildClouds() {
  if (SKY) return buildCloudBanks();
  const tex = cloudCanvas();
  const quads = [];
  let seed = 5;
  const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 9; i++) {
    const ang = (i / 9) * Math.PI * 2 + r() * 0.4;
    const dist = 1250 + r() * 300;
    const w = 380 + r() * 260, h = w * 0.5;
    const elev = THREE.MathUtils.degToRad(3.5 + r() * 9);
    const g = new THREE.PlaneGeometry(w, h);
    const v = i % 4;
    const uv = g.getAttribute('uv');
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (v % 2) * 0.5 + uv.getX(k) * 0.5, (1 - Math.floor(v / 2) * 0.5 - 0.5) + uv.getY(k) * 0.5);
    const x = Math.sin(ang) * dist, z = -Math.cos(ang) * dist;
    g.lookAt(new THREE.Vector3(-x, 0, -z));
    g.translate(x, Math.tan(elev) * dist + h * 0.3, z);
    quads.push(g);
  }
  const mat = new THREE.ShaderMaterial({
    name: 'Clouds',
    transparent: true,
    depthWrite: false,
    fog: false,
    uniforms: { map: { value: tex }, uHorizon: { value: new THREE.Color(PALETTE.skyHorizon) } },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying float vElev;
      void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vElev = normalize(w.xyz - cameraPosition).y; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D map; uniform vec3 uHorizon;
      varying vec2 vUv; varying float vElev;
      void main() {
        vec4 t = texture2D(map, vUv);
        if (t.a < 0.01) discard;
        vec3 col = mix(uHorizon, t.rgb, smoothstep(0.0, 0.25, vElev) * 0.6 + 0.4);
        gl_FragColor = vec4(col, t.a * 0.95);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(mergeGeometries(quads), mat);
  mesh.name = 'clouds';
  mesh.renderOrder = -5;
  mesh.frustumCulled = false;
  mesh.position.set(0, GARDEN.DY, 0);
  followXZ(mesh);
  return mesh;
}

// ---- mountains ----
function ridgeHeight(theta, ring, seed) {
  // sum of sines plus sharp peaks; lower straight down the valley (world -z, theta = 0) and behind
  let h = 0;
  for (let k = 1; k <= 5; k++) h += Math.sin(theta * (k * 2 + ring) + seed * k * 1.7) / k;
  // sharp summits on top of the rolling ridge
  h += Math.pow(Math.abs(Math.sin(theta * (5 + ring * 3) + seed)), 8) * 1.6;
  h += Math.pow(Math.abs(Math.sin(theta * (11 + ring) + seed * 2.3)), 12) * 0.8;
  const valley = 1 - 0.55 * Math.exp(-Math.pow(Math.atan2(Math.sin(theta), Math.cos(theta)) / 0.45, 2));
  return (0.55 + 0.25 * h) * valley;
}

export function buildMountains() {
  const sun = SHARED.uSunDir.value;
  const meshes = [];
  const rings = [
    // today's rings (R 420 and 950) moved out and scaled up with their distance, so they stand as tall in view
    { R: 2500, depth: 600, k: 2500 / 420, peak: 58, base: 18, haze: 0.3, cols: 84, seed: 1.3 },
    { R: 4000, depth: 750, k: 4000 / 950, peak: 250, base: 70, haze: 0.62, cols: 110, seed: 4.1 },
  ];
  // a map's look may raise the ranges (Three Lines: Shredders' peaks fill a third of the frame over Peak Park) and haze them more
  const MT = LOOK?.mountains;
  if (MT) for (const r of rings) { r.peak *= MT.peak; r.base *= MT.base ?? MT.peak; r.haze = Math.min(0.9, r.haze + (MT.haze || 0)); r.cols = Math.round(r.cols * (MT.cols || 1)); }
  const horizon = new THREE.Color(PALETTE.skyHorizon);
  const snowLit = new THREE.Color('#F8FAFF'), snowShade = new THREE.Color('#B7C2EE'), snowDeep = new THREE.Color('#98A4DC');
  const rock = new THREE.Color(PALETTE.mountainRock);
  for (const [ri, ring] of rings.entries()) {
    const pos = [];
    const rowsR = [0, 0.15, 0.4, 0.7, 1.0];
    const rowsH = [-80, 0.28, 0.95, 0.62, 0.3];
    for (let i = 0; i < ring.cols; i++) {
      const t0 = (i / ring.cols) * Math.PI * 2, t1 = ((i + 1) / ring.cols) * Math.PI * 2;
      const P = (t, row) => {
        const h = ridgeHeight(t, ri, ring.seed);
        const jitter = Math.sin(t * 97 + row * 13 + ring.seed) * 0.08;
        const rr = ring.R + rowsR[row] * ring.depth * (0.85 + 0.15 * Math.sin(t * 3 + ring.seed));
        const y = ring.k * (row === 0 ? -80 : ring.base * 0.2 + (rowsH[row] + jitter) * (ring.base + ring.peak * h));
        return new THREE.Vector3(Math.sin(t) * rr + PARK_CENTRE.x, y + GARDEN.DY, -Math.cos(t) * rr + PARK_CENTRE.z);
      };
      for (let row = 0; row < rowsR.length - 1; row++) {
        const a = P(t0, row), b = P(t1, row), c = P(t1, row + 1), d = P(t0, row + 1);
        pos.push(a, c, b, a, d, c);
      }
    }
    const g = new THREE.BufferGeometry().setFromPoints(pos);
    g.computeVertexNormals();
    const n = g.getAttribute('normal');
    const col = new Float32Array(pos.length * 3);
    const tmp = new THREE.Color();
    for (let f = 0; f < pos.length; f += 3) {
      let nx = n.getX(f), ny = n.getY(f), nz = n.getZ(f);
      // use the side of the face that looks toward the park
      if (nx * (PARK_CENTRE.x - pos[f].x) + nz * (PARK_CENTRE.z - pos[f].z) < 0) { nx = -nx; ny = -ny; nz = -nz; }
      const ndl = nx * sun.x + ny * sun.y + nz * sun.z;
      const cy = ((pos[f].y + pos[f + 1].y + pos[f + 2].y) / 3 - GARDEN.DY) / ring.k;
      const steep = Math.abs(ny) < 0.5;
      const band = Math.sin(cy * 0.09 + (pos[f].x / ring.k) * 0.01) > 0.35;
      if (ndl > 0.25) tmp.copy(snowLit); else if (ndl > 0.0) tmp.copy(snowShade); else tmp.copy(snowDeep);
      if (steep && band) tmp.lerp(rock, 0.85);
      // haze thickens toward the foot of the range, so the base dissolves into the horizon
      const low = THREE.MathUtils.clamp(1 - (cy + 10) / (ring.base + ring.peak * 0.8), 0, 1);
      tmp.lerp(horizon, Math.min(0.97, ring.haze + low * low * 0.7));
      for (let k = 0; k < 3; k++) col.set([tmp.r, tmp.g, tmp.b], (f + k) * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }));
    m.name = `mountains${ri}`;
    m.renderOrder = -8;
    m.frustumCulled = false;
    followXZ(m);
    meshes.push(m);
  }
  return meshes;
}
