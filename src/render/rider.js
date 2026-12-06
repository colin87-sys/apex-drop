// APEX DROP — Sculpted Articulated 3D Rider + 4 AAA Showpiece Vehicle Rigs (Board, Ski, Downhill MTB, Rocket Wingsuit)

import * as THREE from 'three';
import { createRadialGlowTexture } from './textures.js';
import { HEADGEAR_MOUNT_Y, ModularRiderAssets, VEHICLE_FILE_MAP } from './wearables.js';
import { ToyRiderController, toyRidersEnabled } from './toy/toyController.js';
import { animV2Enabled } from './anim/flags.js';
import { RiderAnimator } from './anim/riderAnimator.js';
import { floorAt, pushOutU } from './anim/clearance.js';

const _floor = { h: 0, slope: 0 };
import { offAxisTilt } from '../sim/airTrick.js';

// Air tricks v2 scratch (no per-frame allocation)
const _airQ = new THREE.Quaternion();
const _qSpin = new THREE.Quaternion();
const _qTilt = new THREE.Quaternion();
const _qLip = new THREE.Quaternion();
const _AX_X = new THREE.Vector3(1, 0, 0);
const _AX_Y = new THREE.Vector3(0, 1, 0);
const _AX_Z = new THREE.Vector3(0, 0, 1);
const _AIR_PIVOT = new THREE.Vector3(0, 0.95, 0);
const _pivotV = new THREE.Vector3();
const _landFromQ = new THREE.Quaternion();
const _landFromP = new THREE.Vector3();
const _landToQ = new THREE.Quaternion();
const LAND_BLEND = 0.24; // s: air v2 touchdown turns any leftover rotation into the ground pose instead of snapping
import { DEFAULT_OUTFIT, normalizeOutfit } from '../meta/customization.js';

const damp1 = (cur, target, k, dt) => cur + (target - cur) * (1 - Math.exp(-k * Math.min(dt, 0.1)));

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/** Riders-Republic-style vibrant pro-art snowboard graphic (neon magenta / electric cyan / obsidian) */
function createSnowboardGraphicTexture() {
  const c = makeCanvas(256, 512);
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#0b101c';
  ctx.fillRect(0, 0, 256, 512);

  // Diagonal neon gradient sweeps
  const grad = ctx.createLinearGradient(0, 0, 256, 512);
  grad.addColorStop(0, '#ff1f8e');
  grad.addColorStop(0.28, '#9b2dff');
  grad.addColorStop(0.55, '#00e5ff');
  grad.addColorStop(0.82, '#ff1f8e');
  grad.addColorStop(1, '#ffd000');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);

  // Bold dark graphic slash across center
  ctx.fillStyle = '#0c111d';
  ctx.beginPath();
  ctx.moveTo(0, 120);
  ctx.lineTo(256, 60);
  ctx.lineTo(256, 365);
  ctx.lineTo(0, 425);
  ctx.closePath();
  ctx.fill();

  // Electric cyan & magenta speed chevrons
  ctx.strokeStyle = '#00f5ff';
  ctx.lineWidth = 14;
  for (let i = 0; i < 4; i++) {
    const y = 148 + i * 56;
    ctx.beginPath();
    ctx.moveTo(28, y + 32);
    ctx.lineTo(128, y - 10);
    ctx.lineTo(228, y + 32);
    ctx.stroke();
  }

  // Crisp white pro-brand emblem
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(128, 175);
  ctx.lineTo(192, 278);
  ctx.lineTo(156, 278);
  ctx.lineTo(128, 232);
  ctx.lineTo(100, 278);
  ctx.lineTo(64, 278);
  ctx.closePath();
  ctx.fill();

  // Magenta tip/tail graphic bars
  ctx.fillStyle = '#ff248e';
  ctx.fillRect(24, 38, 208, 14);
  ctx.fillRect(24, 460, 208, 14);

  // Fine white rail pinstripes
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(10, 0, 6, 512);
  ctx.fillRect(240, 0, 6, 512);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Solar-gold & crimson twin-tip freestyle ski graphic topsheet */
function createSkiGraphicTexture() {
  const c = makeCanvas(128, 512);
  const ctx = c.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#ff2e55');
  grad.addColorStop(0.18, '#ffbe0b');
  grad.addColorStop(0.5, '#ffe135');
  grad.addColorStop(0.82, '#ff6b1a');
  grad.addColorStop(1, '#ff2e55');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 512);

  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.moveTo(0, 120);
  ctx.lineTo(128, 170);
  ctx.lineTo(128, 345);
  ctx.lineTo(0, 295);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 3; i++) {
    const y = 155 + i * 44;
    ctx.beginPath();
    ctx.moveTo(14, y);
    ctx.lineTo(114, y + 32);
    ctx.lineTo(114, y + 44);
    ctx.lineTo(14, y + 12);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(16, 46, 96, 12);
  ctx.fillRect(16, 454, 96, 12);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Vivid racing livery texture for the Rocket Wingsuit airfoil (emerald + electric cyan + white chevrons) */
function createWingsuitLiveryTexture() {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');

  // Vibrant emerald-to-teal aerodynamic base
  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#00e68a');
  grad.addColorStop(0.5, '#00b894');
  grad.addColorStop(1, '#00d2ff');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Dark carbon-slate airfoil cell channels
  ctx.fillStyle = 'rgba(14, 23, 38, 0.72)';
  for (let x = 24; x < 512; x += 64) {
    ctx.fillRect(x, 0, 20, 512);
  }

  // Bold white & electric cyan racing chevrons
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 24;
  for (let y = 60; y < 500; y += 110) {
    ctx.beginPath();
    ctx.moveTo(20, y + 90);
    ctx.lineTo(256, y);
    ctx.lineTo(492, y + 90);
    ctx.stroke();
  }

  ctx.strokeStyle = '#00f5ff';
  ctx.lineWidth = 10;
  for (let y = 92; y < 500; y += 110) {
    ctx.beginPath();
    ctx.moveTo(20, y + 90);
    ctx.lineTo(256, y);
    ctx.lineTo(492, y + 90);
    ctx.stroke();
  }

  // Crimson-orange racing accent stripes
  ctx.fillStyle = '#ff3b22';
  ctx.fillRect(0, 210, 512, 18);
  ctx.fillRect(0, 390, 512, 16);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.32, 0.32);
  tex.offset.set(0.5, 0.5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Iridescent chrome-cyan-magenta wraparound goggle lens reflection texture */
function createGoggleLensTexture() {
  const c = makeCanvas(256, 128);
  const ctx = c.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 256, 128);
  grad.addColorStop(0, '#00c8ff');
  grad.addColorStop(0.32, '#5efcff');
  grad.addColorStop(0.55, '#1d8cff');
  grad.addColorStop(0.78, '#c23bff');
  grad.addColorStop(1, '#00f0ff');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  const sheen = ctx.createLinearGradient(0, 12, 0, 68);
  sheen.addColorStop(0, 'rgba(255,255,255,0.85)');
  sheen.addColorStop(0.45, 'rgba(255,255,255,0.22)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 12, 256, 56);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Enable shadows recursively on all solid meshes */
function enableShadows(obj) {
  obj.traverse((child) => {
    if (child.isMesh && !child.userData.noShadow) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

/** Connect two 3D points with a sculpted tapered cylinder tube */
function createTubeBetween(p1, p2, rBottom, rTop, mat, radialSegs = 8) {
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(rTop, rBottom, len, radialSegs);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.addVectors(p1, p2).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return mesh;
}

/** Create a curved cambered twin-tip board or ski mesh */
function createCurvedDeckGeometry(width, length, thickness, rockerLift, widthSegs = 8, lenSegs = 28) {
  const geo = new THREE.BoxGeometry(width, thickness, length, widthSegs, 1, lenSegs);
  const pos = geo.attributes.position;
  const halfL = length * 0.5;
  const halfW = width * 0.5;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);
    const nz = Math.abs(z) / halfL;

    let widthScale = 1 - 0.08 * Math.cos(nz * Math.PI);
    if (nz > 0.72) {
      const tipT = (nz - 0.72) / 0.28;
      widthScale *= Math.sqrt(Math.max(0.06, 1 - tipT * tipT * 0.94));
    }
    x *= widthScale;

    const camber = Math.cos(nz * Math.PI * 0.5) * 0.018;
    let rocker = 0;
    if (nz > 0.72) {
      const tipT = (nz - 0.72) / 0.28;
      rocker = tipT * tipT * rockerLift;
    }
    const edgeT = Math.abs(x) / Math.max(0.001, halfW * widthScale);
    if (edgeT > 0.88 && y > 0) {
      y *= 0.65;
    }

    pos.setXYZ(i, x, y + camber + rocker, z);
  }
  geo.computeVertexNormals();
  return geo;
}

// Vehicle seating for the generated vehicle models (tools/models/vehicles.mjs).
const BOARD_STANCE_LIFT = 0.044; // boot soles on the binding baseplates
const SKI_STANCE_LIFT = 0.036; // boot soles on the ski risers
const BOARD_YAW = -0.12; // board runs (almost) straight down the fall line

export class RiderRig {
  constructor(scene, options = {}) {
    this.root = new THREE.Group();
    this.root.scale.setScalar(1.24);
    scene.add(this.root);

    // Squash & stretch + trick rotation hierarchy
    this.scalePivot = new THREE.Group();
    this.rotPivot = new THREE.Group();
    this.scalePivot.add(this.rotPivot);
    this.root.add(this.scalePivot);

    // Build sculpted articulated rider body + 4 hero vehicles (instant procedural fallback)
    this.bodyGroup = this._buildRiderBody();
    this.rotPivot.add(this.bodyGroup);

    this.vehicles = {
      board: this._buildSnowboard(),
      ski: this._buildSkis(),
      bike: this._buildBike(),
      wing: this._buildWingsuit(),
    };
    for (const [key, v] of Object.entries(this.vehicles)) {
      v.visible = false;
      enableShadows(v);
      if (key === 'wing') {
        this.torso.add(v);
      } else {
        this.rotPivot.add(v);
      }
    }
    enableShadows(this.bodyGroup);

    // Sculpted Blender modular wearables & vehicles (.glb) with atomic swap & shared material pooling
    this.modularRoot = new THREE.Group();
    this.modularRoot.name = 'ModularRiderRoot';
    this.rotPivot.add(this.modularRoot);

    this.outfit = normalizeOutfit(options.outfit || DEFAULT_OUTFIT);
    const initialVehicle = options.vehicle || 'board';
    this._requestedModularVehicle = initialVehicle;
    this.lobbyMode = false;

    // ?anim=2: the new animator on the toy rig (skeleton v2, wingsuit membrane, per-vehicle clips)
    this.animV2 = animV2Enabled() && toyRidersEnabled();
    this.modular = new ModularRiderAssets(this.modularRoot, {
      outfit: this.outfit,
      vehicle: initialVehicle,
      // the membrane is skinned to the rider, so the wingsuit model is only the jet pack
      vehicleFiles: this.animV2 ? { ...VEHICLE_FILE_MAP, wing: 'wingsuit_pack.glb', wingsuit: 'wingsuit_pack.glb' } : undefined,
    });
    this.modular.bodySlot.visible = false;
    this.modular.headSlot.visible = false;
    this.modular.vehicleSlot.visible = false;

    // Toy riders (skinned parts on the procedural joints above). Opt-in while the themes are built.
    this.toy = toyRidersEnabled()
      ? new ToyRiderController(this, { outfit: this.outfit })
      : null;
    this.animator = this.animV2 && this.toy ? new RiderAnimator(this) : null;

    // Exhaust plumes for the generated wingsuit's twin jets (lives beside the swappable vehicle node)
    this.jetFlames = new THREE.Group();
    this.jetFlames.name = 'WingsuitJetFlames';
    const flameMatOuter = new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
    const flameMatCore = new THREE.MeshBasicMaterial({ color: 0xfff1b0, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
    for (const sx of [-1, 1]) {
      const plume = new THREE.Group();
      plume.position.set(sx * 0.1, 0.965, 0.27);
      const outer = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.42, 12, 1, true), flameMatOuter);
      outer.rotation.x = Math.PI;
      outer.position.y = -0.21;
      const core = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.24, 10, 1, true), flameMatCore);
      core.rotation.x = Math.PI;
      core.position.y = -0.12;
      outer.userData.noShadow = true;
      core.userData.noShadow = true;
      plume.add(outer, core);
      this.jetFlames.add(plume);
    }
    this.jetFlames.visible = false;
    this.modular.vehicleSlot.add(this.jetFlames);

    // Kick off non-blocking async load of default Blender wearables & vehicle
    this.modular.setOutfit(this.outfit).catch(() => {});
    this.modular.setVehicle(initialVehicle).catch(() => {});

    // Expanding glowing Morph Ring shown briefly on Vehicle Swap!
    this.swapRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.5, 0.14, 10, 32),
      new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0 })
    );
    this.swapRing.rotation.x = Math.PI / 2;
    this.swapRing.userData.noShadow = true;
    this.root.add(this.swapRing);

    // Glowing APEX Overdrive aura ring around rider
    this.apexHalo = new THREE.Mesh(
      new THREE.TorusGeometry(1.35, 0.085, 10, 28),
      new THREE.MeshBasicMaterial({ color: 0xffb800, transparent: true, opacity: 0 })
    );
    this.apexHalo.position.y = 1.2;
    this.apexHalo.userData.noShadow = true;
    this.rotPivot.add(this.apexHalo);

    // Crisp ground shadow blob so altitude above terrain is instantly readable!
    this.shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 3.2),
      new THREE.MeshBasicMaterial({
        map: createRadialGlowTexture('rgba(12, 22, 42, 0.72)', 'rgba(12, 22, 42, 0)'),
        transparent: true,
        depthWrite: false,
      })
    );
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.userData.noShadow = true;
    scene.add(this.shadow);

    this.squashY = 1;
    this.squashVy = 0;
    this.wheelSpin = 0;
  }

  /** Apply a new modular rider outfit (archetype + headgear + colourway) with hitch-free atomic swap. */
  setOutfit(outfit) {
    this.outfit = normalizeOutfit(outfit);
    if (this.toy) this.toy.setOutfit(this.outfit);
    return this.modular.setOutfit(this.outfit);
  }

  /** Toggle 3D Character Lobby showcase mode (heroic upright posture on turntable pedestal). */
  setLobbyMode(active) {
    this.lobbyMode = Boolean(active);
  }

  _buildRiderBody() {
    const g = new THREE.Group();

    const jacketMat = new THREE.MeshStandardMaterial({
      color: 0xed3c1e, // Vivid alpine crimson-orange shell
      roughness: 0.44,
      metalness: 0.05,
    });
    const jacketDarkMat = new THREE.MeshStandardMaterial({
      color: 0x161d2b,
      roughness: 0.56,
      metalness: 0.08,
    });
    const jacketWhiteMat = new THREE.MeshStandardMaterial({
      color: 0xf5f8fc,
      roughness: 0.4,
      metalness: 0.04,
    });
    const pantsMat = new THREE.MeshStandardMaterial({
      color: 0x202a3c,
      roughness: 0.62,
      metalness: 0.04,
    });
    const kneePadMat = new THREE.MeshStandardMaterial({
      color: 0x111722,
      roughness: 0.5,
      metalness: 0.12,
    });
    const bootMat = new THREE.MeshStandardMaterial({
      color: 0x151b26,
      roughness: 0.48,
      metalness: 0.14,
    });
    const bootAccentMat = new THREE.MeshStandardMaterial({
      color: 0xff4c24,
      roughness: 0.35,
      metalness: 0.15,
    });
    const helmetMat = new THREE.MeshStandardMaterial({
      color: 0x141923,
      roughness: 0.34,
      metalness: 0.22,
    });
    const goggleLensTex = createGoggleLensTexture();
    const goggleMat = new THREE.MeshStandardMaterial({
      map: goggleLensTex,
      color: 0xffffff,
      emissive: 0x008fb8,
      emissiveIntensity: 0.42,
      roughness: 0.1,
      metalness: 0.85,
    });
    const goggleFrameMat = new THREE.MeshStandardMaterial({
      color: 0x0d121c,
      roughness: 0.4,
      metalness: 0.25,
    });
    const gloveMat = new THREE.MeshStandardMaterial({
      color: 0x151b26,
      roughness: 0.52,
      metalness: 0.1,
    });
    const packMat = new THREE.MeshStandardMaterial({
      color: 0x141b28,
      roughness: 0.54,
      metalness: 0.14,
    });
    const beaconCyanMat = new THREE.MeshStandardMaterial({
      color: 0x00f5ff,
      emissive: 0x00e5ff,
      emissiveIntensity: 1.35,
      roughness: 0.2,
    });
    const beaconGoldMat = new THREE.MeshStandardMaterial({
      color: 0xffc800,
      emissive: 0xffa800,
      emissiveIntensity: 1.0,
      roughness: 0.2,
    });
    const scarfMat = new THREE.MeshStandardMaterial({
      color: 0xffcf14,
      roughness: 0.55,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const scarfTrimMat = new THREE.MeshStandardMaterial({
      color: 0xff3b22,
      roughness: 0.5,
      side: THREE.DoubleSide,
    });

    // === HIPS & ARTICULATED LEGS ===
    this.hipsGroup = new THREE.Group();
    this.hipsGroup.position.set(0, 0.86, 0);
    // skeleton v2 root (whole-body clip motion); identity unless the new animator drives it
    this.animRoot = new THREE.Group();
    this.animRoot.name = 'animRoot';
    g.add(this.animRoot);
    this.animRoot.add(this.hipsGroup);

    const pelvis = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.16, 8, 12), pantsMat);
    pelvis.rotation.z = Math.PI / 2;
    pelvis.scale.set(1, 1, 0.82);
    this.hipsGroup.add(pelvis);

    const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.245, 0.1, 14), jacketDarkMat);
    hem.position.y = 0.08;
    hem.scale.set(1.06, 1, 0.72);
    this.hipsGroup.add(hem);

    const buildLeg = (side) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.155, -0.02, 0);

      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.108, 0.26, 8, 12), pantsMat);
      thigh.position.set(0, -0.19, 0);
      hip.add(thigh);

      const legStripe = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.2, 6, 8), jacketWhiteMat);
      legStripe.position.set(side * 0.09, -0.18, 0.01);
      hip.add(legStripe);

      const knee = new THREE.Group();
      knee.position.set(0, -0.37, 0);
      hip.add(knee);

      const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.098, 10, 8), kneePadMat);
      kneeCap.scale.set(0.95, 1.05, 1.05);
      kneeCap.position.set(0, 0, -0.025);
      knee.add(kneeCap);

      const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.092, 0.25, 8, 12), pantsMat);
      shin.position.set(0, -0.18, 0.01);
      knee.add(shin);

      const bootGroup = new THREE.Group();
      bootGroup.position.set(0, -0.36, -0.02);
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.098, 0.14, 12), bootMat);
      cuff.position.set(0, 0.04, 0.02);
      const toeBox = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.14, 8, 10), bootMat);
      toeBox.rotation.x = Math.PI / 2;
      toeBox.position.set(0, -0.03, -0.05);
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.045, 0.31), kneePadMat);
      sole.position.set(0, -0.085, -0.04);
      const heelAccent = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.055, 0.08), bootAccentMat);
      heelAccent.position.set(0, -0.04, 0.08);
      bootGroup.add(cuff, toeBox, sole, heelAccent);
      knee.add(bootGroup);

      return { hip, knee };
    };

    const leftLegRig = buildLeg(-1);
    const rightLegRig = buildLeg(1);
    this.leftHip = leftLegRig.hip;
    this.leftKnee = leftLegRig.knee;
    this.rightHip = rightLegRig.hip;
    this.rightKnee = rightLegRig.knee;
    this.hipsGroup.add(this.leftHip, this.rightHip);

    // === SCULPTED TORSO & TECHNICAL ALPINE SHELL JACKET ===
    this.torso = new THREE.Group();
    this.torso.position.set(0, 0.08, 0);
    this.hipsGroup.add(this.torso);

    const chestMain = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.215, 0.56, 16), jacketMat);
    chestMain.position.set(0, 0.31, 0);
    chestMain.scale.set(1.08, 1, 0.68);
    this.torso.add(chestMain);

    const upperChest = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.24, 10, 14), jacketMat);
    upperChest.rotation.z = Math.PI / 2;
    upperChest.position.set(0, 0.55, 0);
    upperChest.scale.set(1.04, 1, 0.85);
    this.torso.add(upperChest);

    for (const side of [-1, 1]) {
      const yoke = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), jacketDarkMat);
      yoke.position.set(side * 0.23, 0.56, 0);
      yoke.scale.set(1.05, 0.72, 1.05);
      this.torso.add(yoke);
    }

    const whiteChestBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.268, 0.255, 0.13, 16),
      jacketWhiteMat
    );
    whiteChestBand.position.set(0, 0.43, 0);
    whiteChestBand.scale.set(1.1, 1, 0.7);
    this.torso.add(whiteChestBand);

    const zipper = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.56, 0.03), jacketDarkMat);
    zipper.position.set(0, 0.33, -0.188);
    this.torso.add(zipper);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.175, 0.13, 14), jacketDarkMat);
    collar.position.set(0, 0.67, 0.01);
    this.torso.add(collar);

    const hood = new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.1, 8, 12), jacketMat);
    hood.rotation.z = Math.PI / 2;
    hood.position.set(0, 0.63, 0.13);
    hood.scale.set(1, 0.85, 0.8);
    this.torso.add(hood);

    // === TACTICAL HYDRATION BACKPACK WITH STRAPS & LED BEACON ===
    const packGroup = new THREE.Group();
    packGroup.position.set(0, 0.36, 0.21);
    const packBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.165, 0.26, 8, 14), packMat);
    packBody.scale.set(1.18, 1, 0.66);
    packGroup.add(packBody);

    const packPocket = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.09), jacketDarkMat);
    packPocket.position.set(0, -0.08, 0.09);
    packGroup.add(packPocket);

    const beaconStrip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.045, 0.04), beaconCyanMat);
    beaconStrip.position.set(0, 0.11, 0.115);
    const beaconGold = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.032, 0.04), beaconGoldMat);
    beaconGold.position.set(0, 0.05, 0.115);
    packGroup.add(beaconStrip, beaconGold);

    for (const side of [-1, 1]) {
      const strapFront = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.42, 0.04), packMat);
      strapFront.position.set(side * 0.15, 0.05, -0.39);
      strapFront.rotation.z = side * -0.06;
      packGroup.add(strapFront);
    }
    const sternumStrap = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.045, 0.045), packMat);
    sternumStrap.position.set(0, 0.06, -0.395);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.055, 0.055), beaconGoldMat);
    buckle.position.set(0, 0.06, -0.4);
    packGroup.add(sternumStrap, buckle);

    this.packGroup = packGroup;
    this.torso.add(packGroup);

    // === AERODYNAMIC HELMET + CURVED IRIDESCENT CHROME-CYAN GOGGLES ===
    this.head = new THREE.Group();
    this.head.position.set(0, 0.85, -0.01);
    this.torso.add(this.head);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.12, 12), jacketDarkMat);
    neck.position.y = -0.14;
    this.head.add(neck);

    const helmetShell = new THREE.Mesh(new THREE.SphereGeometry(0.215, 18, 14), helmetMat);
    helmetShell.scale.set(0.96, 1.02, 1.12);
    this.head.add(helmetShell);

    const helmetCrest = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.18, 6, 10), jacketDarkMat);
    helmetCrest.rotation.x = Math.PI / 2;
    helmetCrest.position.set(0, 0.19, 0.02);
    this.head.add(helmetCrest);

    const visorBrim = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.032, 0.11), helmetMat);
    visorBrim.position.set(0, 0.11, -0.2);
    visorBrim.rotation.x = 0.2;
    this.head.add(visorBrim);

    const chinGuard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.145, 0.12, 0.11, 14, 1, false, -Math.PI * 0.45, Math.PI * 0.9),
      helmetMat
    );
    chinGuard.rotation.y = Math.PI;
    chinGuard.position.set(0, -0.1, -0.05);
    this.head.add(chinGuard);

    const goggleLens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.222, 0.218, 0.115, 20, 1, true, Math.PI * 0.68, Math.PI * 0.64),
      goggleMat
    );
    goggleLens.position.set(0, 0.02, -0.02);
    this.head.add(goggleLens);

    const goggleTopRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.014, 8, 22, Math.PI * 0.66),
      goggleFrameMat
    );
    goggleTopRim.rotation.x = Math.PI / 2;
    goggleTopRim.rotation.z = Math.PI * 0.67;
    goggleTopRim.position.set(0, 0.075, -0.02);
    const goggleBotRim = goggleTopRim.clone();
    goggleBotRim.position.set(0, -0.035, -0.02);
    this.head.add(goggleTopRim, goggleBotRim);

    const goggleStrap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.212, 0.212, 0.068, 20, 1, true, -Math.PI * 0.68, Math.PI * 1.36),
      jacketWhiteMat
    );
    goggleStrap.position.set(0, 0.02, 0.01);
    this.head.add(goggleStrap);

    // === MULTI-SEGMENT PHYSICS-FLOWING SCARF (ANCHORED AT NECK, STREAMS BACKWARD ALONG +Z!) ===
    const scarfWrap = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.038, 8, 18), scarfMat);
    scarfWrap.rotation.x = Math.PI / 2;
    scarfWrap.position.set(0, 0.68, 0.0);
    this.torso.add(scarfWrap);

    // Pivot centered at neck so counter-rotating Y streams scarf cleanly backward (+Z) in ANY stance!
    this.scarfAnchor = new THREE.Group();
    this.scarfAnchor.position.set(0, 0.67, 0.0);
    this.torso.add(this.scarfAnchor);

    this.scarfSegs = [];
    let parentScarf = this.scarfAnchor;
    const segLen = 0.2;
    for (let i = 0; i < 4; i++) {
      const seg = new THREE.Group();
      if (i === 0) {
        seg.position.set(0, -0.01, 0.16);
      } else {
        seg.position.set(0, 0, segLen);
      }
      const w = 0.135 - i * 0.018;
      const ribbon = new THREE.Mesh(new THREE.BoxGeometry(w, 0.024, segLen + 0.02), scarfMat);
      ribbon.position.set(0, 0, segLen * 0.5);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(w * 0.34, 0.028, segLen + 0.015), scarfTrimMat);
      stripe.position.set(0, 0, segLen * 0.5);
      seg.add(ribbon, stripe);
      parentScarf.add(seg);
      this.scarfSegs.push(seg);
      parentScarf = seg;
    }

    // === ARTICULATED UPPER & LOWER ARMS + GLOVES + SKI POLE MOUNTS ===
    const buildArm = (side) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.32, 0.56, 0);

      const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.084, 0.21, 8, 12), jacketMat);
      upperArm.position.set(0, -0.15, 0);
      shoulder.add(upperArm);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.29, 0);
      shoulder.add(elbow);

      const elbowPad = new THREE.Mesh(new THREE.SphereGeometry(0.078, 10, 8), jacketDarkMat);
      elbow.add(elbowPad);

      const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.2, 8, 12), jacketMat);
      forearm.position.set(0, -0.14, 0);
      elbow.add(forearm);

      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.07, 0.06, 10), jacketWhiteMat);
      cuff.position.set(0, -0.24, 0);
      elbow.add(cuff);

      const glove = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.075, 8, 10), gloveMat);
      glove.position.set(0, -0.31, -0.01);
      elbow.add(glove);

      const poleGroup = this._buildSkiPole(side);
      poleGroup.position.set(0, -0.33, -0.02);
      poleGroup.visible = false;
      elbow.add(poleGroup);

      return { shoulder, elbow, poleGroup };
    };

    const leftArmRig = buildArm(-1);
    const rightArmRig = buildArm(1);
    this.leftArm = leftArmRig.shoulder;
    this.leftElbow = leftArmRig.elbow;
    this.rightArm = rightArmRig.shoulder;
    this.rightElbow = rightArmRig.elbow;
    this.skiPoles = [leftArmRig.poleGroup, rightArmRig.poleGroup];

    this.torso.add(this.leftArm, this.rightArm);
    this._addSkeletonV2Joints();
    return g;
  }

  /**
   * Skeleton v2 joints (src/render/toy/rig.js): a chest between the torso and the head/arms, wrists, ankles and
   * two accessory joints. They sit at identity for the procedural body, so its look and poses are unchanged;
   * toy riders move them to the toy proportions and the ?anim=2 animator poses them.
   */
  _addSkeletonV2Joints() {
    this.chest = new THREE.Group();
    this.chest.name = 'chest';
    this.torso.add(this.chest);
    this.chest.add(this.head, this.leftArm, this.rightArm);
    const joint = (name, parent, y = 0) => {
      const j = new THREE.Group();
      j.name = name;
      j.position.y = y;
      parent.add(j);
      return j;
    };
    this.leftHand = joint('leftHand', this.leftElbow, -0.2);
    this.rightHand = joint('rightHand', this.rightElbow, -0.2);
    this.leftFoot = joint('leftFoot', this.leftKnee, -0.3);
    this.rightFoot = joint('rightFoot', this.rightKnee, -0.3);
    this.acc0 = joint('acc0', this.chest);
    this.acc1 = joint('acc1', this.hipsGroup);
  }

  _buildSkiPole(side) {
    const pg = new THREE.Group();
    const shaftMat = new THREE.MeshStandardMaterial({
      color: 0xe6294a,
      roughness: 0.3,
      metalness: 0.55,
    });
    const gripMat = new THREE.MeshStandardMaterial({
      color: 0x151a24,
      roughness: 0.7,
    });
    const basketMat = new THREE.MeshStandardMaterial({
      color: 0xffd000,
      roughness: 0.4,
    });
    const tipMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.85,
      roughness: 0.2,
    });

    const poleInner = new THREE.Group();
    poleInner.rotation.x = 1.18;
    poleInner.rotation.z = side * -0.14;
    pg.add(poleInner);

    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.022, 0.16, 8), gripMat);
    grip.position.y = 0.04;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.011, 1.24, 8), shaftMat);
    shaft.position.y = -0.62;
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.018, 12), basketMat);
    basket.position.y = -1.12;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.013, 0.09, 6), tipMat);
    tip.rotation.x = Math.PI;
    tip.position.y = -1.27;

    poleInner.add(grip, shaft, basket, tip);
    return pg;
  }

  _buildSnowboard() {
    const g = new THREE.Group();

    const boardTex = createSnowboardGraphicTexture();
    const deckMat = new THREE.MeshStandardMaterial({
      map: boardTex,
      emissive: 0x22082a,
      emissiveIntensity: 0.18,
      roughness: 0.22,
      metalness: 0.16,
    });
    const edgeMat = new THREE.MeshStandardMaterial({
      color: 0xdbe4ee,
      metalness: 0.9,
      roughness: 0.18,
    });
    const bindingMat = new THREE.MeshStandardMaterial({
      color: 0x151c29,
      roughness: 0.45,
      metalness: 0.2,
    });
    const strapAccentMat = new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x007a99,
      emissiveIntensity: 0.35,
      roughness: 0.3,
    });

    const deckGeo = createCurvedDeckGeometry(0.48, 2.28, 0.055, 0.18, 8, 28);
    const deck = new THREE.Mesh(deckGeo, deckMat);
    deck.position.y = 0.07;
    g.add(deck);

    const steelEdgeGeo = createCurvedDeckGeometry(0.496, 2.295, 0.024, 0.18, 8, 28);
    const steelEdge = new THREE.Mesh(steelEdgeGeo, edgeMat);
    steelEdge.position.y = 0.056;
    g.add(steelEdge);

    for (const [zPos, yaw] of [
      [-0.36, 0.24],
      [0.36, -0.24],
    ]) {
      const bg = new THREE.Group();
      bg.position.set(0, 0.11, zPos);
      bg.rotation.y = yaw;

      const baseplate = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.036, 0.22), bindingMat);
      const highback = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.22, 0.19), bindingMat);
      highback.position.set(0.145, 0.11, 0);
      highback.rotation.z = -0.18;
      const ankleStrap = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 6, 12, Math.PI), strapAccentMat);
      ankleStrap.rotation.y = Math.PI / 2;
      ankleStrap.position.set(0.02, 0.08, 0);
      const toeStrap = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.018, 6, 12, Math.PI), bindingMat);
      toeStrap.rotation.y = Math.PI / 2;
      toeStrap.position.set(-0.09, 0.045, 0);

      bg.add(baseplate, highback, ankleStrap, toeStrap);
      g.add(bg);
    }

    return g;
  }

  _buildSkis() {
    const g = new THREE.Group();

    const skiTex = createSkiGraphicTexture();
    const skiMat = new THREE.MeshStandardMaterial({
      map: skiTex,
      roughness: 0.24,
      metalness: 0.18,
    });
    const edgeMat = new THREE.MeshStandardMaterial({
      color: 0xdce5f0,
      metalness: 0.9,
      roughness: 0.2,
    });
    const bindDarkMat = new THREE.MeshStandardMaterial({
      color: 0x161d29,
      roughness: 0.42,
      metalness: 0.3,
    });
    const bindRedMat = new THREE.MeshStandardMaterial({
      color: 0xff2e55,
      roughness: 0.35,
      metalness: 0.25,
    });

    const skiGeo = createCurvedDeckGeometry(0.165, 2.38, 0.042, 0.18, 6, 28);
    const edgeGeo = createCurvedDeckGeometry(0.178, 2.392, 0.018, 0.18, 6, 28);

    for (const sx of [-0.19, 0.19]) {
      const sg = new THREE.Group();
      sg.position.set(sx, 0.06, 0);

      const deck = new THREE.Mesh(skiGeo, skiMat);
      const edge = new THREE.Mesh(edgeGeo, edgeMat);
      edge.position.y = -0.014;
      sg.add(deck, edge);

      const riser = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.03, 0.48), bindDarkMat);
      riser.position.set(0, 0.038, 0.02);
      const toePiece = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.065, 0.13), bindRedMat);
      toePiece.position.set(0, 0.068, -0.17);
      const heelPiece = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.085, 0.15), bindDarkMat);
      heelPiece.position.set(0, 0.078, 0.19);
      const heelCap = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.11), bindRedMat);
      heelCap.position.set(0, 0.125, 0.2);

      sg.add(riser, toePiece, heelPiece, heelCap);
      g.add(sg);
    }

    return g;
  }

  _buildBike() {
    const g = new THREE.Group();

    // High-contrast metallic race-orange/gold downhill frame so bike pops vividly in canyon dust!
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0xff7b1a,
      emissive: 0x6b2200,
      emissiveIntensity: 0.38,
      roughness: 0.24,
      metalness: 0.58,
    });
    const carbonMat = new THREE.MeshStandardMaterial({
      color: 0x1a2232,
      roughness: 0.38,
      metalness: 0.28,
    });
    const kashimaGoldMat = new THREE.MeshStandardMaterial({
      color: 0xffcc33, // Gleaming Fox Kashima gold fork stanchions & coil spring
      emissive: 0x5c3e00,
      emissiveIntensity: 0.32,
      roughness: 0.14,
      metalness: 0.9,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xe2eaf4,
      roughness: 0.18,
      metalness: 0.92,
    });
    const tireMat = new THREE.MeshStandardMaterial({
      color: 0x161a22,
      roughness: 0.85,
      metalness: 0.05,
    });
    const rimAccentMat = new THREE.MeshStandardMaterial({
      color: 0xffd400,
      emissive: 0x705500,
      emissiveIntensity: 0.4,
      roughness: 0.25,
      metalness: 0.45,
    });
    const caliperRedMat = new THREE.MeshStandardMaterial({
      color: 0xff294a,
      emissive: 0x550814,
      emissiveIntensity: 0.3,
      roughness: 0.3,
      metalness: 0.4,
    });

    // === BOLDER KNOBBY TREADED WHEELS WITH DISC BRAKE ROTORS & GOLD RIMS ===
    const makeWheel = (zPos) => {
      const wg = new THREE.Group();
      wg.position.set(0, 0.48, zPos);

      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.105, 10, 24), tireMat);
      tire.rotation.y = Math.PI / 2;
      wg.add(tire);

      for (let i = 0; i < 18; i++) {
        const ang = (i / 18) * Math.PI * 2;
        const lug = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.044, 0.072), tireMat);
        lug.position.set(0, Math.cos(ang) * 0.505, Math.sin(ang) * 0.505);
        lug.rotation.x = -ang;
        wg.add(lug);
      }

      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.315, 0.034, 8, 22), carbonMat);
      rim.rotation.y = Math.PI / 2;
      const rimStripe = new THREE.Mesh(new THREE.TorusGeometry(0.295, 0.018, 6, 22), rimAccentMat);
      rimStripe.rotation.y = Math.PI / 2;
      wg.add(rim, rimStripe);

      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.18, 10), steelMat);
      hub.rotation.z = Math.PI / 2;
      wg.add(hub);

      for (let i = 0; i < 6; i++) {
        const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.62, 5), steelMat);
        spoke.rotation.x = (i / 6) * Math.PI;
        wg.add(spoke);
      }

      const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.016, 16), steelMat);
      rotor.rotation.z = Math.PI / 2;
      rotor.position.x = -0.085;
      wg.add(rotor);

      return wg;
    };

    this.frontWheel = makeWheel(-0.94);
    this.rearWheel = makeWheel(0.88);
    g.add(this.frontWheel, this.rearWheel);

    // === HYDROFORMED FULL-SUSPENSION FRAME ===
    const headTop = new THREE.Vector3(0, 1.2, -0.63);
    const headBot = new THREE.Vector3(0, 0.98, -0.72);
    const bb = new THREE.Vector3(0, 0.46, 0.06);
    const seatJoint = new THREE.Vector3(0, 0.9, 0.25);
    const seatTop = new THREE.Vector3(0, 1.05, 0.31);
    const rearAxleL = new THREE.Vector3(-0.09, 0.48, 0.88);
    const rearAxleR = new THREE.Vector3(0.09, 0.48, 0.88);
    const rockerPivot = new THREE.Vector3(0, 0.8, 0.21);

    g.add(createTubeBetween(headBot, headTop, 0.056, 0.056, frameMat, 10));
    g.add(createTubeBetween(headTop, seatJoint, 0.05, 0.058, frameMat, 10));
    g.add(createTubeBetween(headBot, bb, 0.068, 0.062, frameMat, 10));
    g.add(createTubeBetween(bb, seatJoint, 0.05, 0.046, frameMat, 10));

    // Rear swingarm triangle
    g.add(createTubeBetween(new THREE.Vector3(-0.065, 0.46, 0.08), rearAxleL, 0.036, 0.028, frameMat, 8));
    g.add(createTubeBetween(new THREE.Vector3(0.065, 0.46, 0.08), rearAxleR, 0.036, 0.028, frameMat, 8));
    g.add(createTubeBetween(new THREE.Vector3(-0.065, 0.8, 0.24), rearAxleL, 0.032, 0.026, steelMat, 8));
    g.add(createTubeBetween(new THREE.Vector3(0.065, 0.8, 0.24), rearAxleR, 0.032, 0.026, steelMat, 8));

    // Rear Gold Coil Shock
    const shockBot = new THREE.Vector3(0, 0.58, -0.05);
    g.add(createTubeBetween(shockBot, rockerPivot, 0.028, 0.028, carbonMat, 8));
    const shockDir = new THREE.Vector3().subVectors(rockerPivot, shockBot);
    const shockQuat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      shockDir.clone().normalize()
    );
    for (let i = 0; i < 5; i++) {
      const t = 0.22 + i * 0.14;
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.015, 6, 12), kashimaGoldMat);
      coil.position.lerpVectors(shockBot, rockerPivot, t);
      coil.quaternion.copy(shockQuat);
      coil.rotateX(Math.PI / 2);
      g.add(coil);
    }

    // === DUAL-CROWN FRONT SUSPENSION FORK (CRISP SILVER/GOLD STANCHIONS) ===
    for (const side of [-1, 1]) {
      const fx = side * 0.105;
      const axlePt = new THREE.Vector3(fx, 0.48, -0.94);
      const midPt = new THREE.Vector3(fx, 0.9, -0.75);
      const crownTopPt = new THREE.Vector3(fx, 1.26, -0.6);
      g.add(createTubeBetween(axlePt, midPt, 0.038, 0.042, steelMat, 10));
      g.add(createTubeBetween(midPt, crownTopPt, 0.032, 0.032, kashimaGoldMat, 10));
    }
    const lowerCrown = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.045, 0.095), carbonMat);
    lowerCrown.position.set(0, 0.98, -0.72);
    const upperCrown = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.044, 0.095), carbonMat);
    upperCrown.position.set(0, 1.24, -0.61);
    const frontCaliper = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.085, 0.075), caliperRedMat);
    frontCaliper.position.set(-0.09, 0.58, -0.84);
    g.add(lowerCrown, upperCrown, frontCaliper);

    // === WIDE RISER HANDLEBARS, STEM, GRIPS, DRIVETRAIN & SADDLE ===
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.12), steelMat);
    stem.position.set(0, 1.29, -0.63);
    g.add(stem);

    for (const side of [-1, 1]) {
      const barStart = new THREE.Vector3(0, 1.3, -0.64);
      const barEnd = new THREE.Vector3(side * 0.52, 1.34, -0.56);
      g.add(createTubeBetween(barStart, barEnd, 0.024, 0.022, steelMat, 8));
      const gripStart = new THREE.Vector3(side * 0.34, 1.326, -0.588);
      g.add(createTubeBetween(gripStart, barEnd, 0.034, 0.034, frameMat, 8));
    }

    g.add(createTubeBetween(seatJoint, seatTop, 0.024, 0.024, steelMat, 8));
    const saddle = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.22, 6, 10), carbonMat);
    saddle.rotation.x = Math.PI / 2;
    saddle.scale.set(1.15, 1, 0.55);
    saddle.position.set(0, 1.08, 0.31);
    g.add(saddle);

    const bbMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.17, 12), carbonMat);
    bbMesh.rotation.z = Math.PI / 2;
    bbMesh.position.copy(bb);
    const chainring = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.02, 16), steelMat);
    chainring.rotation.z = Math.PI / 2;
    chainring.position.set(0.085, 0.46, 0.06);
    g.add(bbMesh, chainring);

    for (const side of [-1, 1]) {
      const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.032, 0.14), kashimaGoldMat);
      pedal.position.set(side * 0.2, 0.44, 0.06 + side * 0.04);
      g.add(pedal);
    }

    return g;
  }

  _buildWingsuit() {
    const g = new THREE.Group();

    const wingLiveryTex = createWingsuitLiveryTexture();
    const wingFabricMat = new THREE.MeshStandardMaterial({
      map: wingLiveryTex,
      color: 0xffffff,
      emissive: 0x063d2e,
      emissiveIntensity: 0.28,
      roughness: 0.52,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
    const wingDarkMat = new THREE.MeshStandardMaterial({
      color: 0x162033,
      roughness: 0.48,
      metalness: 0.18,
    });
    const cyanTrimMat = new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x00d9ff,
      emissiveIntensity: 1.15,
      roughness: 0.2,
    });
    const turbineMat = new THREE.MeshStandardMaterial({
      color: 0x263244,
      roughness: 0.26,
      metalness: 0.84,
    });
    const nozzleGlowMat = new THREE.MeshStandardMaterial({
      color: 0xff6b1a,
      emissive: 0xff5500,
      emissiveIntensity: 1.35,
      roughness: 0.2,
      metalness: 0.5,
    });

    // === AUTHENTIC RIDERS REPUBLIC WINGSUIT (PARENTED DIRECTLY TO TORSO!) ===
    // Torso local space: +Y = head (forward when prone), -Y = hips/boots (back), +Z = out of back (up when prone)
    // Shoulders sit at (±0.32, +0.56, 0), swept wrists at (±0.85, +0.28, 0), boots at (±0.22, -0.76, 0).
    this.wingMembraneGroup = new THREE.Group();
    this.wingMembraneGroup.position.set(0, 0, 0);
    g.add(this.wingMembraneGroup);

    const armWingShape = new THREE.Shape();
    // Left arm-wing in torso XY: shoulder (-0.26, 0.56) -> exact arm/wrist (-0.90, 0.27) -> graceful curve to ankle (-0.24, -0.76) -> hip (-0.17, 0.0)
    armWingShape.moveTo(-0.26, 0.56);
    armWingShape.quadraticCurveTo(-0.58, 0.43, -0.90, 0.27);
    armWingShape.quadraticCurveTo(-0.84, -0.26, -0.24, -0.76);
    armWingShape.lineTo(-0.17, 0.0);
    armWingShape.closePath();

    const armWingGeo = new THREE.ExtrudeGeometry(armWingShape, {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
    });
    armWingGeo.translate(0, 0, -0.011);

    this.wingSidePivots = [];
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.26, 0.56, 0);

      const wingPanel = new THREE.Mesh(armWingGeo, wingFabricMat);
      wingPanel.position.set(-side * 0.26, -0.56, 0);
      if (side === 1) {
        wingPanel.scale.x = -1;
      }
      pivot.add(wingPanel);

      // Sleek leading-edge trim running right under the arm from shoulder to wrist
      const leadStart = new THREE.Vector3(0, 0, 0.01);
      const leadEnd = new THREE.Vector3(side * 0.64, -0.29, 0.01);
      pivot.add(createTubeBetween(leadStart, leadEnd, 0.018, 0.013, cyanTrimMat, 6));

      this.wingMembraneGroup.add(pivot);
      this.wingSidePivots.push({ side, pivot });
    }

    // Contoured leg-wing membrane stretched cleanly BETWEEN thighs, knees & ankles
    const legWingShape = new THREE.Shape();
    legWingShape.moveTo(-0.11, 0);
    legWingShape.lineTo(0.11, 0);
    legWingShape.lineTo(0.24, -0.72);
    legWingShape.quadraticCurveTo(0, -0.78, -0.24, -0.72);
    legWingShape.closePath();
    const legWingGeo = new THREE.ExtrudeGeometry(legWingShape, {
      depth: 0.016,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 2,
    });
    legWingGeo.translate(0, 0, -0.008);
    this.wingTailPivot = new THREE.Group();
    this.wingTailPivot.position.set(0, -0.05, 0);
    const legWingMesh = new THREE.Mesh(legWingGeo, wingFabricMat);
    this.wingTailPivot.add(legWingMesh);
    this.wingMembraneGroup.add(this.wingTailPivot);

    // === COMPACT CARBON-FIBER TWIN-JET ROCKET PACK (MOUNTED HIGH ON UPPER BACK — ZERO LEG CLIPPING!) ===
    const packShell = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.14), wingDarkMat);
    packShell.position.set(0, 0.36, 0.24);
    this.wingMembraneGroup.add(packShell);

    const outerFlameMat = new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      transparent: true,
      opacity: 0.72,
    });
    const innerFlameMat = new THREE.MeshBasicMaterial({
      color: 0xfff3c4,
      transparent: true,
      opacity: 0.94,
    });
    const diamondMat = new THREE.MeshBasicMaterial({
      color: 0xff8c1a,
      transparent: true,
      opacity: 0.88,
    });

    this.wingFlames = [];
    this.wingShockDiamonds = [];

    for (const sx of [-0.23, 0.23]) {
      const nacelle = new THREE.Group();
      // Mounted high on back (+Z = +0.32) & wide (±0.23), angled slightly away from legs (+Z) so flames never clip!
      nacelle.position.set(sx, 0.28, 0.32);
      nacelle.rotation.x = Math.PI / 2 - 0.16;
      nacelle.rotation.y = sx > 0 ? 0.08 : -0.08;

      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.42, 12), turbineMat);
      body.rotation.x = Math.PI / 2;
      nacelle.add(body);

      const intakeRing = new THREE.Mesh(new THREE.TorusGeometry(0.076, 0.012, 8, 14), cyanTrimMat);
      intakeRing.position.z = -0.22;
      nacelle.add(intakeRing);

      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.06, 0.11, 12), nozzleGlowMat);
      nozzle.rotation.x = Math.PI / 2;
      nozzle.position.z = 0.25;
      nacelle.add(nozzle);

      const plume = new THREE.Group();
      plume.position.z = 0.31;

      const outerCone = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.72, 10), outerFlameMat);
      outerCone.rotation.x = Math.PI / 2;
      outerCone.position.z = 0.36;
      outerCone.userData.noShadow = true;

      const innerCone = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.46, 8), innerFlameMat);
      innerCone.rotation.x = Math.PI / 2;
      innerCone.position.z = 0.23;
      innerCone.userData.noShadow = true;

      const d1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), diamondMat);
      d1.scale.set(0.85, 0.85, 1.5);
      d1.position.z = 0.18;
      d1.userData.noShadow = true;

      const d2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), diamondMat);
      d2.scale.set(0.85, 0.85, 1.4);
      d2.position.z = 0.38;
      d2.userData.noShadow = true;

      plume.add(outerCone, innerCone, d1, d2);
      nacelle.add(plume);
      this.wingMembraneGroup.add(nacelle);
      this.wingFlames.push(plume);
      this.wingShockDiamonds.push(d1, d2);
    }

    return g;
  }

  triggerSquash(impulse) {
    // the ?anim=2 animator absorbs landings in the legs, so the whole-body squash is capped (plan 5.1)
    this.squashVy += this.animator ? impulse * 0.25 : impulse;
  }

  /** ?anim=2: the character's taunt emote (T key / emote dock). */
  emote(game) {
    const an = this.animator;
    if (!an || !an.active) return false;
    return an.polish.emote({ mode: game.mode, vehicle: game.vehicle });
  }

  /** Sim events (game.consumeEvents) for the ?anim=2 animator. */
  onSimEvents(events) {
    if (this.animator && events.length) this.animator.pushEvents(events);
  }

  update(game, dt) {
    // ?anim=2 clearance: a crash slides past rocks, crates and rails (not through them) and never sinks into a
    // ramp; on a ramp the body pitches with its face (see clearance.js). Render only, the sim is unchanged.
    const clear = Boolean(this.animator && this.animator.active);
    let u = game.u, floorH = 0;
    _floor.h = 0; _floor.slope = 0;
    if (clear && game.mode !== 'air') {
      floorAt(game.course, game.s, game.u, _floor);
      if (game.mode === 'wipeout') this._pushU = (this._pushU || 0) + (pushOutU(game.course, game.s, game.u, game.h) - (this._pushU || 0)) * Math.min(1, dt * 14);
      else this._pushU = (this._pushU || 0) * Math.exp(-dt * 6);
      floorH = _floor.h;
    } else if (this._pushU) this._pushU *= Math.exp(-dt * 6);
    if (clear && this._pushU) u += this._pushU;
    const h = clear && floorH > 0 ? Math.max(game.h, floorH) : game.h; // only lift onto a ramp: never raise a rider below the rim (Rift, drops)
    const wp = game.terrain.toDeckWorld(game.s, u, h);
    const chasm = game.terrain.getChasmInfo(game.s);
    const groundWp = game.terrain.toWorld(game.s, u, 0);

    this.root.position.set(wp.x, chasm.inChasm ? wp.y : groundWp.y + h, wp.z);
    // ?anim=2: the sim lifts the rider to the lip height at takeoff; ease that step out instead of popping
    if (clear) {
      const launched = game.mode === 'air' && this._prevMode !== 'air' && this._prevRootY !== undefined;
      if (launched) this._yOff = Math.max(-0.9, Math.min(0, this._prevRootY - this.root.position.y + (game.vy || 0) * dt));
      this._yOff = (this._yOff || 0) * Math.exp(-dt / 0.09);
      this.root.position.y += this._yOff;
      this._prevRootY = this.root.position.y;
      this._prevMode = game.mode;
    }

    // Sync modular Blender vehicle .glb whenever the active vehicle changes
    if (game.vehicle !== this._requestedModularVehicle) {
      this._requestedModularVehicle = game.vehicle;
      this.modular.setVehicle(game.vehicle).catch(() => {});
    }

    const modularBodyReady = this.modular.hasLoaded('body') && this.modular.hasLoaded('head');
    const modularVehReady =
      this.modular.hasLoaded('vehicle') && this.modular.vehicleKey === game.vehicle;
    const useModularBody = modularBodyReady && (game.vehicle !== 'wing' || modularVehReady);

    this.bodyGroup.visible = !useModularBody;
    this.modular.bodySlot.visible = useModularBody;
    this.modular.headSlot.visible = useModularBody;
    this.modular.vehicleSlot.visible = modularVehReady;
    if (this.toy && this.toy.active) {
      // Toy rider is skinned onto the procedural joints: keep them posing, hide the static outfit. This holds
      // while its parts are still loading too, so the old modular rider never flashes up before the toy one.
      this.bodyGroup.visible = true;
      this.modular.bodySlot.visible = false;
      this.modular.headSlot.visible = false;
    }

    for (const [id, mesh] of Object.entries(this.vehicles)) {
      mesh.visible = id === game.vehicle && !modularVehReady;
    }
    this.jetFlames.visible = modularVehReady && game.vehicle === 'wing' && game.mode === 'air' && !this.lobbyMode;
    if (this.jetFlames.visible) {
      const burst = (game.wingFlareBurstT || 0) > 0;
      const boosted = game.boosting || game.apexActiveT > 0 || burst;
      const len = (burst ? 2.3 : boosted ? 1.7 : 0.9) + Math.sin((game.time || 0) * 47) * 0.18;
      const wid = burst ? 1.35 : boosted ? 1.15 : 0.9;
      for (const plume of this.jetFlames.children) plume.scale.set(wid, len, wid);
    }
    const isSki = game.vehicle === 'ski';
    for (const pole of this.skiPoles) {
      pole.visible = isSki && !useModularBody;
    }

    // Reset board/ski grab-tweak transforms cleanly each frame
    this.vehicles.board.position.set(0, 0, 0);
    this.vehicles.board.rotation.set(0, 0, 0);
    this.vehicles.ski.position.set(0, 0, 0);
    this.vehicles.ski.rotation.set(0, 0, 0);

    // Squash & stretch spring physics
    const k = 120;
    const damp = 14;
    this.squashVy += ((1 - this.squashY) * k - this.squashVy * damp) * dt;
    this.squashY = Math.max(0.62, Math.min(1.38, this.squashY + this.squashVy * dt));
    const xzScale = 1 / Math.sqrt(this.squashY);
    this.scalePivot.scale.set(xzScale, this.squashY, xzScale);

    // Follow mountain heading + slope pitch
    const headingYaw = -Math.atan2(game.terrain.centerXSlope(game.s), 1);
    let slopePitch = game.mode === 'ground' ? Math.atan2(game.terrain.baseYSlope(game.s), 1) : 0;
    // Air tricks v2: ride the ramp face (nose up the kicker) instead of floating up it flat
    if (game.air === 2 && game.mode === 'ground' && game.onKicker) {
      const k = game.onKicker;
      const len = k.length || 9;
      const lip = k.lipHeight || 1.9;
      const t = Math.min(1, Math.max(0, (game.s - k.s) / len));
      slopePitch = Math.atan2(game.terrain.baseYSlope(game.s) + (2 * t * lip) / len, 1);
    }
    // ?anim=2: ride the ramp face (nose up toward the lip), and carry that pitch off the lip into the air
    if (clear) {
      if (game.mode === 'ground' || game.mode === 'wipeout') {
        slopePitch = Math.atan2(game.terrain.baseYSlope(game.s) + (_floor.h > 0.02 ? _floor.slope : 0), 1);
      }
      if (game.mode !== 'air') this._lipPitch = slopePitch;
      this._rampPitch = damp1(this._rampPitch ?? slopePitch, slopePitch, 18, dt);
      if (game.mode === 'ground' || game.mode === 'wipeout') slopePitch = this._rampPitch;
    }
    this.root.rotation.set(0, headingYaw, 0);

    // Smooth pose interpolation factor (eliminates snappy/janky limb teleports across state changes!)
    const poseLerp = 1 - Math.exp(-15 * Math.min(dt, 0.05));
    const lerpRot = (obj, tx, ty, tz) => {
      obj.rotation.x += (tx - obj.rotation.x) * poseLerp;
      obj.rotation.y += (ty - obj.rotation.y) * poseLerp;
      obj.rotation.z += (tz - obj.rotation.z) * poseLerp;
    };

    const isWingAir = game.vehicle === 'wing' && game.mode === 'air';
    const isBike = game.vehicle === 'bike';
    const isBoard = game.vehicle === 'board';

    const v2 = game.handling === 2 && !this.lobbyMode;
    const crouch = (game.crouchCharge || 0) * 0.55 + (game.boosting ? 0.25 : 0) + (v2 && game.tucking ? 0.9 : 0);
    const carve = game.carveIntensity || 0;
    // v2: the body leans with the edge on the ground and with the bank in wingsuit flight
    const steer = v2
      ? game.mode === 'ground'
        ? game.edge || 0
        : isWingAir
          ? game.wingBank || 0
          : game.steerSmooth || 0
      : game.steerSmooth || 0;
    const landingFlex = Math.max(0, 1 - this.squashY) * 1.4;
    const rideBob =
      game.mode === 'ground' && game.speed > 10
        ? Math.sin(game.time * (isBike ? 13.5 : 8.5)) * (isBike ? 0.032 : 0.018)
        : 0;

    // Target pose variables (interpolated smoothly onto joints below)
    let bodyX = 0, bodyY = isBike ? 0.34 + rideBob : 0, bodyZ = isBike ? 0.14 : 0;
    let bodyRx = 0, bodyRy = isBoard ? Math.PI * 0.36 : 0, bodyRz = 0;
    let hipsY = 0.81;
    let torsoRx = -0.34, torsoRy = 0, torsoRz = -steer * 0.16;
    let headRx = 0.24, headRy = -steer * 0.24, headRz = 0;
    let lHipRx = 0.45, lHipRz = -0.1, rHipRx = 0.45, rHipRz = 0.1;
    let lKneeRx = -0.8, rKneeRx = -0.8;
    let lArmRx = 0.3, lArmRy = 0.1, lArmRz = -0.45;
    let rArmRx = 0.3, rArmRy = -0.1, rArmRz = 0.45;
    let lElbRx = 0.5, lElbRz = 0.1, rElbRx = 0.5, rElbRz = -0.1;

    if (isWingAir) {
      // Authentic horizontal prone Riders Republic wingsuit posture — arms swept sleekly along the leading edge!
      const wpitch = game.wingPitch || 0; // +1 flare up, -1 fast dive
      const flareGlow = Math.min(1, (game.wingFlareBurstT || 0) / 0.7);
      const diveTuck = Math.max(0, -wpitch);
      const flareArch = Math.max(0, wpitch) + flareGlow * 0.4;
      const windWave = Math.sin(game.time * 18) * 0.025;

      bodyRx = -Math.PI * 0.48 + flareArch * 0.1 - diveTuck * 0.07;
      bodyY = 0.90 + flareArch * 0.04;
      bodyZ = 0.78;
      hipsY = 0.86;
      torsoRx = 0.04 + flareArch * 0.16 - diveTuck * 0.12;
      torsoRy = -steer * 0.14;
      torsoRz = -steer * 0.2;
      headRx = 0.62 + flareArch * 0.18 - diveTuck * 0.14;
      headRy = -steer * 0.26;

      // Legs extended straight back in a slight V framing the leg-wing membrane
      lHipRx = 0.04 - flareArch * 0.12 + Math.max(0, steer) * 0.12 + windWave;
      lHipRz = -0.14 - flareArch * 0.04 + diveTuck * 0.04;
      rHipRx = 0.04 - flareArch * 0.12 + Math.max(0, -steer) * 0.12 - windWave;
      rHipRz = 0.14 + flareArch * 0.04 - diveTuck * 0.04;
      lKneeRx = -0.06 - diveTuck * 0.1 - Math.max(0, steer) * 0.14;
      rKneeRx = -0.06 - diveTuck * 0.1 - Math.max(0, -steer) * 0.14;

      // Arms swept out & slightly BACK along the exact leading edge of the batwing membranes (no T-pose!)
      const armSpread = 1.08 + flareArch * 0.12 - diveTuck * 0.28;
      lArmRx = -0.06 - diveTuck * 0.14 + flareArch * 0.1 - steer * 0.12;
      lArmRy = 0.18 + diveTuck * 0.22 - flareArch * 0.08;
      lArmRz = -armSpread + steer * 0.1;
      rArmRx = -0.06 - diveTuck * 0.14 + flareArch * 0.1 + steer * 0.12;
      rArmRy = -0.18 - diveTuck * 0.22 + flareArch * 0.08;
      rArmRz = armSpread + steer * 0.1;
      lElbRx = 0.12 + diveTuck * 0.18; lElbRz = 0;
      rElbRx = 0.12 + diveTuck * 0.18; rElbRz = 0;
    } else if (isBike) {
      // Aggressive forward-leaning downhill MTB attack stance with hands reaching FORWARD to handlebars!
      // (Note: arms hang along -Y, so POSITIVE rotation.x swings arms & bends elbows FORWARD toward -Z!)
      const bikeFlex = 0.62 + crouch * 0.34 + landingFlex * 0.32;
      hipsY = 0.78 - bikeFlex * 0.09;
      torsoRx = -0.74 - crouch * 0.18;
      torsoRy = 0;
      torsoRz = -steer * 0.16;
      headRx = 0.54;
      headRy = -steer * 0.24;

      lHipRx = 0.68 + bikeFlex * 0.2; lHipRz = -0.14;
      rHipRx = 0.58 + bikeFlex * 0.2; rHipRz = 0.14;
      lKneeRx = -1.08 - bikeFlex * 0.24;
      rKneeRx = -0.98 - bikeFlex * 0.24;

      // Arms angled FORWARD (+X) & slightly out, elbows bent FORWARD (+X) gripping the wide bars!
      lArmRx = 1.05 + crouch * 0.12; lArmRy = 0.12; lArmRz = -0.34;
      rArmRx = 1.05 + crouch * 0.12; rArmRy = -0.12; rArmRz = 0.34;
      lElbRx = 0.46 + bikeFlex * 0.14; lElbRz = 0.14;
      rElbRx = 0.46 + bikeFlex * 0.14; rElbRz = -0.14;
    } else {
      // Fluid athletic freeride carving stance (bent knees, dynamic edge lean, natural forward elbow bend!)
      const kneeBend = 0.52 + crouch * 0.6 + carve * 0.32 + landingFlex * 0.54;
      hipsY = 0.81 - kneeBend * 0.13 + rideBob;
      torsoRx = -0.32 - crouch * 0.44;
      torsoRy = isBoard ? -0.26 : 0;
      torsoRz = -steer * 0.18;
      headRx = 0.22 + crouch * 0.22;
      headRy = isBoard ? -0.44 - steer * 0.2 : -steer * 0.26;

      lHipRx = kneeBend * 0.82; lHipRz = isBoard ? -0.18 : -0.06;
      rHipRx = kneeBend * 0.82; rHipRz = isBoard ? 0.18 : 0.06;
      lKneeRx = -kneeBend * 1.44;
      rKneeRx = -kneeBend * 1.44;

      if (isSki) {
        // Athletic alpine ski tuck: arms forward (+X), elbows bent forward (+X) holding poles cleanly
        lArmRx = 0.44 + crouch * 0.2; lArmRy = 0.08; lArmRz = -0.34 - carve * 0.18;
        rArmRx = 0.44 + crouch * 0.2; rArmRy = -0.08; rArmRz = 0.34 + carve * 0.18;
        lElbRx = 0.72; lElbRz = 0.08;
        rElbRx = 0.72; rElbRz = -0.08;
      } else {
        // Natural snowboard freeride stance: relaxed forward-bent elbows & balance arms
        lArmRx = 0.34 + crouch * 0.16; lArmRy = 0.12; lArmRz = -0.48 - carve * 0.26;
        rArmRx = -0.14; rArmRy = -0.1; rArmRz = 0.52 + carve * 0.26;
        lElbRx = 0.54; lElbRz = 0.12;
        rElbRx = 0.48; rElbRz = -0.1;
      }
    }

    // === AIR TRICKS v2 BODY PHASES: compact while rotating, open up and spot once the rotation is done ===
    const airV2 = game.air === 2 && game.mode === 'air' && !isWingAir && game.airTrick;
    if (airV2 && !game.uberInAir && !game.grabbing) {
      const ph = game.airTrick.phase;
      if (ph === 'rotating' || ph === 'finishing') {
        hipsY = 0.66;
        torsoRx = -0.62; torsoRy = 0; torsoRz = 0;
        lHipRx = 1.2; lHipRz = -0.12;
        rHipRx = 1.12; rHipRz = 0.12;
        lKneeRx = -1.8; rKneeRx = -1.74;
        lArmRx = 0.95; lArmRy = 0.1; lArmRz = -0.22;
        rArmRx = 0.95; rArmRy = -0.1; rArmRz = 0.22;
        lElbRx = 1.15; lElbRz = 0;
        rElbRx = 1.15; rElbRz = 0;
      } else if (ph === 'spotted') {
        hipsY = 0.76;
        torsoRx = -0.3; torsoRy = 0; torsoRz = 0;
        headRx = 0.32; headRy = 0; headRz = 0;
        lHipRx = 0.62; lHipRz = -0.16;
        rHipRx = 0.58; rHipRz = 0.16;
        lKneeRx = -0.95; rKneeRx = -0.9;
        lArmRx = 0.35; lArmRy = 0; lArmRz = -1.15;
        rArmRx = 0.35; rArmRy = 0; rArmRz = 1.15;
        lElbRx = 0.3; lElbRz = 0;
        rElbRx = 0.3; rElbRz = 0;
      }
    }

    // === BOLD BIG AIR GRAB & ÜBER POSE OVERRIDES (smoothly interpolated!) ===
    if (game.mode === 'air' && !isWingAir) {
      if (game.uberInAir) {
        // SSX-style ÜBER Superman stretch pose
        hipsY = 0.84;
        torsoRx = -0.88; torsoRy = 0; torsoRz = 0;
        lHipRx = -0.32; lHipRz = -0.2;
        rHipRx = -0.32; rHipRz = 0.2;
        lKneeRx = -0.24; rKneeRx = -0.24;
        lArmRx = 2.35; lArmRy = 0; lArmRz = -0.75;
        rArmRx = 2.35; rArmRy = 0; rArmRz = 0.75;
        lElbRx = 0.12; lElbRz = 0;
        rElbRx = 0.12; rElbRz = 0;
      } else if (game.grabbing) {
        const grabName = (game.grabObj && game.grabObj.name) || '';
        const isMethod = grabName.includes('METHOD') || grabName.includes('JAPAN');

        hipsY = 0.62;
        torsoRx = -1.04; torsoRy = isBoard ? -0.44 : -0.14; torsoRz = isMethod ? 0.38 : 0.24;
        headRx = 0.44; headRy = -0.32; headRz = -0.16;

        lHipRx = 1.48; lHipRz = -0.24;
        rHipRx = 1.38; rHipRz = 0.24;
        lKneeRx = -2.14; rKneeRx = -2.06;

        // Grabbing hand reaches forward/down to board/ski/frame; free arm thrown high & wide!
        lArmRx = 1.25; lArmRy = 0.24; lArmRz = 0.44;
        lElbRx = 0.32; lElbRz = 0;
        rArmRx = 0.45; rArmRy = -0.2; rArmRz = 2.42;
        rElbRx = 0.2; rElbRz = 0;

        if (isBoard) {
          this.vehicles.board.position.set(0.16, 0.4, 0.1);
          this.vehicles.board.rotation.set(-0.42, isMethod ? 0.48 : 0.3, isMethod ? 0.62 : 0.5);
        } else if (isSki) {
          this.vehicles.ski.position.set(0.05, 0.35, 0.08);
          this.vehicles.ski.rotation.set(-0.38, 0.32, 0.5);
        }
      }
    }

    // A toy rider stands on the modular board: match the modular body's stance (sideways across the
    // bindings, facing +X) instead of the old procedural one, and mirror the torso / head twist.
    if (this.toy && this.toy.ready && isBoard && !this.lobbyMode) {
      bodyRy = BOARD_YAW - Math.PI * 0.5;
      torsoRy = -torsoRy;
      headRy = -headRy;
      bodyY += BOARD_STANCE_LIFT;
    }

    // Apply smooth interpolated transforms to all rider joints
    this.bodyGroup.position.x += (bodyX - this.bodyGroup.position.x) * poseLerp;
    this.bodyGroup.position.y += (bodyY - this.bodyGroup.position.y) * poseLerp;
    this.bodyGroup.position.z += (bodyZ - this.bodyGroup.position.z) * poseLerp;
    lerpRot(this.bodyGroup, bodyRx, bodyRy, bodyRz);
    this.hipsGroup.position.y += (hipsY - this.hipsGroup.position.y) * poseLerp;
    lerpRot(this.torso, torsoRx, torsoRy, torsoRz);
    lerpRot(this.head, headRx, headRy, headRz);
    lerpRot(this.leftHip, lHipRx, 0, lHipRz);
    lerpRot(this.rightHip, rHipRx, 0, rHipRz);
    lerpRot(this.leftKnee, lKneeRx, 0, 0);
    lerpRot(this.rightKnee, rKneeRx, 0, 0);
    lerpRot(this.leftArm, lArmRx, lArmRy, lArmRz);
    lerpRot(this.rightArm, rArmRx, rArmRy, rArmRz);
    lerpRot(this.leftElbow, lElbRx, 0, lElbRz);
    lerpRot(this.rightElbow, rElbRx, 0, rElbRz);

    // Hide regular hydration backpack when Rocket Wingsuit jet pack is equipped
    if (this.packGroup) {
      this.packGroup.visible = game.vehicle !== 'wing';
    }

    // Smoothly articulate torso-mounted Wingsuit panels: dive tuck, flare bloom & subtle wind ripple!
    if (this.wingMembraneGroup && game.vehicle === 'wing') {
      const wpitch = game.wingPitch || 0;
      const flareGlow = Math.min(1, (game.wingFlareBurstT || 0) / 0.7);
      const diveTuck = Math.max(0, -wpitch);
      const flareBloom = Math.max(0, wpitch) * 0.1 + flareGlow * 0.12;

      const targetWingSpan = isWingAir ? Math.max(0.86, 1.0 + flareBloom - diveTuck * 0.16) : 0.65;
      this.wingMembraneGroup.scale.x += (targetWingSpan - this.wingMembraneGroup.scale.x) * poseLerp;
      this.wingMembraneGroup.rotation.set(0, 0, 0);
      this.wingMembraneGroup.position.set(0, 0, 0);

      if (this.wingSidePivots) {
        const speedRip = Math.min(1.5, Math.max(0.4, (game.speed || 45) / 55));
        for (const { side, pivot } of this.wingSidePivots) {
          const flutter = isWingAir ? Math.sin(game.time * (26 + side * 3.5) + side) * 0.045 * speedRip : 0;
          // Subtle organic billow & bank flex in torso space while staying welded to the arms!
          const sweepZ = isWingAir ? side * (flareBloom * 0.14 - diveTuck * 0.16) : side * 0.18;
          const billowY = isWingAir ? -side * (flareBloom * 0.16 + flutter) + steer * 0.12 : 0;
          lerpRot(pivot, 0, billowY, sweepZ);
        }
      }
      if (this.wingTailPivot) {
        const tailRipple = isWingAir ? Math.sin(game.time * 24) * 0.04 : 0;
        const tailPitch = isWingAir ? wpitch * 0.14 + flareGlow * 0.14 + tailRipple : 0;
        const tailYaw = isWingAir ? -steer * 0.14 : 0;
        lerpRot(this.wingTailPivot, tailPitch, tailYaw, 0);
      }
    }

    // Rotate MTB wheels dynamically with ground speed
    if (isBike && this.frontWheel) {
      this.wheelSpin -= game.speed * dt * 2.1;
      this.frontWheel.rotation.x = this.wheelSpin;
      this.rearWheel.rotation.x = this.wheelSpin;
    }

    // Animate Wingsuit rocket exhaust flames & Mach shock diamonds (explosive surge during Dive-to-Flare!)
    if (game.vehicle === 'wing' && this.wingFlames) {
      const flareBurst = (game.wingFlareBurstT || 0) > 0;
      const boosted = game.boosting || game.apexActiveT > 0 || flareBurst;
      const fScale = (flareBurst ? 2.45 : boosted ? 1.85 : 0.95) + Math.sin(game.time * 48) * 0.24;
      const wScale = flareBurst ? 1.38 : boosted ? 1.15 : 0.92;
      for (const plume of this.wingFlames) {
        plume.scale.set(wScale, wScale, fScale);
      }
      for (let i = 0; i < this.wingShockDiamonds.length; i++) {
        const d = this.wingShockDiamonds[i];
        const pulse = 0.85 + Math.sin(game.time * 55 + i * 1.7) * 0.24;
        d.scale.set(0.85 * pulse, 0.85 * pulse, 1.5 * pulse);
      }
    }

    // === FIXED SCARF PHYSICS: HIDDEN ON WINGSUIT, EXACT +Z BACKWARD/DOWNWARD STREAM ON BOARD/SKI/BIKE ===
    if (game.vehicle === 'wing') {
      this.scarfAnchor.visible = false;
    } else {
      this.scarfAnchor.visible = true;
      if (!this._qParent) this._qParent = new THREE.Quaternion();
      this._qParent.copy(this.bodyGroup.quaternion).multiply(this.torso.quaternion).invert();
      this.scarfAnchor.quaternion.copy(this._qParent);

      const isIdle = (game.speed || 0) < 10 || (game.s || 0) < 1;
      const speedFactor = Math.min(1.4, Math.max(0.35, (game.speed || 25) / 42));
      const waveFreq = 14 + speedFactor * 8;

      for (let i = 0; i < this.scarfSegs.length; i++) {
        const seg = this.scarfSegs[i];
        const phase = game.time * waveFreq - i * 1.1;
        if (isIdle) {
          seg.rotation.x = (i === 0 ? 0.95 : 0.16) + Math.sin(game.time * 3.5 - i * 0.8) * 0.04;
          seg.rotation.y = Math.cos(game.time * 2.8 - i * 0.7) * 0.05;
          seg.rotation.z = 0;
        } else {
          const amp = (0.055 + i * 0.035) * speedFactor;
          const baseDrape = i === 0 ? 0.28 : 0.06;
          seg.rotation.x = Math.max(0.06, baseDrape + Math.sin(phase) * amp);
          seg.rotation.y = -steer * (0.14 + i * 0.05) + Math.cos(phase * 0.85) * amp * 0.8;
          seg.rotation.z = Math.sin(phase * 0.7) * 0.06;
        }
      }
    }

    // Apply overall Trick Spin / Flip / Carve Lean / Switch-Fakie Revert / Manual / Wheelie / Wipeout Tumble!
    // (?anim=2 clips carry the edge lean, manuals, grind stance and the bail tumble themselves)
    const anim2 = Boolean(this.animator && this.animator.active);
    this.rotPivot.position.set(0, 0, 0);
    const airV2Rot = game.mode === 'air' && !isWingAir && game.air === 2 && game.airTrick;
    if (airV2Rot) {
      // Air tricks v2: one rotation about one axis, built as a quaternion around the rider's middle, so it can
      // never tumble. Off-axis tricks dip the spin axis over and back (cork / rodeo / misty).
      // Around it: the nose-up lip carry off a ramp that settles out, and the match to the landing slope.
      const at = game.airTrick;
      const rad = THREE.MathUtils.degToRad(at.angle);
      const q = _airQ.identity();
      const base = game.terrain.baseYSlope(game.s);
      const carry = Math.exp(-game.airT / 0.22);
      const lipPitch = Math.atan2(base + (game.launchRampSlope || 0), 1) * carry;
      const toLand = Math.min(1, Math.max(0, 1 - (at.remaining || 0) / 0.4));
      const landPitch = Math.atan2(base, 1) * (1 - carry) * (at.phase === 'window' || at.phase === 'straight' || at.phase === 'style' || at.phase === 'spotted' || at.phase === 'none' ? Math.max(toLand, 0.35) : toLand);
      _qLip.setFromAxisAngle(_AX_X, lipPitch + landPitch);
      if (!at.axis) {
        _qSpin.setFromAxisAngle(_AX_Z, -steer * 0.18);
        q.copy(_qSpin);
      } else if (at.axis === 'flip') {
        q.setFromAxisAngle(_AX_X, at.dir * rad);
      } else {
        _qSpin.setFromAxisAngle(_AX_Y, -at.dir * rad);
        if (at.offAxis) {
          const tilt = THREE.MathUtils.degToRad(offAxisTilt(at));
          if (at.offAxis === 'cork') _qTilt.setFromAxisAngle(_AX_Z, at.dir * tilt);
          else if (at.offAxis === 'flat') _qTilt.setFromAxisAngle(_AX_Z, -at.dir * tilt); // bike laid flat, the other way
          else if (at.offAxis === 'rodeo') _qTilt.setFromAxisAngle(_AX_X, tilt);
          else _qTilt.setFromAxisAngle(_AX_X, -tilt);
          q.multiplyQuaternions(_qTilt, _qSpin);
        } else {
          q.copy(_qSpin);
        }
      }
      q.premultiply(_qLip);
      this.rotPivot.quaternion.copy(q);
      // rotate about the rider's middle, not the feet
      _pivotV.copy(_AIR_PIVOT).applyQuaternion(q);
      this.rotPivot.position.copy(_AIR_PIVOT).sub(_pivotV);
    } else if (game.mode === 'wipeout' && anim2) {
      this.rotPivot.rotation.set(slopePitch, 0, 0);
    } else if (game.mode === 'wipeout') {
      this.rotPivot.rotation.set(game.time * 12, game.time * 9, game.time * 14);
    } else if (game.mode === 'air') {
      // ?anim=2 wingsuit: the trick clips roll the flyer about the flight line; the sim's spin is score only
      // (as a yaw on the prone body it read as spinning around like a propeller)
      const spinRad = isWingAir && anim2 ? 0 : THREE.MathUtils.degToRad(game.spinDeg);
      const flipRad = THREE.MathUtils.degToRad(game.flipDeg);
      const bankRad = isWingAir ? -steer * 0.78 : -steer * 0.22;
      // ?anim=2: leave the lip at the ramp's angle and settle out over a quarter second
      const lipCarry = anim2 && !isWingAir ? (this._lipPitch || 0) * Math.exp(-(game.airT || 0) / 0.22) : 0;
      let wingPitchTarget = isWingAir
        ? Math.max(-0.58, Math.min(0.58, (game.wingPitch || 0) * 0.48 + game.vy * 0.022))
        : flipRad + lipCarry;
      if (isWingAir && game.fl) {
        // flight: the body lies along the path (down a 60 degree face it points down it)
        const line = game.terrain.riftLine(game.s);
        const pathPitch = Math.atan(game.terrain.baseYSlope(game.s) + (line ? line.slope : 0));
        this._flPitch = this._flPitch === undefined ? pathPitch : damp1(this._flPitch, pathPitch, 6, dt);
        wingPitchTarget = this._flPitch + (game.wingPitch || 0) * 0.2;
      } else {
        this._flPitch = undefined;
      }
      this.rotPivot.rotation.set(wingPitchTarget, spinRad, bankRad);
    } else if (game.mode === 'rail') {
      const grindYaw = game.vehicle === 'board' && !anim2 ? (game.railSwitchCount % 2 === 0 ? 0.55 : -0.55) : 0;
      this.rotPivot.rotation.set(slopePitch, grindYaw, Math.sin(game.time * 14) * 0.08);
    } else {
      const carveRoll = -steer * (isSki ? 0.46 : v2 && isBike ? 0.55 : v2 && isBoard ? 0.5 : 0.36) * (anim2 ? 0.45 : 1);
      // ?anim=2 board: the auto-revert turns the body through facing DOWN the hill (regular riders one way, goofy
      // the other), so with the switch gaze (riderAnimator._switchGaze) the head stays on the fall line
      let fakieYaw = game.fakieYaw || 0;
      if (anim2 && game.vehicle === 'board' && fakieYaw) fakieYaw = Math.abs(fakieYaw) * (this.animator.goofyMirror ? -1 : 1);
      const carveYaw = -steer * 0.22 + fakieYaw;
      let manualPitch = 0;
      let manualRoll = 0;
      let manualYaw = 0;
      // v2 MTB wheelie: pops up over ~0.15 s to a clear ~45 degrees and pivots on the rear tyre
      const wheelieOn = v2 && isBike && game.manualing && !anim2; // ?anim=2: the bike_manual clip lifts the bike itself
      this._wheelieK = Math.max(0, Math.min(1, (this._wheelieK || 0) + (wheelieOn ? 7 : -5) * (dt || 0.016)));
      if (v2 && isBike && this._wheelieK > 0) {
        const sway = Math.sin(game.time * 7);
        const k = this._wheelieK * (2 - this._wheelieK); // ease out
        manualPitch = (0.78 + sway * 0.05) * k;
        manualRoll = sway * 0.05 * k;
      } else if (game.manualing && !anim2) {
        const sway = Math.sin(game.time * 10);
        if (isBike) {
          manualPitch = 0.44 + sway * 0.04;
          manualRoll = sway * 0.06;
        } else if (isBoard) {
          manualPitch = 0.34 + sway * 0.04;
          manualYaw =
            v2 && game.butterYaw
              ? THREE.MathUtils.degToRad(-game.butterYaw)
              : 0.22 * Math.sin(game.time * 4.5);
          manualRoll = sway * 0.07;
        } else if (isSki) {
          manualPitch = 0.32 + sway * 0.035;
          manualRoll = sway * 0.05;
        }
      }
      this.rotPivot.rotation.set(slopePitch + manualPitch, carveYaw + manualYaw, carveRoll + manualRoll);
      if (v2 && isBike && manualPitch !== 0) {
        // keep the rear tyre on the snow: rotate about the rear contact patch instead of the bike's middle
        const c = (this._wheelieC ||= new THREE.Vector3());
        const e0 = (this._wheelieE ||= new THREE.Euler());
        e0.set(slopePitch, carveYaw + manualYaw, carveRoll + manualRoll);
        const a = c.set(0, 0, 0.6).applyEuler(e0).clone();
        const b = c.set(0, 0, 0.6).applyEuler(this.rotPivot.rotation);
        this.rotPivot.position.copy(a.sub(b));
      } else {
        this.rotPivot.position.set(0, 0, 0);
      }
    }

    // Air tricks v2 touchdown: whatever rotation is left (a landing a little short, a switch landing, the landing
    // slope) turns smoothly into the ground pose over a moment, like the rider finishing it on the snow
    if (airV2Rot) {
      _landFromQ.copy(this.rotPivot.quaternion);
      _landFromP.copy(this.rotPivot.position);
      this._wasAirV2 = true;
      this._landBlend = 0;
    } else if (this._wasAirV2) {
      this._wasAirV2 = false;
      this._landBlend = game.mode === 'ground' && !this.lobbyMode ? LAND_BLEND : 0;
    }
    if (this._landBlend > 0) {
      if (game.mode !== 'ground') {
        this._landBlend = 0;
      } else {
        this._landBlend = Math.max(0, this._landBlend - (dt || 0.016));
        const k = this._landBlend / LAND_BLEND;
        const t = 1 - k * k * k; // ease out: quick at first, settling into the ground pose
        _landToQ.copy(this.rotPivot.quaternion);
        this.rotPivot.quaternion.slerpQuaternions(_landFromQ, _landToQ, t);
        this.rotPivot.position.lerpVectors(_landFromP, this.rotPivot.position, t);
      }
    }

    // Drive modular Blender .glb rig with smooth athletic posture, vehicle seating & lobby breathing
    const bSlot = this.modular.bodySlot;
    const hSlot = this.modular.headSlot;
    const vSlot = this.modular.vehicleSlot;

    if (this.lobbyMode) {
      this.rotPivot.rotation.set(0, 0, 0);
      const breath = Math.sin((game.time || 0) * 2.4) * 0.012;
      const headIdleY = Math.sin((game.time || 0) * 1.1) * 0.07;
      const headSeatY = HEADGEAR_MOUNT_Y - 0.035;

      this.modularRoot.position.set(0, 0, 0);
      this.modularRoot.rotation.set(0, 0, 0);

      if (isBike) {
        // Heroic Riders-Republic-style diorama: rider stands beside their full-size Downhill MTB (zero frame/leg clipping!)
        const rx = -0.34;
        const rz = 0.22;
        bSlot.position.set(rx, breath * 0.4, rz);
        bSlot.rotation.set(0, 0.22, 0);
        bSlot.scale.set(1, 1 + breath * 0.5, 1);

        hSlot.position.set(rx, headSeatY + breath, rz);
        hSlot.rotation.set(0, 0.22 + headIdleY, 0);

        vSlot.position.set(0.38, 0, -0.32);
        vSlot.rotation.set(0, -0.44, 0.06);
        vSlot.scale.setScalar(1.08);
      } else if (isBoard) {
        // Authentic sideways freeride snowboard stance: board runs left-to-right directly under both feet!
        const liftY = BOARD_STANCE_LIFT;
        bSlot.position.set(0, liftY + breath * 0.4, 0);
        bSlot.rotation.set(0, -0.14, 0);
        bSlot.scale.set(1, 1 + breath * 0.5, 1);

        hSlot.position.set(0, headSeatY + liftY + breath, 0);
        hSlot.rotation.set(0, -0.04 + headIdleY, 0);

        // Board toes point along the board's +X, bindings sit under the feet at z = +/-0.15
        vSlot.position.set(0, 0, 0);
        vSlot.rotation.set(0, Math.PI * 0.5 - 0.14, 0);
        vSlot.scale.set(1, 1, 1);
      } else if (isSki) {
        const liftY = SKI_STANCE_LIFT;
        bSlot.position.set(0, liftY + breath * 0.4, 0);
        bSlot.rotation.set(0, 0, 0);
        bSlot.scale.set(1, 1 + breath * 0.5, 1);

        hSlot.position.set(0, headSeatY + liftY + breath, 0);
        hSlot.rotation.set(0, headIdleY, 0);

        vSlot.position.set(0, 0, 0);
        vSlot.rotation.set(0, 0, 0);
        vSlot.scale.set(1, 1, 1);
      } else {
        // Wingsuit
        bSlot.position.set(0, breath * 0.4, 0);
        bSlot.rotation.set(0, 0, 0);
        bSlot.scale.set(1, 1 + breath * 0.5, 1);

        hSlot.position.set(0, headSeatY + breath, 0);
        hSlot.rotation.set(0, headIdleY, 0);

        vSlot.position.set(0, 0, 0);
        vSlot.rotation.set(0, 0, 0);
        vSlot.scale.set(1, 1, 1);
      }
    } else if (isWingAir) {
      // Prone supersonic wingsuit flight posture
      const wpitch = game.wingPitch || 0;
      this.modularRoot.position.set(0, 0.88, 0.35);
      this.modularRoot.rotation.set(-Math.PI * 0.46 + wpitch * 0.14, 0, 0);

      bSlot.position.set(0, 0, 0);
      bSlot.rotation.set(0, 0, -steer * 0.14);
      bSlot.scale.set(1, 1, 1);

      hSlot.position.set(0, HEADGEAR_MOUNT_Y - 0.03, 0);
      hSlot.rotation.set(0.45, -steer * 0.22, 0);

      // Wings and jets are strapped to the body: follow its roll exactly
      vSlot.position.copy(bSlot.position);
      vSlot.rotation.copy(bSlot.rotation);
      vSlot.scale.set(1, 1, 1);
    } else {
      const crouchDrop = crouch * 0.14 + (game.grabbing ? 0.16 : 0);
      const vehLiftY = isBike ? 0.30 + rideBob : isBoard ? BOARD_STANCE_LIFT : isSki ? SKI_STANCE_LIFT : 0;
      const vehOffsetZ = isBike ? 0.08 : 0;
      // Snowboard: rider stands sideways across the board (feet in the bindings), board runs down the fall line.
      const bodyYaw = isBoard ? BOARD_YAW - Math.PI * 0.5 : 0;
      // DH bike: aggressive attack position so the hands reach the grips.
      const leanPitch = isBike ? -0.38 - crouch * 0.1 : -0.08 - crouch * 0.18 - (game.grabbing ? 0.22 : 0);
      const squashBodyY = Math.max(0.84, 1 - crouchDrop * 0.55);

      this.modularRoot.position.set(0, 0, 0);
      this.modularRoot.rotation.set(0, 0, 0);

      bSlot.position.set(0, vehLiftY - crouchDrop * 0.35, vehOffsetZ);
      bSlot.rotation.set(leanPitch, bodyYaw, -steer * 0.12);
      bSlot.scale.set(1 + (1 - squashBodyY) * 0.35, squashBodyY, 1 + (1 - squashBodyY) * 0.35);

      hSlot.position.set(0, (HEADGEAR_MOUNT_Y - 0.03) * squashBodyY + vehLiftY - crouchDrop * 0.35, vehOffsetZ + leanPitch * 0.35);
      hSlot.rotation.set(-leanPitch * 0.55, -steer * 0.24, 0);

      vSlot.scale.set(1, 1, 1);
      const vehYaw = isBoard ? BOARD_YAW : 0;
      if (game.mode === 'air' && game.grabbing && (isBoard || isSki)) {
        vSlot.position.set(0.1, 0.28, 0.08);
        vSlot.rotation.set(-0.34, vehYaw + 0.28, 0.42);
      } else if (game.vehicle === 'wing') {
        vSlot.position.copy(bSlot.position);
        vSlot.rotation.copy(bSlot.rotation);
      } else {
        vSlot.position.set(0, 0, 0);
        vSlot.rotation.set(0, vehYaw, 0);
      }
    }

    if (this.animator) this.animator.update(game, dt);

    // Morph Swap Shockwave Ring FX
    if (game.swapFlashT > 0 && !this.lobbyMode) {
      const p = 1 - game.swapFlashT / 0.45;
      this.swapRing.visible = true;
      this.swapRing.position.y = 0.9;
      this.swapRing.scale.setScalar(0.6 + p * 2.2);
      this.swapRing.material.opacity = (1 - p) * 0.95;
      this.swapRing.material.color.set(game.getVehicleSpec().color);
    } else {
      this.swapRing.visible = false;
    }

    // Subtle low-profile APEX Overdrive ground aura ring (keeps rider silhouette & track 100% clear)
    if (game.apexActiveT > 0 && !this.lobbyMode) {
      this.apexHalo.visible = true;
      this.apexHalo.position.y = 0.24;
      this.apexHalo.material.opacity = 0.24;
      this.apexHalo.rotation.y = game.time * 3.5;
      this.apexHalo.rotation.x = Math.PI / 2;
    } else {
      this.apexHalo.visible = false;
    }

    // Update dynamic blob shadow directly on terrain beneath rider
    if (chasm.inChasm || this.lobbyMode) {
      this.shadow.visible = false;
    } else {
      this.shadow.visible = true;
      this.shadow.position.set(groundWp.x, groundWp.y + 0.09, groundWp.z);
      const altFade = Math.max(0.15, 1 - game.h / 18);
      this.shadow.scale.setScalar(0.85 + game.h * 0.06);
      this.shadow.material.opacity = altFade * 0.65;
    }
  }
}
