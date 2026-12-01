// APEX DROP — Hybrid LOD + GPU-Instanced Rival Pack Renderer (Sustains 32–64 Bots at 60fps on Mobile WebGL!)

import * as THREE from 'three';
import { createRadialGlowTexture } from './textures.js';
import {
  BOTTOMS,
  COLOURWAYS,
  FEET,
  HEADGEAR,
  TOPS,
  getColourway,
  getHeadgear,
  getOutfitSet,
  normalizeOutfit,
} from '../meta/customization.js';
import {
  HEADGEAR_MOUNT_Y,
  WEARABLES_BASE_PATH,
  applyColourwayToGroup,
  instantiateAssetGroup,
  loadMergedAssetBuckets,
} from './wearables.js';

import { animV2Enabled } from './anim/flags.js';
import { toyRidersEnabled } from './toy/catalog.js';
import { RiderRig } from './rider.js';
import { VEHICLE_GRABS } from '../sim/tricks.js';

const HERO_POOL_SIZE = 8;
// ?anim=2: the nearest bots are full toy riders on the new animator (same rig, clips and stance as the player);
// beyond ANIM_FULL_RATE_DIST metres they animate at half rate
const ANIM_HEROES = 6;
const ANIM_FULL_RATE_DIST = 20;
const BOT_GRABS = VEHICLE_GRABS;
const MAX_INSTANCES = 64;

const DEFAULT_PALETTES = [
  0x38f57b, 0xff2e93, 0x00d4ff, 0xffc400,
  0xff6b2b, 0xb967ff, 0x10e88a, 0xff4d6d,
];

function hashRivalId(id) {
  if (typeof id === 'number' && Number.isFinite(id)) return Math.abs(Math.floor(id));
  const s = String(id || '0');
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function getDeterministicBotOutfit(rivalId) {
  const h = hashRivalId(rivalId);
  const head = HEADGEAR[(h * 3 + 1) % HEADGEAR.length].id;
  return normalizeOutfit({
    head,
    headgear: head,
    top: TOPS[(h * 5 + 2) % TOPS.length].id,
    bottom: BOTTOMS[(h * 7 + 3) % BOTTOMS.length].id,
    feet: FEET[(h * 11 + 4) % FEET.length].id,
    colourway: COLOURWAYS[(h * 13 + 2) % COLOURWAYS.length].id,
  });
}

function createDeltaWingGeometry() {
  const geo = new THREE.BufferGeometry();
  const verts = new Float32Array([
    0, 0.04, -0.75,
    -1.25, -0.02, 0.65,
    0, 0.02, 0.55,

    0, 0.04, -0.75,
    0, 0.02, 0.55,
    1.25, -0.02, 0.65,
  ]);
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.computeVertexNormals();
  return geo;
}

export class RivalPackView {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    scene.add(this.root);

    this._initSharedAssets();
    // Tier 1: 8 detailed animated Hero LOD units (dynamically bound to the 8 closest visible bots)
    this.pool = Array.from({ length: HERO_POOL_SIZE }, (_, i) =>
      this._buildRivalUnit(DEFAULT_PALETTES[i % DEFAULT_PALETTES.length])
    );

    // Tier 2: 4 GPU-Instanced draw calls for ALL remaining visible pack bots (up to 64!)
    this._initInstancedPack();

    // ?anim=2 hero riders (created on first use), one proxy game state each
    this.animHeroes = animV2Enabled() && toyRidersEnabled() ? [] : null;
    this._animFrame = 0;

    // Reusable scratch objects (zero per-frame GC allocation)
    this._dummy = new THREE.Object3D();
    this._tmpColor = new THREE.Color();
    this._visibleBuf = [];
  }

  _initSharedAssets() {
    this.geos = {
      torso: new THREE.CylinderGeometry(0.24, 0.19, 0.58, 7),
      shoulder: new THREE.BoxGeometry(0.56, 0.18, 0.24),
      legs: new THREE.BoxGeometry(0.34, 0.62, 0.22),
      arm: new THREE.BoxGeometry(0.11, 0.44, 0.11),
      helmet: new THREE.SphereGeometry(0.21, 8, 7),
      visor: new THREE.BoxGeometry(0.32, 0.11, 0.14),
      pack: new THREE.BoxGeometry(0.26, 0.34, 0.14),
      board: new THREE.BoxGeometry(0.46, 0.06, 2.08),
      ski: new THREE.BoxGeometry(0.14, 0.05, 2.02),
      skiPole: new THREE.CylinderGeometry(0.015, 0.012, 1.15, 5),
      bikeFrame: new THREE.BoxGeometry(0.14, 0.54, 1.32),
      bikeWheel: new THREE.TorusGeometry(0.36, 0.075, 6, 10),
      bikeBar: new THREE.BoxGeometry(0.76, 0.065, 0.065),
      wing: createDeltaWingGeometry(),
      jetPod: new THREE.CylinderGeometry(0.075, 0.09, 0.46, 6),
      chevron: new THREE.ConeGeometry(0.34, 0.56, 3),
      shadow: new THREE.PlaneGeometry(2.1, 2.8),
      // Compact LOD geometries for GPU-instanced pack bots
      instBody: new THREE.BoxGeometry(0.48, 0.72, 0.32),
      instDark: new THREE.BoxGeometry(0.34, 0.85, 0.26),
      instGear: new THREE.BoxGeometry(0.44, 0.16, 1.95),
    };

    this.mats = {
      pants: new THREE.MeshStandardMaterial({ color: 0x1b2333, roughness: 0.68, metalness: 0.05 }),
      helmet: new THREE.MeshStandardMaterial({ color: 0x121824, roughness: 0.34, metalness: 0.28 }),
      visor: new THREE.MeshStandardMaterial({
        color: 0xe6fbff,
        emissive: 0x0088cc,
        emissiveIntensity: 0.48,
        roughness: 0.12,
        metalness: 0.85,
      }),
      metal: new THREE.MeshStandardMaterial({ color: 0x263245, roughness: 0.4, metalness: 0.65 }),
      tire: new THREE.MeshStandardMaterial({ color: 0x141820, roughness: 0.85, metalness: 0.05 }),
      whiteStripe: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    };

    this.shadowTex = createRadialGlowTexture('rgba(12, 22, 42, 0.68)', 'rgba(12, 22, 42, 0)');
  }

  _initInstancedPack() {
    const whiteMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.42,
      metalness: 0.1,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x182030,
      roughness: 0.65,
      metalness: 0.12,
    });
    const gearMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.35,
      metalness: 0.2,
    });
    const wingMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.35,
      metalness: 0.15,
      side: THREE.DoubleSide,
    });

    this.instTorso = new THREE.InstancedMesh(this.geos.instBody, whiteMat, MAX_INSTANCES);
    this.instLegsHead = new THREE.InstancedMesh(this.geos.instDark, darkMat, MAX_INSTANCES);
    this.instGear = new THREE.InstancedMesh(this.geos.instGear, gearMat, MAX_INSTANCES);
    this.instWing = new THREE.InstancedMesh(this.geos.wing, wingMat, MAX_INSTANCES);

    for (const im of [this.instTorso, this.instLegsHead, this.instGear, this.instWing]) {
      im.count = 0;
      im.frustumCulled = false;
      im.castShadow = false;
      im.receiveShadow = false;
      this.root.add(im);
    }
  }

  _buildRivalUnit(initialColor) {
    const root = new THREE.Group();
    root.scale.setScalar(1.18);
    root.visible = false;
    this.root.add(root);

    const rotPivot = new THREE.Group();
    root.add(rotPivot);

    const bodyPivot = new THREE.Group();
    rotPivot.add(bodyPivot);

    const jacketMat = new THREE.MeshStandardMaterial({
      color: initialColor,
      emissive: initialColor,
      emissiveIntensity: 0.16,
      roughness: 0.4,
      metalness: 0.08,
    });
    const wingMat = new THREE.MeshStandardMaterial({
      color: initialColor,
      emissive: initialColor,
      emissiveIntensity: 0.24,
      roughness: 0.36,
      metalness: 0.15,
      side: THREE.DoubleSide,
    });
    const markerMat = new THREE.MeshBasicMaterial({ color: initialColor });

    // Stylized athletic rider silhouette (castShadow = false for mobile 60fps headroom)
    const legs = new THREE.Mesh(this.geos.legs, this.mats.pants);
    legs.position.y = 0.46;
    bodyPivot.add(legs);

    const torso = new THREE.Mesh(this.geos.torso, jacketMat);
    torso.position.y = 1.04;
    bodyPivot.add(torso);

    const shoulders = new THREE.Mesh(this.geos.shoulder, jacketMat);
    shoulders.position.y = 1.24;
    bodyPivot.add(shoulders);

    const pack = new THREE.Mesh(this.geos.pack, this.mats.pants);
    pack.position.set(0, 1.08, 0.19);
    bodyPivot.add(pack);

    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(this.geos.arm, jacketMat);
      arm.position.set(side * 0.33, 1.04, -0.04);
      arm.rotation.z = side * 0.24;
      arm.rotation.x = -0.28;
      bodyPivot.add(arm);
    }

    const helmet = new THREE.Mesh(this.geos.helmet, this.mats.helmet);
    helmet.position.set(0, 1.54, -0.02);
    bodyPivot.add(helmet);

    const visor = new THREE.Mesh(this.geos.visor, this.mats.visor);
    visor.position.set(0, 1.54, -0.17);
    bodyPivot.add(visor);

    // Modular Blender headgear mount (uses shared pooled colourway materials, 0 extra materials)
    const headMount = new THREE.Group();
    headMount.position.set(0, HEADGEAR_MOUNT_Y, 0);
    bodyPivot.add(headMount);

    // 4 lightweight vehicle silhouettes
    const vehicles = {};

    const boardGroup = new THREE.Group();
    const boardMesh = new THREE.Mesh(this.geos.board, jacketMat);
    boardMesh.position.y = 0.08;
    boardGroup.add(boardMesh);
    vehicles.board = boardGroup;

    const skiGroup = new THREE.Group();
    for (const side of [-1, 1]) {
      const ski = new THREE.Mesh(this.geos.ski, jacketMat);
      ski.position.set(side * 0.18, 0.07, 0);
      skiGroup.add(ski);

      const pole = new THREE.Mesh(this.geos.skiPole, this.mats.whiteStripe);
      pole.position.set(side * 0.44, 0.64, 0.18);
      pole.rotation.x = 0.72;
      skiGroup.add(pole);
    }
    vehicles.ski = skiGroup;

    const bikeGroup = new THREE.Group();
    const frame = new THREE.Mesh(this.geos.bikeFrame, jacketMat);
    frame.position.set(0, 0.54, 0);
    bikeGroup.add(frame);

    const handlebar = new THREE.Mesh(this.geos.bikeBar, this.mats.metal);
    handlebar.position.set(0, 0.96, -0.56);
    bikeGroup.add(handlebar);

    const wheels = [];
    for (const wz of [-0.66, 0.66]) {
      const wheel = new THREE.Mesh(this.geos.bikeWheel, this.mats.tire);
      wheel.rotation.y = Math.PI / 2;
      wheel.position.set(0, 0.38, wz);
      bikeGroup.add(wheel);
      wheels.push(wheel);
    }
    vehicles.bike = bikeGroup;

    const wingGroup = new THREE.Group();
    const airfoil = new THREE.Mesh(this.geos.wing, wingMat);
    airfoil.position.set(0, 1.05, 0.05);
    wingGroup.add(airfoil);
    for (const side of [-1, 1]) {
      const pod = new THREE.Mesh(this.geos.jetPod, this.mats.metal);
      pod.rotation.x = Math.PI / 2;
      pod.position.set(side * 0.18, 1.08, 0.32);
      wingGroup.add(pod);
    }
    vehicles.wing = wingGroup;

    for (const v of Object.values(vehicles)) {
      v.visible = false;
      rotPivot.add(v);
    }

    // Floating overhead chevron marker (clean & subtle so pack stays readable)
    const marker = new THREE.Mesh(this.geos.chevron, markerMat);
    marker.rotation.x = Math.PI;
    marker.position.y = 3.05;
    root.add(marker);

    // Floating 3D Gamertag Nameplate (only shown above real human multiplayer riders!)
    const nameMat = new THREE.SpriteMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    const nameSprite = new THREE.Sprite(nameMat);
    nameSprite.position.set(0, 3.85, 0);
    nameSprite.scale.set(3.2, 0.8, 1);
    nameSprite.visible = false;
    root.add(nameSprite);

    // Individual ground shadow blob (only for 8 closest Hero LOD bots)
    const shadow = new THREE.Mesh(
      this.geos.shadow,
      new THREE.MeshBasicMaterial({
        map: this.shadowTex,
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
      })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.visible = false;
    this.root.add(shadow);

    return {
      root,
      rotPivot,
      bodyPivot,
      helmet,
      visor,
      headMount,
      customHeadNode: null,
      headgearId: '',
      colourwayId: '',
      headToken: 0,
      vehicles,
      wheels,
      marker,
      nameSprite,
      nameMat,
      lastNameKey: '',
      shadow,
      jacketMat,
      wingMat,
      markerMat,
      lastColor: null,
      leanSmooth: 0,
      tumblePhase: 0,
    };
  }

  _syncUnitOutfit(unit, outfit) {
    if (!outfit) return;
    const headSpec = getHeadgear(outfit.head || outfit.headgear);
    const cwSpec = getColourway(outfit.colourway);
    const targetHead = headSpec.id;
    const targetCw = cwSpec.id;

    if (unit.headgearId === targetHead) {
      if (unit.colourwayId !== targetCw) {
        unit.colourwayId = targetCw;
        if (unit.customHeadNode) {
          applyColourwayToGroup(unit.customHeadNode, targetCw);
        }
      }
      return;
    }

    unit.headgearId = targetHead;
    unit.colourwayId = targetCw;
    const token = ++unit.headToken;
    const url = `${WEARABLES_BASE_PATH}${headSpec.file}`;

    loadMergedAssetBuckets(url)
      .then((buckets) => {
        if (token !== unit.headToken) return;
        if (unit.customHeadNode) {
          unit.headMount.remove(unit.customHeadNode);
        }
        const nextNode = instantiateAssetGroup(buckets, unit.colourwayId, `RivalHead_${targetHead}`);
        // Keep Hero-LOD rivals lightweight on mobile (no extra shadow-pass draw calls)
        nextNode.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = false;
            child.receiveShadow = false;
          }
        });
        unit.headMount.add(nextNode);
        unit.customHeadNode = nextNode;
        unit.helmet.visible = false;
        unit.visor.visible = false;
      })
      .catch(() => {
        // Keep procedural helmet fallback visible if offline/Node
      });
  }

  _getNameTexture(label, accentHex = '#00e5ff') {
    if (!this._nameTexCache) this._nameTexCache = new Map();
    const key = `${label}|${accentHex}`;
    if (this._nameTexCache.has(key)) return this._nameTexCache.get(key);

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 256, 64);
      // Sleek broadcast pill background
      ctx.fillStyle = 'rgba(8, 16, 30, 0.82)';
      ctx.strokeStyle = accentHex;
      ctx.lineWidth = 3;
      const r = 14;
      const x = 10, y = 10, w = 236, h = 44;
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.font = '800 22px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(String(label || 'RIDER').slice(0, 15), 128, 33);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this._nameTexCache.set(key, tex);
    return tex;
  }

  /** ?anim=2: pose hero slot i's toy rider from a bot record (bots have no sim events: the animator infers them). */
  _updateAnimHero(i, r, outfit, veh, game, dt, distSq, downed) {
    let hero = this.animHeroes[i];
    if (!hero) {
      const rig = new RiderRig(this.scene, { outfit: normalizeOutfit(outfit), vehicle: veh });
      rig.root.visible = false;
      hero = this.animHeroes[i] = { rig, outfitKey: '', g: this._newBotGame(), id: null };
    }
    const { rig, g } = hero;
    const key = `${outfit.head}|${outfit.top}|${outfit.bottom}|${outfit.feet}|${outfit.colourway}`;
    if (key !== hero.outfitKey) { hero.outfitKey = key; rig.setOutfit(normalizeOutfit(outfit)); }
    if (!rig.toy?.ready) { rig.root.visible = false; rig.shadow.visible = false; return false; }
    const h = r.h || 0;
    const inAir = h > 0.35 || r.mode === 'air';
    g.terrain = game.terrain; g.course = game.course; g.s = r.s; g.u = r.u; g.h = h; g.time = game.time || 0;
    g.vehicle = veh;
    g.airT = inAir && g.mode === 'air' ? (g.airT || 0) + dt : 0;
    g.mode = downed ? 'wipeout' : r.mode === 'rail' ? 'rail' : inAir ? 'air' : 'ground';
    g.wipeoutT = downed ? Math.min(0.85, r.downedT) : 0;
    g.speed = r.speed || 35; g.vy = r.vy || 0;
    const steer = typeof r.steer === 'number' ? r.steer : Math.max(-1, Math.min(1, (r.vu || 0) / 12));
    g.steerSmooth += (steer - g.steerSmooth) * Math.min(1, dt * 10);
    g.carveIntensity = Math.min(1, Math.abs(g.steerSmooth));
    g.boosting = Boolean(r.boosting);
    g.wingPitch = Math.max(-1, Math.min(1, -(r.vy || 0) * 0.05));
    // bots glance at the player when close (and not looking at the ground ahead in a crash)
    const dS = (game.s || 0) - r.s, dU = (game.u || 0) - r.u;
    g.lookAt = !downed && game.terrain && dS > -5 && dS * dS * 0.5 + dU * dU < 90
      ? game.terrain.toDeckWorld(game.s, game.u, (game.h || 0) + 1.1) : null;
    // bots grab on big airs: a stable pick per bot from its vehicle's trick list
    const list = BOT_GRABS[veh] || BOT_GRABS.board;
    g.grabbing = inAir && h > 1.6 && (r.vy || 0) < 4;
    g.grabObj = list[(Number(r.id) || 0) % list.length];
    // a slot handed to another bot starts clean (no clips carried over from the last one)
    const fresh = hero.id !== r.id;
    if (fresh) { hero.id = r.id; g.steerSmooth = steer; rig.animator?.reset(); }
    // LOD: half-rate beyond 20 m
    const far = !fresh && distSq > ANIM_FULL_RATE_DIST * ANIM_FULL_RATE_DIST;
    if (!far || (this._animFrame + i) % 2 === 0) rig.update(g, far ? dt * 2 : dt);
    rig.root.visible = true;
    rig.shadow.visible = false;
    return true;
  }

  _newBotGame() {
    return {
      terrain: null, course: null, airT: 0, s: 0, u: 0, h: 0, mode: 'ground', vehicle: 'board', speed: 35, time: 0, vy: 0,
      crouchCharge: 0, carveIntensity: 0, steerSmooth: 0, boosting: false, apexActiveT: 0, wingPitch: 0, wingFlareBurstT: 0,
      uberInAir: false, grabbing: false, grabObj: null, railSwitchCount: 0, fakieYaw: 0, manualing: false, spinDeg: 0, flipDeg: 0,
      swapFlashT: 0, wipeoutT: 0, railGrindName: '', lookAt: null, getVehicleSpec: () => ({ color: '#ffffff' }),
    };
  }

  _hideAnimHero(i) {
    const hero = this.animHeroes[i];
    if (!hero) return;
    hero.rig.root.visible = false;
    hero.rig.shadow.visible = false;
  }

  update(game, dt) {
    const rivals = (game && game.rivals) || [];
    const time = (game && game.time) || 0;
    const stepDt = Math.min(dt || 0.016, 0.05);

    if (!game || !game.terrain || rivals.length === 0) {
      for (let i = 0; i < this.pool.length; i++) {
        this.pool[i].root.visible = false;
        this.pool[i].shadow.visible = false;
      }
      this.instTorso.count = 0;
      this.instLegsHead.count = 0;
      this.instGear.count = 0;
      this.instWing.count = 0;
      if (this.animHeroes) for (let i = 0; i < this.animHeroes.length; i++) this._hideAnimHero(i);
      return;
    }

    // 1. Gather visible rivals within [-28m, +280m], filtering out camera-obstructing cone
    const vis = this._visibleBuf;
    vis.length = 0;
    for (let i = 0; i < rivals.length; i++) {
      const r = rivals[i];
      const relS = r.s - game.s;
      if (relS < -28 || relS > 280) continue;

      // Camera sightline protection: never let a bot directly block the camera-to-player cone!
      const h = r.h || 0;
      if (
        relS > -6.5 &&
        relS < 2.2 &&
        Math.abs(r.u - game.u) < 1.35 &&
        Math.abs(h - (game.h || 0)) < 1.8
      ) {
        continue;
      }

      const distSq = relS * relS + (r.u - game.u) * (r.u - game.u);
      vis.push({ r, distSq, relS });
    }

    // Find the current #1 leading bot so we can crown them with a gold marker!
    let leaderId = -1;
    let bestS = -Infinity;
    for (let i = 0; i < rivals.length; i++) {
      if (rivals[i].s > bestS) {
        bestS = rivals[i].s;
        leaderId = rivals[i].id;
      }
    }

    // Sort closest first, prioritizing real human players for the 8 Hero LOD detailed slots!
    vis.sort((a, b) => {
      if (Boolean(a.r.isHuman) !== Boolean(b.r.isHuman)) {
        return a.r.isHuman ? -1 : 1;
      }
      return a.distSq - b.distSq;
    });

    const heroCount = Math.min(HERO_POOL_SIZE, vis.length);

    // 2. Render Tier 1: Hero LOD (up to 8 nearest bots)
    for (let i = 0; i < this.pool.length; i++) {
      const unit = this.pool[i];
      if (i >= heroCount) {
        unit.root.visible = false;
        unit.shadow.visible = false;
        continue;
      }

      const { r } = vis[i];
      const isLeader = game.massDrop && r.id === leaderId;
      unit.root.visible = true;

      // Sync custom modular headgear + colourway (human synced outfit or deterministic bot style)
      const rivalOutfit = r.outfit || (r.outfitSet ? getOutfitSet(r.outfitSet) : getDeterministicBotOutfit(r.id));
      this._syncUnitOutfit(unit, rivalOutfit);

      // Dynamically sync unit colors (zero allocation)
      const cwPrimary = rivalOutfit ? getColourway(rivalOutfit.colourway).primary : null;
      const colVal = r.isHuman && r.color ? r.color : cwPrimary || r.color || DEFAULT_PALETTES[hashRivalId(r.id) % DEFAULT_PALETTES.length];
      if (unit.lastColor !== colVal) {
        unit.lastColor = colVal;
        this._tmpColor.set(colVal);
        unit.jacketMat.color.copy(this._tmpColor);
        unit.jacketMat.emissive.copy(this._tmpColor);
        unit.wingMat.color.copy(this._tmpColor);
        unit.wingMat.emissive.copy(this._tmpColor);
      }
      unit.jacketMat.emissiveIntensity = r.boosting ? 0.55 : 0.16;
      unit.markerMat.color.set(isLeader ? 0xffd000 : colVal);

      const h = r.h || 0;
      const wp = game.terrain.toDeckWorld(r.s, r.u, h);
      const chasm = game.terrain.getChasmInfo(r.s);
      const groundWp = game.terrain.toWorld(r.s, r.u, 0);
      const baseY = chasm.inChasm ? wp.y : groundWp.y + h;
      const downed = (r.downedT || 0) > 0;
      const bounceY = downed ? Math.abs(Math.sin(time * 10 + r.id)) * 0.65 : 0;

      unit.root.position.set(wp.x, baseY + bounceY, wp.z);

      const headingYaw = -Math.atan2(game.terrain.centerXSlope(r.s), 1);
      const slopePitch = h <= 0.25 && !chasm.inChasm ? Math.atan2(game.terrain.baseYSlope(r.s), 1) : 0;
      unit.root.rotation.set(0, headingYaw, 0);

      const veh = r.vehicle && unit.vehicles[r.vehicle] ? r.vehicle : 'board';
      unit.vehicles.board.visible = veh === 'board';
      unit.vehicles.ski.visible = veh === 'ski';
      unit.vehicles.bike.visible = veh === 'bike';
      unit.vehicles.wing.visible = veh === 'wing';

      if (veh === 'bike' && unit.wheels) {
        const spin = (r.speed || 35) * stepDt * 2.2;
        unit.wheels[0].rotation.z -= spin;
        unit.wheels[1].rotation.z -= spin;
      }

      const rawSteer =
        typeof r.steer === 'number'
          ? Math.max(-1, Math.min(1, r.steer))
          : Math.max(-1, Math.min(1, (r.vu || 0) / 12));
      unit.leanSmooth += (rawSteer - unit.leanSmooth) * Math.min(1, stepDt * 10);

      if (downed) {
        unit.tumblePhase += stepDt * 13.5;
        unit.rotPivot.rotation.set(
          unit.tumblePhase * 1.15,
          unit.tumblePhase * 0.9,
          unit.tumblePhase * 1.45
        );
        unit.bodyPivot.rotation.set(0, 0, 0);
        unit.marker.visible = false;
      } else {
        const inAir = h > 0.35 || r.mode === 'air' || chasm.inChasm;
        const isWing = veh === 'wing';

        // In Mass Drop, keep chevrons on humans + 4 closest bots; show 3D gamertag above real humans!
        unit.marker.visible = Boolean(r.isHuman) || !game.massDrop || i < 4;
        if (unit.marker.visible) {
          unit.marker.position.y = (isWing && inAir ? 2.45 : 3.05) + Math.sin(time * 5.2 + (Number(r.id) || i) * 1.7) * 0.2;
          unit.marker.rotation.y = time * 2.2 + (Number(r.id) || i);
        }
        if (unit.nameSprite) {
          if (r.isHuman && r.name) {
            const prefix = r.emote
              ? `${r.emote} `
              : r.isTrickKing
                ? '👑 '
                : r.isNemesis
                  ? '⚔ '
                  : '';
            const displayLabel = `${prefix}${r.name}`.slice(0, 18);
            const accentStr = r.isTrickKing
              ? '#ffd000'
              : r.isNemesis
                ? '#ff3b5c'
                : typeof r.color === 'string'
                  ? r.color
                  : '#00e5ff';
            const nKey = `${displayLabel}|${accentStr}`;
            if (unit.lastNameKey !== nKey) {
              unit.lastNameKey = nKey;
              unit.nameMat.map = this._getNameTexture(displayLabel, accentStr);
              unit.nameMat.needsUpdate = true;
            }
            unit.nameSprite.visible = true;
            unit.nameSprite.position.y = isWing && inAir ? 3.25 : 3.85;
          } else {
            unit.nameSprite.visible = false;
          }
        }

        if (isWing && inAir) {
          unit.bodyPivot.rotation.set(-1.12, 0, 0);
          let pitch = Math.max(-0.32, Math.min(0.32, (r.vy || 0) * 0.03));
          if (r.fl && chasm.flight) {
            // flight: the body lies along the authored path
            const line = game.terrain.riftLine(r.s);
            pitch = Math.atan(game.terrain.baseYSlope(r.s) + (line ? line.slope : 0));
          }
          unit.rotPivot.rotation.set(pitch, 0, -unit.leanSmooth * 0.65);
        } else if (inAir) {
          unit.bodyPivot.rotation.set(-0.36, veh === 'board' ? 0.45 : 0, unit.leanSmooth * 0.16);
          unit.rotPivot.rotation.set(
            -0.2 + Math.sin(time * 6 + r.id) * 0.12,
            -unit.leanSmooth * 0.28,
            -unit.leanSmooth * 0.34
          );
        } else {
          unit.bodyPivot.rotation.set(-0.22, veh === 'board' ? 0.55 : 0, 0);
          unit.rotPivot.rotation.set(slopePitch, -unit.leanSmooth * 0.24, -unit.leanSmooth * 0.42);
        }
      }

      // ?anim=2: the toy rider on the animator replaces this unit's procedural body (marker, name and shadow stay)
      if (this.animHeroes) {
        const animated = i < ANIM_HEROES && this._updateAnimHero(i, r, rivalOutfit, veh, game, stepDt, vis[i].distSq, downed);
        unit.rotPivot.visible = !animated;
      }

      if (chasm.inChasm) {
        unit.shadow.visible = false;
      } else {
        unit.shadow.visible = true;
        unit.shadow.position.set(groundWp.x, groundWp.y + 0.09, groundWp.z);
        const altFade = Math.max(0.15, 1 - h / 16);
        unit.shadow.scale.setScalar(0.85 + h * 0.05);
        unit.shadow.material.opacity = altFade * 0.58;
      }
    }

    if (this.animHeroes) {
      for (let i = heroCount; i < this.animHeroes.length; i++) this._hideAnimHero(i);
      this._animFrame++;
    }

    // 3. Render Tier 2: GPU-Instanced Pack LOD (all remaining visible bots in 4 draw calls!)
    let instIdx = 0;
    let wingIdx = 0;
    const dummy = this._dummy;

    for (let i = heroCount; i < vis.length && instIdx < MAX_INSTANCES; i++) {
      const { r } = vis[i];
      const h = r.h || 0;
      const wp = game.terrain.toDeckWorld(r.s, r.u, h);
      const chasm = game.terrain.getChasmInfo(r.s);
      const baseY = chasm.inChasm ? wp.y : game.terrain.toWorld(r.s, r.u, 0).y + h;

      const headingYaw = -Math.atan2(game.terrain.centerXSlope(r.s), 1);
      const lean = Math.max(-0.5, Math.min(0.5, -(r.vu || 0) * 0.032));
      const isWing = r.vehicle === 'wing';
      const isBike = r.vehicle === 'bike';

      this._tmpColor.set(r.color || DEFAULT_PALETTES[r.id % DEFAULT_PALETTES.length]);

      // ?anim=2: snowboard bots stand across the board like the player
      const stanceYaw = this.animHeroes && (r.vehicle || 'board') === 'board' ? -1.25 : 0;

      // Colored torso/jacket
      dummy.position.set(wp.x, baseY + (isWing ? 1.05 : 1.22), wp.z);
      dummy.rotation.set(isWing ? -1.1 : -0.18, headingYaw + stanceYaw, lean);
      dummy.scale.set(1.18, 1.18, 1.18);
      dummy.updateMatrix();
      this.instTorso.setMatrixAt(instIdx, dummy.matrix);
      this.instTorso.setColorAt(instIdx, this._tmpColor);

      // Dark legs + helmet silhouette
      dummy.position.set(wp.x, baseY + (isWing ? 0.95 : 0.72), wp.z);
      dummy.rotation.set(isWing ? -1.1 : 0, headingYaw + stanceYaw, lean * 0.8);
      dummy.scale.set(1.15, 1.15, 1.15);
      dummy.updateMatrix();
      this.instLegsHead.setMatrixAt(instIdx, dummy.matrix);

      // Ground gear (board/ski/bike)
      dummy.position.set(wp.x, baseY + (isBike ? 0.45 : 0.12), wp.z);
      dummy.rotation.set(0, headingYaw, lean * 0.6);
      if (isWing) {
        dummy.scale.set(0.001, 0.001, 0.001);
      } else if (isBike) {
        dummy.scale.set(0.65, 3.2, 0.88);
      } else {
        dummy.scale.set(1.15, 1.0, 1.15);
      }
      dummy.updateMatrix();
      this.instGear.setMatrixAt(instIdx, dummy.matrix);
      this.instGear.setColorAt(instIdx, this._tmpColor);

      // Wingsuit delta wing (only pushed to instWing when bot is flying!)
      if (isWing && wingIdx < MAX_INSTANCES) {
        dummy.position.set(wp.x, baseY + 1.18, wp.z);
        dummy.rotation.set(-0.12, headingYaw, lean * 1.4);
        dummy.scale.set(1.22, 1.22, 1.22);
        dummy.updateMatrix();
        this.instWing.setMatrixAt(wingIdx, dummy.matrix);
        this.instWing.setColorAt(wingIdx, this._tmpColor);
        wingIdx++;
      }

      instIdx++;
    }

    this.instTorso.count = instIdx;
    this.instLegsHead.count = instIdx;
    this.instGear.count = instIdx;
    this.instWing.count = wingIdx;

    if (instIdx > 0) {
      this.instTorso.instanceMatrix.needsUpdate = true;
      if (this.instTorso.instanceColor) this.instTorso.instanceColor.needsUpdate = true;
      this.instLegsHead.instanceMatrix.needsUpdate = true;
      this.instGear.instanceMatrix.needsUpdate = true;
      if (this.instGear.instanceColor) this.instGear.instanceColor.needsUpdate = true;
    }
    if (wingIdx > 0) {
      this.instWing.instanceMatrix.needsUpdate = true;
      if (this.instWing.instanceColor) this.instWing.instanceColor.needsUpdate = true;
    }
  }
}
