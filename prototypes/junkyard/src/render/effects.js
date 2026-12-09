// Riding effects (plan, "Effects"): snow spray (a fan when carving, 40 on landing, a wall of 60 on a slash), grind
// sparks on steel and dust on concrete, paint mist (tag spots), the air streak, speed streaks at the screen edge,
// and the bonk wobble driver. Particles are one Points draw call; the air streak one mesh; streaks a 2D overlay.
// Reads the rider state (park axes; world z = -pz) and the rider's events.
import * as THREE from 'three';
import { SHARED } from './shaderLib.js';
import { WOBBLE_IDS } from './props/builder.js';
import { createObjectFx, objectPivot } from './props/objects.js';
import { createJunkMaterial } from './junk.js';
import { createDiamondFx } from './diamonds.js';
import { createTargetFx } from './targets.js';
import { BONK_TARGETS, HOOP_ZONE } from '../park/zones.js';
import { SCENERY_BOXES } from '../park/layout.js';
import { groundAt, surfaceAt } from '../park/terrain.js';
import { powderLook } from '../park/natural.js';
import { PALETTE, FEEL, LANDFX, HITFX } from '../config.js';
import { LOOK } from './look.js';
import { createPeakSpray } from './peak/spray.js';

export const FX = {
  SPRAY_MAX: 400, OTHER_MAX: 160, // snow spray (feel plan 4: 300 to 400 for the roost; the low tier halves it), then sparks / dust / mist
  LAND_BURST: 40, SLASH_WALL: 60,
  PRESS_SPRAY: 70, // air plan A1: puffs a second off the pressed end while a press is on (at 20 m/s)
  // animation plan A1: a twin spray off both edges while the finger pulls past COIL_SPRAY_FROM, puffs a second from
  // the first to the second number by the charge; COIL_BURST puffs when a pop is kept for the lip
  COIL_SPRAY: [6, 20], COIL_SPRAY_FROM: 0.2, COIL_BURST: 14,
  AIR_STREAK_TIME: 0.5, AIR_STREAK_NODES: 40, AIR_STREAK_W: 0.07, // look plan L1: the air streak (half width, m)
  // coin's feedback (the yellow trail blocked the view on a descent): the streak lies flat at the board's height, at
  // most AIR_STREAK_LEN m behind it, tapering to nothing, and fades out within AIR_STREAK_NEAR m of the camera
  AIR_STREAK_LEN: 1.4, AIR_STREAK_NEAR: [3, 7],
  FLURRY_MAX: 150, FLURRY_BOX: 22, // zone themes Z2: flakes at flurry rate 1, in a box of +-22 m around the rider
  WOBBLE_ANGLE: 0.22, WOBBLE_FREQ: 11, WOBBLE_DECAY: 3.2,
  // PEAK PARK AAA (PLAN_REV2 R2.6): under LOOK.aaa a point is at most PUFF_MAX x the pixels per metre at 1 m (a puff covers at most 0.7% of a
  // portrait screen, measured by tools/peakpark/spray-shots.mjs; 20% before)
  // and fades out from PUFF_FADE[1] to PUFF_FADE[0] m in front of the camera (the round white discs over the view on the owner's phone)
  PUFF_MAX: 0.1, PUFF_FADE: [0.8, 2.5],
};
const AAA = !!LOOK?.aaa;

const rand = (a, b) => a + Math.random() * (b - a);
const wrap = (d, h) => d - 2 * h * Math.floor((d + h) / (2 * h)); // d into [-h, h)

function makePoints(max) {
  const pos = new Float32Array(max * 3), col = new Float32Array(max * 4), size = new Float32Array(max);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aCol', new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uScale: { value: 400 }, uSunDir: SHARED.uSunDir, uShade: { value: new THREE.Color(PALETTE.snowShadow) } },
    vertexShader: /* glsl */ `
      attribute vec4 aCol;
      attribute float aSize;
      uniform float uScale;
      varying vec4 vCol;
      #include <fog_pars_vertex>
      void main() {
        vCol = aCol;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = aSize * uScale / max(0.5, -mvPosition.z);${AAA ? `
        gl_PointSize = min(gl_PointSize, ${FX.PUFF_MAX.toFixed(3)} * uScale);
        vCol.a *= smoothstep(${FX.PUFF_FADE[0].toFixed(2)}, ${FX.PUFF_FADE[1].toFixed(2)}, -mvPosition.z);` : ''}
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uShade;
      varying vec4 vCol;
      #include <fog_pars_fragment>
      void main() {
        vec2 d = gl_PointCoord - 0.5;
        float r = length(d) * 2.0;
        if (r > 1.0) discard;
        // a toon puff: lit top-left, the shadow blue lower right, a soft rim
        float lit = step(0.0, -d.x * 0.5 - d.y + 0.12);
        vec3 c = vCol.a < 0.0 ? vCol.rgb : mix(mix(vCol.rgb * uShade, vCol.rgb, 0.55), vCol.rgb, lit);
        gl_FragColor = vec4(c, abs(vCol.a) * (1.0 - smoothstep(0.7, 1.0, r)));
        #include <fog_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.name = 'fx:particles';
  pts.renderOrder = 3;
  return { pts, pos, col, size, geo };
}

export function createEffects(scene, { quality = 1, particles = true } = {}) {
  const sprayMax = Math.round(FX.SPRAY_MAX * quality), otherMax = Math.round(FX.OTHER_MAX * quality);
  const max = sprayMax + otherMax;
  const P = makePoints(max);
  scene.add(P.pts);
  // particle state: x y z (world), vx vy vz, age, life, size, kind (0 snow, 1 spark, 2 dust, 3 mist), colour
  const parts = [], spare = [];
  // ?fx=0 (perf plan stage 0): no particles at all, to isolate their overdraw on a phone
  const free = particles ? { spray: sprayMax, other: otherMax } : { spray: 0, other: 0 };
  if (!particles) P.pts.visible = false;
  const dust = new THREE.Color('#E9ECF2'), white = new THREE.Color(PALETTE.snowSun), spark = new THREE.Color('#FFB347'), sparkHot = new THREE.Color('#FFF1B0');
  // PEAK PARK AAA spray (PLAN.md 2.9, WP4): the instanced pool. When active, the continuous snow emitters (the carve fan and the roost) give way to its
  // surface planner, the landing plume to its splash, and every other white snow puff (events, presses, the coil, tree dumps) goes to it as a soft
  // billow; sparks, dust, mist, a STOMP's coloured flecks and the flurry stay in the points below.
  const peak = LOOK?.aaa?.spray && particles ? createPeakSpray(scene, { tier: scene.userData?.shadowInfo?.tier || (quality < 1 ? 'low' : 'medium'), cfg: LOOK.aaa.spray }) : null;
  const P2 = peak && peak.active ? peak : null;

  function emit(kind, x, y, z, vx, vy, vz, life, size, colour = white) {
    if (P2 && kind === 0 && colour === white) { P2.spawn('puff', x, y, z, vx, vy, vz, size * 1.3, life * 1.2); return; }
    const pool = kind === 0 ? 'spray' : 'other';
    if (free[pool] <= 0) return;
    free[pool]--;
    // (perf plan stage 3.4) records come from a pool: no object per puff
    const p = spare.pop() || {};
    p.kind = kind; p.pool = pool; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.age = 0; p.life = life; p.size = size; p.colour = colour;
    parts.push(p);
  }

  /** Snow spray around a world point, thrown toward (dx, dz) with spread. */
  /** Collisions stage C8: a tree shedding its snow: DUMP particles falling from the branches over (x, y, z) (park). */
  function dump(x, y, z) {
    const n = Math.round(HITFX.DUMP * quality);
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2), d = rand(0, HITFX.DUMP_R);
      emit(0, x + Math.cos(a) * d, y + rand(HITFX.DUMP_Y[0], HITFX.DUMP_Y[1]), -z + Math.sin(a) * d, rand(-0.4, 0.4), rand(-1.5, 0), rand(-0.4, 0.4), rand(0.8, 1.3), rand(0.18, 0.34));
    }
  }
  /** Stage C8: an object hit shakes when it has a wobble id (a collider's id is its object's, or that plus '#k'). */
  function hitWobble(id, amp, r) {
    if (!id) return;
    const base = String(id).split('#')[0], w = wob.find((o) => o.id === base);
    if (w) { w.t = 0; w.dir = r.vx >= 0 ? -1 : 1; w.amp = amp; }
  }
  function spray(n, x, y, z, dx, dz, speed, up, spread = 0.6, size = 0.22) {
    for (let i = 0; i < n; i++) {
      const a = Math.atan2(dz, dx) + rand(-spread, spread), s = speed * rand(0.4, 1);
      emit(0, x + rand(-0.15, 0.15), y + rand(0, 0.1), z + rand(-0.15, 0.15), Math.cos(a) * s, up * rand(0.5, 1.2), Math.sin(a) * s, rand(0.45, 0.9), size * rand(0.6, 1.4));
    }
  }

  // ---- the air streak (look plan L1, 2.2: the FLOW ribbon restyled): drawn only in the air while a grab or tweak is
  // held or a boost burst is on, from the board's trailing edge, AIR_STREAK_TIME and at most AIR_STREAK_LEN long, flat at the board's height, tapering, in the
  // skin's accent with an ink edge drawn in its own shader and a hard-cut tail. On touchdown its last point is where
  // the landing's splat is painted. Fixed arrays, uploaded only while it shows ----
  const RN = FX.AIR_STREAK_NODES;
  const rPos = new Float32Array(RN * 2 * 3), rSide = new Float32Array(RN * 2);
  for (let i = 0; i < RN * 2; i++) rSide[i] = i % 2 ? 1 : -1;
  const rGeo = new THREE.BufferGeometry();
  rGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3).setUsage(THREE.DynamicDrawUsage));
  rGeo.setAttribute('aSide', new THREE.BufferAttribute(rSide, 1));
  const idx = [];
  for (let i = 0; i < RN - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  rGeo.setIndex(idx);
  const ribbon = new THREE.Mesh(rGeo, new THREE.ShaderMaterial({
    name: 'AirStreak', side: THREE.DoubleSide, fog: true, transparent: true, depthWrite: false,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uColor: { value: new THREE.Color(PALETTE.orange) }, uInk: SHARED.uInk },
    vertexShader: /* glsl */ `
      attribute float aSide;
      varying float vSide, vNear;
      #include <fog_pars_vertex>
      void main() {
        vSide = aSide;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vNear = smoothstep(${FX.AIR_STREAK_NEAR[0].toFixed(1)}, ${FX.AIR_STREAK_NEAR[1].toFixed(1)}, -mvPosition.z); // 0 near the camera
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor, uInk;
      varying float vSide, vNear;
      #include <fog_pars_fragment>
      void main() {
        // the ink edge: at least 1.5 px, at most a fifth of the half width each side
        float ink = step(1.0 - max(0.2, 1.5 * fwidth(vSide)), abs(vSide));
        if (vNear < 0.02) discard;
        gl_FragColor = vec4(mix(uColor, uInk, ink), vNear);
        #include <fog_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  ribbon.frustumCulled = false;
  ribbon.name = 'fx:ribbon';
  ribbon.renderOrder = 3;
  ribbon.visible = false;
  scene.add(ribbon);
  // the trail: a ring of RN board positions (x, y, z, heading of travel, time)
  const trail = new Float32Array(RN * 5);
  let trailHead = 0, trailN = 0;

  // ---- speed streaks: a 2D overlay ----
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2;';
  canvas.className = 'jj-streaks';
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  // fun pass 1a: the streaks grow with speed (FEEL.STREAK_*): more of them, longer, wider and brighter
  const streaks = Array.from({ length: FEEL.STREAK_COUNT[1] }, () => ({ a: Math.random() * Math.PI * 2, t: Math.random(), len: rand(0.6, 1.4), speed: rand(0.8, 1.2) }));
  let streakK = 0, streaksDrawn = true, kickK = 0, kickT = 0;
  const bufSize = new THREE.Vector2();

  // ---- the PERFECT POP flash (active-reload plan 1.8, owner decision 2; was fun pass 1c's gold ring): a gold streak
  // straight across the lip, opening sideways and fading over LIP_FLASH s. No circle: the timing bar is the one cue ----
  const LIP_FLASH = 0.3, LIP_W = 3.6, LIP_D = 0.3;
  const ringMat = new THREE.MeshBasicMaterial({ color: '#FFC21A', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false });
  const ringMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), ringMat);
  ringMesh.name = 'fx:lipflash'; ringMesh.renderOrder = 4; ringMesh.visible = false; ringMesh.frustumCulled = false;
  scene.add(ringMesh);
  let ringT = 9;
  const gold = [new THREE.Color('#FFC21A'), new THREE.Color('#FFF1B0'), new THREE.Color('#FF7A1A')];

  // ---- zone themes Z2: the flurry, light snow falling around the rider (one Points draw call, hidden at rate 0) ----
  const FN = Math.round(FX.FLURRY_MAX * quality), FB = FX.FLURRY_BOX;
  const F = makePoints(FN);
  F.pts.name = 'fx:flurry';
  F.pts.visible = false;
  scene.add(F.pts);
  const flakes = Array.from({ length: FN }, () => ({ x: rand(-FB, FB), y: rand(-4, 14), z: rand(-FB, FB), s: rand(0.08, 0.16), ph: rand(0, 6.28) }));
  for (let i = 0; i < FN; i++) { F.col[i * 4] = F.col[i * 4 + 1] = F.col[i * 4 + 2] = 1; }
  let flurryRate = 0; // flakes are in world space; the wrap keeps them in the box around the rider

  // ---- bonk wobble ----
  const wob = WOBBLE_IDS.map((id) => {
    const b = BONK_TARGETS.find((t) => t.id === id), hung = SCENERY_BOXES.find((q) => q.id === id && q.on);
    // a hung block (the Plumb) swings about its hook, 3.5 m above its top
    const pivot = hung ? new THREE.Vector3(hung.c[0], groundAt(hung.c[0], hung.c[1]) + hung.on + hung.H + 3.5, -hung.c[1])
      : b ? new THREE.Vector3(b.x, b.y0, -b.z) : id === 'H1' && HOOP_ZONE ? new THREE.Vector3(HOOP_ZONE.x, HOOP_ZONE.y + HOOP_ZONE.innerR + 0.45 + 2.9, -HOOP_ZONE.z)
        : objectPivot(id) || new THREE.Vector3(); // a world object's ring, tap or gate (props/objects.js)
    return { id, pivot, t: 99, dir: 1, amp: 1 };
  });
  wob.forEach((w, i) => SHARED.uWobble.value[i].set(w.pivot.x, w.pivot.y, w.pivot.z, 0));

  let time = 0, carveAcc = 0, grindAcc = 0, roostAcc = 0, pressAcc = 0, coilAcc = 0;
  // world objects (stage W2): knock scatter, scrap pickup, the aim halo and the hit bursts (props/objects.js)
  const objFx = createObjectFx(scene, createJunkMaterial({ name: 'Objects' }), { emit, spray, quality, gold });
  const diamondFx = createDiamondFx(scene, { emit, quality }); // the diamond run's frames (render/diamonds.js)
  const targetFx = createTargetFx(scene, { emit }); // the target layer: gap guides and marks, hidden figures (render/targets.js)
  const fx = {
    objFx, targetFx,
    parts, ribbon, canvas, wob,
    peakSpray: P2,
    count: () => parts.length + (P2 ? P2.count() : 0),
    event(e, r) {
      const x = r.x, y = r.y, z = -r.z;
      objFx.event(e, r);
      diamondFx.event(e);
      targetFx.event(e);
      if (e.type === 'land' && !e.rail && P2) {
        // (the AAA pool's splash, from the real impact: spray.js sees the landing itself)
      } else if (e.type === 'land' && !e.rail && FEEL.PLUME) {
        // feel plan 4: a landing plume, more with the drop; half thrown on along the travel, then low wide puffs
        const k = Math.min(1, Math.max(0, (e.drop || 0) / FEEL.PLUME_DROP_FULL));
        // air plan LF1: a STOMP throws LANDFX.PLUME_STOMP x the puffs, and a low wide ring further out
        const stomped = e.stomp === 'STOMPED';
        const n = Math.round((FEEL.PLUME_COUNT[0] + (FEEL.PLUME_COUNT[1] - FEEL.PLUME_COUNT[0]) * k) * quality * (stomped ? LANDFX.PLUME_STOMP : 1));
        const tx = Math.sin(r.heading), tz = -Math.cos(r.heading), sp = Math.min(25, r.speedNow || r.speed || 0);
        for (let i = 0; i < n; i++) {
          const along = i % 2 === 0, a = Math.random() * Math.PI * 2, s = rand(1.5, 4);
          const vx = along ? tx * sp * rand(0.25, 0.5) + rand(-1.5, 1.5) : Math.cos(a) * s, vz = along ? tz * sp * rand(0.25, 0.5) + rand(-1.5, 1.5) : Math.sin(a) * s;
          emit(0, x + rand(-0.2, 0.2), y + rand(0, 0.15), z + rand(-0.2, 0.2), vx, rand(1.2, 2.8), vz, rand(FEEL.PLUME_LIFE[0], FEEL.PLUME_LIFE[1]), 0.26 * rand(0.7, 1.4));
        }
        for (let i = 0; i < Math.round(FEEL.PLUME_LOW * quality); i++) {
          const a = (i / FEEL.PLUME_LOW) * Math.PI * 2;
          emit(0, x + Math.cos(a) * 0.3, y + 0.05, z + Math.sin(a) * 0.3, Math.cos(a) * rand(2, 3.5) + tx * sp * 0.2, rand(0.3, 0.8), Math.sin(a) * rand(2, 3.5) + tz * sp * 0.2, rand(0.6, 0.9), FEEL.PLUME_LOW_SIZE * rand(0.8, 1.2));
        }
        if (stomped) for (let i = 0; i < Math.round(LANDFX.STOMP_RING * quality); i++) {
          const a = (i / LANDFX.STOMP_RING) * Math.PI * 2, R = LANDFX.STOMP_RING_R * 0.5;
          emit(0, x + Math.cos(a) * R, y + 0.05, z + Math.sin(a) * R, Math.cos(a) * rand(3.5, 5) + tx * sp * 0.15, rand(0.2, 0.5), Math.sin(a) * rand(3.5, 5) + tz * sp * 0.15, rand(0.7, 1.0), FEEL.PLUME_LOW_SIZE * rand(1.1, 1.5));
        }
      } else if (e.type === 'land' && !e.rail) {
        const n = Math.round(FX.LAND_BURST * Math.min(1.3, 0.5 + (e.drop || 1) / 4) * quality);
        for (let i = 0; i < n; i++) spray(1, x, y, z, Math.cos(i), Math.sin(i), rand(2, 4.5), 2.2, Math.PI, 0.26);
      } else if (e.type === 'slash') {
        // a wall thrown out to the outside of the turn: world travel (sin h, -cos h), world right (cos h, sin h)
        const h = r.heading, side = (r.lean || 0) >= 0 ? -1 : 1;
        if (P2) P2.burst('slash', x, y, z, quality, Math.cos(h) * side + Math.sin(h) * 0.4, Math.sin(h) * side - Math.cos(h) * 0.4);
        else spray(Math.round(FX.SLASH_WALL * quality), x, y, z, Math.cos(h) * side + Math.sin(h) * 0.4, Math.sin(h) * side - Math.cos(h) * 0.4, 5.5, 3.6, 0.5, 0.3);
      } else if (e.type === 'bonk' || e.type === 'hoop' || e.type === 'gate' || e.type === 'flex' || e.type === 'wobble') {
        // (collisions C5: a gate pole ridden through folds and springs back; a tap target ridden through wobbles)
        const id = e.type === 'hoop' ? (e.id || 'H1') : e.id;
        const w = wob.find((o) => o.id === id);
        if (w) { w.t = 0; w.dir = r.vx >= 0 ? -1 : 1; w.amp = e.type === 'hoop' ? (e.through ? 0.5 : 0.8) : e.type === 'gate' || e.type === 'flex' ? 1.4 : 1; }
      } else if ((e.type === 'graze' && (e.how === 'tap' || e.how === 'wire' || e.how === 'roof')) || e.type === 'smack') {
        // a hung block swings when tapped or hit (physics audit C4)
        const w = wob.find((o) => o.id === e.id);
        if (w) { w.t = 0; w.dir = r.vx >= 0 ? -1 : 1; w.amp = e.type === 'smack' ? 0.6 : 0.35; }
        // physics audit C.4: a puff at the contact (sparks of snow off the board, more for a smack)
        // (stage C8: a solid's id is its object's plus '#k'; a tree hit drops the snow off its branches)
        if (!w) hitWobble(e.id, e.knockback ? 1 : 0.7, r);
        if (e.thick === 'trunk') dump(e.x ?? r.x, e.y ?? r.y, e.z ?? r.z);
        // (collisions stage C7: a smack's by its severity, HITFX.SPRAY)
        const sv = e.type === 'smack' ? HITFX.SPRAY[e.knockback ? 'knockback' : 'smack'] : 14;
        const n = Math.round(sv * quality), cx = e.x ?? r.x, cy = (e.y ?? r.y) + 1, cz = -(e.z ?? r.z);
        spray(n, cx, cy, cz, e.nx || 0, -(e.nz || 0), e.type === 'smack' ? 4 : 2.5, 2.5, Math.PI, 0.22);
      } else if ((e.type === 'wall' && e.sev && !e.smack && e.x !== undefined) || e.type === 'air-hit') {
        // collisions stage C7: a CLIP or BUMP on an object: a little snow off the board at the contact, away from it
        const n = Math.round((HITFX.SPRAY[e.sev] || 0) * quality);
        if (n > 0) spray(n, e.x, (e.y ?? r.y) + 0.6, -e.z, e.nx || 0, -(e.nz || 0), e.sev === 'bump' ? 3 : 2, 1.8, Math.PI, 0.2);
        // stage C8: the object shakes (a wobble id), and a tree's branches drop their snow on a BUMP
        hitWobble(e.solid ?? e.id, e.sev === 'bump' ? 0.5 : 0.25, r);
        if (e.sev === 'bump' && e.thick === 'trunk') dump(e.x, e.y ?? r.y, e.z);
      } else if (e.type === 'brush') {
        // stage C8: a pass through a canopy shakes snow off the branches
        dump(e.x ?? r.x, e.y ?? r.y, e.z ?? r.z);
      } else if (e.type === 'pump') {
        // fun pass 1b: a puff off the edge on each pump stroke, to the outside of the turn
        const h = r.heading, side = e.side > 0 ? -1 : 1;
        spray(Math.round(12 * quality), x, y, z, Math.cos(h) * side, Math.sin(h) * side, 3.5, 2.2, 0.6, 0.24);
      } else if (e.type === 'pop' && e.perfect) {
        fx.ring(x, y, z, r.heading);
        if (!e.rail) spray(Math.round(18 * quality), x, y, z, Math.sin(r.heading), -Math.cos(r.heading), 2.5, 2.5, Math.PI, 0.22);
      } else if ((e.type === 'trick-start' && e.kind === 'shifty') || e.type === 'trick-flourish') {
        // controls fix: a shifty (or a flourish) kicks a puff of snow off the board, so a tap in the air always shows
        spray(Math.round(14 * quality), x, y + 0.2, z, Math.cos(r.heading), Math.sin(r.heading), 2.2, 1.0, Math.PI, 0.2);
      } else if (e.type === 'pop-armed') {
        // animation plan A1: the pop is in: a burst off both edges at once
        const h = r.heading, rx = Math.cos(h), rz = Math.sin(h);
        for (const sd of [-1, 1]) spray(Math.round(FX.COIL_BURST * 0.5 * quality), x, y + 0.03, z, sd * rx, sd * rz, 2.4, 1.2, 0.8, 0.18);
      } else if (e.type === 'pop' && !e.rail) {
        spray(Math.round(10 * quality), x, y, z, Math.sin(r.heading), -Math.cos(r.heading), 1.5, 1.2, Math.PI, 0.18);
      }
    },
    /** The PERFECT POP flash at a world point, across a rider heading `heading` (park radians), and a burst of gold. */
    ring(x, y, z, heading = 0) {
      ringT = 0;
      ringMesh.position.set(x, y + 0.06, z);
      ringMesh.rotation.set(0, -heading, 0);
      for (let i = 0; i < 24 * quality; i++) {
        const a = (i / 24) * Math.PI * 2;
        emit(1, x + Math.cos(a) * 0.4, y + 0.6, z + Math.sin(a) * 0.4, Math.cos(a) * rand(3, 6), rand(1, 3.5), Math.sin(a) * rand(3, 6), rand(0.3, 0.55), rand(0.08, 0.14), gold[i % 3]);
      }
    },
    /** Paint mist for a tag spot (step 11): a cloud of coloured puffs at a world point. */
    mist(x, y, z, colours, n = 40) {
      for (let i = 0; i < n; i++) {
        const c = new THREE.Color(colours[i % colours.length]);
        emit(3, x + rand(-1, 1), y + rand(-0.6, 0.6), z + rand(-0.3, 0.3), rand(-0.5, 0.5), rand(0.1, 0.6), rand(-0.5, 0.5), rand(0.6, 1.1), rand(0.35, 0.6), c);
      }
    },
    /** v2-circles2 V3: a STOMP's snow spark: 8 fast small short-lived flecks thrown outward from the LAND ring's radius
     * R (m) around sim (x, y, z), in `colour` (the skin's secondary) half mixed with white. Halved on the low tier. */
    sparks(x, y, z, R, colour) {
      const c = new THREE.Color(colour).lerp(white, 0.5), n = Math.round(8 * quality);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + rand(-0.2, 0.2), s = rand(5, 7.5);
        emit(0, x + Math.cos(a) * R, y + 0.08, -z + Math.sin(a) * R, Math.cos(a) * s, rand(1.0, 2.2), Math.sin(a) * s, rand(0.25, 0.4), 0.14 * rand(0.8, 1.2), c);
      }
    },
    /** v2-circles2 V3: the speed lines get a floor of k (0..1) of their full strength for t s (a STOMP's kick). */
    kick(k = 0.6, t = 0.2) { kickK = Math.max(0, Math.min(1, k)); kickT = t; },
    /** Zone themes Z2: the falling snow's rate, 0 (none) to 1 (FX.FLURRY_MAX flakes); set by the zone look. */
    flurry(rate) { flurryRate = Math.max(0, Math.min(1, rate)); },
    update(dt, r, { streak = false, streakColor = null, camera = null, renderer = null, realDt = dt } = {}) {
      time += dt;
      SHARED.uTime.value = time;
      const x = r.x, y = r.y, z = -r.z, sp = r.speedNow || 0;
      if (P2) P2.update(dt, r, r.deep, camera); // the AAA pool's surface planner replaces the carve fan and the roost
      // carving fan (fun pass 1a: on every carve, from a light steer, thrown harder with speed)
      if (r.mode === 'RIDE' && dt > 0 && !P2) {
        const st = Math.abs(r.steer ?? (r.lean || 0) / 0.56);
        const k = st < FEEL.CARVE_SPRAY_STEER ? 0 : Math.min(1, 0.25 + 0.75 * st) * Math.min(1.3, sp / 20);
        carveAcc += FEEL.CARVE_SPRAY_RATE * quality * k * dt;
        while (carveAcc >= 1) {
          carveAcc -= 1;
          // thrown from the tail, outward of the turn (lean > 0 turns right, so the outside is the left)
          const h = r.heading, s = Math.sign(r.lean || 1);
          const tx = Math.sin(h), tz = -Math.cos(h), rx = Math.cos(h), rz = Math.sin(h);
          spray(1, x - tx * 0.5, y, z - tz * 0.5, -s * rx * 0.8 - tx * 0.3, -s * rz * 0.8 - tz * 0.3, 2.5 + sp * 0.14 * (0.5 + st), 1.4 + 1.2 * st, 0.5, 0.18 + 0.1 * st);
        }
      }
      // air plan A1: a steady spray off the pressed end (tail behind, nose ahead), so a press is seen
      if (r.mode === 'RIDE' && dt > 0 && r.press) {
        pressAcc += FX.PRESS_SPRAY * quality * Math.min(1.3, Math.max(0.4, sp / 20)) * dt;
        const h = r.heading, tx = Math.sin(h), tz = -Math.cos(h), e = r.press === 'nose' ? 0.7 : -0.7;
        while (pressAcc >= 1) {
          pressAcc -= 1;
          spray(1, x + tx * e, y + 0.03, z + tz * e, -tx * 0.9 + rand(-0.4, 0.4), -tz * 0.9 + rand(-0.4, 0.4), 1.6 + sp * 0.06, 1.1, 0.7, 0.17);
        }
      }
      // animation plan A1: the coil's twin spray, low and short, off both edges
      if (r.mode === 'RIDE' && dt > 0 && (r.coilPull || 0) > FX.COIL_SPRAY_FROM) {
        coilAcc += (FX.COIL_SPRAY[0] + (FX.COIL_SPRAY[1] - FX.COIL_SPRAY[0]) * Math.min(1, r.coilCharge || 0)) * quality * dt;
        const h = r.heading, rx = Math.cos(h), rz = Math.sin(h);
        while (coilAcc >= 1) {
          coilAcc -= 1;
          const sd = Math.random() < 0.5 ? -1 : 1;
          spray(1, x + sd * rx * 0.15, y + 0.03, z + sd * rz * 0.15, sd * rx + rand(-0.3, 0.3), sd * rz + rand(-0.3, 0.3), 1.8 + sp * 0.04, 0.9, 0.6, 0.16);
        }
      }
      // feel plan 4: an idle roost, a soft plume off the tail whenever the rider runs straight (the carve fan above
      // takes over once the finger steers); thicker in powder
      if (r.mode === 'RIDE' && dt > 0 && FEEL.ROOST_RATE > 0 && sp > FEEL.ROOST_FROM && !P2) {
        const st = Math.abs(r.steer ?? (r.lean || 0) / 0.56);
        const idle = st < FEEL.CARVE_SPRAY_STEER ? 1 : 0.3;
        const sk = surfaceAt(r.x, r.z), pow = sk === 'powder' || sk === 'deep' || powderLook(r.x, r.z) ? FEEL.ROOST_POWDER : 1; // (Three Lines' deep snow sprays as powder)
        roostAcc += FEEL.ROOST_RATE * pow * idle * Math.min(1.4, sp / 20) * quality * dt;
        const h = r.heading, tx = Math.sin(h), tz = -Math.cos(h);
        while (roostAcc >= 1) {
          roostAcc -= 1;
          const b = FEEL.ROOST_BACK;
          emit(0, x - tx * 0.6 + rand(-0.2, 0.2), y + 0.05, z - tz * 0.6 + rand(-0.2, 0.2), -tx * b * rand(0.6, 1.2) + rand(-0.6, 0.6) + tx * sp * 0.6, b * rand(0.6, 1.3), -tz * b * rand(0.6, 1.2) + rand(-0.6, 0.6) + tz * sp * 0.6,
            rand(FEEL.ROOST_LIFE[0], FEEL.ROOST_LIFE[1]), rand(FEEL.ROOST_SIZE[0], FEEL.ROOST_SIZE[1]) * (pow > 1 ? 1.2 : 1));
        }
      }
      // grinding: sparks on steel, dust on concrete
      if (r.mode === 'GRIND' && r.grind && r.grind.kind === 'rail' && dt > 0) {
        const steel = r.grind.q.material !== 'concrete';
        grindAcc += (steel ? 70 : 40) * quality * dt;
        while (grindAcc >= 1) {
          grindAcc -= 1;
          // along the board (world travel direction), thrown back off the rail
          const h = r.heading, tx = Math.sin(h), tz = -Math.cos(h), o = rand(-0.4, 0.4);
          if (steel) emit(1, x + o * tx, y - 0.02, z + o * tz, -tx * rand(1, 3) + rand(-1.5, 1.5), rand(0.5, 2.5), -tz * rand(1, 3) + rand(-1.5, 1.5), rand(0.2, 0.45), rand(0.05, 0.09), Math.random() < 0.4 ? sparkHot : spark);
          else emit(2, x + o * tx, y, z + o * tz, rand(-0.8, 0.8), rand(0.2, 0.9), rand(-0.8, 0.8), rand(0.4, 0.8), rand(0.14, 0.24), dust);
        }
      }
      // integrate
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.age += dt;
        if (p.age >= p.life) {
          // swap-remove (the ones after i are done this frame): no splice, the record goes back to the pool
          free[p.pool]++; parts[i] = parts[parts.length - 1]; parts.pop(); spare.push(p); continue;
        }
        const g = p.kind === 1 ? 9.8 : p.kind === 3 ? 0.3 : 5.5, drag = p.kind === 1 ? 0.2 : p.kind === 3 ? 2.5 : 1.6;
        p.vy -= g * dt;
        const f = Math.exp(-drag * dt);
        p.vx *= f; p.vy *= f; p.vz *= f;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      }
      for (let i = 0; i < max; i++) {
        const p = parts[i];
        if (!p) { P.size[i] = 0; P.col[i * 4 + 3] = 0; continue; }
        P.pos[i * 3] = p.x; P.pos[i * 3 + 1] = p.y; P.pos[i * 3 + 2] = p.z;
        const t = p.age / p.life;
        const grow = p.kind === 0 || p.kind === 2 ? 0.6 + 0.9 * t : p.kind === 3 ? 0.7 + 0.8 * t : 1 - 0.5 * t;
        P.size[i] = p.size * grow;
        P.col[i * 4] = p.colour.r; P.col[i * 4 + 1] = p.colour.g; P.col[i * 4 + 2] = p.colour.b;
        // sparks glow (negative alpha = unlit)
        const a = (1 - t * t) * (p.kind === 3 ? 0.75 : 0.95);
        P.col[i * 4 + 3] = p.kind === 1 ? -a : a;
      }
      P.geo.attributes.position.needsUpdate = true;
      P.geo.attributes.aCol.needsUpdate = true;
      P.geo.attributes.aSize.needsUpdate = true;
      if (renderer) {
        const v = renderer.getDrawingBufferSize(bufSize);
        P.pts.material.uniforms.uScale.value = v.y / (2 * Math.tan(((camera ? camera.fov : 60) * Math.PI) / 360));
        F.pts.material.uniforms.uScale.value = P.pts.material.uniforms.uScale.value;
      }

      // flurry: world-fixed flakes falling at about 1 m/s with a slow sway, wrapped into the box around the rider
      F.pts.visible = particles && flurryRate > 0.01;
      if (F.pts.visible) {
        const n = Math.round(FN * flurryRate);
        for (let i = 0; i < FN; i++) {
          const f = flakes[i];
          f.ph += dt * 0.9;
          f.y -= dt * (0.7 + f.s * 3); f.x += dt * (0.6 + Math.sin(f.ph) * 0.5); f.z += dt * Math.cos(f.ph * 0.7) * 0.4;
          // wrap relative to the rider (the box follows the rider; flakes stay where they are in the world)
          f.x = x + wrap(f.x - x, FB); f.z = z + wrap(f.z - z, FB);
          f.y = y + 5 + wrap(f.y - y - 5, 9);
          F.pos[i * 3] = f.x; F.pos[i * 3 + 1] = f.y; F.pos[i * 3 + 2] = f.z;
          F.size[i] = i < n ? f.s : 0;
          F.col[i * 4 + 3] = i < n ? 0.85 : 0;
        }
        F.geo.attributes.position.needsUpdate = true;
        F.geo.attributes.aCol.needsUpdate = true;
        F.geo.attributes.aSize.needsUpdate = true;
      }

      // the air streak: board positions over the last AIR_STREAK_TIME while it is on, from the trailing edge
      if (streak && dt > 0 && r.mode === 'AIR') {
        const sp2 = Math.hypot(r.vx || 0, r.vz || 0) || 1, fx0 = (r.vx || 0) / sp2, fz0 = -(r.vz || 0) / sp2;
        const o = ((trailHead + trailN) % RN) * 5;
        trail[o] = x - fx0 * 0.45; trail[o + 1] = y + 0.05; trail[o + 2] = z - fz0 * 0.45; trail[o + 3] = Math.atan2(r.vx || 0, r.vz || 0); trail[o + 4] = time;
        if (trailN < RN) trailN++; else trailHead = (trailHead + 1) % RN;
      } else if (r.mode !== 'AIR') trailN = 0;
      while (trailN && time - trail[trailHead * 5 + 4] > FX.AIR_STREAK_TIME) { trailHead = (trailHead + 1) % RN; trailN--; }
      const show = trailN > 1;
      if (show) {
        if (streakColor) ribbon.material.uniforms.uColor.value.copy(streakColor);
        // newest node first, walking back: flat at the board's height (a descent never stands it up toward the camera),
        // at most AIR_STREAK_LEN long, its width tapering to nothing at the tail
        const newest = ((trailHead + trailN - 1) % RN) * 5, yb = trail[newest + 1];
        let acc = 0, px0 = trail[newest], pz0 = trail[newest + 2], last = 0;
        for (let i = 0; i < RN; i++) {
          const k = Math.min(i, trailN - 1), q = ((trailHead + trailN - 1 - k) % RN) * 5, o = (RN - 1 - i) * 6;
          if (i > 0 && i < trailN && acc < FX.AIR_STREAK_LEN) { acc += Math.hypot(trail[q] - px0, trail[q + 2] - pz0); px0 = trail[q]; pz0 = trail[q + 2]; last = i; }
          const j = Math.min(i, last), qq = ((trailHead + trailN - 1 - j) % RN) * 5;
          const w = FX.AIR_STREAK_W * Math.max(0, 1 - Math.min(acc, FX.AIR_STREAK_LEN) / FX.AIR_STREAK_LEN) * (i > last ? 0 : 1);
          const h = trail[qq + 3], sx = Math.cos(h) * w, sz = Math.sin(h) * w; // world right of travel
          rPos[o] = trail[qq] - sx; rPos[o + 1] = yb; rPos[o + 2] = trail[qq + 2] - sz;
          rPos[o + 3] = trail[qq] + sx; rPos[o + 4] = yb; rPos[o + 5] = trail[qq + 2] + sz;
        }
        rGeo.attributes.position.needsUpdate = true;
      }
      ribbon.visible = show;

      // streaks (fun pass 1a): count, length, width and alpha all grow from STREAK_FROM to STREAK_FULL
      const want = Math.max(0, Math.min(1, (sp - FEEL.STREAK_FROM) / (FEEL.STREAK_FULL - FEEL.STREAK_FROM)));
      streakK += (want - streakK) * Math.min(1, dt * 4);
      if (kickT > 0) { kickT -= dt; streakK = Math.max(streakK, kickK); } // (a STOMP's kick: a floor, then eases back)
      const W = innerWidth, H = innerHeight;
      // (perf plan stage 2) the canvas is cleared only when streaks were or are drawn, and hidden without them, so the
      // browser does not re-composite an empty full-screen layer every frame
      const drawNow = streakK > 0.02;
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      if (drawNow || streaksDrawn) ctx.clearRect(0, 0, W, H);
      if (drawNow !== streaksDrawn) canvas.style.visibility = drawNow ? 'visible' : 'hidden';
      streaksDrawn = drawNow;
      if (drawNow) {
        const L = (a) => a[0] + (a[1] - a[0]) * streakK;
        const n = Math.round(L(FEEL.STREAK_COUNT)), len = L(FEEL.STREAK_LEN), wid = L(FEEL.STREAK_WIDTH), al = L(FEEL.STREAK_ALPHA), rate = L(FEEL.STREAK_RATE);
        const cx = W / 2, cy = H * 0.45, R = Math.hypot(W, H) / 2;
        ctx.lineCap = 'round';
        for (let i = 0; i < n; i++) {
          const s = streaks[i];
          s.t += dt * rate * s.speed;
          if (s.t > 1) { s.t -= 1; s.a = Math.random() * Math.PI * 2; s.len = rand(0.6, 1.4); }
          const r0 = R * (0.55 + 0.45 * s.t), r1 = r0 + R * len * s.len;
          const ca = Math.cos(s.a), sa = Math.sin(s.a);
          ctx.strokeStyle = `rgba(255,255,255,${(al * Math.sin(Math.PI * s.t)).toFixed(3)})`;
          ctx.lineWidth = wid * (0.6 + 0.4 * s.len);
          ctx.beginPath(); ctx.moveTo(cx + ca * r0, cy + sa * r0); ctx.lineTo(cx + ca * r1, cy + sa * r1); ctx.stroke();
        }
      }

      // the PERFECT POP flash: opens sideways across the lip over LIP_FLASH s, fading (real time, through the hit pause)
      ringT += realDt;
      const rk = ringT / LIP_FLASH;
      ringMesh.visible = rk < 1;
      if (rk < 1) {
        const e1 = 1 - Math.pow(1 - rk, 3);
        ringMesh.scale.set(LIP_W * (0.4 + 0.6 * e1), 1, LIP_D);
        ringMat.opacity = 0.95 * (1 - rk);
      }

      objFx.update(dt, r, camera);
      if (P2) P2.flush(); // the frame's spawns (events, the planner, objFx) uploaded as at most two ranges
      diamondFx.update(dt);
      targetFx.update(dt, r);
      // wobble: a damped swing after a hit
      wob.forEach((w, i) => {
        w.t += dt;
        const a = w.t < 3 ? FX.WOBBLE_ANGLE * w.amp * w.dir * Math.exp(-FX.WOBBLE_DECAY * w.t) * Math.sin(FX.WOBBLE_FREQ * w.t) : 0;
        SHARED.uWobble.value[i].w = a;
      });
    },
  };
  return fx;
}
