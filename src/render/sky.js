// APEX DROP — Dynamic Biome-Blended Alpine Sky Dome, Sun Flare & Mountain Panorama

import * as THREE from 'three';
import { createRadialGlowTexture } from './textures.js';

export class SkyDome {
  constructor(scene) {
    this.group = new THREE.Group();
    scene.add(this.group);

    this.uniforms = {
      uTop: { value: new THREE.Color('#0d63d8') },
      uMid: { value: new THREE.Color('#58b4ff') },
      uHorizon: { value: new THREE.Color('#dff3ff') },
      uSunDir: { value: new THREE.Vector3(0.42, 0.36, -0.83).normalize() },
      uSunColor: { value: new THREE.Color('#fff6d8') },
    };

    const skyMat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        varying vec3 vWorldDir;

        void main() {
          vec3 d = normalize(vWorldDir);
          float h = clamp(d.y, 0.0, 1.0);
          vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
          col = mix(col, uTop, smoothstep(0.22, 0.78, h));

          // Warm horizon atmospheric glow
          float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
          col += uSunColor * pow(sunDot, 12.0) * 0.35;
          col += vec3(1.0, 0.99, 0.94) * pow(sunDot, 220.0) * 1.1;

          // Subtle below-horizon mist
          if (d.y < 0.0) {
            col = mix(uHorizon, uMid * 0.65, clamp(-d.y * 3.0, 0.0, 1.0));
          }
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1200, 28, 18), skyMat);
    this.group.add(this.dome);

    // Bright backlit Sun flare sprite (inspired by Steep's alpine bluebird sun!)
    const flareMat = new THREE.SpriteMaterial({
      map: createRadialGlowTexture('rgba(255, 250, 225, 0.95)', 'rgba(255, 210, 140, 0)'),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.75,
    });
    this.sunSprite = new THREE.Sprite(flareMat);
    this.sunSprite.scale.set(220, 220, 1);
    this.group.add(this.sunSprite);

    // Towering distant jagged mountain panorama ring (surrounds horizon cleanly!)
    this.mountainMat = new THREE.MeshLambertMaterial({
      color: 0xdbeeff,
      emissive: 0x3b6fa8,
      emissiveIntensity: 0.25,
      flatShading: true,
      fog: true,
    });
    this.mountainRing = this._buildMountainRing();
    this.group.add(this.mountainRing);

    // Stylized sunlit clouds floating high in sky
    this.cloudMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.72,
      fog: false,
    });
    this.clouds = this._buildClouds();
    this.group.add(this.clouds);

    this._tmpA = new THREE.Color();
    this._tmpB = new THREE.Color();
  }

  _buildMountainRing() {
    const g = new THREE.Group();
    const peakCount = 32;
    const capMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: true });
    for (let i = 0; i < peakCount; i++) {
      const ang = (i / peakCount) * Math.PI * 2;
      const dist = 480 + (i % 3) * 95;
      const h = 150 + ((i * 83) % 200);
      const r = 85 + ((i * 41) % 70);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5), this.mountainMat);
      cone.position.set(Math.cos(ang) * dist, h * 0.28 - 85, Math.sin(ang) * dist);
      cone.rotation.y = i * 0.85;
      g.add(cone);

      // Sunlit snow cap on tallest alpine summits!
      if (h > 200) {
        const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.36, h * 0.34, 5), capMat);
        cap.position.set(cone.position.x, cone.position.y + h * 0.34, cone.position.z);
        cap.rotation.y = cone.rotation.y;
        g.add(cap);
      }
    }
    return g;
  }

  _buildClouds() {
    const g = new THREE.Group();
    const puffGeo = new THREE.DodecahedronGeometry(1, 0);
    for (let i = 0; i < 16; i++) {
      const cg = new THREE.Group();
      const ang = (i / 16) * Math.PI * 2 + 0.3;
      const dist = 360 + (i % 4) * 90;
      const y = 135 + (i % 3) * 48;
      cg.position.set(Math.cos(ang) * dist, y, Math.sin(ang) * dist);

      for (let p = 0; p < 3; p++) {
        const m = new THREE.Mesh(puffGeo, this.cloudMat);
        m.position.set((p - 1) * 28, (p === 1 ? 6 : 0), (p % 2) * 8);
        m.scale.set(28 + (p === 1 ? 14 : 0), 12 + (p === 1 ? 5 : 0), 16);
        cg.add(m);
      }
      g.add(cg);
    }
    return g;
  }

  update(cameraPos, biomeInfo, sunLight, hemiLight, fog) {
    // Keep sky centered on camera so horizon feels infinite!
    this.group.position.set(cameraPos.x, cameraPos.y - 25, cameraPos.z);

    const a = biomeInfo.biome;
    const b = biomeInfo.nextBiome;
    const t = biomeInfo.blend;

    const blendColor = (hexA, hexB, out) => {
      this._tmpA.set(hexA);
      this._tmpB.set(hexB);
      out.copy(this._tmpA).lerp(this._tmpB, t);
    };

    blendColor(a.skyTop, b.skyTop, this.uniforms.uTop.value);
    blendColor(a.skyMid, b.skyMid, this.uniforms.uMid.value);
    blendColor(a.skyHorizon, b.skyHorizon, this.uniforms.uHorizon.value);
    blendColor(a.sunColor, b.sunColor, this.uniforms.uSunColor.value);

    // Lower sun angle gracefully during Sunset Stadium biome for Steep-style golden hour!
    const isSunsetA = a.id === 'sunset' ? 1 : 0;
    const isSunsetB = b.id === 'sunset' ? 1 : 0;
    const sunsetK = isSunsetA * (1 - t) + isSunsetB * t;
    const sunDir = this.uniforms.uSunDir.value;
    sunDir.set(0.38, 0.38 - sunsetK * 0.22, -0.84).normalize();
    this.sunSprite.position.copy(sunDir).multiplyScalar(780);

    // Sync scene lighting & fog cleanly
    if (fog) {
      blendColor(a.fogColor, b.fogColor, fog.color);
    }
    if (sunLight) {
      sunLight.color.copy(this.uniforms.uSunColor.value);
      sunLight.position.set(
        cameraPos.x + sunDir.x * 160,
        cameraPos.y + sunDir.y * 160 + 40,
        cameraPos.z + sunDir.z * 160
      );
      sunLight.target.position.set(cameraPos.x, cameraPos.y - 10, cameraPos.z - 55);
      sunLight.target.updateMatrixWorld();
    }
    if (hemiLight) {
      blendColor(a.ambientColor, b.ambientColor, hemiLight.color);
      blendColor(a.wallColor, b.wallColor, hemiLight.groundColor);
    }

    // Tint distant peaks gently toward horizon color
    this.mountainMat.color.copy(this.uniforms.uHorizon.value).lerp(new THREE.Color('#ffffff'), 0.25);
    this.mountainMat.emissive.copy(this.uniforms.uMid.value);
    this.cloudMat.color.copy(this.uniforms.uSunColor.value).lerp(new THREE.Color('#ffffff'), 0.55);
  }
}
