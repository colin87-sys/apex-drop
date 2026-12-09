// PEAK PARK AAA look: the instanced spray pool (PLAN.md 2.9; owner: WP4). effects.js forwards to it under LOOK.aaa.spray when `active`.
//
// One InstancedBufferGeometry quad, `pool` instances (tables/spray.js, by tier), one draw call. A particle's motion is closed-form in the vertex
// shader (drag k, gravity g: p(t) = p0 + v0 m + g (m - t) / k with m = (1 - e^-kt) / k), so the CPU writes a particle once, when it spawns: 64 bytes
// into an interleaved buffer, uploaded as at most two ranges a frame (the ring). Sprites are soft billows from a 2 x 2 atlas
// (tools/peakpark/gen-spray-atlas.py: normal xy, thickness, density) lit by the sun with a back-lit glow through the thin edges, premultiplied
// "over" blending with no sorting. Overdraw is held by the live cloud cap (tables), a near-camera fade and an on-screen size clamp.
import * as THREE from 'three';
import { SHARED } from '../shaderLib.js';
import { FEEL, SIM } from '../../config.js';
import { groundAt } from '../../park/terrain.js';
import { loadPeakTexture } from './textures.js';
import { powderAt } from './powder.js';
import { tshadowEncoding, TSHADOW_SIGNED } from './tshadow.js';
import { planSpray, createSprayMem, createSprayRing } from './sprayPlan.js';

const STRIDE = 16; // floats per particle: (x y z t0) (vx vy vz life) (size0 size1 k g) (sprite + 4 tint + 8 round(100 alpha), spin, ground gradient x z)
const LIT = '#f1ecf5', SHADE = '#b9bcd8', DUST = '#a4a7bd'; // the reference spray (STILLS.md, 8 s: #ede7f1), its lavender shade (lighter than shaded snow: light scatters through it), rock dust

/** scene: the THREE.Scene; { tier, cfg (tables/spray.js SPRAY) }. Returns { active, update(dt, rider, deep, camera), burst(kind, x, y, z, strength),
 *  spawn(kind, x, y, z, vx, vy, vz, size, life), count(), stats, dispose() }. rider: game.js's fx.update rider object (park axes); deep: riderFrame's
 *  out.deep ({ d, sink, pitch, trench }) or undefined (then the powder weight is powderAt's). burst kinds: 'land' (strength = impact m/s), 'slash'
 *  (strength 0..1, the wall), 'dump' (a tree's snow). Coordinates of burst / spawn are world (z = -park z). */
export function createPeakSpray(scene, { tier = 'medium', cfg = null } = {}) {
  if (!cfg || !cfg.on) return { active: false, update() {}, burst() {}, spawn() {}, count: () => 0, dispose() {} };
  const cap = cfg.pool[tier] || cfg.pool.medium, cloudCap = cfg.cloudCap[tier] || cfg.cloudCap.medium;
  const ring = createSprayRing({ cap, cloudCap, spawnCap: cfg.spawnCap });
  const mem = createSprayMem(1), burstMem = createSprayMem(2);

  const data = new Float32Array(cap * STRIDE);
  for (let i = 0; i < cap; i++) { data[i * STRIDE + 3] = -1e6; data[i * STRIDE + 7] = 0; } // dead: born long ago, no life
  const buf = new THREE.InstancedInterleavedBuffer(data, STRIDE, 1).setUsage(THREE.DynamicDrawUsage);
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.setAttribute('a0', new THREE.InterleavedBufferAttribute(buf, 4, 0));
  geo.setAttribute('a1', new THREE.InterleavedBufferAttribute(buf, 4, 4));
  geo.setAttribute('a2', new THREE.InterleavedBufferAttribute(buf, 4, 8));
  geo.setAttribute('a3', new THREE.InterleavedBufferAttribute(buf, 4, 12));
  geo.instanceCount = cap;

  // the atlas: through the shared loader (peak/textures.js: KTX2 with the PNG beside it; a clear 1 x 1 until it arrives)
  const uAtlas = { value: loadPeakTexture('spray_atlas', { colour: false, repeat: false, anisotropy: 1, tier, fallback: [128, 128, 0, 0] }) };
  const lin = (c) => new THREE.Color(c); // three converts the sRGB style to the linear working space
  const mat = new THREE.ShaderMaterial({
    name: 'PeakSpray', transparent: true, depthWrite: false, depthTest: true, fog: true,
    defines: { ...(SHARED.uTShadow.value ? { SPRAY_TSHADOW: 1, TS_LO: TSHADOW_SIGNED.LO.toFixed(4), TS_SPAN: (TSHADOW_SIGNED.HI - TSHADOW_SIGNED.LO).toFixed(4) } : {}), ...(SHARED.uTShadow.value && tshadowEncoding() === 'signed' ? { SPRAY_TSHADOW_SIGNED: 1 } : {}) },
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uAtlas, uTime: { value: 0 }, uSunDir: SHARED.uSunDir, uLod: SHARED.uLod,
      uShadowMap: SHARED.uShadowMap, uShadowMatrix: SHARED.uShadowMatrix, uShadowOn: SHARED.uShadowOn, uTShadow: SHARED.uTShadow, uTShadowRect: SHARED.uTShadowRect,
      uNearFade: { value: cfg.nearFade }, uMaxScreen: { value: cfg.maxScreen },
      uLit: { value: lin(LIT) }, uShade: { value: lin(SHADE) }, uDust: { value: lin(DUST) },
    },
    vertexShader: /* glsl */ `
      attribute vec4 a0, a1, a2, a3;
      uniform float uTime, uNearFade, uMaxScreen, uLod, uShadowOn;
      uniform vec3 uSunDir;
      uniform sampler2D uShadowMap, uTShadow;
      uniform mat4 uShadowMatrix;
      uniform vec4 uTShadowRect;
      varying vec2 vUv, vRot;
      varying float vAlpha, vTint, vBack, vLow, vSh;
      // the sun on a puff, once per vertex at the puff's centre (so one value per sprite): the near shadow map (one tap) and the terrain's baked
      // shadow (one tap). A puff thrown inside a shadow is lavender, not a white flash
      float sprayLit(vec3 p) {
        float lit = 1.0;
        if (uShadowOn > 0.5) {
          vec4 sc = uShadowMatrix * vec4(p + uSunDir * 0.35, 1.0);
          vec3 c = sc.xyz / sc.w;
          if (c.x > 0.0 && c.x < 1.0 && c.y > 0.0 && c.y < 1.0 && c.z < 1.0) lit = step(c.z - 0.0006, texture2D(uShadowMap, c.xy).r);
        }
        #ifdef SPRAY_TSHADOW
        vec2 uv = vec2((p.x - uTShadowRect.x) * uTShadowRect.z, (-p.z - uTShadowRect.y) * uTShadowRect.w);
        float tm = texture2D(uTShadow, clamp(uv, 0.0, 1.0)).r;
        #ifdef SPRAY_TSHADOW_SIGNED
        tm = tm * TS_SPAN + TS_LO;
        lit *= 1.0 - smoothstep(-0.05, 0.28, tm);
        #else
        tm *= 16.0;
        lit *= 1.0 - smoothstep(0.06, 0.2, tm);
        #endif
        #endif
        return lit;
      }
      varying vec3 vSun;
      #include <fog_pars_vertex>
      void main() {
        float age = uTime - a0.w, life = a1.w;
        if (age < 0.0 || age >= life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vAlpha = 0.0; return; }
        float k = a2.z, g = a2.w, m = (1.0 - exp(-k * age)) / k;
        vec3 p = a0.xyz + a1.xyz * m;
        p.y += g * (m - age) / k;
        float t = age / life;
        float sprite = mod(a3.x, 4.0), grain = step(2.5, sprite);
        // the governor's first step (SHARED.uLod, quality.js): every second soft sprite is not drawn (the overdraw halves; the rest thicken a little)
        float thin = step(0.5, uLod) * (1.0 - grain);
        if (thin > 0.5 && mod(float(gl_InstanceID), 2.0) > 0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vAlpha = 0.0; return; }
        // never under the snow: the plane through the spawn's ground (a soft sprite spawns 0.45 of its size up) along the carried gradient; a soft
        // sprite settles on it (its lower part then fades, vLow), a grain stops on it
        float floorY = a0.y - mix(0.45 * a2.x, 0.0, grain) + (p.x - a0.x) * a3.z + (p.z - a0.z) * a3.w;
        // size: grows (eased) from size0 to size1, at most uMaxScreen of the screen height
        float size = mix(a2.x, a2.y, 1.0 - (1.0 - t) * (1.0 - t));
        p.y = max(p.y, floorY + mix(0.45 * size + 0.12, 0.5 * size, grain)); // (+0.12 m: the snow mesh and the drawn board sit off the plane)
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        float depth = -mvPosition.z;
        size = min(size, uMaxScreen * 2.0 * max(depth, 0.05) / projectionMatrix[1][1]);
        float rot = fract(sin(float(gl_InstanceID) * 12.9898) * 43758.5453) * 6.2832 + a3.y * age;
        vRot = vec2(cos(rot), sin(rot));
        vec2 c = position.xy;
        mvPosition.xy += vec2(c.x * vRot.x - c.y * vRot.y, c.x * vRot.y + c.y * vRot.x) * size * 0.5;
        vLow = c.x * vRot.y + c.y * vRot.x; // -1 at the sprite's screen bottom: the part the snow cuts
        vLow = mix(vLow, 1.0, grain); // (grains stay whole)
        gl_Position = projectionMatrix * mvPosition;
        vTint = mod(floor(a3.x / 4.0), 2.0);
        vUv = (c * 0.5 + 0.5 + vec2(mod(sprite, 2.0), 1.0 - floor(sprite / 2.0))) * 0.5;
        // alpha: a quick fade in, out over the life, gone inside uNearFade m of the camera
        vAlpha = floor(a3.x / 8.0) * 0.01 * smoothstep(0.0, 0.08, t) * (1.0 - t * t) * smoothstep(uNearFade * 0.35, uNearFade, depth) * (1.0 + 0.3 * thin);
        if (vAlpha < 0.01) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } // faded out: no fragments (the overdraw)
        vSun = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
        vBack = pow(max(0.0, -vSun.z), 3.0); // the sun ahead of the camera, behind the spray: light through the thin edges
        vSh = sprayLit(p);
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uAtlas;
      uniform vec3 uLit, uShade, uDust;
      varying vec2 vUv, vRot;
      varying float vAlpha, vTint, vBack, vLow, vSh;
      varying vec3 vSun;
      #include <fog_pars_fragment>
      void main() {
        vec4 s = texture2D(uAtlas, vUv);
        float a = s.a * vAlpha * smoothstep(-1.0, 0.15, vLow);
        if (a < 0.008) discard;
        vec2 nl = s.xy * 2.0 - 1.0;
        nl = vec2(nl.x * vRot.x - nl.y * vRot.y, nl.x * vRot.y + nl.y * vRot.x);
        vec3 n = vec3(nl, sqrt(max(0.0, 1.0 - dot(nl, nl))));
        float w = clamp(dot(n, vSun) * 0.5 + 0.5, 0.0, 1.0);
        vec3 base = vTint > 0.5 ? uDust : uLit;
        // lit side to lavender shade by the puff's normal, the thick core a little darker (self-shadow), the thin rim lit through when back-lit
        // (half the light from the sun by the puff's normal, half from the sky above: the underside is in shade whatever the sun does)
        float sky = clamp(n.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(uShade, base, smoothstep(0.1, 0.75, 0.55 * w + 0.45 * sky) * mix(0.12, 1.0, vSh)); // (in a cast shadow: the shade colour, a breath of sky on top)
        col *= 1.0 - 0.08 * s.b;
        col += base * vBack * (1.0 - s.b) * 0.35 * vSh;
        gl_FragColor = vec4(col, a);
        #include <fog_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb *= gl_FragColor.a; // premultiplied "over"
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'fx:spray';
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  scene.add(mesh);

  const K = cfg.kinds;
  let now = 0, upload = 0;
  const stats = { spawned: 0, refused: 0, uploadBytes: 0, lastImpact: 0 };
  /** Write one particle (world). Returns false when the ring refuses it (cloud cap, frame cap). */
  function spawn(kind, x, y, z, vx, vy, vz, size, life, age = 0, gx = 0, gz = 0) {
    const kd = K[kind] || K.cloud;
    const t0 = now - age;
    const s = ring.alloc(kind, t0, life);
    if (s < 0) { stats.refused++; return false; }
    const o = s * STRIDE;
    data[o] = x; data[o + 1] = y; data[o + 2] = z; data[o + 3] = t0;
    data[o + 4] = vx; data[o + 5] = vy; data[o + 6] = vz; data[o + 7] = life;
    data[o + 8] = size; data[o + 9] = size * kd.grow; data[o + 10] = kd.k; data[o + 11] = kd.g;
    // the billow varies by slot (grains keep sprite 3), the tint, the peak alpha in hundredths; the spin; the ground gradient
    data[o + 12] = (kd.sprite < 3 ? (kd.sprite + s) % 3 : 3) + 4 * (kd.tint || 0) + 8 * Math.round(kd.alpha * 100);
    data[o + 13] = (Math.random() - 0.5) * (kd.sprite < 3 ? 0.8 : 4); data[o + 14] = gx; data[o + 15] = gz;
    stats.spawned++;
    return true;
  }
  const out = [];
  function spawnList(list) { for (const p of list) spawn(p.kind, p.x, p.y, p.z, p.vx, p.vy, p.vz, p.size, p.life, p.age, p.gx, p.gz); }

  // the rider's world velocity from its positions (the slope's fall included, so inherited spray follows the snow), the last airborne one
  let px = NaN, py = 0, pz = 0, vx = 0, vy = 0, vz = 0, airVy = 0, airVx = 0, airVz = 0, wasAir = false, landImpact = 0;
  const pw = { powder: 0, groomed: 1, rock: 0 };
  const st = { speed: 0, dt: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, speedReal: 0, d: 0, carve: 0, side: 1, hx: 0, hz: -1, rock: 0, grounded: false, landImpact: 0, gx: 0, gz: 0 };

  const api = {
    active: true, mesh, ring, stats,
    /** Called once a frame by effects.js (before any event burst of the frame is forwarded: it opens the frame's upload range). */
    update(dt, r, deep, camera) {
      void camera;
      now += dt;
      mat.uniforms.uTime.value = now;
      const x = r.x, y = r.y, z = -r.z;
      if (dt > 0) {
        if (Number.isNaN(px) || Math.hypot(x - px, z - pz) > 8) { vx = vy = vz = 0; } // first frame or a teleport
        else { const f = Math.min(1, dt * 20); vx += ((x - px) / dt - vx) * f; vy += ((y - py) / dt - vy) * f; vz += ((z - pz) / dt - vz) * f; }
        px = x; py = y; pz = z;
      }
      const air = r.mode === 'AIR';
      if (air && dt > 0) { airVx = vx; airVy = vy; airVz = vz; }
      // the landing: the impact into the ground's normal, from the last airborne velocity (park axes for the slope)
      landImpact = 0;
      // the ground's gradient under the board (park axes), on the snow only: the spawns' floor planes, the landing's normal
      const e = 0.5, grounded = r.mode === 'RIDE', gx = grounded ? (groundAt(r.x + e, r.z) - groundAt(r.x - e, r.z)) / (2 * e) : 0, gz = grounded ? (groundAt(r.x, r.z + e) - groundAt(r.x, r.z - e)) / (2 * e) : 0;
      if (wasAir && grounded) {
        // park velocity (vx, -vz); the slope's vertical rate along it minus the fall, over |n|
        landImpact = Math.max(0, (airVx * gx + -airVz * gz - airVy) / Math.sqrt(1 + gx * gx + gz * gz)) * SIM.WORLD_RATE; // (real m/s, as Shredders' 5 m/s)
      }
      st.gx = gx; st.gz = -gz; // (world z = -park z)
      wasAir = air; // (air to a rail to the snow: no splash)
      if (landImpact > 0) stats.lastImpact = landImpact;
      if (dt <= 0 && !landImpact) return;
      powderAt(r.x, r.z, pw);
      const steer = Math.abs(r.steer ?? (r.lean || 0) / 0.56), s0 = FEEL.CARVE_SPRAY_STEER;
      st.dt = dt; st.x = x; st.y = y; st.z = z; st.vx = vx; st.vy = vy; st.vz = vz;
      st.speed = r.speedNow || 0; st.speedReal = st.speed * SIM.WORLD_RATE; // (sim m/s for the travel, real for the tables)
      st.d = deep && Number.isFinite(deep.d) ? deep.d : pw.powder;
      st.rock = pw.rock;
      st.carve = Math.max(0, Math.min(1, (steer - s0) / Math.max(0.05, 1 - s0)));
      st.side = (r.lean || 0) > 0 ? -1 : 1; // lean > 0 turns right: the outside is the left
      st.hx = Math.sin(r.heading || 0); st.hz = -Math.cos(r.heading || 0);
      st.grounded = r.mode === 'RIDE';
      st.landImpact = landImpact;
      out.length = 0;
      spawnList(planSpray(st, mem, cfg, out));
    },
    /** Event bursts forwarded from effects.js. */
    burst(kind, x, y, z, strength = 1, dx = 0, dz = 0) {
      if (kind === 'land') {
        out.length = 0;
        powderAt(x, -z, pw);
        spawnList(planSpray({ ...st, x, y, z, grounded: false, d: pw.powder, landImpact: strength }, burstMem, cfg, out));
      } else if (kind === 'slash') {
        // a wall to the outside of the turn: plumes and clumps along (dx, dz), scaled by the powder under it
        powderAt(x, -z, pw);
        const n = Math.round((6 + 18 * pw.powder) * strength), hn = Math.hypot(dx, dz) || 1;
        for (let i = 0; i < n; i++) {
          const a = Math.atan2(dz / hn, dx / hn) + (Math.random() - 0.5), s = 3 + Math.random() * 3;
          if (i % 3 === 2) spawn('clump', x, y + 0.05, z, Math.cos(a) * s, 2 + Math.random() * 2.5, Math.sin(a) * s, 0.04 + Math.random() * 0.06, 0.6 + Math.random() * 0.5);
          else spawn('plume', x, y + 0.1, z, Math.cos(a) * s * 0.8, 1.6 + Math.random() * 1.6, Math.sin(a) * s * 0.8, 0.5 + Math.random() * 0.4, 0.7 + Math.random() * 0.5);
        }
      } else if (kind === 'dump') {
        for (let i = 0; i < Math.round(8 * strength); i++) {
          const a = Math.random() * 6.283, d = Math.random() * 1.2;
          spawn('cloud', x + Math.cos(a) * d, y + 1.5 + Math.random() * 2, z + Math.sin(a) * d, (Math.random() - 0.5) * 0.8, -0.8 - Math.random() * 0.8, (Math.random() - 0.5) * 0.8, 0.5 + Math.random() * 0.4, 1.0 + Math.random() * 0.5);
        }
      }
    },
    spawn,
    /** Upload the slots written this frame (effects.js calls it after the frame's update and events). */
    flush() {
      const ranges = ring.ranges();
      upload = 0;
      if (ranges.length) {
        // (added to the ranges not yet uploaded: three merges them and clears them when it uploads, so frames stepped without drawing lose nothing)
        for (const [s, n] of ranges) { buf.addUpdateRange(s * STRIDE, n * STRIDE); upload += n * STRIDE * 4; }
        buf.needsUpdate = true;
      }
      stats.uploadBytes = upload;
      ring.beginFrame();
    },
    count: () => ring.live(now),
    liveClouds: () => ring.liveClouds(now),
    /** The overdraw estimate for a camera (tools): the summed on-screen quad area of the live sprites over the screen area, closed-form on the CPU. */
    overdraw(camera) {
      camera.updateMatrixWorld();
      const P11 = camera.projectionMatrix.elements[5], asp = camera.aspect || 1, v = new THREE.Vector3();
      let sum = 0;
      for (let i = 0; i < cap; i++) {
        const o = i * STRIDE, age = now - data[o + 3], life = data[o + 7];
        if (age < 0 || age >= life) continue;
        const k = data[o + 10], g = data[o + 11], m = (1 - Math.exp(-k * age)) / k, t = age / life;
        v.set(data[o] + data[o + 4] * m, data[o + 1] + data[o + 5] * m + g * (m - age) / k, data[o + 2] + data[o + 6] * m).applyMatrix4(camera.matrixWorldInverse);
        const depth = -v.z;
        const a = Math.floor(data[o + 12] / 8) * 0.01 * Math.min(1, t / 0.08) * (1 - t * t) * Math.min(1, Math.max(0, (depth - cfg.nearFade * 0.35) / (cfg.nearFade * 0.65)));
        if (a < 0.01) continue;
        let size = data[o + 8] + (data[o + 9] - data[o + 8]) * (1 - (1 - t) * (1 - t));
        size = Math.min(size, cfg.maxScreen * 2 * depth / P11);
        const h = size * P11 / depth; // NDC height (of 2)
        sum += (h / 2) * (h / asp / 2);
      }
      return sum;
    },
    dispose() { scene.remove(mesh); geo.dispose(); mat.dispose(); },
  };
  ring.beginFrame();
  return api;
}
