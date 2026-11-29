// APEX DROP — Selective HDR Post-Processing Pipeline (Crisp Sunlit Snow + Cinematic Bloom)

import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { computeOptimalDpr, isMobileDevice } from './perfConfig.js';

const BASE_THRESHOLD = 0.94;
const BASE_STRENGTH = 0.22;
const BASE_RADIUS = 0.38;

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
