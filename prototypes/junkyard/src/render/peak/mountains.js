// PEAK PARK AAA look: the procedural ranges against the painted panorama (PLAN.md addendum A, PLAN_REV2 R2.2.4-7; owner: WP1).
// lookScene.js builds the backdrop with tables/sky.js MOUNTAINS.only (one indexed snow skirt out to 2.5 km: backdrop/build.js) and calls applyPeakMountains
// on the group, after the panorama's own hiding of `backdrop-far`. Here: the per-layer switches, the skirt's material ("PeakRange"), the forest cards kept
// on the skirt, and the cloud sea ("PeakCloudSea") that fills the valleys below it. `?aaa=-mountains` skips all of it (the old rings come back).
import * as THREE from 'three';
import { SHARED, GLSL_HAZE, withShared } from '../shaderLib.js';
import { LOOK } from '../look.js';
import { GLSL_PEAK_LIGHT } from './lighting.js';
import { loadPeakTexture } from './textures.js';
import { peakColour } from './sky.js';
import { tileRect } from '../backdrop/build.js';

const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);

/** The skirt's material: per-pixel jjPeakLight on the smooth normal, the march's cast shadow as the shadow, rock by slope and the rock texture's height
 *  only (no ripple, no vertex rock), the shade turned toward the panorama's shade with distance, then jjHaze, then the cloud deck below deckY + deckFade. */
export function createPeakRangeMaterial({ cfg, tier = 'medium' }) {
  const K = cfg.skirt, rig = LOOK.aaa.rig, sea = cfg.cloudSea || { y: -880 };
  const taps = K.taps?.[tier] ?? 1;
  // the rock texture: the snow material's own entry (peak/textures.js: KTX2, the 512² copy on medium; same name, so one GPU copy for all three users)
  const SN = LOOK.aaa.snow || {};
  const rockTex = taps > 0 ? loadPeakTexture(SN.rockTex || K.rockTex, { colour: true, repeat: true, md: true, anisotropy: SN.anisotropy?.[tier] ?? 1, tier, fallback: [62, 67, 92, 128] }) : null;
  // the shade tint: what the rig gives flat snow in shade (albedo x sky ambient + subsurface) against the panorama's shaded-snow mid-tone (graded back)
  const shade = new THREE.Vector3(...rig.snowAlbedo).multiply(v3(rig.skyAmb)).add(v3(rig.sssCol));
  const pano = peakColour(K.panoShade);
  // the cloud deck's own lit colour (flat, in sun): the skirt fades to it as it sinks under
  const ndl = Math.max(0, SHARED.uSunDir.value.y), wrap = Math.min(1, (ndl + 0.2) / 1.2);
  const deck = new THREE.Vector3(...rig.snowAlbedo).multiply(v3(rig.sunCol).multiplyScalar(wrap).add(v3(rig.skyAmb)));
  return new THREE.ShaderMaterial({
    name: 'PeakRange', side: THREE.DoubleSide, fog: false,
    defines: { ROCK_TAPS: taps },
    uniforms: withShared({
      uRockTex: { value: rockTex },
      uSnowAlb: { value: v3(rig.snowAlbedo) }, uRockAlb: { value: v3(rig.rockTint) },
      uShadeTint: { value: new THREE.Vector3(pano.r / shade.x, pano.g / shade.y, pano.b / shade.z) },
      uDeck: { value: deck },
      uSkirt: { value: new THREE.Vector4(sea.y, K.deckFade, K.shadeMix[0], K.shadeMix[1]) },
      uRock: { value: new THREE.Vector4(K.rockSlope[0], K.rockSlope[1], 1 / K.rockTile[0], 1 / K.rockTile[1]) },
    }),
    vertexShader: /* glsl */ `
      attribute float shd; attribute float outD;
      varying vec3 vWorld; varying vec3 vN; varying float vShd; varying float vOut;
      void main() {
        vWorld = position; vN = normal; vShd = shd; vOut = outD;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      ${GLSL_HAZE}
      ${GLSL_PEAK_LIGHT}
      uniform sampler2D uRockTex;
      #ifdef SKIRT_TSHADOW
      uniform sampler2D uTShadow;
      uniform vec4 uTShadowRect;
      #endif
      uniform vec3 uSnowAlb, uRockAlb, uShadeTint, uDeck;
      uniform vec4 uSkirt, uRock;
      varying vec3 vWorld; varying vec3 vN; varying float vShd; varying float vOut;
      void main() {
        vec3 N = normalize(vN);
        vec3 V = normalize(cameraPosition - vWorld);
        // the rock texture's height (alpha) breaks the slope line; its colour shades the rock a little
        float h = 0.5; vec3 rt = vec3(0.5);
#if ROCK_TAPS > 0
        vec4 r1 = texture2D(uRockTex, vWorld.xz * uRock.z);
        h = r1.a; rt = r1.rgb;
#endif
#if ROCK_TAPS > 1
        vec4 r2 = texture2D(uRockTex, vWorld.xz * uRock.w + vec2(0.37, 0.61));
        h = mix(h, r2.a, 0.45); rt = mix(rt, r2.rgb, 0.45);
#endif
        // a crisp contour that follows the rock's big blocks (tiles of 150 m and more: bold crags from the park, not a web of cracks), widened only
        // by the height's own change across a pixel
        float e = (1.0 - N.y + (h - 0.5) * 0.34 - uRock.x) / (uRock.y - uRock.x);
        float hw = min(fwidth(e) * 0.75, 0.5);
        float rk = smoothstep(0.38 - hw, 0.62 + hw, e);
        vec3 alb = mix(uSnowAlb, uRockAlb * (0.8 + 0.4 * h) * (0.7 + 0.6 * rt), rk);
        float lit = 1.0 - vShd * smoothstep(150.0, 450.0, vOut); // the march's cast shadow, soft across a cell (its 256 m grid is too coarse at the seam)
        #ifdef SKIRT_TSHADOW
        // the play ground's baked shadow carried past its edge (the border texel) and let go over the first 260 m, where the march's own has come
        // in: a shadow that reaches the edge of the bake no longer stops there as a straight cut
        vec2 tuv = clamp(vec2((vWorld.x - uTShadowRect.x) * uTShadowRect.z, (-vWorld.z - uTShadowRect.y) * uTShadowRect.w), 0.0, 1.0);
        float tm = texture2D(uTShadow, tuv).r;
        #ifdef SKIRT_TSHADOW_SIGNED
        tm = tm * TS_SPAN + TS_LO;
        float tlit = 1.0 - smoothstep(-0.05, 0.20 + 0.08 * max(tm, 0.0), tm);
        #else
        tm *= 16.0;
        float tlit = 1.0 - smoothstep(0.06, 0.16 + 0.06 * tm, tm);
        #endif
        lit *= mix(tlit, 1.0, smoothstep(30.0, 260.0, vOut));
        #endif
        // the deck: under the last deckFade m above the cloud sea the skirt becomes cloud (lit flat, like the deck itself)
        float deck = smoothstep(uSkirt.x + uSkirt.y, uSkirt.x, vWorld.y) * smoothstep(150.0, 450.0, vOut); // (never at the seam: the play ground reaches -823)
        vec3 c = jjPeakLight(alb, N, V, lit, 1.0, 1.0 - rk, 0.15 * (1.0 - rk));
        // shade: the terrain's at the seam, the panorama's toward the rim
        float sunAmt = lit * clamp((dot(N, uSunDir) + 0.2) / 1.2, 0.0, 1.0);
        c *= mix(vec3(1.0), uShadeTint, (1.0 - sunAmt) * smoothstep(uSkirt.z, uSkirt.w, vOut) * (1.0 - rk));
        c = mix(c, uDeck, deck);
        gl_FragColor = vec4(jjHaze(c, vWorld), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

/** The cloud sea: a mist apron at y under the skirt, fixed in the world round the play rect, a world-space texture (R height, GB normal) lit by the sun
 *  and hazed. Opaque under the sunk skirt, it lets go between fade[0] and fade[1] m outside the play rect (the rim broken by the texture's height), so
 *  the painted cloud sea in the panorama (carried down to -18 degrees) shows past it: no straight edge along the horizon (it used to be an opaque disc of
 *  r m following the camera, whose rim hid the painting's sea below -0.6..-2 degrees as one flat band). */
export function buildPeakCloudSea({ cfg, tier = 'medium' }) {
  const C = cfg.cloudSea, rig = LOOK.aaa.rig;
  const taps = C.taps?.[tier] ?? 1;
  const tex = taps > 0 ? loadPeakTexture(C.tex, { repeat: true, anisotropy: 4, tier, fallback: [128, 128, 128, 255] }) : null;
  const R = tileRect(), cx = (R.x0 + R.x1) / 2, cz = -(R.z0 + R.z1) / 2, hx = (R.x1 - R.x0) / 2, hz = (R.z1 - R.z0) / 2;
  const mat = new THREE.ShaderMaterial({
    name: 'PeakCloudSea', fog: false, transparent: true, depthWrite: false,
    defines: { SEA_TAPS: taps },
    uniforms: withShared({
      uSea: { value: tex },
      uAlb: { value: v3(rig.snowAlbedo) },
      uTile: { value: new THREE.Vector3(1 / C.tile[0], 1 / C.tile[1], C.relief) },
      uSeaShade: { value: new THREE.Vector2(C.crease ?? 0.72, C.haze ?? 1) },
      uApron: { value: new THREE.Vector4(cx, cz, hx, hz) }, // the play rect in world x, z (centre, half size)
      uApronFade: { value: new THREE.Vector4(C.fade[0], C.fade[1], C.form[0], C.form[1]) },
      uRimBreak: { value: C.rimBreak ?? 0 }, // m: the apron's rim moves in and out with the cloud texture's height
    }),
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      ${GLSL_HAZE}
      ${GLSL_PEAK_LIGHT}
      uniform sampler2D uSea;
      uniform vec3 uAlb, uTile;
      uniform vec2 uSeaShade;
      uniform vec4 uApron, uApronFade;
      uniform float uRimBreak;
      uniform float uTime;
      varying vec3 vWorld;
      void main() {
        vec3 V = normalize(cameraPosition - vWorld);
        float h = 0.6; vec2 n = vec2(0.0);
#if SEA_TAPS > 0
        vec3 t1 = texture2D(uSea, vWorld.xz * uTile.x + uTime * vec2(0.0004, 0.0001)).rgb;
        h = t1.r; n = t1.gb * 2.0 - 1.0;
#endif
#if SEA_TAPS > 1
        vec3 t2 = texture2D(uSea, vWorld.xz * uTile.y + vec2(0.31, 0.77) - uTime * vec2(0.0001, 0.0002)).rgb;
        h = h * 0.6 + t2.r * 0.4; n = n * 0.6 + (t2.gb * 2.0 - 1.0) * 0.6;
#endif
        // the billows: the normal tilts with the texture (relief), the creases between them are in their own shade (ao) and a little bluer
        // seen at a grazing angle a flat sheet's texture smears into horizontal streaks: the relief fades out there (the far field is haze anyway)
        float form = smoothstep(uApronFade.z, uApronFade.w, V.y);
        vec3 N = normalize(vec3(n.x * uTile.z * form, 1.0, n.y * uTile.z * form));
        float ao = mix(mix(uSeaShade.x, 1.0, smoothstep(0.15, 0.75, h)), 1.0, 1.0 - form);
        vec3 c = jjPeakLight(uAlb, N, V, 1.0, ao, 1.0, 0.0);
        // the haze, a little thinner over the cloud tops than over ground (they stand in the bright air), so the billows keep some form to the horizon
        // the apron: opaque under the skirt and a little past its rim, then let go to the painted cloud sea behind it (by distance outside the play rect:
        // fixed in the world, so no edge slides with the camera and none lies along the horizon)
        float outD = length(max(abs(vWorld.xz - uApron.xy) - uApron.zw, 0.0));
        float a = 1.0 - smoothstep(uApronFade.x, uApronFade.y, outD + (h - 0.5) * uRimBreak); // (the rim breaks up with the cloud texture's own height)
        c = mix(c, jjHaze(c, vWorld), uSeaShade.y);
        gl_FragColor = vec4(c, a);
        #include <colorspace_fragment>
      }`,
  });
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(2 * (hx + C.fade[1]), 2 * (hz + C.fade[1])).rotateX(-Math.PI / 2), mat);
  disc.name = 'backdrop-cloudsea';
  disc.frustumCulled = false;
  disc.renderOrder = -7; // the first blended thing after the panorama (-9): spray, glare and the rest draw over it
  disc.position.set(cx, C.y, cz);
  disc.updateMatrixWorld();
  return disc;
}

/** Hide the layers `cfg.layers` turns off (keys: near, mid, far, town, forest, spindrift, cloudsea; false = hidden); with `cfg.material` 'peak' give the
 *  skirt meshes (backdrop/build.js `only`) the PeakRange material, drop the forest cards off the skirt or under the deck, and add the cloud sea.
 *  Returns the group. */
let skirtMaterial = null;
/** lookScene.js, once the terrain's baked shadow is in SHARED.uTShadow (it loads after the skirt is built, before anything compiles): the skirt carries
 *  that shadow past the bake's edge. `signed`: the 1.5 m signed bake (peak/tshadow.js), else today's field. */
export function peakSkirtTerrainShadow({ signed = false, lo = 0, span = 1 } = {}) {
  if (!skirtMaterial) return;
  const f = (x) => Number(x).toFixed(4);
  Object.assign(skirtMaterial.defines, { SKIRT_TSHADOW: 1, TS_LO: f(lo), TS_SPAN: f(span) }, signed ? { SKIRT_TSHADOW_SIGNED: 1 } : {});
  skirtMaterial.needsUpdate = true;
}

export function applyPeakMountains(group, { cfg, tier = 'medium' } = {}) {
  if (!group || !cfg) return group;
  for (const c of group.children) {
    const key = String(c.name || '').replace(/^backdrop-/, '');
    if (cfg.layers && cfg.layers[key] === false) c.visible = false;
  }
  if (cfg.material !== 'peak') return group;
  const deckY = cfg.cloudSea?.y ?? -1e9, rimOut = Math.max(0, ...(cfg.only?.layers || []).map((l) => l.r1));
  let range = null;
  for (const c of group.children) {
    if (c.userData.peakSkirt) { c.material = range ||= createPeakRangeMaterial({ cfg, tier }); c.renderOrder = 1; skirtMaterial = range; }
    // the forest cards: keep those standing on the kept skirt above the deck (zero scale for the rest: one instanced draw either way)
    if (c.isInstancedMesh && c.name === 'backdrop-forest' && group.userData.backdrop) {
      const B = group.userData.backdrop, m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
      const zero = new THREE.Matrix4().makeScale(0, 0, 0);
      for (let i = 0; i < c.count; i++) {
        c.getMatrixAt(i, m); m.decompose(p, q, s);
        const out = B.outside(p.x, -p.z);
        if (out > rimOut || p.y < deckY + (cfg.skirt?.forestAbove ?? 20) || (cfg.only?.sink && out > cfg.only.sink.from)) c.setMatrixAt(i, zero);
      }
      c.instanceMatrix.needsUpdate = true;
    }
  }
  if (cfg.cloudSea?.on && cfg.layers?.cloudsea !== false) group.add(buildPeakCloudSea({ cfg, tier }));
  return group;
}
