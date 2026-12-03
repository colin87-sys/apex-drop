// APEX DROP — Selective HDR Post-Processing Pipeline (Crisp Sunlit Snow + Cinematic Bloom)

import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { computeOptimalDpr, isMobileDevice } from './perfConfig.js';

const BASE_THRESHOLD = 0.94;
const BASE_STRENGTH = 0.22;
const BASE_RADIUS = 0.38;

/**
 * SPEED BLUR (speed-feel analysis C, rebuilt on depth: blur-fix PLAN.md section 5): each pixel is
 * smeared along the line out of the heading point by how far it really moves on screen while the
 * camera travels `uExpo` metres, which is distance-from-the-heading-point x expo / depth. Near
 * floor and a wall you hug smear; anything past 30 m fades out and nothing past 60 m is touched,
 * so the way ahead stays sharp at any camera pitch. Lengths are in screen-height units (no
 * portrait stretch); under `uDead` (about 4 px) nothing moves; the rider never smears or bleeds.
 */
const SpeedBlurShader = {
  uniforms: {
    tDiffuse: { value: null },
    tDepth: { value: null },
    uFoe: { value: new THREE.Vector2(0.5, 0.5) },
    uAspect: { value: 1 },
    uExpo: { value: 0 },
    uMax: { value: 0.03 },
    uDead: { value: 0.005 },
    uFarGate: { value: new THREE.Vector2(70, 160) },
    uClear: { value: new THREE.Vector2(0.1, 0.3) },
    uRider: { value: new THREE.Vector2(0.5, 0.45) },
    uRiderR: { value: 0.1 },
    uNear: { value: 0.1 },
    uFar: { value: 5000 },
  },
  vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    #define TAPS 12
    uniform sampler2D tDiffuse; uniform sampler2D tDepth;
    uniform vec2 uFoe; uniform float uAspect; uniform float uExpo; uniform float uMax; uniform float uDead;
    uniform vec2 uFarGate; uniform vec2 uClear; uniform vec2 uRider; uniform float uRiderR; uniform float uNear; uniform float uFar;
    varying vec2 vUv;
    float viewZ(float d) { float n = d * 2.0 - 1.0; return 2.0 * uNear * uFar / (uFar + uNear - n * (uFar - uNear)); }
    float riderMask(vec2 uv) { vec2 q = (uv - uRider) * vec2(uAspect, 1.0); return smoothstep(1.0, 1.4, length(q) / uRiderR); }
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float z = viewZ(texture2D(tDepth, vUv).x);
      vec2 d = (vUv - uFoe) * vec2(uAspect, 1.0);
      float rho = length(d);
      float len = clamp(rho * uExpo / max(z, 0.5) - uDead, 0.0, uMax);
      len *= 1.0 - smoothstep(uFarGate.x, uFarGate.y, z);
      len *= riderMask(vUv);
      len *= smoothstep(uClear.x, uClear.y, rho); // (a clear zone round the way ahead)
      if (len > 0.001) {
        vec2 dir = d / max(rho, 1e-4) / vec2(uAspect, 1.0);
        float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
        float wsum = 1.0;
        for (int i = 0; i < TAPS; i++) {
          float t = (float(i) + 0.5 + j) / float(TAPS) - 0.5;
          vec2 uv = vUv + dir * len * t;
          float wt = riderMask(uv);
          c += texture2D(tDiffuse, uv) * wt; wsum += wt;
        }
        c /= wsum;
      }
      gl_FragColor = c;
    }`,
};

/** (the pass reads the depth of whichever buffer the scene was just rendered into) */
class SpeedBlurPass extends ShaderPass {
  render(renderer, writeBuffer, readBuffer, dt, mask) {
    this.uniforms.tDepth.value = readBuffer.depthTexture || null;
    super.render(renderer, writeBuffer, readBuffer, dt, mask);
  }
}

export class PostPipeline {
  constructor(renderer, scene, camera) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.enabled = false;
    this.composer = null;
    this.renderPass = null;
    this.bloomPass = null;
    this.outputPass = null;
    this.renderTarget = null;
    this.apexIntensity = 0;
    this.isMobile = isMobileDevice();

    try {
      const size = new THREE.Vector2();
      renderer.getSize(size);
      const fallbackW = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const fallbackH = typeof window !== 'undefined' ? window.innerHeight : 720;
      const w = Math.max(1, Math.floor(size.x || fallbackW || 1280));
      const h = Math.max(1, Math.floor(size.y || fallbackH || 720));
      const rawDpr = renderer.getPixelRatio
        ? renderer.getPixelRatio()
        : (typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
      const pr = computeOptimalDpr(w, h, rawDpr, this.isMobile);

      // Prefer HalfFloat HDR render target with adaptive MSAA on WebGL2 so only true HDR emissives
      // bloom while sunlit alpine snow, sky, and mountains stay 100% razor-sharp & contrasty.
      const isWebGL2 = Boolean(renderer.capabilities && renderer.capabilities.isWebGL2);
      const samples = isWebGL2 ? (this.isMobile ? 0 : 2) : 0;
      try {
        this.renderTarget = new THREE.WebGLRenderTarget(
          Math.max(1, Math.floor(w * pr)),
          Math.max(1, Math.floor(h * pr)),
          {
            type: THREE.HalfFloatType,
            samples,
          }
        );
        // (a depth texture for the speed blur; the composer's clone gets one too)
        this.renderTarget.depthTexture = new THREE.DepthTexture(Math.max(1, Math.floor(w * pr)), Math.max(1, Math.floor(h * pr)));
        this.composer = new EffectComposer(renderer, this.renderTarget);
      } catch (_) {
        this.renderTarget = null;
        this.composer = new EffectComposer(renderer);
      }

      this.composer.setPixelRatio(pr);
      this.composer.setSize(w, h);

      this.renderPass = new RenderPass(scene, camera);
      this.composer.addPass(this.renderPass);

      // (no depth, no blur: the fallback composer has no target of ours)
      this.haveDepth = Boolean(this.renderTarget && this.renderTarget.depthTexture);
      this.blurPass = new SpeedBlurPass(SpeedBlurShader);
      this.blurPass.enabled = false;
      this.composer.addPass(this.blurPass);

      // Run bloom at half resolution for 4x fewer fragment invocations with identical soft glow
      const bloomW = Math.max(1, Math.floor(w * 0.5));
      const bloomH = Math.max(1, Math.floor(h * 0.5));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(bloomW, bloomH),
        BASE_STRENGTH,
        BASE_RADIUS,
        BASE_THRESHOLD
      );
      this.composer.addPass(this.bloomPass);

      this.outputPass = new OutputPass();
      this.composer.addPass(this.outputPass);

      this.enabled = true;
    } catch (err) {
      this.enabled = false;
      this.composer = null;
      if (typeof console !== 'undefined' && console.warn) {
        console.warn('[PostPipeline] Falling back to direct WebGL rendering:', err);
      }
    }
  }

  setSize(w, h) {
    if (!this.enabled || !this.composer) return;
    const safeW = Math.max(1, Math.floor(w || 1));
    const safeH = Math.max(1, Math.floor(h || 1));
    try {
      const rawDpr = this.renderer.getPixelRatio
        ? this.renderer.getPixelRatio()
        : (typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
      const pr = computeOptimalDpr(safeW, safeH, rawDpr, this.isMobile);
      this.composer.setPixelRatio(pr);
      this.composer.setSize(safeW, safeH);
      if (this.bloomPass && this.bloomPass.setSize) {
        this.bloomPass.setSize(
          Math.max(1, Math.floor(safeW * 0.5)),
          Math.max(1, Math.floor(safeH * 0.5))
        );
      }
    } catch (_) {
      this.enabled = false;
    }
  }

  setApexIntensity(k) {
    const clamped = Math.max(0, Math.min(1, Number(k) || 0));
    this.apexIntensity = clamped;
    if (!this.bloomPass) return;
    // Gentle golden HDR pop without blowing out snow or hiding obstacles
    this.bloomPass.strength = BASE_STRENGTH + clamped * 0.08;
    this.bloomPass.radius = BASE_RADIUS + clamped * 0.05;
    this.bloomPass.threshold = BASE_THRESHOLD - clamped * 0.025;
  }

  /** The speed blur: heading point, smear length and rider ellipse in screen UV (0..1, y up). */
  setSpeedBlur(b) {
    if (!this.blurPass) return;
    const u = this.blurPass.uniforms;
    this.blurPass.enabled = Boolean(b && b.expo > 0.01 && this.haveDepth);
    if (!this.blurPass.enabled) return;
    u.uExpo.value = b.expo;
    u.uMax.value = b.maxLen;
    u.uFoe.value.set(b.fx, b.fy);
    u.uRider.value.set(b.rx, b.ry);
    u.uRiderR.value = b.rr;
    u.uAspect.value = b.aspect || 1;
    u.uNear.value = b.near || 0.1;
    u.uFar.value = b.far || 5000;
  }

  render() {
    if (this.enabled && this.composer) {
      try {
        this.composer.render();
        return;
      } catch (err) {
        this.enabled = false;
        if (typeof console !== 'undefined' && console.warn) {
          console.warn('[PostPipeline] Composer render failed, falling back:', err);
        }
      }
    }
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    try {
      if (this.bloomPass && this.bloomPass.dispose) this.bloomPass.dispose();
      if (this.outputPass && this.outputPass.dispose) this.outputPass.dispose();
      if (this.composer && this.composer.dispose) this.composer.dispose();
      if (this.renderTarget && this.renderTarget.dispose) this.renderTarget.dispose();
    } catch (_) {
      /* ignore */
    }
    this.enabled = false;
  }
}
