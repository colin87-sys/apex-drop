// APEX DROP — Dynamic Biome-Blended Alpine Sky Dome, Optical Sun Flare, Valley Cloud-Sea & Razor-Sharp Fractal Mountain Panorama

import { flightSky, vista } from './vista.js';
import * as THREE from 'three';
import {
  createCloudSeaTexture,
  createLensFlareRingTexture,
  createRadialGlowTexture,
} from './textures.js';

/** Multi-octave ridged multifractal noise along a seamless 360° circular ring */
function ridgedRingNoise(ang, seed) {
  let sum = 0;
  let amp = 0.54;
  let norm = 0;
  const freqs = [4, 9, 17, 29, 49];
  for (let o = 0; o < freqs.length; o++) {
    const f = freqs[o];
    const phase = seed * (o + 1.43) + o * 2.19;
    const n = Math.sin(ang * f + phase) * 0.62 + Math.cos(ang * (f + 1) - phase * 0.73) * 0.38;
    // Sharp ridge fold creates dramatic alpine Matterhorn-style peaks & glacial couloirs
    const ridge = 1.0 - Math.abs(n);
    sum += ridge * ridge * amp;
    norm += amp;
    amp *= 0.52;
  }
  return sum / norm;
}

export class SkyDome {
  constructor(scene) {
    this.group = new THREE.Group();
    scene.add(this.group);

    this.uniforms = {
      uTop: { value: new THREE.Color('#0a4eb8') },
      uMid: { value: new THREE.Color('#3b95ec') },
      uHorizon: { value: new THREE.Color('#b8dfff') },
      uSunDir: { value: new THREE.Vector3(0.42, 0.36, -0.83).normalize() },
      uSunColor: { value: new THREE.Color('#fff6d8') },
      uSunsetK: { value: 0.0 },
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
        uniform float uSunsetK;
        varying vec3 vWorldDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float valueNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        void main() {
          vec3 d = normalize(vWorldDir);
          float h = clamp(d.y, 0.0, 1.0);
          // Crisp alpine gradient that stays deep cobalt / twilight indigo in the upper sky
          vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.22, h));
          col = mix(col, uTop, smoothstep(0.16, 0.64, h));

          // Controlled solar glow & golden-hour horizon band (never whites-out the sky behind peaks!)
          vec3 sDir = normalize(uSunDir);
          float sunDot = max(dot(d, sDir), 0.0);
          float horizonBand = exp(-abs(d.y) * 9.0);
          col += uSunColor * pow(sunDot, 7.0) * (0.14 + uSunsetK * 0.32) * (0.35 + 0.65 * horizonBand);
          col += uSunColor * pow(sunDot, 36.0) * (0.28 + uSunsetK * 0.22);
          col += vec3(1.0, 0.99, 0.94) * pow(sunDot, 380.0) * 1.15;

          // Subtle high-altitude wispy sunlit cirrus streaks
          if (d.y > 0.05) {
            vec2 skyUv = d.xz / (d.y + 0.24) * 1.65;
            float wisp = valueNoise(skyUv * 1.45) * 0.6 + valueNoise(skyUv * 3.2 + vec2(4.2, 1.7)) * 0.4;
            float cloudMask = smoothstep(0.58, 0.86, wisp) * smoothstep(0.05, 0.24, d.y) * (1.0 - smoothstep(0.55, 0.9, d.y));
            vec3 cloudCol = mix(vec3(0.96, 0.98, 1.0), uSunColor * 1.12, 0.3 + pow(sunDot, 4.0) * 0.5 + uSunsetK * 0.45);
            col = mix(col, cloudCol, cloudMask * 0.34);
          }

          // Deep atmospheric below-horizon valley mist
          if (d.y < 0.0) {
            col = mix(uHorizon, uMid * 0.58, clamp(-d.y * 2.8, 0.0, 1.0));
          }
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1280, 32, 20), skyMat);
    this.group.add(this.dome);

    // Compact, crisp Multi-Ring Optical Sun Lens Flare (no sky white-out!)
    const sunCoreTex = createRadialGlowTexture('rgba(255, 252, 232, 0.96)', 'rgba(255, 205, 130, 0)');
    const sunHaloTex = createRadialGlowTexture('rgba(255, 205, 130, 0.45)', 'rgba(255, 150, 75, 0)');
    const flareRingTex = createLensFlareRingTexture();

    this.sunSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: sunCoreTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0.78,
        fog: false,
      })
    );
    this.sunSprite.scale.set(115, 115, 1);
    this.group.add(this.sunSprite);

    this.sunHaloSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: sunHaloTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0.32,
        fog: false,
      })
    );
    this.sunHaloSprite.scale.set(240, 205, 1);
    this.group.add(this.sunHaloSprite);

    this.flareRingA = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: flareRingTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0.3,
        fog: false,
      })
    );
    this.flareRingA.scale.set(110, 110, 1);
    this.group.add(this.flareRingA);

    this.flareRingB = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: flareRingTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0.2,
        fog: false,
      })
    );
    this.flareRingB.scale.set(64, 64, 1);
    this.group.add(this.flareRingB);

    // 2 Concentric Sculpted Fractal-Displaced Jagged Alpine Mountain Range Rings
    // fog: false keeps distant peaks RAZOR-SHARP instead of being erased into milky soup!
    this.innerMountainMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      vertexColors: true,
      emissive: 0x1a355c,
      emissiveIntensity: 0.14,
      flatShading: true,
      fog: false,
    });
    this.outerMountainMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      vertexColors: true,
      emissive: 0x2c568a,
      emissiveIntensity: 0.22,
      flatShading: true,
      fog: false,
    });
    this.mountainMat = this.innerMountainMat;
    this.mountainRing = this._buildMountainRing();
    this.group.add(this.mountainRing);

    // Low-lying Atmospheric Valley Cloud-Sea Plane far below the ridge (fog: false so cloud texture stays soft & crisp)
    this.cloudSeaMat = new THREE.MeshBasicMaterial({
      map: createCloudSeaTexture(),
      color: 0xdff0ff,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      fog: false,
    });
    this.cloudSea = new THREE.Mesh(new THREE.PlaneGeometry(2100, 2100), this.cloudSeaMat);
    this.cloudSea.rotation.x = -Math.PI / 2;
    this.cloudSea.position.y = -108;
    this.group.add(this.cloudSea);

    // Stylized sunlit high-altitude cumulus cloud banks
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
    this._white = new THREE.Color('#ffffff');
    this._sunsetAmber = new THREE.Color('#ff6e2b');
    this._sunsetDeep = new THREE.Color('#2c1c3d');
    this._canyonWarm = new THREE.Color('#e08a52');
    this._canyonTerracotta = new THREE.Color('#b84d24');
    this._alpineSkyTop = new THREE.Color('#0a4eb8');
    this._alpineSkyMid = new THREE.Color('#3b95ec');
    this._alpineSkyHor = new THREE.Color('#b8dfff');
    this._sunsetSkyTop = new THREE.Color('#141b4d');
    this._sunsetSkyMid = new THREE.Color('#d94b2b');
    this._sunsetSkyHor = new THREE.Color('#ffa142');
    this._flareRight = new THREE.Vector3();
    this._flareUp = new THREE.Vector3();
  }

  /** Builds a 360° towering fractal-displaced jagged alpine mountain range with baked aerial perspective & slate/snow vertex colors */
  _createMountainRangeRing({
    radius,
    ridgeDepth,
    baseY,
    minH,
    maxH,
    radialSegs,
    heightSegs,
    seed,
    material,
    isOuter = false,
  }) {
    const cols = radialSegs + 1;
    const rows = heightSegs + 1;
    const vertCount = cols * rows;
    const positions = new Float32Array(vertCount * 3);
    const colors = new Float32Array(vertCount * 3);
    const indices = [];

    // Precompute jagged summit height profile around 360°
    const crestHeights = new Float32Array(cols);
    const radialOffsets = new Float32Array(cols);
    for (let i = 0; i < cols; i++) {
      const ang = ((i % radialSegs) / radialSegs) * Math.PI * 2;
      const n = ridgedRingNoise(ang, seed);
      // Dramatic massif modulation + sharp jagged peak spires rising boldly into the sky
      const massif = 0.52 + 0.48 * Math.sin(ang * 4.0 + seed * 1.9);
      const sharp = Math.pow(n, 1.18) * massif;
      crestHeights[i] = minH + sharp * (maxH - minH);
      radialOffsets[i] = (ridgedRingNoise(ang + 0.5, seed + 19.3) - 0.5) * ridgeDepth * 0.65;
    }

    let pIdx = 0;
    for (let j = 0; j < rows; j++) {
      const v = j / heightSegs; // 0 = valley floor foot, 1 = jagged summit crest
      const vCurve = Math.pow(v, 1.12);
      for (let i = 0; i < cols; i++) {
        const ang = ((i % radialSegs) / radialSegs) * Math.PI * 2;
        // Bold rocky buttresses & deep glacial couloirs along the cliff faces
        const rib = Math.sin(ang * 21.0 + v * 5.0 + seed) * 0.55 + Math.cos(ang * 37.0 - v * 3.6) * 0.45;
        const faceDisplace = rib * (1.0 - v * 0.55) * v * (ridgeDepth * 0.32);

        const r = radius - ridgeDepth * (1.0 - v) + radialOffsets[i] * v + faceDisplace;
        const y = baseY + crestHeights[i] * vCurve + rib * 12.0 * v * (1.0 - v);

        positions[pIdx * 3] = Math.cos(ang) * r;
        positions[pIdx * 3 + 1] = y;
        positions[pIdx * 3 + 2] = Math.sin(ang) * r;
        pIdx++;
      }
    }

    // Winding chosen so normals point INWARD toward the camera/player
    for (let j = 0; j < heightSegs; j++) {
      for (let i = 0; i < radialSegs; i++) {
        const a = j * cols + i;
        const b = a + 1;
        const c = (j + 1) * cols + i;
        const d = c + 1;
        indices.push(a, b, d, a, d, c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    // High-contrast alpine vertex colors: dark rocky slate on steep cliffs, crisp sunlit snow on ridges,
    // and subtle baked alpine-blue aerial perspective on the outer ring!
    const normAttr = geo.attributes.normal;
    const slateDark = new THREE.Color(isOuter ? '#2d4568' : '#18202c');
    const slateMid = new THREE.Color(isOuter ? '#486894' : '#324056');
    const valleyMist = new THREE.Color(isOuter ? '#7ea9d6' : '#6b8eb5');
    const snowCrisp = new THREE.Color(isOuter ? '#d8ecff' : '#f7fbff');
    const snowSunRim = new THREE.Color('#fff1d4');
    const tmpCol = new THREE.Color();

    const sunRefX = 0.38;
    const sunRefZ = -0.84;

    for (let j = 0; j < rows; j++) {
      const v = j / heightSegs;
      for (let i = 0; i < cols; i++) {
        const idx = j * cols + i;
        const nx = normAttr.getX(idx);
        const ny = normAttr.getY(idx);
        const nz = normAttr.getZ(idx);
        const y = positions[idx * 3 + 1];

        // Steep cliff faces expose dark craggy slate; high crests & upward slopes hold bright sunlit snow!
        const elevNorm = THREE.MathUtils.clamp((y - baseY) / maxH, 0, 1);
        const snowFactor = THREE.MathUtils.smoothstep(ny * 1.15 + elevNorm * 0.38 + v * 0.22, 0.62, 0.96);

        const rockMix = THREE.MathUtils.clamp(ny * 1.45, 0, 1);
        tmpCol.copy(slateDark).lerp(slateMid, rockMix);
        tmpCol.lerp(snowCrisp, snowFactor);

        // Warm sunlit rim accent on sun-facing ridges
        const sunFacing = Math.max(0, nx * sunRefX + nz * sunRefZ);
        if (sunFacing > 0.12 && v > 0.4) {
          tmpCol.lerp(snowSunRim, sunFacing * v * 0.34);
        }

        // Subtle mist only at the lowest valley skirt so mid-peaks & summits stay razor-sharp
        if (v < 0.26) {
          const mistK = 1.0 - v / 0.26;
          tmpCol.lerp(valleyMist, mistK * mistK * 0.68);
        }

        colors[idx * 3] = tmpCol.r;
        colors[idx * 3 + 1] = tmpCol.g;
        colors[idx * 3 + 2] = tmpCol.b;
      }
    }
    geo.attributes.color.needsUpdate = true;

    return new THREE.Mesh(geo, material);
  }

  _buildMountainRing() {
    const g = new THREE.Group();

    // Inner towering jagged alpine range — razor-sharp dark slate cliffs & sunlit snowy arêtes
    const innerRange = this._createMountainRangeRing({
      radius: 500,
      ridgeDepth: 120,
      baseY: -105,
      minH: 85,
      maxH: 315,
      radialSegs: 144,
      heightSegs: 7,
      seed: 1.7,
      material: this.innerMountainMat,
      isOuter: false,
    });

    // Outer colossal distant massif — crisp alpine-blue aerial perspective rising behind the inner peaks
    const outerRange = this._createMountainRangeRing({
      radius: 820,
      ridgeDepth: 175,
      baseY: -115,
      minH: 155,
      maxH: 470,
      radialSegs: 128,
      heightSegs: 6,
      seed: 5.3,
      material: this.outerMountainMat,
      isOuter: true,
    });

    g.add(innerRange, outerRange);
    return g;
  }

  _buildClouds() {
    const g = new THREE.Group();
    const puffGeo = new THREE.IcosahedronGeometry(1, 1);
    for (let i = 0; i < 14; i++) {
      const cg = new THREE.Group();
      const ang = (i / 14) * Math.PI * 2 + 0.3;
      const dist = 410 + (i % 4) * 95;
      const y = 175 + (i % 3) * 48;
      cg.position.set(Math.cos(ang) * dist, y, Math.sin(ang) * dist);
      cg.rotation.y = -ang;

      for (let p = 0; p < 4; p++) {
        const m = new THREE.Mesh(puffGeo, this.cloudMat);
        const offset = (p - 1.5) * 24;
        const centerBoost = p === 1 || p === 2 ? 1.0 : 0.65;
        m.position.set(offset, p === 1 ? 6 : p === 2 ? 4 : -1, (p % 2) * 9);
        m.scale.set(25 * centerBoost + 8, 8.5 * centerBoost + 3, 14 * centerBoost + 5);
        cg.add(m);
      }
      g.add(cg);
    }
    return g;
  }

  update(cameraPos, biomeInfo, sunLight, hemiLight, fog) {
    // Keep sky centered on camera so horizon feels infinite!
    this.group.position.set(cameraPos.x, cameraPos.y - 25, cameraPos.z);
    // Boss run-ins open the valley: the ranges sink and flatten so the landmark peak stands clear
    const fh = flightSky.hide;
    const vo = fh > 0 ? Math.max(vista.open, fh) : vista.open;
    if (this.cloudSea && (this._flightHide || 0) !== fh) {
      // flight: the cloud sea fades out with the ranges (the flight brings its own, fixed in the world)
      this._flightHide = fh;
      this.cloudSeaMat.opacity = 0.65 * (1 - fh);
      this.cloudSea.visible = fh < 0.999;
    }
    if (this.mountainRing && this._vistaOpen !== vo) {
      this._vistaOpen = vo;
      const [inner, outer] = this.mountainRing.children;
      inner.position.y = -230 * vo;
      inner.scale.y = 1 - 0.35 * vo;
      outer.position.y = -300 * vo;
      outer.scale.y = 1 - 0.3 * vo;
      this.mountainRing.visible = vo < 0.999;
    }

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

    const alpineK = (a.id === 'alpine' ? 1 : 0) * (1 - t) + (b.id === 'alpine' ? 1 : 0) * t;
    const sunsetK = (a.id === 'sunset' ? 1 : 0) * (1 - t) + (b.id === 'sunset' ? 1 : 0) * t;
    const canyonK = (a.id === 'canyon' ? 1 : 0) * (1 - t) + (b.id === 'canyon' ? 1 : 0) * t;
    this.uniforms.uSunsetK.value = sunsetK;

    // Deepen Bluebird Snowpark to rich cobalt alpine sky & Sunset Stadium to twilight indigo + blazing vermilion!
    if (alpineK > 0.001) {
      this.uniforms.uTop.value.lerp(this._alpineSkyTop, alpineK);
      this.uniforms.uMid.value.lerp(this._alpineSkyMid, alpineK);
      this.uniforms.uHorizon.value.lerp(this._alpineSkyHor, alpineK);
    }
    if (sunsetK > 0.001) {
      this.uniforms.uTop.value.lerp(this._sunsetSkyTop, sunsetK);
      this.uniforms.uMid.value.lerp(this._sunsetSkyMid, sunsetK);
      this.uniforms.uHorizon.value.lerp(this._sunsetSkyHor, sunsetK);
    }

    const sunDir = this.uniforms.uSunDir.value;
    sunDir.set(0.38, 0.38 - sunsetK * 0.22, -0.84).normalize();

    // Position compact sun disc, subtle warm halo & chromatic optical flare rings
    this.sunSprite.position.copy(sunDir).multiplyScalar(780);
    this.sunHaloSprite.position.copy(sunDir).multiplyScalar(790);
    this.sunHaloSprite.material.color.copy(this.uniforms.uSunColor.value);
    this.sunHaloSprite.material.opacity = 0.28 + sunsetK * 0.22;

    this._flareRight.set(sunDir.z, 0, -sunDir.x).normalize();
    this._flareUp.crossVectors(this._flareRight, sunDir).normalize();
    this.flareRingA.position
      .copy(sunDir)
      .multiplyScalar(740)
      .addScaledVector(this._flareRight, -105)
      .addScaledVector(this._flareUp, -44);
    this.flareRingB.position
      .copy(sunDir)
      .multiplyScalar(720)
      .addScaledVector(this._flareRight, -195)
      .addScaledVector(this._flareUp, -84);
    this.flareRingA.material.opacity = 0.24 + sunsetK * 0.16;
    this.flareRingB.material.opacity = 0.16 + sunsetK * 0.12;

    // Sync scene lighting & fog cleanly
    if (fog) {
      blendColor(a.fogColor, b.fogColor, fog.color);
      // flight: thinner haze so the valley and the far ranges read from the top of the cliff
      if (fh > 0 || this._fogBase !== undefined) {
        if (this._fogBase === undefined) this._fogBase = fog.density;
        fog.density = this._fogBase * (1 - 0.5 * fh);
      }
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

    // Razor-sharp dramatic mountain lighting: crisp snow-vs-slate in Alpine, dark-vs-alpenglow in Sunset, warm sandstone in Canyon!
    this.innerMountainMat.color
      .copy(this._white)
      .lerp(this._sunsetAmber, sunsetK * 0.45)
      .lerp(this._canyonWarm, canyonK * 0.55);
    this.innerMountainMat.emissive
      .copy(this._alpineSkyTop)
      .lerp(this._sunsetDeep, sunsetK * 0.85)
      .lerp(this._canyonTerracotta, canyonK * 0.7);
    this.innerMountainMat.emissiveIntensity = 0.12 + sunsetK * 0.12;

    this.outerMountainMat.color
      .copy(this._white)
      .lerp(this.uniforms.uHorizon.value, 0.22)
      .lerp(this._sunsetAmber, sunsetK * 0.42)
      .lerp(this._canyonWarm, canyonK * 0.45);
    this.outerMountainMat.emissive
      .copy(this.uniforms.uMid.value)
      .lerp(this._sunsetAmber, sunsetK * 0.55);
    this.outerMountainMat.emissiveIntensity = 0.18 + sunsetK * 0.16;

    // Tint atmospheric valley cloud-sea & high clouds with horizon + golden sun warmth
    this.cloudSeaMat.color
      .copy(this.uniforms.uHorizon.value)
      .lerp(this.uniforms.uSunColor.value, 0.2 + sunsetK * 0.4);
    this.cloudMat.color
      .copy(this.uniforms.uSunColor.value)
      .lerp(this._white, 0.55 - sunsetK * 0.22);
  }
}
