// The rider on screen: the runtime-built skinned figure and board (riderModel.js) on a three.js skeleton driven
// by the animator's Pose (riderAnim.js). Three draw calls: the toon body, its ink hull and its live shadow.
//
//   holder (park position, heading) -> lean (roll into the carve, about the travel axis at the feet) -> pivot (at
//   the hips: trick rotation, switch) -> body (back down) -> the skeleton's top bones (root, board) and the meshes
//
// Shading: the props' toon steps (100% / 72% / violet 55%), the park's cast shadows, and a warm rim light on the
// sun side. Cloth (the hoodie hem, hood, drawstrings and pant legs) flutters with speed in the vertex shader,
// up to 2.5 cm. The shadow is the same skinned mesh flattened along the sun onto the snow's tangent plane under
// the rider.
import * as THREE from 'three';
import { buildRiderGeometry, RIDER_BONES, BIND } from './riderModel.js';
import { TOY_PARENT, TOY_REST } from '../vendor/apex/rig.js';
import { VEHICLE_RIGS } from '../vendor/apex/vehicleRigs.js';
import { GLSL_COMMON, GLSL_SHADOW, withShared } from './shaderLib.js';
import { LIGHT, PALETTE } from '../config.js';
import { groundAt, normalAt } from '../park/terrain.js';
import { PIVOT_Y, PITCH_PIVOT } from './riderFrame.js';
import { LOOK } from './look.js';

// PEAK PARK AAA deep snow (PLAN.md 2.8, tables/deep.js contact): the rider meets the snow plane softly. Built only under LOOK.aaa.deep, so every other
// map's rider programs are unchanged. One set of uniforms shared by the body, the ink hull and the shadow: the undisturbed snow plane under the
// rider (uSnowP, uSnowN), how much of the contact applies (uContact 0..1, by the sink) and the snow's lit and shaded colours.
const CONTACT = LOOK?.aaa?.deep?.contact || null;
const contactUniforms = () => (CONTACT ? {
  uSnowP: { value: new THREE.Vector3() }, uSnowN: { value: new THREE.Vector3(0, 1, 0) }, uContact: { value: 0 },
  uSnowLit: { value: new THREE.Color(PALETTE.snowSun) }, uSnowShade: { value: new THREE.Color(PALETTE.snowShadow) },
} : {});
const CONTACT_DEFINES = CONTACT ? { JJ_CONTACT: 1, JJ_CONTACT_BAND: CONTACT.band.toFixed(3) } : {};
// h: the fragment's height over the snow plane (m); below it the part is under the snow: cut. Over the band it fades from the snow's colour
const GLSL_CONTACT = CONTACT ? /* glsl */ `
  uniform vec3 uSnowP, uSnowN, uSnowLit, uSnowShade;
  uniform float uContact;
  float jjContactH(vec3 w) { return dot(w - uSnowP, uSnowN); }
` : '';
import { attachRigged } from './riggedRider.js';

export const RIDER_LOOK = {
  RIM: '#FFC98A', // warm rim on the sun side
  RIM_STRENGTH: 0, // look plan L3: the highlight band replaces the warm rim (was 0.42); the timing bar's rim is the ink's
  RIM_AIR: 0.38, // flashier airs (PLAN.md 3.1): the warm rim comes back while the held air camera frames the rider against the sky (p.rim 0..1)
  // look plan L3: two tones per colour, hard edged: lit, and the colour times a violet multiply (cooler, not greyer)
  SHADE: [0.55, 0.50, 0.72],
  HIGHLIGHT_NDL: 0.86, HIGHLIGHT_MIX: 0.3, // one highlight band facing the sun: 30% toward white, hard edge
  FLUTTER_MAX: 0.025, // m
  FLUTTER_FROM: 6, FLUTTER_FULL: 22, // m/s
};


const SKIN_VERT_HEAD = /* glsl */ `
  #include <common>
  #include <skinning_pars_vertex>
  attribute float flutter;
  uniform float uTime, uFlutter;
`;
// skin position and normal (objectNormal is set by the caller), then flutter the cloth along the normal
const SKIN_VERT_BODY = /* glsl */ `
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  vec3 transformed = vec3(position);
  #include <skinning_vertex>
  float wave = sin(uTime * 17.0 + dot(position, vec3(23.0, 31.0, 17.0))) * 0.6 + sin(uTime * 29.0 + position.y * 41.0) * 0.4;
  transformed += normalize(objectNormal) * flutter * uFlutter * (0.55 + 0.45 * wave);
`;

function toonMaterial(cu = {}) {
  return new THREE.ShaderMaterial({
    name: 'Rider',
    fog: true,
    defines: { HIGHLIGHT_NDL: RIDER_LOOK.HIGHLIGHT_NDL.toFixed(3), HIGHLIGHT_MIX: RIDER_LOOK.HIGHLIGHT_MIX.toFixed(3), ...CONTACT_DEFINES },
    vertexColors: true,
    uniforms: withShared({ uTime: { value: 0 }, uFlutter: { value: 0 }, uRim: { value: new THREE.Color(RIDER_LOOK.RIM) }, uRimK: { value: RIDER_LOOK.RIM_STRENGTH }, uShade: { value: new THREE.Vector3(...RIDER_LOOK.SHADE) }, ...cu }),
    vertexShader: /* glsl */ `
      ${SKIN_VERT_HEAD}
      attribute float glow;
      varying vec3 vWorld, vNormal, vColor;
      varying float vGlow;
      #include <fog_pars_vertex>
      void main() {
        vec3 objectNormal = normal;
        vGlow = glow;
        ${SKIN_VERT_BODY}
        vec4 wp = modelMatrix * vec4(transformed, 1.0);
        vWorld = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * objectNormal);
        vColor = color;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir, uRim;
      uniform float uRimK;
      uniform vec3 uShade;
      varying vec3 vWorld, vNormal, vColor;
      varying float vGlow;
      #include <fog_pars_fragment>
      ${GLSL_COMMON}
      ${GLSL_SHADOW}
      ${GLSL_CONTACT}
      void main() {
        #ifdef JJ_CONTACT
        float hC = jjContactH(vWorld);
        if (uContact > 0.0 && hC < 0.0) discard;
        #endif
        vec3 n = normalize(vNormal);
        if (!gl_FrontFacing) n = -n;
        vec3 base = vColor;
        float ndl = dot(n, uSunDir);
        float light = max(ndl, 0.0) * jjShadow(vWorld, n, uSunDir);
        // (look plan L3) two flat tones with a hard edge, and one highlight band where the face meets the sun
        float s2 = smoothstep(0.03, 0.06, light);
        vec3 lit = mix(base * uShade, base, s2);
        lit = mix(lit, vec3(1.0), HIGHLIGHT_MIX * smoothstep(HIGHLIGHT_NDL - 0.015, HIGHLIGHT_NDL + 0.015, light));
        // warm rim on the sun side: grazing to the eye, facing the sun's side of the figure
        vec3 v = normalize(cameraPosition - vWorld);
        float fres = 1.0 - max(dot(n, v), 0.0);
        float side = smoothstep(-0.1, 0.35, dot(normalize(n.xz + 1e-4), normalize(uSunDir.xz)));
        float rim = smoothstep(0.58, 0.66, fres) * side * s2;
        vec3 col = mix(lit + uRim * rim * uRimK, base, vGlow); // mirrored lenses shine in any light
        #ifdef JJ_CONTACT
        // (PEAK PARK deep snow) the snow's own colour, lit or shaded as the rider is here, over the first band above the plane: no hard line
        col = mix(col, mix(uSnowShade, uSnowLit, s2), uContact * (1.0 - smoothstep(0.0, JJ_CONTACT_BAND, hC)));
        #endif
        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

function inkMaterial(widthPx = LIGHT.OUTLINE_RIDER_PX, cu = {}) {
  return new THREE.ShaderMaterial({
    name: 'RiderInk',
    fog: true,
    side: THREE.BackSide,
    // (animation plan A1: uGlow, uGlowK tint and widen the outline: the charge's levels and the armed pop)
    defines: { ...CONTACT_DEFINES },
    uniforms: withShared({ uWidth: { value: widthPx }, uFadeEnd: { value: LIGHT.OUTLINE_FADE_END }, uTime: { value: 0 }, uFlutter: { value: 0 },
      uGlow: { value: new THREE.Color('#ffffff') }, uGlowK: { value: 0 }, ...cu }),
    vertexShader: /* glsl */ `
      ${SKIN_VERT_HEAD}
      attribute vec3 oNormal;
      uniform vec2 uResolution;
      uniform float uPixelRatio, uWidth, uFadeEnd, uGlowK;
      ${GLSL_COMMON}
      #include <fog_pars_vertex>
      #ifdef JJ_CONTACT
      varying vec3 vWorld;
      #endif
      void main() {
        vec3 objectNormal = oNormal;
        ${SKIN_VERT_BODY}
        vec4 wp = modelMatrix * vec4(transformed, 1.0);
        #ifdef JJ_CONTACT
        vWorld = wp.xyz;
        #endif
        vec4 mvPosition = viewMatrix * wp;
        vec4 clip = projectionMatrix * mvPosition;
        vec3 nv = normalize(mat3(viewMatrix) * normalize(mat3(modelMatrix) * objectNormal));
        vec2 dir = (projectionMatrix * vec4(nv, 0.0)).xy;
        float dl = length(dir);
        dir = dl > 1e-5 ? dir / dl : vec2(0.0);
        float dist = -mvPosition.z;
        float fade = 1.0 - smoothstep(uFadeEnd * 0.15, uFadeEnd, dist);
        float wobble = 0.8 + 0.4 * jjNoise3(position * 9.0);
        float px = (uWidth + 1.5 * uGlowK) * uPixelRatio * fade * wobble;
        clip.xy += dir * px * 2.0 / uResolution * clip.w;
        clip.z += 0.0004 * clip.w;
        gl_Position = clip;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uInk, uGlow;
      uniform float uGlowK;
      #include <fog_pars_fragment>
      #ifdef JJ_CONTACT
      varying vec3 vWorld;
      ${GLSL_CONTACT}
      #endif
      void main() {
        vec3 inkC = mix(uInk, uGlow, clamp(uGlowK, 0.0, 1.0));
        #ifdef JJ_CONTACT
        // (PEAK PARK deep snow) the outline is cut under the snow and fades into it over the band: the board's buried edge draws no ink line
        float hC = jjContactH(vWorld);
        if (uContact > 0.0 && hC < 0.0) discard;
        inkC = mix(inkC, uSnowLit, uContact * (1.0 - smoothstep(0.0, JJ_CONTACT_BAND, hC)));
        #endif
        gl_FragColor = vec4(inkC, 1.0);
        #include <fog_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

// PEAK PARK AAA deep snow (tables/deep.js contact.multiplyShadow): the shadow multiplies what is under it (dst x snowShadow / snowSun) instead of
// painting a flat colour, so it darkens textured, graded snow by the same ratio. Every overlapping layer of the flattened figure would multiply again,
// so it writes depth and tests LESS: the first layer at a pixel wins and the ones after it fail. For that the depth must be the same bits for every
// layer, so the fragment writes the depth of the shadow plane under its own pixel (the view ray through gl_FragCoord against the plane: the same
// arithmetic on the same inputs for every triangle), not the rasterised one. Drawn after the opaque scene (renderOrder 1), so the rider's own depth
// keeps the shadow off the board's visible edge.
const MULTIPLY_SHADOW = !!(CONTACT && CONTACT.multiplyShadow);
function shadowMaterial(cu = {}) {
  const mul = MULTIPLY_SHADOW ? {
    depthWrite: true, depthFunc: THREE.LessDepth,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor,
    blendEquationAlpha: THREE.AddEquation, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  } : { depthWrite: false };
  return new THREE.ShaderMaterial({
    name: 'RiderShadow',
    fog: true,
    ...mul,
    defines: { ...CONTACT_DEFINES, ...(MULTIPLY_SHADOW ? { JJ_MULTIPLY: 1 } : {}) },
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
    uniforms: withShared({ uTime: { value: 0 }, uFlutter: { value: 0 }, uPlaneP: { value: new THREE.Vector3() }, uPlaneN: { value: new THREE.Vector3(0, 1, 0) }, uColour: { value: new THREE.Color(PALETTE.snowShadow) }, ...cu,
      ...(MULTIPLY_SHADOW ? { uInvVP: { value: new THREE.Matrix4() }, uVP: { value: new THREE.Matrix4() }, uViewport: { value: new THREE.Vector4(0, 0, 1, 1) } } : {}) }),
    vertexShader: /* glsl */ `
      ${SKIN_VERT_HEAD}
      uniform vec3 uSunDir, uPlaneP, uPlaneN;
      #include <fog_pars_vertex>
      #ifdef JJ_CONTACT
      ${GLSL_CONTACT}
      varying float vH;
      #endif
      void main() {
        vec3 objectNormal = normal;
        ${SKIN_VERT_BODY}
        vec4 wp = modelMatrix * vec4(transformed, 1.0);
        #ifdef JJ_CONTACT
        vH = uContact > 0.0 ? jjContactH(wp.xyz) : 1.0; // under the snow: casts nothing
        #endif
        // slide along the sun onto the plane under the rider
        float t = dot(wp.xyz - uPlaneP, uPlaneN) / max(0.05, dot(uSunDir, uPlaneN));
        wp.xyz -= uSunDir * t;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColour;
      #include <fog_pars_fragment>
      #ifdef JJ_CONTACT
      varying float vH;
      #endif
      #ifdef JJ_MULTIPLY
      uniform vec3 uPlaneP, uPlaneN;
      uniform mat4 uInvVP, uVP;
      uniform vec4 uViewport;
      #endif
      void main() {
        #ifdef JJ_CONTACT
        if (vH < 0.0) discard;
        #endif
        #ifdef JJ_MULTIPLY
        // the plane's depth under this pixel, the same bits for every layer of the figure
        vec2 ndc = (gl_FragCoord.xy - uViewport.xy) / uViewport.zw * 2.0 - 1.0;
        vec4 ra = uInvVP * vec4(ndc, -1.0, 1.0), rb = uInvVP * vec4(ndc, 0.0, 1.0);
        vec3 a = ra.xyz / ra.w, dir = rb.xyz / rb.w - a;
        vec3 hit = a + dir * (dot(uPlaneP - a, uPlaneN) / dot(dir, uPlaneN));
        vec4 hc = uVP * vec4(hit, 1.0);
        gl_FragDepth = clamp(hc.z / hc.w * 0.5 + 0.5, 0.0, 1.0);
        #endif
        #ifdef JJ_MULTIPLY
        // the factor in the frame buffer's own (sRGB) values: white snow becomes exactly uColour; fog fades the factor to 1 (no shadow)
        vec3 k = uColour;
        #ifdef USE_FOG
        #ifdef FOG_EXP2
        float fogF = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
        #else
        float fogF = smoothstep(fogNear, fogFar, vFogDepth);
        #endif
        k = mix(k, vec3(1.0), fogF);
        #endif
        gl_FragColor = vec4(k, 1.0);
        #else
        gl_FragColor = vec4(uColour, 1.0);
        #include <fog_fragment>
        #include <colorspace_fragment>
        #endif
      }`,
  });
}

/** The skeleton in the pose layout's bone order: rider bones from rig.js, then board, nose, tail. */
function buildSkeleton() {
  const bones = RIDER_BONES.map((name) => { const b = new THREE.Bone(); b.name = name; return b; });
  const by = Object.fromEntries(bones.map((b) => [b.name, b]));
  const tops = [];
  for (const b of bones) {
    const rest = TOY_REST[b.name];
    if (rest) {
      b.position.fromArray(rest);
      const parent = TOY_PARENT[b.name];
      if (parent) by[parent].add(b); else tops.push(b);
    } else {
      const v = VEHICLE_RIGS.board.bones.find((x) => x.name === b.name);
      b.position.fromArray(v.rest);
      if (v.parent) by[v.parent].add(b); else tops.push(b);
    }
  }
  // inverse bind matrices: the rider's A-pose (rig.js) and the board at rest
  const inverses = bones.map((b) => {
    if (BIND[b.name]) return new THREE.Matrix4().fromArray(Array.from(BIND[b.name].m)).invert();
    const v = VEHICLE_RIGS.board.bones.find((x) => x.name === b.name);
    const p = v.parent ? VEHICLE_RIGS.board.bones.find((x) => x.name === v.parent).rest : [0, 0, 0];
    return new THREE.Matrix4().makeTranslation(-(v.rest[0] + p[0]), -(v.rest[1] + p[1]), -(v.rest[2] + p[2]));
  });
  return { skeleton: new THREE.Skeleton(bones, inverses), bones, tops };
}

export const SHADOW_DETAIL = 0.5;
const UP = new THREE.Vector3(0, 1, 0);

export function createRiderView(scene, { geometry = null, shadowKind = 'map', skin = null } = {}) {
  const geo = geometry || buildRiderGeometry({ skin }).geometry;
  const { skeleton, bones, tops } = buildSkeleton();
  const holder = new THREE.Group();
  holder.name = 'rider';
  const pivot = new THREE.Group();
  pivot.position.y = PIVOT_Y;
  const body = new THREE.Group();
  body.position.y = -PIVOT_Y;
  // FABLE-RIDE-LEAN-AND-FLOW-PLAN P1: the roll group sits outside the trick pivot (holder > lean > pivot > body), so
  // the roll is in the travel frame and a switch rider (the pivot turned 180 deg) leans into the turn as well
  const lean = new THREE.Group();
  holder.add(lean); lean.add(pivot); pivot.add(body);
  for (const t of tops) body.add(t);
  const cu = contactUniforms(); // (one set per view, shared by its three materials)
  const mats = { toon: toonMaterial(cu), ink: inkMaterial(undefined, cu), shadow: shadowMaterial(cu) };
  // (the multiplied shadow's factor is the shaded snow over the lit snow, in the frame buffer's sRGB values: white snow lands on snowShadow)
  if (MULTIPLY_SHADOW) mats.shadow.uniforms.uColour.value.set(PALETTE.snowShadow).convertLinearToSRGB();
  // the live shadow only shows the silhouette on the snow: a coarser copy of the rider (about 60% of the triangles)
  const shadowGeo = buildRiderGeometry({ ao: false, detail: SHADOW_DETAIL }).geometry;
  const mk = (mat, name, g = geo) => {
    const m = new THREE.SkinnedMesh(g, mat);
    m.name = name;
    m.frustumCulled = false;
    body.add(m);
    m.bind(skeleton, new THREE.Matrix4());
    return m;
  };
  const mesh = mk(mats.toon, 'rider:body');
  const ink = mk(mats.ink, 'rider:ink');
  const shadow = mk(mats.shadow, 'rider:shadow', shadowGeo);
  if (MULTIPLY_SHADOW) {
    // the camera and the viewport of the pass drawing it, for the plane depth (above)
    const su = mats.shadow.uniforms;
    shadow.onBeforeRender = (renderer, _s, cam) => {
      su.uVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      su.uInvVP.value.copy(su.uVP.value).invert();
      renderer.getCurrentViewport(su.uViewport.value); // (device pixels, as gl_FragCoord)
    };
  }
  shadow.renderOrder = MULTIPLY_SHADOW ? 1 : -1;
  scene.add(holder);
  // the low tier (plan, "Budgets"): an ellipse on the snow instead of the projected body
  let blob = null;
  if (shadowKind === 'ellipse') {
    shadow.visible = false;
    blob = new THREE.Mesh(new THREE.CircleGeometry(0.5, 20).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: PALETTE.snowShadow, transparent: true, opacity: 0.55, depthWrite: false, fog: true }));
    blob.name = 'rider:shadow-ellipse';
    blob.renderOrder = -1;
    scene.add(blob);
  }

  const n = new THREE.Vector3();
  let time = 0;
  // active-reload plan 1.3: the outline glows the timing bar's block colour while its marker is in it
  const inkBase = mats.ink.uniforms.uInk.value.clone(), rimTo = new THREE.Color(), rimC = inkBase.clone();
  mats.ink.uniforms.uInk = { value: rimC };
  let rimK = 0;
  let rigged = null, board = null, skinName = skin;
  const boneByName = Object.fromEntries(bones.map((b) => [b.name, b]));
  const view = {
    holder, mesh, ink, shadow, skeleton, materials: mats, tris: geo.index.count / 3,
    /** Rebuild the figure in another skin's colours (the rider select): same skeleton and triangles, new vertex colours. */
    setSkin(name) {
      skinName = name;
      const old = mesh.geometry, g = buildRiderGeometry({ skin: name }).geometry;
      mesh.geometry = g; ink.geometry = g;
      old.dispose();
      if (board) { const ob = board.mesh.geometry, bg = buildRiderGeometry({ skin: name, boardOnly: true }).geometry; board.mesh.geometry = bg; board.ink.geometry = bg; ob.dispose(); }
    },
    /** Ride as a rigged rider model (riggedRider.js; a loaded GLTF) on the game's board, or null for the procedural rider. */
    setRigged(gltf) {
      if (rigged) { rigged.dispose(); rigged = null; }
      if (!gltf) {
        mesh.visible = ink.visible = true;
        if (board) { body.remove(board.mesh, board.ink); board.mesh.geometry.dispose(); board = null; }
        view.rigged = null;
        return null;
      }
      rigged = attachRigged(gltf, body);
      if (!board) {
        const bg = buildRiderGeometry({ skin: skinName, boardOnly: true }).geometry;
        board = { mesh: mk(mats.toon, 'rider:board', bg), ink: mk(mats.ink, 'rider:board-ink', bg) };
      }
      mesh.visible = ink.visible = false;
      rigged.retarget(boneByName);
      view.rigged = rigged;
      return rigged;
    },
    /** Apply an animator Pose (22 bones, translations for root and board). */
    applyPose(pose) {
      const q = pose.q, t = pose.t;
      for (let i = 0; i < bones.length; i++) bones[i].quaternion.set(q[i * 4], q[i * 4 + 1], q[i * 4 + 2], q[i * 4 + 3]);
      const lt = pose.L.tindex;
      bones[pose.L.index.root].position.set(t[lt.root * 3], t[lt.root * 3 + 1], t[lt.root * 3 + 2]);
      bones[pose.L.index.board].position.set(t[lt.board * 3], t[lt.board * 3 + 1], t[lt.board * 3 + 2]);
      if (rigged) rigged.retarget(boneByName);
    },
    /** The rim glow: hex colour (0xC6F432 lime, 0xFFC83D gold) or null; 0.06 s in, 0.1 s out. */
    rim(hex, dt) {
      if (hex != null) rimTo.set(hex);
      rimK = hex != null ? Math.min(1, rimK + dt / 0.06) : Math.max(0, rimK - dt / 0.1);
      rimC.copy(inkBase).lerp(rimTo, rimK);
    },
    /** Animation plan A1: tint the outline toward `color` by k (0..1): the charge's levels, the armed pop. */
    glow(color, k) {
      const u = mats.ink.uniforms;
      if (color) u.uGlow.value.set(color);
      u.uGlowK.value = Math.max(0, Math.min(1, k || 0));
    },
    /**
     * Place from a rider pose { x, y, z, yaw, roll, trickQ? [x, y, z, w] or trick, switch, speed, ground? { y } } in
     * park axes. roll: rad, + into a right turn (riderFrame's out.roll, from carveLean.js).
     */
    update(p, dt = 0) {
      time += dt;
      holder.position.set(p.x, p.y, -p.z);
      holder.rotation.set(0, -p.yaw, 0);
      // the board rolls onto its edge in a carve: capped, speed-scaled and springed (carveLean.js)
      // PEAK PARK AAA deep snow: and pitches nose up about a point PITCH_PIVOT m behind the centre (the tail stays buried); 0 elsewhere
      const th = p.pitch || 0;
      lean.rotation.set(th, 0, -(p.roll || 0));
      lean.position.set(0, PITCH_PIVOT * Math.sin(th), PITCH_PIVOT * (1 - Math.cos(th)));
      if (CONTACT) {
        // the undisturbed snow plane: the drawn feet plus the sink, with the snow's normal there
        const sk = p.deep ? p.deep.sink : 0, [cx, cy, cz] = normalAt(p.x, p.z);
        cu.uSnowP.value.set(p.x, p.y + sk, -p.z);
        cu.uSnowN.value.set(cx, cy, -cz).normalize();
        cu.uContact.value = THREE.MathUtils.smoothstep(sk, CONTACT.on[0], CONTACT.on[1]);
      }
      // fun pass 1g: landing squash about the feet (p.squash 0..1)
      const sq = p.squash || 0;
      holder.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
      // the trick rotation and switch (src/render/riderFrame.js), or the old Euler trick angles (tools)
      const tr = p.trick;
      if (p.trickQ) pivot.quaternion.fromArray(p.trickQ);
      else if (tr) pivot.rotation.set(tr.pitch, -tr.yaw + (p.switch ? Math.PI : 0), tr.tilt, 'YXZ');
      else pivot.rotation.set(0, p.switch ? Math.PI : 0, 0);
      const fl = RIDER_LOOK.FLUTTER_MAX * THREE.MathUtils.smoothstep(p.speed || 0, RIDER_LOOK.FLUTTER_FROM, RIDER_LOOK.FLUTTER_FULL);
      const rk = RIDER_LOOK.RIM_STRENGTH + (RIDER_LOOK.RIM_AIR || 0) * (p.rim || 0);
      for (const m of Object.values(mats)) { m.uniforms.uTime.value = time; m.uniforms.uFlutter.value = fl; if (m.uniforms.uRimK) m.uniforms.uRimK.value = rk; }
      // the snow's tangent plane under the rider, for the shadow
      const gy = p.ground ? p.ground.y : groundAt(p.x, p.z);
      const [nx, ny, nz] = p.ground ? [0, 1, 0] : normalAt(p.x, p.z);
      n.set(nx, ny, -nz).normalize();
      mats.shadow.uniforms.uPlaneP.value.set(p.x, gy + 0.02, -p.z);
      mats.shadow.uniforms.uPlaneN.value.copy(n);
      if (blob) {
        // under the board, 1.6 m long along it and 0.7 m across, shrinking as the rider rises
        const h = Math.max(0, (p.y ?? gy) - gy), k = 1 / (1 + h * 0.35);
        blob.position.set(p.x, gy + 0.03, -p.z);
        blob.quaternion.setFromUnitVectors(UP, n);
        blob.rotateY(-(p.yaw || 0));
        blob.scale.set(0.7 * k, 1, 1.6 * k);
      }
    },
  };
  return view;
}
