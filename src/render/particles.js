// APEX DROP — Volumetric Powder/Dust Plumes, Velocity-Stretched Sparks, Ambient Flurries & 3D Speed Streaks

import { rushOf, rushStreak, rushStreakN, rushTrail } from './rush.js';
import * as THREE from 'three';

const MAX_PUFFS = 640;
const MAX_SPARKS = 320;
const AMBIENT_COUNT = 360;
const STREAK_COUNT = 34;

const AMBIENT_BOX_X = 44;
const AMBIENT_BOX_Y = 24;
const AMBIENT_BOX_Z = 48;

function createPuffTexture() {
  if (typeof document === 'undefined') return null;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, size, size);

  // Layered organic soft radial puffs for volumetric snow/dust billow
  const lobes = [
    { x: 0.5, y: 0.5, r: 0.48, a: 0.72 },
    { x: 0.38, y: 0.44, r: 0.34, a: 0.45 },
    { x: 0.63, y: 0.47, r: 0.32, a: 0.42 },
    { x: 0.52, y: 0.62, r: 0.31, a: 0.38 },
    { x: 0.46, y: 0.35, r: 0.28, a: 0.35 },
  ];

  for (const l of lobes) {
    const cx = l.x * size;
    const cy = l.y * size;
    const rad = l.r * size;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
    g.addColorStop(0, `rgba(255,255,255,${l.a})`);
    g.addColorStop(0.45, `rgba(255,255,255,${l.a * 0.55})`);
    g.addColorStop(0.78, `rgba(255,255,255,${l.a * 0.14})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createSparkTexture() {
  if (typeof document === 'undefined') return null;
  const w = 128;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w * 0.5, h * 0.5);
  ctx.scale(1.0, 0.42);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.48);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.28, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.65, 'rgba(255,255,255,0.22)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(-w * 0.5, -w * 0.5, w, w);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createFlurryTexture() {
  if (typeof document === 'undefined') return null;
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const g = ctx.createRadialGradient(size * 0.5, size * 0.5, 0, size * 0.5, size * 0.5, size * 0.48);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.72)');
  g.addColorStop(0.75, 'rgba(255,255,255,0.16)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createStreakTexture() {
  if (typeof document === 'undefined') return null;
  const w = 128;
  const h = 32;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, w, h);
  const gradX = ctx.createLinearGradient(0, 0, w, 0);
  gradX.addColorStop(0, 'rgba(255,255,255,0)');
  gradX.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  gradX.addColorStop(0.82, 'rgba(255,255,255,0.95)');
  gradX.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradX;
  ctx.fillRect(0, 0, w, h);

  // Taper vertical edges softly
  ctx.globalCompositeOperation = 'destination-in';
  const gradY = ctx.createLinearGradient(0, 0, 0, h);
  gradY.addColorStop(0, 'rgba(255,255,255,0)');
  gradY.addColorStop(0.5, 'rgba(255,255,255,1)');
  gradY.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradY;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function wrapCoord(v, center, span) {
  const half = span * 0.5;
  let d = v - center;
  if (d > half) d -= Math.ceil((d - half) / span) * span;
  else if (d < -half) d += Math.ceil((-half - d) / span) * span;
  return center + d;
}

function smooth01(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export class ParticleSystem {
  constructor(scene) {
    this.scene = scene;
    this._camera = null;
    this.tmpColor = new THREE.Color();
    this.tmpVecA = new THREE.Vector3();
    this.tmpVecB = new THREE.Vector3();
    this.tmpQuat = new THREE.Quaternion();
    this.tmpMat = new THREE.Matrix4();
    this.tmpScale = new THREE.Vector3();
    this.xAxis = new THREE.Vector3(1, 0, 0);

    this.time = 0;
    this.currentSurface = 'snow';
    this.currentBiomeId = 'alpine';
    this.targetSpeedIntensity = 0;
    this.speedIntensity = 0;
    this.targetBoostGlow = 0;
    this.boostGlow = 0;
    this.targetApexGlow = 0;
    this.apexGlow = 0;
    this.lastRiderPos = new THREE.Vector3(0, 0, 0);
    this._emittedThisFrame = false;

    this._initPuffs(scene);
    this._initSparks(scene);
    this._initAmbientFlurries(scene);
    this._initSpeedStreaks(scene);
    this._initAirStreaks(scene);
  }

  _getCamera(explicitCamera) {
    if (explicitCamera) {
      this._camera = explicitCamera;
      return explicitCamera;
    }
    if (this._camera) return this._camera;
    if (this.scene && this.scene.children) {
      for (let i = 0; i < this.scene.children.length; i++) {
        if (this.scene.children[i].isCamera) {
          this._camera = this.scene.children[i];
          return this._camera;
        }
      }
    }
    return null;
  }

  // ---------- 1. Volumetric Soft Billowing Powder / Dust Plumes ----------
  _initPuffs(scene) {
    this.puffPool = [];
    this.puffCursor = 0;

    this.puffPositions = new Float32Array(MAX_PUFFS * 3);
    this.puffColors = new Float32Array(MAX_PUFFS * 3);
    this.puffSizes = new Float32Array(MAX_PUFFS);
    this.puffAlphas = new Float32Array(MAX_PUFFS);
    this.puffRots = new Float32Array(MAX_PUFFS);

    for (let i = 0; i < MAX_PUFFS; i++) {
      this.puffPool.push({
        alive: false,
        life: 0,
        maxLife: 1,
        x: 0,
        y: -9999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        size: 1,
        grow: 1.8,
        alpha: 0.7,
        gravity: 8,
        drag: 1.8,
        rot: 0,
        spin: 0,
        r: 1,
        g: 1,
        b: 1,
      });
      this.puffPositions[i * 3 + 1] = -9999;
      this.puffSizes[i] = 0;
      this.puffAlphas[i] = 0;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.puffPositions, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.puffColors, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.puffSizes, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.puffAlphas, 1));
    geo.setAttribute('aRot', new THREE.BufferAttribute(this.puffRots, 1));

    const puffTex = createPuffTexture();
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: puffTex },
        uHasMap: { value: puffTex ? 1.0 : 0.0 },
        uPixelRatio: { value: Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2) },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aAlpha;
        attribute float aRot;
        uniform float uPixelRatio;
        varying vec3 vColor;
        varying float vAlpha;
        varying float vRot;

        void main() {
          vColor = aColor;
          vRot = aRot;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          float dist = -mvPos.z;
          // Smoothly fade out any puff approaching the camera lens so it never obscures vision
          float nearFade = smoothstep(1.4, 3.0, dist);
          vAlpha = aAlpha * nearFade;
          gl_Position = projectionMatrix * mvPos;
          float ptSize = aSize * uPixelRatio * (410.0 / max(1.2, dist));
          gl_PointSize = clamp(ptSize, 0.0, 340.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform float uHasMap;
        varying vec3 vColor;
        varying float vAlpha;
        varying float vRot;

        void main() {
          if (vAlpha <= 0.005) discard;
          vec2 uv = gl_PointCoord - 0.5;
          float c = cos(vRot);
          float s = sin(vRot);
          vec2 ruv = vec2(uv.x * c - uv.y * s, uv.x * s + uv.y * c) + 0.5;
          float shapeAlpha = 1.0;
          if (uHasMap > 0.5) {
            shapeAlpha = texture2D(uMap, ruv).a;
          } else {
            shapeAlpha = smoothstep(0.5, 0.05, length(uv));
          }
          float finalAlpha = shapeAlpha * vAlpha;
          if (finalAlpha <= 0.005) discard;
          gl_FragColor = vec4(vColor, finalAlpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.NormalBlending,
    });

    this.puffPoints = new THREE.Points(geo, mat);
    this.puffPoints.frustumCulled = false;
    this.puffPoints.renderOrder = 4;
    scene.add(this.puffPoints);
  }

  // ---------- 2. Additive Velocity-Stretched Glowing Sparks & Jet Exhaust ----------
  _initSparks(scene) {
    this.sparkPool = [];
    this.sparkCursor = 0;

    const sparkGeo = new THREE.PlaneGeometry(1.0, 0.34);
    const sparkTex = createSparkTexture();
    const sparkMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: sparkTex,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });

    this.sparkMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, MAX_SPARKS);
    this.sparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.sparkMesh.frustumCulled = false;
    this.sparkMesh.renderOrder = 5;

    const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < MAX_SPARKS; i++) {
      this.sparkPool.push({
        alive: false,
        life: 0,
        maxLife: 1,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        size: 1,
        stretch: 1.6,
        gravity: 16,
        r: 1,
        g: 1,
        b: 1,
        boost: 1.5,
      });
      this.sparkMesh.setMatrixAt(i, zeroMat);
      this.sparkMesh.setColorAt(i, this.tmpColor.setRGB(0, 0, 0));
    }
    this.sparkMesh.instanceMatrix.needsUpdate = true;
    if (this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;
    scene.add(this.sparkMesh);
  }

  // ---------- 3. Ambient Drifting Alpine Snow Flurries / Canyon Dust Motes ----------
  _initAmbientFlurries(scene) {
    this.ambientPositions = new Float32Array(AMBIENT_COUNT * 3);
    this.ambientSeeds = new Float32Array(AMBIENT_COUNT * 4); // speed, phase, size, driftX

    for (let i = 0; i < AMBIENT_COUNT; i++) {
      this.ambientPositions[i * 3] = (Math.random() - 0.5) * AMBIENT_BOX_X;
      this.ambientPositions[i * 3 + 1] = (Math.random() - 0.5) * AMBIENT_BOX_Y;
      this.ambientPositions[i * 3 + 2] = (Math.random() - 0.5) * AMBIENT_BOX_Z;
      this.ambientSeeds[i * 4] = 0.65 + Math.random() * 0.95; // fall/drift rate
      this.ambientSeeds[i * 4 + 1] = Math.random() * Math.PI * 2; // swirl phase
      this.ambientSeeds[i * 4 + 2] = 0.38 + Math.random() * 0.46; // crisp visible flake size
      this.ambientSeeds[i * 4 + 3] = (Math.random() - 0.5) * 2.6; // cross-wind bias
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.ambientPositions, 3));
    const aScale = new Float32Array(AMBIENT_COUNT);
    for (let i = 0; i < AMBIENT_COUNT; i++) aScale[i] = this.ambientSeeds[i * 4 + 2];
    geo.setAttribute('aSize', new THREE.BufferAttribute(aScale, 1));

    const flurryTex = createFlurryTexture();
    this.ambientColor = new THREE.Color('#f5fbff');
    this.ambientTargetColor = new THREE.Color('#f5fbff');

    this.ambientMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: flurryTex },
        uHasMap: { value: flurryTex ? 1.0 : 0.0 },
        uColor: { value: this.ambientColor },
        uOpacity: { value: 0.88 },
        uPixelRatio: { value: Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2) },
      },
      vertexShader: /* glsl */ `
        attribute float aSize;
        uniform float uPixelRatio;
        varying float vAlpha;

        void main() {
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          float dist = -mvPos.z;
          // Crisp foreground snow flurries while avoiding lens-clipping
          float nearFade = smoothstep(1.2, 2.6, dist);
          float farFade = 1.0 - smoothstep(24.0, 36.0, dist);
          vAlpha = nearFade * farFade;
          gl_Position = projectionMatrix * mvPos;
          gl_PointSize = clamp(aSize * uPixelRatio * (220.0 / max(1.3, dist)), 2.0, 26.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform float uHasMap;
        uniform vec3 uColor;
        uniform float uOpacity;
        varying float vAlpha;

        void main() {
          if (vAlpha <= 0.01) discard;
          float mask = uHasMap > 0.5
            ? texture2D(uMap, gl_PointCoord).a
            : smoothstep(0.5, 0.05, length(gl_PointCoord - 0.5));
          float a = mask * vAlpha * uOpacity;
          if (a <= 0.01) discard;
          gl_FragColor = vec4(uColor, a);
        }
      `,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.NormalBlending,
    });

    this.ambientPoints = new THREE.Points(geo, this.ambientMat);
    this.ambientPoints.frustumCulled = false;
    this.ambientPoints.renderOrder = 3;
    scene.add(this.ambientPoints);
  }

  // ---------- 4. Subtle 3D Peripheral Speed-Streak Lines (Camera-Space) ----------
  _initSpeedStreaks(scene) {
    this.streakGroup = new THREE.Group();
    this.streakGroup.visible = false;
    this.streakGroup.frustumCulled = false;

    const streakGeo = new THREE.PlaneGeometry(1.0, 0.055);
    const streakTex = createStreakTexture();
    this.streakColor = new THREE.Color('#e8f8ff');
    this.streakMat = new THREE.MeshBasicMaterial({
      color: this.streakColor,
      map: streakTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });

    this.streakMesh = new THREE.InstancedMesh(streakGeo, this.streakMat, STREAK_COUNT);
    this.streakMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.streakMesh.frustumCulled = false;
    this.streakMesh.renderOrder = 10;

    this.streaks = [];
    for (let i = 0; i < STREAK_COUNT; i++) {
      // Distribute evenly around outer frustum ring, keeping center sightline 100% clear
      const angle = (i / STREAK_COUNT) * Math.PI * 2 + (Math.random() - 0.5) * 0.16;
      const radius = 4.2 + Math.random() * 2.8;
      this.streaks.push({
        angle,
        radius,
        z: -2.0 - Math.random() * 14.0,
        speed: 24 + Math.random() * 18,
        length: 1.5 + Math.random() * 2.0,
      });
    }

    this.streakGroup.add(this.streakMesh);
    scene.add(this.streakGroup);
  }

  // ---------- Public Spawn API (Backwards-Compatible + Volumetric Upgrades) ----------
  spawn({
    x,
    y,
    z,
    vx = 0,
    vy = 0,
    vz = 0,
    color = 0xffffff,
    size = 1,
    life = 0.55,
    gravity = 14,
    spin = 4,
    kind = 'puff',
    alpha = 0.62,
    grow = 1.65,
    drag = 1.6,
    stretch = 1.8,
    boost = 1.45,
  }) {
    this.tmpColor.set(color);

    if (kind === 'spark') {
      const s = this.sparkPool[this.sparkCursor];
      this.sparkCursor = (this.sparkCursor + 1) % MAX_SPARKS;
      s.alive = true;
      s.life = life;
      s.maxLife = life;
      s.x = x;
      s.y = y;
      s.z = z;
      s.vx = vx;
      s.vy = vy;
      s.vz = vz;
      s.size = Math.min(1.8, size);
      s.stretch = stretch;
      s.gravity = gravity;
      s.r = this.tmpColor.r;
      s.g = this.tmpColor.g;
      s.b = this.tmpColor.b;
      s.boost = boost;
      return;
    }

    const p = this.puffPool[this.puffCursor];
    this.puffCursor = (this.puffCursor + 1) % MAX_PUFFS;
    p.alive = true;
    p.life = life;
    p.maxLife = life;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.size = Math.min(6.0, size);
    p.grow = grow;
    p.alpha = alpha;
    p.gravity = gravity;
    p.drag = drag;
    p.rot = Math.random() * Math.PI * 2;
    p.spin = spin;
    p.r = this.tmpColor.r;
    p.g = this.tmpColor.g;
    p.b = this.tmpColor.b;
  }

  burst(x, y, z, count, { color = 0xffffff, speed = 8, up = 6, size = 0.9, life = 0.55, gravity = 18 } = {}) {
    // Check if color is vivid/emissive (sparks) vs neutral/earthy (puffs)
    this.tmpColor.set(color);
    const maxC = Math.max(this.tmpColor.r, this.tmpColor.g, this.tmpColor.b);
    const minC = Math.min(this.tmpColor.r, this.tmpColor.g, this.tmpColor.b);
    const sat = maxC > 0.001 ? (maxC - minC) / maxC : 0;

    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.75) * speed;
      // Bias Z gently forward/sideways so burst particles NEVER fly straight into the chase camera lens!
      const vz = Math.min(-0.8, Math.sin(ang) * spd * 0.45 - 3.8);
      const vx = Math.cos(ang) * spd;
      const vy = up * (0.35 + Math.random() * 0.8);

      const spawnAsSpark = sat > 0.32 ? i % 3 !== 0 : i % 4 === 0;
      if (spawnAsSpark) {
        this.spawn({
          kind: 'spark',
          x: x + (Math.random() - 0.5) * 0.6,
          y: y + Math.random() * 0.5,
          z: z - 0.5 + (Math.random() - 0.5) * 0.5,
          vx: vx * 1.15,
          vy: vy * 1.05,
          vz: vz * 1.1,
          color,
          size: size * (0.45 + Math.random() * 0.45),
          life: life * (0.55 + Math.random() * 0.4),
          gravity: gravity * 0.9,
          stretch: 2.0,
          boost: sat > 0.32 ? 1.8 : 1.15,
        });
      } else {
        this.spawn({
          kind: 'puff',
          x: x + (Math.random() - 0.5) * 0.75,
          y: y + Math.random() * 0.55,
          z: z - 0.45 + (Math.random() - 0.5) * 0.55,
          vx: vx * 0.75,
          vy: vy * 0.72,
          vz,
          color,
          size: size * (0.85 + Math.random() * 0.65),
          life: life * (0.7 + Math.random() * 0.45),
          gravity: gravity * 0.45,
          spin: (Math.random() - 0.5) * 4.5,
          alpha: 0.56,
          grow: 1.75,
          drag: 2.1,
        });
      }
    }
  }

  /** Ribbons in these colours trail off the wingtips for `t` s (a balloon pop). */
  popRibbons(cols, t = 1) {
    this._ribbon = { cols: cols.length ? cols : [0xffffff], t, k: 0 };
  }

  emitContinuous(game, riderPos, dt) {
    this._emittedThisFrame = true;
    // the rider's own velocity (a flight's wingtip trails ride along with it)
    if (!this._riderVel) this._riderVel = new THREE.Vector3();
    if (dt > 1e-4 && this._hadRider) {
      const vx = (riderPos.x - this.lastRiderPos.x) / dt, vy = (riderPos.y - this.lastRiderPos.y) / dt, vz = (riderPos.z - this.lastRiderPos.z) / dt;
      // (smoothed, and kept as it was on a frame where the sim did not step and the rider did not
      // move: a zero there would leave that frame's sparks standing in the air)
      const moved = riderPos.distanceToSquared(this.lastRiderPos) > 1e-8;
      if (moved && vx * vx + vy * vy + vz * vz < 300 * 300) {
        const k = Math.min(1, dt * 8);
        this._riderVel.x += (vx - this._riderVel.x) * k;
        this._riderVel.y += (vy - this._riderVel.y) * k;
        this._riderVel.z += (vz - this._riderVel.z) * k;
      }
    }
    this._hadRider = true;
    this.lastRiderPos.copy(riderPos);

    const biome = game.getBiomeInfo().biome;
    const surface = biome.surface;
    this.currentSurface = surface;
    this.currentBiomeId = biome.id;

    // Speed-streak intensity: fades in smoothly above 125 km/h (34.72 m/s), surges on Boost & APEX!
    const kmh = game.speed * 3.6;
    const baseSpeedFactor = Math.max(0, Math.min(1, (kmh - 125) / 95));
    const boostAdd = game.boosting ? 0.30 : 0;
    const apexAdd = game.apexActiveT > 0 ? 0.22 : 0;
    this.targetSpeedIntensity = Math.min(0.85, baseSpeedFactor + (kmh > 110 ? boostAdd + apexAdd : apexAdd * 0.6));
    // flight: streaks read RUSH, never the forward pace (FEEL 4.2 A)
    const rush = rushOf(game);
    this.flightRush = rush;
    this.streamK = game.fl ? game.fl.streamK || 0 : 0;
    if (rush !== null) this.targetSpeedIntensity = rushStreak(rush);
    this.targetBoostGlow = game.boosting ? 0.75 : 0.0;
    this.targetApexGlow = game.apexActiveT > 0 ? 0.42 : 0.0;

    // FEVER (flight, lap 3): a gold trail of sparks off the suit
    if (game.fl && game.fl.fever > 0) {
      this._feverAcc = (this._feverAcc || 0) + dt * 60;
      while (this._feverAcc >= 1) {
        this._feverAcc -= 1;
        this.burst(riderPos.x, riderPos.y + 0.4, riderPos.z, 2, { color: Math.random() < 0.5 ? 0xffd23f : 0xffb02e, speed: 2.5, up: 0.5, size: 0.7, life: 0.7, gravity: 0 });
      }
    }

    // 1. Massive Billowing Terracotta Canyon Dust Clouds & Alpine Snow Powder Roost!
    if (game.mode === 'ground' && game.speed > 14) {
      const isDirt = surface === 'dirt';
      const isIce = surface === 'ice';
      const carve = game.carveIntensity || 0;
      const speedMul = Math.min(1.4, Math.max(0.7, game.speed / 42));
      // On the flight kicker the powder stays behind and below the board, thinning as the ramp
      // climbs, so the rider's legs stay crisp against the snow (FEEL 2.2 step 7)
      const kr = game.terrain.flight && game.terrain.inFlightSpan && game.terrain.inFlightSpan(game.s) ? game.terrain.flightAt(game.s) : null;
      const kick = kr && game.s < kr.s0 ? Math.min(1, Math.max(0, (game.s - (kr.s0 - 30)) / 30)) : 0;
      const count = Math.round((isDirt
        ? (carve > 0.25 ? 8 : 5)
        : (carve > 0.25 ? 7 : 4)) * (1 - 0.6 * kick));

      for (let i = 0; i < count; i++) {
        // Rich sunlit golden-terracotta clouds in Red Rock Canyon, billowing snow roost on alpine slopes
        let sprayColor;
        if (isDirt) {
          sprayColor = i % 3 === 0 ? 0xf2ad66 : i % 3 === 1 ? 0xe58640 : 0xd46a2f;
        } else if (isIce) {
          sprayColor = i % 2 === 0 ? 0xd4f2ff : 0xf2fbff;
        } else {
          sprayColor = biome.id === 'sunset' ? (i % 2 === 0 ? 0xffe8d6 : 0xffcfa8) : (i % 2 === 0 ? 0xffffff : 0xe4f3ff);
        }

        const sideSign = game.steerSmooth >= 0 ? -1 : 1;
        const spreadX = isDirt
          ? (Math.random() - 0.5) * 1.65 + sideSign * (0.25 + Math.random() * 0.65)
          : (Math.random() - 0.5) * 1.15 + sideSign * (0.3 + Math.random() * 0.7);
        const puffSize = isDirt
          ? (2.8 + Math.random() * 2.0) * (0.85 + carve * 0.35)
          : (2.0 + Math.random() * 1.4) * (0.85 + carve * 0.4);

        this.spawn({
          kind: 'puff',
          x: riderPos.x + spreadX,
          y: riderPos.y + (0.22 + Math.random() * (isDirt ? 0.55 : 0.35)) * (1 - 0.8 * kick),
          z: riderPos.z + 0.55 + Math.random() * 1.1 + kick * 1.2,
          vx: -game.steerSmooth * (isDirt ? 6.8 : 7.5) + (Math.random() - 0.5) * (isDirt ? 4.8 : 3.8),
          vy: ((isDirt ? 2.4 : 2.6) + Math.random() * (isDirt ? 3.2 : 2.8) + carve * 3.0) * (1 - 0.85 * kick),
          vz: (1.6 + Math.random() * 2.4) * speedMul * (1 + kick),
          color: sprayColor,
          size: puffSize * (1 - 0.55 * kick),
          life: isDirt ? 0.85 + Math.random() * 0.3 : 0.65 + Math.random() * 0.25,
          gravity: isDirt ? 2.2 : 5.2,
          spin: (Math.random() - 0.5) * 3.0,
          alpha: isDirt ? 0.58 + Math.random() * 0.20 : 0.55 + Math.random() * 0.18,
          grow: isDirt ? 1.45 : 1.35,
          drag: isDirt ? 2.2 : 1.9,
        });
      }

      // Crisp fine snow crystal flecks / canyon grit kicking up during hard carving
      if (carve > 0.32 || isDirt) {
        const fleckCount = carve > 0.45 ? 3 : 1;
        for (let i = 0; i < fleckCount; i++) {
          this.spawn({
            kind: 'spark',
            x: riderPos.x + (Math.random() - 0.5) * 0.8,
            y: riderPos.y + 0.22,
            z: riderPos.z + 0.5,
            vx: -game.steerSmooth * 9.0 + (Math.random() - 0.5) * 5.0,
            vy: 3.8 + Math.random() * 4.0,
            vz: 1.5 + Math.random() * 2.5,
            color: isDirt ? 0xffb86b : isIce ? 0x99f0ff : 0xffffff,
            size: isDirt ? 0.42 : 0.38,
            life: 0.3,
            gravity: 15,
            stretch: 1.5,
            boost: isDirt ? 1.15 : 1.05,
          });
        }
      }
    }

    // 2. Stretched Glowing Electric Cyan/Gold Sparks when grinding a Flow Rail!
    if (game.mode === 'rail') {
      for (let i = 0; i < 5; i++) {
        this.spawn({
          kind: 'spark',
          x: riderPos.x + (Math.random() - 0.5) * 0.3,
          y: riderPos.y + 0.08,
          z: riderPos.z + 0.25,
          vx: (Math.random() - 0.5) * 13,
          vy: 3.0 + Math.random() * 6.0,
          vz: 3.0 + Math.random() * 4.5,
          color: i % 2 === 0 ? 0x00f5ff : 0xffe44d,
          size: 0.56 + Math.random() * 0.28,
          life: 0.28 + Math.random() * 0.12,
          gravity: 19,
          stretch: 3.0,
          boost: 2.4,
        });
      }
    }

    // 3. Crisp Nitro Boost & Sleek Trailing APEX Overdrive Embers (behind rider, zero view obstruction!)
    if (game.boosting || game.apexActiveT > 0) {
      const isApex = game.apexActiveT > 0;
      const sparkCount = isApex ? 2 : 2;
      for (let i = 0; i < sparkCount; i++) {
        const flameCol = isApex
          ? i === 0
            ? 0xffd500
            : 0xff7b22
          : i === 0
            ? 0x80f8ff
            : 0x00d9ff;
        this.spawn({
          kind: 'spark',
          x: riderPos.x + (Math.random() - 0.5) * 0.55,
          y: riderPos.y + 0.45 + (Math.random() - 0.5) * 0.25,
          z: riderPos.z + 0.95 + Math.random() * 0.45,
          vx: (Math.random() - 0.5) * 1.8,
          vy: (Math.random() - 0.5) * 1.2,
          vz: (isApex ? 6.5 : 5.5) + Math.random() * 4.0,
          color: flameCol,
          size: isApex ? 0.52 : 0.48,
          life: 0.2,
          gravity: 0,
          stretch: 2.2,
          boost: isApex ? 1.5 : 1.4,
        });
      }

      // Luminous exhaust vapor puff
      this.spawn({
        kind: 'puff',
        x: riderPos.x + (Math.random() - 0.5) * 0.45,
        y: riderPos.y + 0.58,
        z: riderPos.z + 1.0,
        vx: (Math.random() - 0.5) * 1.8,
        vy: 0.9 + Math.random() * 1.4,
        vz: 3.2,
        color: isApex ? 0xff9a3c : 0xb5f3ff,
        size: isApex ? 1.45 : 0.9,
        life: 0.38,
        gravity: -1.8,
        alpha: isApex ? 0.42 : 0.3,
        grow: 1.9,
        drag: 2.3,
      });
    }

    // 4. Twin Glowing Wingtip Vortex Trails in Wingsuit Air Flight!
    if (this._ribbon && this._ribbon.t > 0) this._ribbon.t -= dt;
    if (game.vehicle === 'wing' && game.mode === 'air') {
      // ribbons in the popped balloons' colours off each wingtip for a second (FEEL 5.2)
      if (this._ribbon && this._ribbon.t > 0) {
        const R = this._ribbon;
        for (const sx of [-1.6, 1.6]) {
          R.k = (R.k + 1) % R.cols.length;
          this.spawn({
            kind: 'spark', x: riderPos.x + sx, y: riderPos.y + 0.7, z: riderPos.z + 0.5,
            vx: sx * 0.4 + (rush !== null ? this._riderVel.x * 0.8 : 0), vy: Math.sin(R.t * 18 + sx) * 1.2 + (rush !== null ? this._riderVel.y * 0.8 : 0), vz: 7 + (rush !== null ? this._riderVel.z * 0.8 : 0),
            color: R.cols[R.k], size: 0.55, life: rush !== null ? 0.15 : 0.5 * Math.min(1, R.t + 0.3), gravity: 0, stretch: rush !== null ? 0.8 : 4, boost: 1.6,
          });
        }
      }
      const col = game.proximityActive ? 0xffd000 : 0x10ff96;
      // flight: the trails grow long and bright with rush
      const tr = rush !== null ? rushTrail(rush) : 1;
      // (in a flight the trail rides along with you, slipping back at a fifth of your speed: specks
      // left standing in the air while you fly on at 100 m/s streamed back past the lens as two
      // big bars down the screen's sides)
      const fv = rush !== null ? this._riderVel : null;
      for (const sx of [-1.55, 1.55]) {
        this.spawn({
          kind: 'spark',
          x: riderPos.x + sx,
          y: riderPos.y + 0.72,
          z: riderPos.z + 0.45,
          vx: fv ? fv.x * 0.8 : 0,
          vy: fv ? fv.y * 0.8 : 0,
          vz: fv ? fv.z * 0.8 + 5.5 : 5.5,
          color: col,
          size: 0.48 * (0.7 + 0.3 * tr),
          life: fv ? 0.1 + 0.08 * tr : 0.3,
          gravity: 0,
          stretch: fv ? 0.5 + 0.5 * tr : 3.2,
          boost: 1.85 * (rush !== null ? 0.5 + 0.7 * tr : 1),
        });
        this.spawn({
          kind: 'puff',
          x: riderPos.x + sx,
          y: riderPos.y + 0.72,
          z: riderPos.z + 0.6,
          vx: fv ? fv.x * 0.85 + sx * 0.25 : sx * 0.25,
          vy: fv ? fv.y * 0.85 + 0.2 : 0.2,
          vz: fv ? fv.z * 0.85 + 3.0 : 3.0,
          color: 0xe6fbff,
          size: 0.55,
          life: fv ? 0.2 : 0.36,
          gravity: 0,
          alpha: 0.22,
          grow: 2.2,
          drag: 2.0,
        });
      }
    }
  }

  update(dt, explicitCamera = null) {
    this.time += dt;
    const cam = this._getCamera(explicitCamera);

    // If emitContinuous wasn't called this frame (title / pause), decay speed streaks cleanly
    if (!this._emittedThisFrame) {
      this.targetSpeedIntensity = 0;
      this.targetBoostGlow = 0;
      this.targetApexGlow = 0;
    }
    this._emittedThisFrame = false;

    this._updatePuffs(dt);
    this._updateSparks(dt);
    this._updateAmbientFlurries(dt, cam);
    this._updateSpeedStreaks(dt, cam);
    this._updateAirStreaks(dt, cam);
  }

  _updatePuffs(dt) {
    let anyChanged = false;
    const pos = this.puffPositions;
    const col = this.puffColors;
    const sizes = this.puffSizes;
    const alphas = this.puffAlphas;
    const rots = this.puffRots;

    for (let i = 0; i < MAX_PUFFS; i++) {
      const p = this.puffPool[i];
      if (!p.alive) continue;
      anyChanged = true;

      p.life -= dt;
      if (p.life <= 0) {
        p.alive = false;
        alphas[i] = 0;
        sizes[i] = 0;
        pos[i * 3 + 1] = -9999;
        continue;
      }

      const dragMul = Math.max(0, 1 - p.drag * dt);
      p.vx *= dragMul;
      p.vz *= dragMul;
      p.vy = p.vy * dragMul - p.gravity * dt;

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rot += p.spin * dt;

      const lifeRatio = p.life / p.maxLife; // 1 -> 0
      const age = 1 - lifeRatio; // 0 -> 1
      // Smooth quick fade-in + billowing fade-out
      const fadeIn = Math.min(1, age * 6.5);
      const fadeOut = lifeRatio * lifeRatio;
      const billowScale = p.size * (0.65 + age * p.grow);

      pos[i * 3] = p.x;
      pos[i * 3 + 1] = p.y;
      pos[i * 3 + 2] = p.z;
      col[i * 3] = p.r;
      col[i * 3 + 1] = p.g;
      col[i * 3 + 2] = p.b;
      sizes[i] = billowScale;
      alphas[i] = p.alpha * fadeIn * fadeOut;
      rots[i] = p.rot;
    }

    if (anyChanged) {
      this.puffPoints.geometry.attributes.position.needsUpdate = true;
      this.puffPoints.geometry.attributes.aColor.needsUpdate = true;
      this.puffPoints.geometry.attributes.aSize.needsUpdate = true;
      this.puffPoints.geometry.attributes.aAlpha.needsUpdate = true;
      this.puffPoints.geometry.attributes.aRot.needsUpdate = true;
    }
  }

  _updateSparks(dt) {
    let anyChanged = false;
    const zeroMat = this.tmpMat;

    for (let i = 0; i < MAX_SPARKS; i++) {
      const s = this.sparkPool[i];
      if (!s.alive) continue;
      anyChanged = true;

      s.life -= dt;
      if (s.life <= 0) {
        s.alive = false;
        zeroMat.makeScale(0, 0, 0);
        this.sparkMesh.setMatrixAt(i, zeroMat);
        continue;
      }

      s.vy -= s.gravity * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;

      const t = s.life / s.maxLife;
      const spd = Math.hypot(s.vx, s.vy, s.vz);
      const len = s.size * (0.5 + Math.min(2.4, spd * 0.09) * s.stretch) * (0.35 + t * 0.65);
      const thick = s.size * (0.35 + t * 0.65);

      this.tmpVecA.set(s.x, s.y, s.z);
      if (spd > 0.05) {
        this.tmpVecB.set(s.vx / spd, s.vy / spd, s.vz / spd);
        this.tmpQuat.setFromUnitVectors(this.xAxis, this.tmpVecB);
      } else {
        this.tmpQuat.identity();
      }
      this.tmpScale.set(len, thick, thick);
      this.tmpMat.compose(this.tmpVecA, this.tmpQuat, this.tmpScale);
      this.sparkMesh.setMatrixAt(i, this.tmpMat);

      // Additive intensity fades cleanly with life and drives HDR selective bloom!
      const glow = t * s.boost;
      this.sparkMesh.setColorAt(i, this.tmpColor.setRGB(s.r * glow, s.g * glow, s.b * glow));
    }

    if (anyChanged) {
      this.sparkMesh.instanceMatrix.needsUpdate = true;
      if (this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;
    }
  }

  _updateAmbientFlurries(dt, cam) {
    const center = cam ? cam.position : this.lastRiderPos;
    const isDirt = this.currentSurface === 'dirt';
    const isIce = this.currentSurface === 'ice';
    const isSunset = this.currentBiomeId === 'sunset';

    if (isDirt) {
      this.ambientTargetColor.set('#ffd5a3');
      this.ambientMat.uniforms.uOpacity.value += (0.62 - this.ambientMat.uniforms.uOpacity.value) * Math.min(1, dt * 3);
    } else if (isIce) {
      this.ambientTargetColor.set('#dff7ff');
      this.ambientMat.uniforms.uOpacity.value += (0.90 - this.ambientMat.uniforms.uOpacity.value) * Math.min(1, dt * 3);
    } else if (isSunset) {
      this.ambientTargetColor.set('#ffebd9');
      this.ambientMat.uniforms.uOpacity.value += (0.82 - this.ambientMat.uniforms.uOpacity.value) * Math.min(1, dt * 3);
    } else {
      this.ambientTargetColor.set('#ffffff');
      this.ambientMat.uniforms.uOpacity.value += (0.88 - this.ambientMat.uniforms.uOpacity.value) * Math.min(1, dt * 3);
    }
    this.ambientColor.lerp(this.ambientTargetColor, Math.min(1, dt * 2.5));

    const pos = this.ambientPositions;
    const seeds = this.ambientSeeds;
    const t = this.time;

    for (let i = 0; i < AMBIENT_COUNT; i++) {
      const idx = i * 3;
      const rate = seeds[i * 4];
      const phase = seeds[i * 4 + 1];
      const cross = seeds[i * 4 + 3];

      const swirlX = Math.sin(t * 1.3 + phase) * 1.4 + cross;
      const swirlZ = Math.cos(t * 1.1 + phase * 1.3) * 1.1;
      // Snow gently falls; warm canyon dust floats gently upward/sideways in thermals
      const vy = isDirt ? 0.45 * rate + Math.sin(t + phase) * 0.4 : -2.6 * rate;

      let x = pos[idx] + swirlX * dt;
      let y = pos[idx + 1] + vy * dt;
      let z = pos[idx + 2] + swirlZ * dt;

      // Wrap seamlessly around camera volume (shifted slightly forward along -Z)
      x = wrapCoord(x, center.x, AMBIENT_BOX_X);
      y = wrapCoord(y, center.y, AMBIENT_BOX_Y);
      z = wrapCoord(z, center.z - 12, AMBIENT_BOX_Z);

      pos[idx] = x;
      pos[idx + 1] = y;
      pos[idx + 2] = z;
    }

    this.ambientPoints.geometry.attributes.position.needsUpdate = true;
  }

  // ---------- 5. Air streaks: snow and dust hanging in the air, rushed past in a flight ----------
  // World-space specks the rider flies through: each is drawn as a short line along the camera's
  // own motion (length = speed x a short exposure), so at 100 m/s they whip past close by. This is
  // what reads as speed (real things streaming past near you, FEEL 4.2), where screen-space
  // lines only decorate it. Strength and exposure follow fl.rush.
  _initAirStreaks(scene) {
    const N = (this._airN = 220);
    this._air = new Float32Array(N * 3);
    this._airSeed = new Float32Array(N);
    this._airLive = false;
    // a thin quad per speck, its long side along the motion, turned to face the camera
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.translate(0.5, 0, 0); // (its head at the origin, its tail along +x)
    this.airMat = new THREE.MeshBasicMaterial({ map: createStreakTexture(), color: 0xffffff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    this.airLines = new THREE.InstancedMesh(geo, this.airMat, N);
    this.airLines.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.airLines.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3);
    this.airLines.frustumCulled = false;
    this.airLines.renderOrder = 9;
    this.airLines.visible = false;
    this._airPrev = new THREE.Vector3();
    this._airVel = new THREE.Vector3();
    this._airFwd = new THREE.Vector3();
    this._airTmp = new THREE.Vector3();
    this._airX = new THREE.Vector3();
    this._airY = new THREE.Vector3();
    this._airZ = new THREE.Vector3();
    this._airM = new THREE.Matrix4();
    this._airC = new THREE.Color();
    scene.add(this.airLines);
  }

  _airSpawn(i, cam, far) {
    const f = this._airFwd, t = this._airTmp;
    // somewhere in a box ahead of the camera: across the view, a little more above than below
    // (the floor is close under a skim), `far` sets how far ahead
    const d = far ? 60 + Math.random() * 45 : 6 + Math.random() * 95;
    t.set((Math.random() - 0.5) * 26, (Math.random() - 0.35) * 16, -d).applyQuaternion(cam.quaternion);
    this._air[i * 3] = cam.position.x + t.x;
    this._air[i * 3 + 1] = cam.position.y + t.y;
    this._air[i * 3 + 2] = cam.position.z + t.z;
    this._airSeed[i] = 0.5 + Math.random() * 0.5;
    return f;
  }

  _updateAirStreaks(dt, cam) {
    const rush = this._emittedThisFrame === false && this.targetSpeedIntensity === 0 ? null : this.flightRush;
    const on = cam && rush !== null && rush !== undefined && dt > 0;
    this._airK = Math.max(0, Math.min(1, (this._airK || 0) + (on ? dt * 3 : -dt * 3)));
    if (!cam || this._airK <= 0) {
      this.airLines.visible = false;
      this._airLive = false;
      return;
    }
    const N = this._airN;
    this._airFwd.set(0, 0, -1).applyQuaternion(cam.quaternion);
    if (!this._airLive) {
      for (let i = 0; i < N; i++) this._airSpawn(i, cam, false);
      this._airPrev.copy(cam.position);
      this._airVel.set(0, 0, 0);
      this._airLive = true;
    }
    // the camera's own velocity (smoothed): the streaks lie along it
    if (dt > 0) {
      this._airTmp.copy(cam.position).sub(this._airPrev).multiplyScalar(1 / dt);
      if (this._airTmp.lengthSq() < 400 * 400) this._airVel.lerp(this._airTmp, Math.min(1, dt * 10));
    }
    this._airPrev.copy(cam.position);
    const r = rush || 0;
    const sk = this.streamK || 0; // (inside the stream the air visibly races: longer, brighter lines)
    const expo = 0.022 + 0.03 * r + 0.25 * sk;
    const bright = this._airK * (0.35 + 0.65 * r) * (1 + 6 * sk);
    const v = this._airVel, f = this._airFwd;
    const cp = cam.position;
    const vl = v.length();
    if (vl < 1e-3) { this.airLines.visible = false; return; }
    const X = this._airX.copy(v).multiplyScalar(-1 / vl); // (tail direction: back along the motion)
    const Y = this._airY, Z = this._airZ, M = this._airM, C = this._airC;
    for (let i = 0; i < N; i++) {
      let x = this._air[i * 3], y = this._air[i * 3 + 1], z = this._air[i * 3 + 2];
      const ahead = (x - cp.x) * f.x + (y - cp.y) * f.y + (z - cp.z) * f.z;
      const side2 = (x - cp.x) ** 2 + (y - cp.y) ** 2 + (z - cp.z) ** 2 - ahead * ahead;
      if (ahead < 0.8 || ahead > 120 || side2 > 30 * 30) {
        this._airSpawn(i, cam, true);
        x = this._air[i * 3]; y = this._air[i * 3 + 1]; z = this._air[i * 3 + 2];
      }
      const sd = this._airSeed[i];
      const len = vl * expo * sd;
      // width square to the motion and to the line of sight
      Z.set(cp.x - x, cp.y - y, cp.z - z);
      const dist = Math.max(1, Z.length());
      Y.crossVectors(X, Z).normalize();
      Z.crossVectors(X, Y);
      // (a hair wider far off, so it stays a line on screen, but never a blob at the lens: about
      // 2 px wide at any distance)
      const w = Math.min(0.035 + 0.004 * dist, 0.0045 * dist);
      M.set(X.x * len, Y.x * w, Z.x, x, X.y * len, Y.y * w, Z.y, y, X.z * len, Y.z * w, Z.z, z, 0, 0, 0, 1);
      this.airLines.setMatrixAt(i, M);
      // nearer reads brighter; far ones fade into the air
      // (and none on the line ahead, or right at the lens)
      const b = bright * sd * Math.min(1, 30 / Math.max(1, ahead)) * smooth01(1.5, 4, Math.sqrt(Math.max(0, side2))) * smooth01(2, 6, ahead);
      C.setRGB(b * 0.92, b * 0.97, b);
      this.airLines.setColorAt(i, C);
    }
    this.airLines.instanceMatrix.needsUpdate = true;
    this.airLines.instanceColor.needsUpdate = true;
    this.airLines.visible = true;
  }

  _updateSpeedStreaks(dt, cam) {
    const smooth = Math.min(1, dt * 7.5);
    this.speedIntensity += (this.targetSpeedIntensity - this.speedIntensity) * smooth;
    this.boostGlow += (this.targetBoostGlow - this.boostGlow) * smooth;
    this.apexGlow += (this.targetApexGlow - this.apexGlow) * smooth;

    if (!cam || this.speedIntensity < 0.015) {
      this.streakGroup.visible = false;
      return;
    }

    this.streakGroup.visible = true;
    this.streakGroup.position.copy(cam.position);
    this.streakGroup.quaternion.copy(cam.quaternion);

    // Subtle crisp white at high speed -> electric cyan on Boost -> golden-amber surge on APEX!
    if (this.apexGlow > 0.15) {
      this.streakColor.setRGB(1.4, 0.98, 0.45);
    } else if (this.boostGlow > 0.15) {
      this.streakColor.setRGB(0.65, 1.35, 1.55);
    } else {
      this.streakColor.setRGB(1.05, 1.15, 1.25);
    }
    this.streakMat.opacity = Math.min(0.34, this.speedIntensity * (0.18 + this.boostGlow * 0.08 + this.apexGlow * 0.12));

    const speedMul = 1.0 + this.speedIntensity * 1.4 + this.boostGlow * 0.6 + this.apexGlow * 0.9;

    // flight: the count reads rush too (FEEL 4.2 A)
    this.streakMesh.count = this.flightRush !== null && this.flightRush !== undefined ? rushStreakN(this.flightRush) : STREAK_COUNT;
    for (let i = 0; i < STREAK_COUNT; i++) {
      const st = this.streaks[i];
      st.z += st.speed * speedMul * dt;
      if (st.z > -0.6) {
        st.z = -12.0 - Math.random() * 5.0;
        st.radius = 4.2 + Math.random() * 2.8;
      }

      // (the ring fits the screen's shape: a 16:9 ellipse in landscape, a tall one on a phone held
      // upright, so the lines fan out of the middle on every side, not just its top and bottom)
      const asp = cam.aspect || 16 / 9;
      const cx = Math.cos(st.angle) * st.radius * Math.min(1, asp / (16 / 9));
      const cy = Math.sin(st.angle) * st.radius * 0.64 * Math.sqrt(Math.max(1, 16 / 9 / asp));
      const len = st.length * (0.7 + this.speedIntensity * 1.35);

      this.tmpVecA.set(cx, cy, st.z);
      // Orient plane along radial-Z tunnel direction so each line streaks radially toward screen corners
      this.tmpVecB.set(cx * 0.12, cy * 0.12, 1.0).normalize();
      this.tmpQuat.setFromUnitVectors(this.xAxis, this.tmpVecB);
      this.tmpScale.set(len, 0.55 + this.speedIntensity * 0.65, 1);
      // keep the way ahead clear: no streak whose head is in the middle 60% of the screen
      const tv = Math.tan(((cam.fov || 60) * Math.PI) / 360), th = tv * asp;
      const nx = cx / (th * -st.z), ny = cy / (tv * -st.z);
      if (nx * nx + ny * ny < 0.36) this.tmpScale.set(0, 0, 0);
      this.tmpMat.compose(this.tmpVecA, this.tmpQuat, this.tmpScale);
      this.streakMesh.setMatrixAt(i, this.tmpMat);
    }
    this.streakMesh.instanceMatrix.needsUpdate = true;
  }
}
