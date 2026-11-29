// APEX DROP next — sky dome, sun, clouds and atmosphere (owned by WS1).
//
// WS0 placeholder: a gradient dome with a sun disc, driven by SKY_PARAMS, that sets the shared
// atmosphere uniforms. WS1 replaces the internals; keep the class interface:
//   new NextSky(ctx)        ctx = { scene, renderer, camera, tier }
//   update(frame)           frame = { cameraPos, biomeInfo, time }
//   environment             a texture for scene.environment (or null)

import * as THREE from 'three';
import { atmosphere } from '../core/atmosphere.js';
import { SKY_PARAMS } from './params.js';

const _a = new THREE.Color();
const _b = new THREE.Color();

function sunDirFromParams(p, out) {
  const az = THREE.MathUtils.degToRad(p.sunAzimuth);
  const el = THREE.MathUtils.degToRad(p.sunElevation);
  return out.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
}

export class NextSky {
  constructor(ctx) {
    this.ctx = ctx;
    this.environment = null;
    this.uniforms = {
      uZenith: { value: new THREE.Color() },
      uHorizon: { value: new THREE.Color() },
      uSunDir: atmosphere.uSunDir,
      uSunColor: atmosphere.uSunColor,
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_Position = p.xyww;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uZenith; uniform vec3 uHorizon; uniform vec3 uSunDir; uniform vec3 uSunColor;
        varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          float t = pow(clamp(d.y, 0.0, 1.0), 0.45);
          vec3 col = mix(uHorizon, uZenith, t);
          float sd = max(dot(d, uSunDir), 0.0);
          col += uSunColor * (pow(sd, 900.0) * 20.0 + pow(sd, 12.0) * 0.25);
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -10;
    this.mesh.userData.budget = 'sky';
    ctx.scene.add(this.mesh);
  }

  _blend(key, info) {
    const a = SKY_PARAMS[info.biome.id] || SKY_PARAMS.alpine;
    const b = SKY_PARAMS[info.nextBiome.id] || a;
    return { a: a[key], b: b[key], t: info.blend };
  }

  update(frame) {
    const info = frame.biomeInfo;
    const pa = SKY_PARAMS[info.biome.id] || SKY_PARAMS.alpine;
    const pb = SKY_PARAMS[info.nextBiome.id] || pa;
    const t = info.blend;
    const lerpCol = (key, out) => out.set(pa[key]).lerp(_b.set(pb[key]), t);
    lerpCol('zenith', this.uniforms.uZenith.value);
    lerpCol('horizon', this.uniforms.uHorizon.value);
    lerpCol('sunColor', atmosphere.uSunColor.value);
    lerpCol('fogColor', atmosphere.uFogColor.value);
    lerpCol('inscatter', atmosphere.uInscatterColor.value);
    atmosphere.uFogDensity.value = THREE.MathUtils.lerp(pa.fogDensity, pb.fogDensity, t);
    atmosphere.uFogHeightFalloff.value = THREE.MathUtils.lerp(pa.fogHeightFalloff, pb.fogHeightFalloff, t);
    const da = sunDirFromParams(pa, new THREE.Vector3());
    const db = sunDirFromParams(pb, new THREE.Vector3());
    atmosphere.uSunDir.value.copy(da.lerp(db, t).normalize());
    atmosphere.uFogBaseY.value = frame.cameraPos.y - 30;
    this.mesh.position.copy(frame.cameraPos);
    void _a;
  }
}
