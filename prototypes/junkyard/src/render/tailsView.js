// The tails on screen (rider and trail look plan 4.5): every strand of tails.js in one strip mesh, one draw call,
// with its ink edge drawn in the same shader (no hull pass). World space, a child of the scene.
//
//   const tails = createTailsView(scene, { low })
//   tails.update(rf, pose, adt, level)   // after the rider's frame: rf = riderFrame.frame()'s output, pose = the
//                                        // animator's Pose, adt = the animation's dt (0 holds), level = the governor's
//
// Each point of a strand is two vertices across it. The width direction is carried along the strand from the
// anchor's right vector (the shoulder line), re-orthogonalised against each segment, and rolled by ROLL x a sine of
// the flutter's phase, so the strip twists like cloth and is never a camera-facing card. The shader: the skin's accent,
// the last TIP of each strand its primary; the side facing the sun lit, the other the violet shade; a forked tip cut
// with discard; ink on the sides, the fork and the end, at least INK_PX pixels wide.
import * as THREE from 'three';
import { createTails, makeTailsInput } from './tails.js';
import { bonePointWorld } from './riderFrame.js';
import { groundAt, normalAt } from '../park/terrain.js';
import { withShared } from './shaderLib.js';
import { TAILS } from '../config.js';
import { skinOf, tailColours } from './skins.js';

function tailsMaterial(skin) {
  const tc = tailColours(skin);
  return new THREE.ShaderMaterial({
    name: 'Tails',
    fog: true,
    side: THREE.DoubleSide,
    uniforms: withShared({
      uAccent: { value: new THREE.Color(tc.accent) }, uPrimary: { value: new THREE.Color(tc.primary) },
      uFork: { value: TAILS.FORK }, uTip: { value: TAILS.TIP }, uInkPx: { value: TAILS.INK_PX }, uInkMin: { value: TAILS.INK_MIN },
    }),
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorld;
      #include <fog_pars_vertex>
      void main() {
        vUv = uv;
        vWorld = position;
        vec4 mvPosition = viewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uAccent, uPrimary, uInk, uSunDir;
      uniform float uFork, uTip, uInkPx, uInkMin, uPixelRatio;
      varying vec2 vUv;
      varying vec3 vWorld;
      #include <fog_pars_fragment>
      void main() {
        float u = vUv.x, av = abs(vUv.y);
        // the forked tip: a notch from uFork to the end
        float notch = av - (u - uFork) * 10.0;
        if (u > uFork && notch < 0.0) discard;
        // ink: each edge's distance in pixels (the edge function over its screen derivative)
        float px = uInkPx * uPixelRatio;
        float side = 1.0 - av;
        bool ink = side < uInkMin || side / max(fwidth(av), 1e-5) < px;
        if (u > uFork) ink = ink || notch / max(fwidth(notch), 1e-5) < px;
        ink = ink || (1.0 - u) / max(fwidth(u), 1e-5) < px;
        vec3 base = u > 1.0 - uTip ? uPrimary : uAccent;
        // flat two tones: the side of the strip that faces the sun, and the violet shade
        vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
        if (dot(n, cameraPosition - vWorld) < 0.0) n = -n;
        vec3 col = dot(n, uSunDir) > 0.0 ? base : base * vec3(0.55, 0.50, 0.72);
        gl_FragColor = vec4(ink ? uInk : col, 1.0);
        #include <fog_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

const RIGHT = [1, 0, 0];

export function createTailsView(scene, { low = false, cfg = TAILS, skin = skinOf() } = {}) {
  const sim = createTails(cfg);
  const S = sim.strands.length;
  sim.setLevel(0, low);
  const input = makeTailsInput(S, 2);
  // the geometry: two vertices per point, strands one after another
  let verts = 0, tris = 0;
  const first = sim.strands.map((st) => { const f = verts; verts += st.n * 2; tris += (st.n - 1) * 2; return f; });
  const pos = new Float32Array(verts * 3), uv = new Float32Array(verts * 2), index = new Uint16Array(tris * 3);
  const idxEnd = [];
  let k = 0;
  sim.strands.forEach((st, s) => {
    for (let i = 0; i < st.n; i++) {
      const v = first[s] + i * 2, u = i / (st.n - 1);
      uv[v * 2] = u; uv[v * 2 + 1] = -1; uv[v * 2 + 2] = u; uv[v * 2 + 3] = 1;
      if (i < st.n - 1) { index.set([v, v + 2, v + 1, v + 1, v + 2, v + 3], k); k += 6; }
    }
    idxEnd.push(k);
  });
  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  const mat = tailsMaterial(skin);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'tails';
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  scene.add(mesh);

  // scratch
  const A = [0, 0, 0], Q = [0, 0, 0, 1], R = [0, 0, 0], H = [0, 0, 0], C = [0, 0, 0], L = [0, 0, 0];
  const last = new Float64Array(4); // previous position x, y, z and whether it is set
  const vel = input.vel, sp = input.spheres;
  const qr = (q, v, o) => { // rotate v by q
    const x = v[0], y = v[1], z = v[2], qx = q[0], qy = q[1], qz = q[2], qw = q[3];
    const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
    o[0] = x + qw * tx + qy * tz - qz * ty; o[1] = y + qw * ty + qz * tx - qx * tz; o[2] = z + qw * tz + qx * ty - qy * tx;
    return o;
  };

  function writeStrand(s) {
    const st = sim.strands[s], p = st.pos, n = st.n, f = first[s];
    let wx = R[0], wy = R[1], wz = R[2];
    const t0 = sim.time;
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1) * 3, b = Math.min(n - 1, i + 1) * 3;
      let tx = p[b] - p[a], ty = p[b + 1] - p[a + 1], tz = p[b + 2] - p[a + 2];
      const tl = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1;
      tx /= tl; ty /= tl; tz /= tl;
      // carry the width direction: remove its part along the strand
      const d = wx * tx + wy * ty + wz * tz;
      let ux = wx - tx * d, uy = wy - ty * d, uz = wz - tz * d;
      const ul = Math.sqrt(ux * ux + uy * uy + uz * uz);
      if (ul > 1e-4) { wx = ux / ul; wy = uy / ul; wz = uz / ul; }
      // the cloth's roll about the strand
      const roll = cfg.ROLL * Math.sin(t0 * cfg.FLUTTER_HZ - i * cfg.FLUTTER_K), cr = Math.cos(roll), sr = Math.sin(roll);
      const cx = ty * wz - tz * wy, cy = tz * wx - tx * wz, cz = tx * wy - ty * wx;
      const ox = wx * cr + cx * sr, oy = wy * cr + cy * sr, oz = wz * cr + cz * sr;
      const hw = 0.5 * (cfg.WIDTH + (cfg.WIDTH_TIP - cfg.WIDTH) * (i / (n - 1)));
      const v = (f + i * 2) * 3, o = i * 3;
      pos[v] = p[o] - ox * hw; pos[v + 1] = p[o + 1] - oy * hw; pos[v + 2] = p[o + 2] - oz * hw;
      pos[v + 3] = p[o] + ox * hw; pos[v + 4] = p[o + 1] + oy * hw; pos[v + 5] = p[o + 2] + oz * hw;
    }
  }

  return {
    mesh, sim, input, tris, material: mat,
    /** Take a skin's colours (skins.js): the accent, and the primary at the tips. */
    setSkin(sk) { const tc = tailColours(sk); mat.uniforms.uAccent.value.set(tc.accent); mat.uniforms.uPrimary.value.set(tc.primary); },
    update(rf, pose, adt, level = 0) {
      if (level !== sim.level) sim.setLevel(level, low);
      // the anchors: acc0, ANCHOR_SIDE either side; the shoulder line from its +x axis
      const side = cfg.ANCHOR_SIDE;
      for (let s = 0; s < S; s++) {
        L[0] = s === 0 ? side : -side; L[1] = 0; L[2] = 0;
        bonePointWorld(pose, rf, cfg.ANCHOR_BONE, L, A, Q);
        input.anchors[s * 3] = A[0]; input.anchors[s * 3 + 1] = A[1]; input.anchors[s * 3 + 2] = A[2];
      }
      qr(Q, RIGHT, R);
      // the collision spheres: the head (HEAD.up above the neck pivot) and the chest
      L[0] = 0; L[1] = cfg.HEAD.up; L[2] = 0;
      bonePointWorld(pose, rf, 'head', L, H);
      L[1] = 0;
      bonePointWorld(pose, rf, 'chest', L, C);
      sp[0] = H[0]; sp[1] = H[1]; sp[2] = H[2]; sp[3] = cfg.HEAD.r;
      sp[4] = C[0]; sp[5] = C[1]; sp[6] = C[2]; sp[7] = cfg.CHEST.r;
      // the ground plane under the rider (the plane the shadow uses)
      const p = rf.p;
      const [nx, ny, nz] = normalAt(p.x, p.z);
      input.groundP[0] = p.x; input.groundP[1] = groundAt(p.x, p.z); input.groundP[2] = -p.z;
      input.groundN[0] = nx; input.groundN[1] = ny; input.groundN[2] = -nz;
      // the rider's velocity from the drawn position (smoothed; a jump of over 3 m keeps the last)
      if (adt > 0) {
        const x = p.x, y = p.y, z = -p.z;
        if (last[3]) {
          const dx = x - last[0], dy = y - last[1], dz = z - last[2], d2 = dx * dx + dy * dy + dz * dz;
          if (d2 < 9) {
            const k = Math.min(1, adt / 0.05);
            vel[0] += (dx / adt - vel[0]) * k; vel[1] += (dy / adt - vel[1]) * k; vel[2] += (dz / adt - vel[2]) * k;
            const vl = Math.sqrt(vel[0] * vel[0] + vel[1] * vel[1] + vel[2] * vel[2]);
            if (vl > 40) { vel[0] *= 40 / vl; vel[1] *= 40 / vl; vel[2] *= 40 / vl; }
          }
        }
        last[0] = x; last[1] = y; last[2] = z; last[3] = 1;
      }
      sim.update(adt, input);
      for (let s = 0; s < S; s++) writeStrand(s);
      // strand B hidden at level 2 and below the low tier: the index range stops after strand A
      geo.setDrawRange(0, sim.active(1) ? idxEnd[S - 1] : idxEnd[0]);
      posAttr.needsUpdate = true;
    },
  };
}
