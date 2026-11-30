// APEX DROP next — cascaded sun shadows (owned by WS2).
//
// three/examples/jsm/csm/CSM.js with:
//   - per-tier cascade count, map size, shadow distance and split points (params.js LIGHT_TIERS)
//   - staggered updates: near cascade every frame, middle every 2nd, far every 4th, interleaved
//     so at most two cascades render in one frame; everything refreshes on a camera cut
//   - texel snapping (CSM snaps each cascade centre to its texel grid in light space)
//   - every shadow camera enables core/instancing SHADOW_ONLY_LAYER (instanced shadow proxies)
//   - material hookup through the registry: CSM assigns material.onBeforeCompile, so we call
//     csm.setupMaterial(mat) and immediately fold it into the chain with wrapExternalHook()
//   - a guarded fallback for lit materials that were never set up (they light with cascade 0
//     only instead of once per cascade light)
//   - nearCascadeOnly(root): meshes under root cast into the near cascade only (local rider,
//     hero riders): their far-cascade draws cost calls and add nothing at that texel size.

import * as THREE from 'three';
import { CSM } from 'three/examples/jsm/csm/CSM.js';
import { registry, wrapExternalHook } from '../core/materials.js';
import { SHADOW_ONLY_LAYER } from '../core/instancing.js';

const LIT = (m) =>
  m && (m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshToonMaterial);

// CSM's chunk lights every non-CSM material once per cascade light. Replace that branch with a
// single light (cascade 0's shadow) so a material that missed setup is never 3x too bright.
function patchFallbackChunk() {
  const src = THREE.ShaderChunk.lights_fragment_begin;
  const head = '#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct ) && !defined( USE_CSM ) && !defined( CSM_CASCADES )';
  const i0 = src.indexOf(head);
  const i1 = src.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )', i0);
  if (i0 < 0 || i1 < 0) return;
  const single = /* glsl */ `
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct ) && !defined( USE_CSM )
	getDirectionalLightInfo( directionalLights[ 0 ], directLight );
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ 0 ], directionalLightShadows[ 0 ].shadowMapSize, directionalLightShadows[ 0 ].shadowIntensity, directionalLightShadows[ 0 ].shadowBias, directionalLightShadows[ 0 ].shadowRadius, vDirectionalShadowCoord[ 0 ] ) : 1.0;
	#endif
	RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif

`;
  THREE.ShaderChunk.lights_fragment_begin = src.slice(0, i0) + single + src.slice(i1);
}

// three r187's PCF is 5 Vogel taps rotated by per-pixel noise: without TAA that reads as
// speckled, dithered penumbrae. Replace it with a deterministic filter of hardware-bilinear
// compare taps (no noise): 3x3 taps (high) or 2x2 taps (medium/low), spaced by the light's
// radius in texels, which gives a smooth tent-like penumbra. Chosen once per page (the chunk is
// global and three caches programs by material parameters, not chunk text).
function patchPcfChunk(taps) {
  const src = THREE.ShaderChunk.shadowmap_pars_fragment;
  if (src.includes('APEX_PCF')) return;
  const i0 = src.indexOf('vec2 texelSize = vec2( 1.0 ) / shadowMapSize;');
  const i1 = src.indexOf(') * 0.2;', i0);
  if (i0 < 0 || i1 < 0) return;
  const body = taps >= 9
    ? /* glsl */ `// APEX_PCF 3x3
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
				vec2 o = max( shadowRadius * 0.6, 0.75 ) * texelSize;
				shadow = (
					texture( shadowMap, vec3( shadowCoord.xy, shadowCoord.z ) ) * 0.2 +
					( texture( shadowMap, vec3( shadowCoord.xy + vec2( o.x, 0.0 ), shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy - vec2( o.x, 0.0 ), shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vec2( 0.0, o.y ), shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy - vec2( 0.0, o.y ), shadowCoord.z ) ) ) * 0.12 +
					( texture( shadowMap, vec3( shadowCoord.xy + o, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy - o, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vec2( o.x, -o.y ), shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vec2( -o.x, o.y ), shadowCoord.z ) ) ) * 0.08 )
				`
    : /* glsl */ `// APEX_PCF 2x2
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
				vec2 o = max( shadowRadius * 0.4, 0.6 ) * texelSize;
				shadow = (
					texture( shadowMap, vec3( shadowCoord.xy + o, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy - o, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vec2( o.x, -o.y ), shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vec2( -o.x, o.y ), shadowCoord.z ) )
				) * 0.25
				`;
  THREE.ShaderChunk.shadowmap_pars_fragment = src.slice(0, i0) + body + src.slice(i1 + ') * 0.2'.length);
}

const _prevCam = new THREE.Vector3();

export class SunShadows {
  constructor(ctx) {
    this.ctx = ctx;
    this.csm = null;
    this.cfg = null;
    this.frame = 0;
    this.farFrusta = new Set();
    this.nearOnly = new WeakSet();
    this._setup = new WeakMap();
    this.softness = 1;
    this._fov = 0;
    this._aspect = 0;
    this._near = 0;
    this._dirty = true;
    this._slowFar = false;
    const self = this;
    this._intersects = function (frustum) {
      if (self.farFrusta.has(frustum)) return false;
      return Object.getPrototypeOf(this).intersectsFrustum.call(this, frustum);
    };
    registry.onCreate.push((mat) => this.setupMaterial(mat));
  }

  /** (Re)build the cascades for a tier config from params.js LIGHT_TIERS. */
  configure(cfg) {
    if (this.cfg && this.cfg.cascades === cfg.cascades && this.cfg.mapSize === cfg.mapSize && this.cfg.shadowFar === cfg.shadowFar) {
      this.cfg = cfg;
      return;
    }
    const { scene, camera } = this.ctx;
    let dir = new THREE.Vector3(-0.3, -0.6, 0.7).normalize();
    let color = null;
    let intensity = 3;
    if (this.csm) {
      dir = this.csm.lightDirection.clone();
      color = this.csm.lights[0].color.clone();
      intensity = this.csm.lights[0].intensity;
      this.csm.remove(); // keep material hooks (dispose() would delete them); setup re-wraps
    }
    this.cfg = cfg;
    const splits = cfg.splits;
    this.csm = new CSM({
      camera,
      parent: scene,
      cascades: cfg.cascades,
      maxFar: cfg.shadowFar,
      mode: 'custom',
      customSplitsCallback: (n, near, far, out) => {
        for (let i = 0; i < n; i++) out.push(splits[i]);
      },
      shadowMapSize: cfg.mapSize,
      lightDirection: dir,
      lightIntensity: intensity,
      lightNear: 1,
      lightFar: 900,
      lightMargin: 260,
    });
    this.csm.fade = cfg.fade;
    patchFallbackChunk();
    patchPcfChunk(cfg.cascades >= 3 ? 9 : 4);
    this.farFrusta.clear();
    this.csm.lights.forEach((l, i) => {
      if (color) l.color.copy(color);
      l.name = `csm:${i}`;
      l.shadow.camera.layers.enable(SHADOW_ONLY_LAYER);
      l.shadow.autoUpdate = false;
      l.shadow.needsUpdate = true;
      if (i > 0) this.farFrusta.add(l.shadow.getFrustum());
    });
    this.csm.updateFrustums();
    this._applyBias();
    for (const m of registry.materials) this.setupMaterial(m, true);
    this._dirty = true;
  }

  _applyBias() {
    const c = this.csm;
    // Per-cascade bias in world units: normal offset ~1.5 texels, PCF radius shrinks with
    // cascade size so the penumbra reads similar in metres near and far.
    c.lights.forEach((l, i) => {
      const cam = l.shadow.camera;
      const texel = (cam.right - cam.left) / c.shadowMapSize;
      l.shadow.bias = -0.00012 * (i + 1);
      l.shadow.normalBias = Math.max(0.01, texel * 1.6);
      const k = c.shadowMapSize / 2048;
      l.shadow.radius = Math.max(1.0, (i === 0 ? 2.6 : i === 1 ? 1.9 : 1.4) * this.softness * k);
    });
  }

  setupMaterial(mat, rewire = false) {
    if (!this.csm || !LIT(mat)) return;
    if (this._setup.get(mat) === this.csm && !rewire) return;
    this._setup.set(mat, this.csm);
    this.csm.setupMaterial(mat);
    wrapExternalHook(mat, 'csm');
    mat.needsUpdate = true;
  }

  /** Meshes under root cast only into cascade 0 (call again after the tree changes). */
  nearCascadeOnly(root) {
    root.traverse((o) => {
      if (!o.isMesh || this.nearOnly.has(o)) return;
      this.nearOnly.add(o);
      o.intersectsFrustum = this._intersects;
    });
  }

  setSoftness(k) {
    if (Math.abs(k - this.softness) < 0.02) return;
    this.softness = k;
    this._applyBias();
  }

  setSlowFar(on) {
    this._slowFar = on;
  }

  /** sunDir points TO the sun (atmosphere.uSunDir). */
  update(sunDir, color, intensity) {
    const c = this.csm;
    const cam = this.ctx.camera;
    if (cam.fov !== this._fov || cam.aspect !== this._aspect || cam.near !== this._near) {
      this._fov = cam.fov;
      this._aspect = cam.aspect;
      this._near = cam.near;
      c.updateFrustums();
      this._applyBias();
      this._dirty = true;
    }
    cam.updateMatrixWorld();
    const p = cam.position;
    if (p.distanceToSquared(_prevCam) > 36) this._dirty = true; // camera cut (> 6 m in a frame)
    _prevCam.copy(p);
    c.lightDirection.copy(sunDir).negate();
    for (const l of c.lights) {
      l.color.copy(color);
      l.intensity = intensity;
    }
    c.update();
    const f = this.frame++;
    const n = c.lights.length;
    for (let i = 0; i < n; i++) {
      let due;
      if (this._dirty || i === 0) due = true;
      else if (n === 2) due = (f & 1) === 1;
      else if (i === 1) due = (f & 1) === 1;
      else due = this._slowFar ? (f & 15) === 2 : (f & 3) === 2;
      if (due) c.lights[i].shadow.needsUpdate = true;
    }
    this._dirty = false;
  }

  forceUpdate() {
    this._dirty = true;
  }
}
