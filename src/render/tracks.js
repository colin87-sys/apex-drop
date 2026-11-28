// APEX DROP — Persistent High-Contrast Carved Snow Trenches, Dual Ski Lines & MTB Dirt Tire Ruts

import * as THREE from 'three';

const MAX_QUADS = 560; // Ring-buffered pool across both lanes (6 verts per quad)
const VERTS_PER_QUAD = 6;
const MAX_VERTS = MAX_QUADS * VERTS_PER_QUAD;
const TRACK_LIFETIME = 7.0; // Seconds before track fades out smoothly
const MIN_STAMP_DIST = 0.25; // Stamp reliably every frame on ground
const SURFACE_LIFT = 0.14; // Cleanly clears curved terrain mesh rollers + polygonOffset prevents z-fighting

// Pre-converted linear-space high-contrast trench colors (Three.js vertex colors are linear!)
const SNOW_TRENCH_COLOR = new THREE.Color('#6c9ed6');
const SNOW_CARVE_COLOR = new THREE.Color('#4a82c4');
const DIRT_RUT_COLOR = new THREE.Color('#5a220c');
const DIRT_CARVE_COLOR = new THREE.Color('#3d1406');
const _tmpColor = new THREE.Color();

/** Procedural high-contrast carved trench & knobby tire rut alpha texture */
function createTrackTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');

  ctx.clearRect(0, 0, 128, 128);

  // Crisp shaded core groove with soft feathered outer edges
  const grad = ctx.createLinearGradient(0, 0, 128, 0);
  grad.addColorStop(0.0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.1, 'rgba(255,255,255,0.65)');
  grad.addColorStop(0.22, 'rgba(255,255,255,1.0)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.92)');
  grad.addColorStop(0.78, 'rgba(255,255,255,1.0)');
  grad.addColorStop(0.9, 'rgba(255,255,255,0.65)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  // Crisp edge-cut carving lines & subtle knobby tread notches along length
  ctx.fillStyle = 'rgba(255,255,255,0.32)';
  for (let y = 0; y < 128; y += 16) {
    ctx.fillRect(22, y, 84, 7);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export class TrailTracks {
  constructor(scene) {
    this.scene = scene;

    this.positions = new Float32Array(MAX_VERTS * 3);
    this.uvs = new Float32Array(MAX_VERTS * 2);
    this.colors = new Float32Array(MAX_VERTS * 4); // RGBA vertex colors for smooth per-quad fade

    this.quadAge = new Float32Array(MAX_QUADS);
    this.quadActive = new Uint8Array(MAX_QUADS);
    this.quadBaseA = new Float32Array(MAX_QUADS);

    this.geometry = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(this.positions, 3);
    this.uvAttr = new THREE.BufferAttribute(this.uvs, 2);
    this.colAttr = new THREE.BufferAttribute(this.colors, 4);
    this.posAttr.setUsage(THREE.DynamicDrawUsage);
    this.colAttr.setUsage(THREE.DynamicDrawUsage);

    this.geometry.setAttribute('position', this.posAttr);
    this.geometry.setAttribute('uv', this.uvAttr);
    this.geometry.setAttribute('color', this.colAttr);

    for (let i = 0; i < MAX_QUADS; i++) {
      const base = i * VERTS_PER_QUAD * 2;
      // Tri 1: BL(0,0), BR(1,0), TL(0,1)
      this.uvs[base + 0] = 0; this.uvs[base + 1] = 0;
      this.uvs[base + 2] = 1; this.uvs[base + 3] = 0;
      this.uvs[base + 4] = 0; this.uvs[base + 5] = 1;
      // Tri 2: BR(1,0), TR(1,1), TL(0,1)
      this.uvs[base + 6] = 1; this.uvs[base + 7] = 0;
      this.uvs[base + 8] = 1; this.uvs[base + 9] = 1;
      this.uvs[base + 10] = 0; this.uvs[base + 11] = 1;
    }

    this.material = new THREE.MeshBasicMaterial({
      map: createTrackTexture(),
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    scene.add(this.mesh);

    this.cursor = 0;
    this.hasPrev = false;
    this.prevS = 0;
    this.prevU = 0;
    this.prevVehicle = null;
    this.prevEdges = [null, null];
  }

  /** Clear all persistent terrain tracks (e.g. on run restart) */
  clear() {
    this.quadActive.fill(0);
    this.quadAge.fill(0);
    this.positions.fill(0);
    this.colors.fill(0);
    this.posAttr.needsUpdate = true;
    this.colAttr.needsUpdate = true;
    this.cursor = 0;
    this.hasPrev = false;
    this.prevVehicle = null;
    this.prevEdges[0] = null;
    this.prevEdges[1] = null;
  }

  /** Compute terrain-conforming left/right world edge points for a lane at (s, laneU, halfW) */
  _sampleLaneEdge(terrain, s, laneU, halfW) {
    const cx = terrain.centerX(s);
    const uL = laneU - halfW;
    const uR = laneU + halfW;
    const yC = terrain.groundY(s, laneU);
    const yL = Math.max(terrain.groundY(s, uL), yC - 0.04) + SURFACE_LIFT;
    const yR = Math.max(terrain.groundY(s, uR), yC - 0.04) + SURFACE_LIFT;
    return {
      lx: cx + uL,
      ly: yL,
      lz: -s,
      rx: cx + uR,
      ry: yR,
      rz: -s,
    };
  }

  /** Stamp one terrain-conforming quad into the ring buffer */
  _stampQuad(prevEdge, currEdge, r, g, b, alpha) {
    const idx = this.cursor;
    this.cursor = (this.cursor + 1) % MAX_QUADS;

    const pBase = idx * VERTS_PER_QUAD * 3;
    const p = this.positions;
    // Tri 1: prevL, prevR, currL
    p[pBase + 0] = prevEdge.lx; p[pBase + 1] = prevEdge.ly; p[pBase + 2] = prevEdge.lz;
    p[pBase + 3] = prevEdge.rx; p[pBase + 4] = prevEdge.ry; p[pBase + 5] = prevEdge.rz;
    p[pBase + 6] = currEdge.lx; p[pBase + 7] = currEdge.ly; p[pBase + 8] = currEdge.lz;
    // Tri 2: prevR, currR, currL
    p[pBase + 9] = prevEdge.rx; p[pBase + 10] = prevEdge.ry; p[pBase + 11] = prevEdge.rz;
    p[pBase + 12] = currEdge.rx; p[pBase + 13] = currEdge.ry; p[pBase + 14] = currEdge.rz;
    p[pBase + 15] = currEdge.lx; p[pBase + 16] = currEdge.ly; p[pBase + 17] = currEdge.lz;

    this.quadActive[idx] = 1;
    this.quadAge[idx] = 0;
    this.quadBaseA[idx] = alpha;

    const cBase = idx * VERTS_PER_QUAD * 4;
    const col = this.colors;
    for (let v = 0; v < VERTS_PER_QUAD; v++) {
      const o = cBase + v * 4;
      col[o] = r;
      col[o + 1] = g;
      col[o + 2] = b;
      col[o + 3] = alpha;
    }

    this.posAttr.needsUpdate = true;
    this.colAttr.needsUpdate = true;
  }

  /**
   * Update persistent carved tracks each frame.
   * @param {object} game - ApexGame state
   * @param {THREE.Vector3|object} riderPos - Rider world position
   * @param {number} dt - Delta time in seconds
   */
  update(game, riderPos, dt) {
    // Auto-clear on run restart (s jumped backwards) or large forward teleport
    if (this.hasPrev && (game.s < this.prevS - 5 || game.s > this.prevS + 30)) {
      this.clear();
    }

    // Age & smoothly fade all active quads
    let colorDirty = false;
    let posDirty = false;
    const col = this.colors;
    const pos = this.positions;

    for (let i = 0; i < MAX_QUADS; i++) {
      if (!this.quadActive[i]) continue;
      this.quadAge[i] += dt;
      const t = this.quadAge[i] / TRACK_LIFETIME;
      const cBase = i * VERTS_PER_QUAD * 4;

      if (t >= 1) {
        this.quadActive[i] = 0;
        const pBase = i * VERTS_PER_QUAD * 3;
        for (let k = 0; k < VERTS_PER_QUAD * 3; k++) pos[pBase + k] = 0;
        for (let v = 0; v < VERTS_PER_QUAD; v++) col[cBase + v * 4 + 3] = 0;
        posDirty = true;
        colorDirty = true;
      } else {
        // Hold strong visibility for first 55% of life, then fade smoothly out
        const fadeT = Math.max(0, (t - 0.55) / 0.45);
        const fade = (1 - fadeT) * (1 - fadeT);
        const a = this.quadBaseA[i] * fade;
        for (let v = 0; v < VERTS_PER_QUAD; v++) {
          col[cBase + v * 4 + 3] = a;
        }
        colorDirty = true;
      }
    }

    // Check if rider is solidly grounded on terrain (not in air, rail, wipeout, or chasm)
    const chasm = game.terrain.getChasmInfo(game.s);
    const isGrounded = game.mode === 'ground' && game.h <= 0.25 && !chasm.inChasm;

    if (!isGrounded) {
      this.hasPrev = false;
      this.prevEdges[0] = null;
      this.prevEdges[1] = null;
      if (posDirty) this.posAttr.needsUpdate = true;
      if (colorDirty) this.colAttr.needsUpdate = true;
      return;
    }

    // Break continuity cleanly on vehicle swap so track lane layout resets without distortion
    if (this.prevVehicle !== game.vehicle) {
      this.hasPrev = false;
      this.prevEdges[0] = null;
      this.prevEdges[1] = null;
      this.prevVehicle = game.vehicle;
    }

    const ds = game.s - this.prevS;
    if (this.hasPrev && ds < MIN_STAMP_DIST) {
      if (posDirty) this.posAttr.needsUpdate = true;
      if (colorDirty) this.colAttr.needsUpdate = true;
      return;
    }

    // High-contrast biome-calibrated trench colors (linear space via THREE.Color)
    const biomeInfo = game.terrain.getBiomeInfo(game.s);
    const isCanyon = biomeInfo.biome.id === 'canyon';
    const carve = Math.min(1, game.carveIntensity || 0);

    if (isCanyon) {
      _tmpColor.copy(DIRT_RUT_COLOR).lerp(DIRT_CARVE_COLOR, carve * 0.65);
    } else {
      _tmpColor.copy(SNOW_TRENCH_COLOR).lerp(SNOW_CARVE_COLOR, carve * 0.65);
    }
    const r = _tmpColor.r;
    const g = _tmpColor.g;
    const b = _tmpColor.b;
    let alpha = isCanyon ? 0.84 + carve * 0.08 : 0.8 + carve * 0.12;

    // Configure bold lane offsets & widths per vehicle
    let lanes;
    if (game.vehicle === 'ski') {
      lanes = [
        { offset: -0.26, halfW: 0.175 },
        { offset: 0.26, halfW: 0.175 },
      ];
    } else if (game.vehicle === 'bike') {
      lanes = [{ offset: 0, halfW: 0.27 }];
    } else if (game.vehicle === 'wing') {
      lanes = [
        { offset: -0.22, halfW: 0.14 },
        { offset: 0.22, halfW: 0.14 },
      ];
      alpha *= 0.72;
    } else {
      // Snowboard: bold wide carved snow trench
      const halfW = 0.44 - carve * 0.06;
      lanes = [{ offset: 0, halfW }];
    }

    // Subdivide fast frames so tracks hug terrain crests & rollers smoothly without clipping
    const steps = this.hasPrev ? Math.min(8, Math.max(1, Math.ceil(ds / 1.1))) : 1;
    const startS = this.hasPrev ? this.prevS : game.s;
    const startU = this.hasPrev ? this.prevU : game.u;

    for (let step = 1; step <= steps; step++) {
      const f = step / steps;
      const sampleS = startS + (game.s - startS) * f;
      const sampleU = startU + (game.u - startU) * f;

      for (let l = 0; l < lanes.length; l++) {
        const currEdge = this._sampleLaneEdge(
          game.terrain,
          sampleS,
          sampleU + lanes[l].offset,
          lanes[l].halfW
        );
        if (this.hasPrev && this.prevEdges[l]) {
          this._stampQuad(this.prevEdges[l], currEdge, r, g, b, alpha);
        }
        this.prevEdges[l] = currEdge;
      }
      if (lanes.length < 2) {
        this.prevEdges[1] = null;
      }
      this.hasPrev = true;
    }

    this.prevS = game.s;
    this.prevU = game.u;

    if (posDirty) this.posAttr.needsUpdate = true;
    if (colorDirty) this.colAttr.needsUpdate = true;
  }
}
