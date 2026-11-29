// APEX DROP next — sun, sky light, shadows, post and grade (owned by WS2).
//
// WS0 placeholder: one directional sun with a single texel-snapped shadow around the rider, a
// hemisphere light, and a minimal post chain (HalfFloat scene target -> tone map + sRGB). WS2
// replaces the internals (CSM, bloom, grade, AA); keep the interface:
//   new NextLighting(ctx)     ctx = { scene, renderer, camera, tier, scaler }
//   update(frame)             frame = { cameraPos, biomeInfo, riderPos, time }
//   render()                  renders the scene through post to the canvas
//   resize(w, h)
//   setApexIntensity(k)

import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { atmosphere } from '../core/atmosphere.js';
import { SHADOW_ONLY_LAYER } from '../core/instancing.js';
import { snapShadowTargetToTexels } from '../../perfConfig.js';
import { LIGHT_PARAMS } from './params.js';

const _c = new THREE.Color();
const _v = new THREE.Vector3();

export class NextLighting {
  constructor(ctx) {
    this.ctx = ctx;
    const { scene, renderer, camera } = ctx;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.AgXToneMapping;
    renderer.toneMappingExposure = 1.0;

    this.hemi = new THREE.HemisphereLight('#9cc4f5', '#e8eef8', 1.1);
    scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight('#ffffff', 3.0);
    this.sun.castShadow = true;
    this.half = 30;
    this.mapSize = 2048;
    const sc = this.sun.shadow.camera;
    sc.left = sc.bottom = -this.half;
    sc.right = sc.top = this.half;
    sc.near = 1;
    sc.far = 400;
    sc.layers.enable(SHADOW_ONLY_LAYER);
    this.sun.shadow.mapSize.set(this.mapSize, this.mapSize);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.03;
    scene.add(this.sun);
    scene.add(this.sun.target);

    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    this.target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(renderer, this.target);
    this.composer.addPass(new RenderPass(scene, camera));
    this.composer.addPass(new OutputPass());
  }

  update(frame) {
    const info = frame.biomeInfo;
    const pa = LIGHT_PARAMS[info.biome.id] || LIGHT_PARAMS.alpine;
    const pb = LIGHT_PARAMS[info.nextBiome.id] || pa;
    const t = info.blend;
    this.sun.color.copy(atmosphere.uSunColor.value);
    this.sun.intensity = THREE.MathUtils.lerp(pa.sunIntensity, pb.sunIntensity, t);
    this.hemi.color.set(pa.hemiSky).lerp(_c.set(pb.hemiSky), t);
    this.hemi.groundColor.set(pa.hemiGround).lerp(_c.set(pb.hemiGround), t);
    this.hemi.intensity = THREE.MathUtils.lerp(pa.hemiIntensity, pb.hemiIntensity, t);
    this.ctx.renderer.toneMappingExposure = THREE.MathUtils.lerp(pa.exposure, pb.exposure, t);
    const sunDir = atmosphere.uSunDir.value;
    const center = frame.riderPos || frame.cameraPos;
    snapShadowTargetToTexels(_v, center, sunDir, this.half, this.mapSize);
    this.sun.target.position.copy(_v);
    this.sun.position.copy(_v).addScaledVector(sunDir, 200);
    this.sun.target.updateMatrixWorld();
  }

  resize(w, h) {
    this.composer.setPixelRatio(this.ctx.renderer.getPixelRatio());
    this.composer.setSize(w, h);
  }

  setApexIntensity() {}

  render() {
    this.composer.render();
  }
}
