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
 * SPEED BLUR (speed-feel analysis C): the world smeared along the lines out of the point you are
 * heading for, strongest at the bottom and the edges of the screen, nothing in an ellipse round
 * the rider, the sky kept sharp. `uLen` is the smear at the screen's corner as a fraction of the
 * screen (8 taps toward the heading point). Off (and skipped) at uLen 0.
 */
const SpeedBlurShader = {
  uniforms: {
    tDiffuse: { value: null },
    uCenter: { value: new THREE.Vector2(0.5, 0.5) },
    uLen: { value: 0 },
    uRider: { value: new THREE.Vector2(0.5, 0.45) },
    uRiderR: { value: new THREE.Vector2(0.22, 0.12) },
    uSky: { value: 0.62 },
  },
  vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform vec2 uCenter; uniform float uLen; uniform vec2 uRider; uniform vec2 uRiderR; uniform float uSky;
    varying vec2 vUv;
    void main() {
      vec2 d = vUv - uCenter;
      float r = length(d);
      // out of the rider's ellipse, toward the edges, and down from the sky
      float mR = smoothstep(1.0, 1.7, length((vUv - uRider) / uRiderR));
      float mE = smoothstep(0.08, 0.55, r);
      float mS = 1.0 - smoothstep(uSky - 0.12, uSky + 0.08, vUv.y);
      float w = mR * mE * mS;
      vec2 stepv = (r > 1e-4 ? d / r : vec2(0.0)) * uLen * w * min(1.0, r / 0.5) / 7.0;
      vec4 c = texture2D(tDiffuse, vUv);
      if (w * uLen > 0.0005) {
        for (int i = 1; i < 8; i++) c += texture2D(tDiffuse, vUv - stepv * float(i));
        c /= 8.0;
      }
      gl_FragColor = c;
    }`,
};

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
        this.composer = new EffectComposer(renderer, this.renderTarget);
      } catch (_) {
        this.renderTarget = null;
        this.composer = new EffectComposer(renderer);
      }

      this.composer.setPixelRatio(pr);
      this.composer.setSize(w, h);

      this.renderPass = new RenderPass(scene, camera);
      this.composer.addPass(this.renderPass);

      this.blurPass = new ShaderPass(SpeedBlurShader);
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
    const len = b ? Math.max(0, b.len || 0) : 0;
    this.blurPass.enabled = len > 0.002;
    if (!this.blurPass.enabled) return;
    u.uLen.value = len;
    u.uCenter.value.set(b.cx, b.cy);
    u.uRider.value.set(b.rx, b.ry);
    u.uRiderR.value.set(b.rw, b.rh);
    u.uSky.value = b.sky ?? 0.62;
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
