// APEX DROP — Streaming 3D Alpine/Canyon World, AAA Park Setpieces & Festival Scenery

import * as THREE from 'three';
import { TRACK } from '../sim/constants.js';
import {
  createBannerTexture,
  createChevronTexture,
  createContainerBumpTexture,
  createContainerTexture,
  createCrateTexture,
  createSandstoneTexture,
  createTerrainBumpTexture,
  createTerrainRoughnessTexture,
  createTerrainTexture,
  createWoodTexture,
} from './textures.js';

import { popZoneStart, railT, railU, railH } from '../sim/rails.js';
import { BIOME_DESIGN } from '../sim/grammar.js';
import { BossScenery } from './bossScenery.js';
import { FlightScenery } from './flightScenery.js';

const SLICE_COUNT = 96;
const SLICE_STEP = 4.5; // covers ~432m lengthwise smoothly!
const CROSS_U = [
  -60, -48, -40, -36, -32, -28, -24, -20, -16.5, -14, -11.5, -9, -6.5, -4, -1.8, 0,
  1.8, 4, 6.5, 9, 11.5, 14, 16.5, 20, 24, 28, 32, 36, 40, 48, 60,
];
const CROSS_COUNT = CROSS_U.length;

function markShared(resource) {
  resource.userData = resource.userData || {};
  resource.userData.shared = true;
  return resource;
}


/** Fade a transparent material's fragments that sit close to the camera (view depth ~5-9 m) while `on.value` is 1. */
function addNearFade(mat, on) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNearFadeOn = on;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vNearFadeDepth;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n  vNearFadeDepth = -mvPosition.z;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vNearFadeDepth;\nuniform float uNearFadeOn;')
      .replace(
        '#include <dithering_fragment>',
        '#include <dithering_fragment>\n  gl_FragColor.a *= mix(1.0, mix(0.2, 1.0, smoothstep(5.0, 9.0, vNearFadeDepth)), uNearFadeOn);'
      );
  };
  mat.customProgramCacheKey = () => 'apex-near-fade';
}

export class MountainWorld {
  constructor(scene, terrain) {
    this.scene = scene;
    this.terrain = terrain;
    this.root = new THREE.Group();
    scene.add(this.root);

    this.featureMeshes = new Map();
    this.chasmMeshes = new Map();
    this.obstacleMeshes = new Map();
    this.pickupMeshes = new Map();
    this.slalomMeshes = new Map();
    this.miniKickerMeshes = new Map();
    this.bowlMeshes = new Map();
    this.zoneGateMeshes = new Map();
    this.zoneBannerCache = new Map();
    this.padMeshes = new Map();
    this.skyEventMeshes = new Map();
    this.sceneryBuckets = new Map(); // keyed by bucket index (every 28m)
    this.recordArch = null;
    this.recordArchTex = null;
    this.recordArchDist = 0;

    this.bossScenery = null; // built on the first boss jump (plans/boss-jumps, ?boss=1)
    this.flightScenery = null; // built when the course has a flight biome (plans/flight-paths, ?flight=1)
    this._initSharedMaterials();
    this._initSharedGeometries();
    this._initTerrainRibbon();
    this._tmpA = new THREE.Color();
    this._tmpB = new THREE.Color();
    this._tmpC = new THREE.Color();
  }

  _initSharedMaterials() {
    // Procedural PBR terrain snow/dirt/ice material with corduroy bump & sunlit snow micro-sparkles
    this.terrainTex = createTerrainTexture();
    this.terrainBump = createTerrainBumpTexture();
    this.terrainRough = createTerrainRoughnessTexture();
    this.terrainMat = markShared(
      new THREE.MeshStandardMaterial({
        map: this.terrainTex,
        bumpMap: this.terrainBump,
        bumpScale: 0.28,
        roughnessMap: this.terrainRough,
        roughness: 0.62,
        metalness: 0.04,
        vertexColors: true,
      })
    );

    this.banners = {
      rail: createBannerTexture('FLOW RAIL', 'SAFE LINK · +BOOST', '#00e5ff'),
      kicker: createBannerTexture('BIG AIR', 'MEGA TRICKS · +APEX', '#ffb800'),
      rings: createBannerTexture('SKY RINGS', 'WINGSUIT [4] · +3×', '#10e88a'),
      smash: createBannerTexture('SMASH LANE', 'MTB BIKE [3] · SHIELD', '#ff5533'),
      pipe: createBannerTexture('STAR WALL', 'MULTIPLIER ★ · FLOW', '#ff3b8d'),
      chasm: createBannerTexture('SKY CHASM DROP!', 'FLARE WINGSUIT [Q]', '#10e88a'),
    };
    this.bannerMats = {};
    for (const [k, tex] of Object.entries(this.banners)) {
      this.bannerMats[k] = markShared(new THREE.MeshBasicMaterial({ map: tex }));
    }

    this.chevrons = {
      rail: createChevronTexture('#00e5ff', '#0b2236'),
      kicker: createChevronTexture('#ffb800', '#2b1908'),
      rings: createChevronTexture('#10e88a', '#0a291f'),
      smash: createChevronTexture('#ff5533', '#2e110c'),
      pipe: createChevronTexture('#ff3b8d', '#2b0d20'),
    };
    this.chevronMats = {
      rail: markShared(new THREE.MeshBasicMaterial({ map: this.chevrons.rail, transparent: true, opacity: 0.92 })),
      kicker: markShared(new THREE.MeshBasicMaterial({ map: this.chevrons.kicker, side: THREE.DoubleSide })),
      rings: markShared(new THREE.MeshBasicMaterial({ map: this.chevrons.rings })),
      smash: markShared(
        new THREE.MeshBasicMaterial({ map: this.chevrons.smash, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
      ),
    };

    this.crateMat = markShared(
      new THREE.MeshStandardMaterial({
        map: createCrateTexture(false),
        roughness: 0.78,
        metalness: 0.08,
      })
    );
    this.repairCrateMat = markShared(
      new THREE.MeshStandardMaterial({
        map: createCrateTexture(true),
        emissive: 0x0a5c3f,
        emissiveIntensity: 0.45,
        roughness: 0.45,
        metalness: 0.2,
      })
    );

    // Dark brushed-steel gantry truss & stanchion material
    this.postMat = markShared(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.46,
        metalness: 0.65,
      })
    );
    this.steelBraceMat = markShared(
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.42,
        metalness: 0.72,
      })
    );
    this.floodLightMat = markShared(
      new THREE.MeshBasicMaterial({ color: 0xfff4c4 })
    );

    // Brushed steel glowing Flow Rail material
    this.railCyanMat = markShared(
      new THREE.MeshStandardMaterial({
        color: 0x00f0ff,
        emissive: 0x00b8e6,
        emissiveIntensity: 0.68,
        metalness: 0.72,
        roughness: 0.22,
      })
    );

    // jib=2: the pop zone's gold (the rail's last 0.30 s and the hoop over its end); pulses while grinding
    this.railGoldMat = markShared(
      new THREE.MeshStandardMaterial({
        color: 0xffc21a,
        emissive: 0xffa400,
        emissiveIntensity: 0.9,
        metalness: 0.55,
        roughness: 0.25,
      })
    );
    this.jib = 1;

    // Shredders-style corrugated steel shipping containers with street-art graffiti (3 variants)
    const containerBump = createContainerBumpTexture();
    this.containerMats = [0, 1, 2].map((v) =>
      markShared(
        new THREE.MeshStandardMaterial({
          map: createContainerTexture(v),
          bumpMap: containerBump,
          bumpScale: 0.16,
          metalness: 0.42,
          roughness: 0.54,
        })
      )
    );
    this.containerMat = this.containerMats[0];

    // Sky Ring double-halo materials (outer brushed glowing ring + inner energy core)
    this.ringEmeraldMat = markShared(
      new THREE.MeshStandardMaterial({
        color: 0x10ff96,
        emissive: 0x00cc70,
        emissiveIntensity: 0.78,
        metalness: 0.35,
        roughness: 0.2,
      })
    );
    this.ringEmeraldInnerMat = markShared(
      new THREE.MeshBasicMaterial({
        color: 0xbaffdf,
        transparent: true,
        opacity: 0.88,
      })
    );
    this.ringGoldMat = markShared(
      new THREE.MeshStandardMaterial({
        color: 0xffd23f,
        emissive: 0xff9900,
        emissiveIntensity: 0.78,
        metalness: 0.38,
        roughness: 0.2,
      })
    );
    this.ringGoldInnerMat = markShared(
      new THREE.MeshBasicMaterial({
        color: 0xfff5b8,
        transparent: true,
        opacity: 0.88,
      })
    );

    this.starMat = markShared(
      new THREE.MeshStandardMaterial({
        color: 0xffe14d,
        emissive: 0xff9900,
        emissiveIntensity: 0.72,
        metalness: 0.35,
        roughness: 0.2,
      })
    );
    this.shardMat = markShared(
      new THREE.MeshStandardMaterial({
        color: 0xffd447,
        emissive: 0xff8800,
        emissiveIntensity: 0.65,
        metalness: 0.3,
        roughness: 0.24,
      })
    );

    // Organic alpine evergreen materials (bark + 2 rich spruce tones + sunlit snow caps)
    this.pineTrunkMat = markShared(
      new THREE.MeshStandardMaterial({ color: 0x52351f, roughness: 0.92, metalness: 0.02 })
    );
    this.pineLeafMat = markShared(
      new THREE.MeshStandardMaterial({ color: 0x1a533c, roughness: 0.84, metalness: 0.02, flatShading: true })
    );
    this.pineLeafDarkMat = markShared(
      new THREE.MeshStandardMaterial({ color: 0x133e2d, roughness: 0.86, metalness: 0.02, flatShading: true })
    );
    this.pineSnowMat = markShared(
      new THREE.MeshStandardMaterial({ color: 0xf1f7ff, roughness: 0.56, metalness: 0.04, flatShading: true })
    );

    this.rockMat = markShared(
      new THREE.MeshStandardMaterial({ color: 0x5c6a7d, roughness: 0.88, metalness: 0.06, flatShading: true })
    );

    // Bryce Canyon terraced sandstone materials (stratified red-rock + ochre + pale caprock)
    const sandstoneTex = createSandstoneTexture();
    this.hoodooMat = markShared(
      new THREE.MeshStandardMaterial({
        map: sandstoneTex,
        color: 0xd96b38,
        roughness: 0.86,
        metalness: 0.02,
        flatShading: true,
      })
    );
    this.hoodooAccentMat = markShared(
      new THREE.MeshStandardMaterial({
        map: sandstoneTex,
        color: 0xb84621,
        roughness: 0.88,
        metalness: 0.02,
        flatShading: true,
      })
    );
    this.hoodooCapMat = markShared(
      new THREE.MeshStandardMaterial({
        map: sandstoneTex,
        color: 0xf2b579,
        roughness: 0.82,
        metalness: 0.03,
        flatShading: true,
      })
    );

    this.iceMat = markShared(
      new THREE.MeshStandardMaterial({
        color: 0x8ae8ff,
        emissive: 0x1b7ca8,
        emissiveIntensity: 0.36,
        roughness: 0.14,
        metalness: 0.12,
        flatShading: true,
      })
    );

    this.woodMat = markShared(
      new THREE.MeshStandardMaterial({
        map: createWoodTexture(),
        roughness: 0.82,
        metalness: 0.05,
      })
    );

    this.pipeWallMat = markShared(
      new THREE.MeshStandardMaterial({ color: 0xedf5ff, roughness: 0.52, metalness: 0.06 })
    );
    this.pipeCopingMat = markShared(
      new THREE.MeshStandardMaterial({
        color: 0xff3b8d,
        emissive: 0xd91868,
        emissiveIntensity: 0.68,
        metalness: 0.4,
        roughness: 0.25,
      })
    );

    this.flagRedMat = markShared(new THREE.MeshBasicMaterial({ color: 0xff4522, side: THREE.DoubleSide }));
    this.flagCyanMat = markShared(new THREE.MeshBasicMaterial({ color: 0x00d4ff, side: THREE.DoubleSide }));
    this.flagGoldMat = markShared(new THREE.MeshBasicMaterial({ color: 0xffb800, side: THREE.DoubleSide }));
    this.updraftMat = markShared(
      new THREE.MeshBasicMaterial({
        color: 0x10ff96,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );

    this.archAccentMats = new Map();
    this.balloonMats = [0xff5533, 0xffd000, 0x00d4ff, 0x10e88a].map((c) =>
      markShared(new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, metalness: 0.05 }))
    );
    this.whiteBasicMat = markShared(new THREE.MeshBasicMaterial({ color: 0xffffff }));
    this.standRoofMat = markShared(new THREE.MeshStandardMaterial({ color: 0xff6d24, roughness: 0.45, metalness: 0.3 }));

    // Riders Republic-style translucent vertical checkpoint light beam texture (bright base -> soft sky fade)
    const beamCanvas = document.createElement('canvas');
    beamCanvas.width = 4;
    beamCanvas.height = 64;
    const bctx = beamCanvas.getContext('2d');
    const bgrad = bctx.createLinearGradient(0, 64, 0, 0);
    bgrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.95)');
    bgrad.addColorStop(0.18, 'rgba(255, 255, 255, 0.55)');
    bgrad.addColorStop(0.55, 'rgba(255, 255, 255, 0.18)');
    bgrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    bctx.fillStyle = bgrad;
    bctx.fillRect(0, 0, 4, 64);
    const beamTex = new THREE.CanvasTexture(beamCanvas);
    beamTex.needsUpdate = true;

    // Slalom Checkpoint Gate materials (Riders Republic golden-yellow light beams -> flashes emerald on pass!)
    this.slalomGlowGoldMat = markShared(
      new THREE.MeshStandardMaterial({
        color: 0xffd43b,
        emissive: 0xffb703,
        emissiveIntensity: 1.15,
        roughness: 0.2,
        metalness: 0.25,
      })
    );
    this.slalomGlowCyanMat = this.slalomGlowGoldMat;
    this.slalomGlowEmeraldMat = markShared(
      new THREE.MeshStandardMaterial({
        color: 0x10ff96,
        emissive: 0x00e676,
        emissiveIntensity: 1.4,
        roughness: 0.18,
        metalness: 0.2,
      })
    );
    this.slalomBeamGoldMat = markShared(
      new THREE.MeshBasicMaterial({
        map: beamTex,
        color: 0xffd43b,
        transparent: true,
        opacity: 0.62,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.slalomBeamEmeraldMat = markShared(
      new THREE.MeshBasicMaterial({
        map: beamTex,
        color: 0x10ff96,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    // handling v2: gate beams fade when they're right beside the camera / rider, so a bike or board
    // turned sideways in the air never vanishes behind a bright additive beam
    this.beamNearFade = { value: 0 };
    for (const m of [this.slalomBeamGoldMat, this.slalomBeamEmeraldMat]) addNearFade(m, this.beamNearFade);
    this.slalomStripGoldMat = markShared(
      new THREE.MeshBasicMaterial({
        map: this.chevrons.kicker,
        color: 0xffd43b,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.slalomStripCyanMat = this.slalomStripGoldMat;
    this.slalomStripEmeraldMat = markShared(
      new THREE.MeshBasicMaterial({
        map: this.chevrons.rings,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );

    // Natural sculpted Mini-Kicker materials + subtle chevron & gold lip accents
    this.miniKickerSnowMat = markShared(
      new THREE.MeshStandardMaterial({ color: 0xf4f9ff, roughness: 0.56, metalness: 0.04 })
    );
    this.miniKickerDirtMat = markShared(
      new THREE.MeshStandardMaterial({ color: 0xc95e2c, roughness: 0.84, metalness: 0.03 })
    );
    this.miniKickerIceMat = markShared(
      new THREE.MeshStandardMaterial({ color: 0xbeeaff, roughness: 0.26, metalness: 0.08 })
    );
    this.miniKickerChevronMat = markShared(
      new THREE.MeshBasicMaterial({
        map: this.chevrons.kicker,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.miniKickerLipMat = markShared(
      new THREE.MeshStandardMaterial({
        color: 0xffd23f,
        emissive: 0xff9f00,
        emissiveIntensity: 0.78,
        roughness: 0.24,
        metalness: 0.42,
      })
    );
    this.recordStripMat = markShared(
      new THREE.MeshBasicMaterial({
        color: 0xffd23f,
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
  }

  _getArchAccentMat(accentHex) {
    let m = this.archAccentMats.get(accentHex);
    if (!m) {
      m = markShared(
        new THREE.MeshStandardMaterial({
          color: accentHex,
          emissive: accentHex,
          emissiveIntensity: 0.72,
          roughness: 0.25,
          metalness: 0.2,
          side: THREE.DoubleSide,
        })
      );
      this.archAccentMats.set(accentHex, m);
    }
    return m;
  }

  _initSharedGeometries() {
    this.geos = {
      starOct: markShared(new THREE.OctahedronGeometry(1.15, 0)),
      shardOct: markShared(new THREE.OctahedronGeometry(0.68, 0)),
      crateBox: markShared(new THREE.BoxGeometry(2.2, 2.2, 2.2)),
      obsCrateBox: markShared(new THREE.BoxGeometry(2.1, 2.1, 2.1)),
      containerBox: markShared(new THREE.BoxGeometry(2.35, 1.65, 9.6)),
      rockDodec: markShared(new THREE.DodecahedronGeometry(1.45, 0)),
      icePillarCone: markShared(new THREE.ConeGeometry(1.3, 3.8, 5)),
      chasmSpireCone: markShared(new THREE.ConeGeometry(4.4, 30, 6)),
      pineTrunk: markShared(new THREE.CylinderGeometry(0.24, 0.46, 2.4, 7)),
      pineTier: markShared(new THREE.ConeGeometry(1, 1, 8)),
      pineSnow: markShared(new THREE.ConeGeometry(1, 1, 8)),
      hoodooCyl: markShared(new THREE.CylinderGeometry(1, 1, 1, 7)),
      flagPole: markShared(new THREE.CylinderGeometry(0.07, 0.08, 3.6, 5)),
      flagBanner: markShared(new THREE.PlaneGeometry(1.15, 0.82)),
      ringFin: markShared(new THREE.BoxGeometry(0.26, 0.95, 0.32)),
      balloonSphere: markShared(new THREE.SphereGeometry(6.5, 14, 12)),
      balloonStripe: markShared(new THREE.TorusGeometry(6.42, 0.72, 6, 18)),
      balloonBasket: markShared(new THREE.BoxGeometry(2.0, 1.6, 2.0)),
      railLeadStrip: markShared(new THREE.PlaneGeometry(3.4, 9)),
      // jib=2: the gold pop hoop over every segment end (half torus, 3.2 m tall from the snow)
      popHoop: markShared(new THREE.TorusGeometry(3.2, 0.13, 6, 28, Math.PI)),
      unitBox: markShared(new THREE.BoxGeometry(1, 1, 1)),
      updraftCyl: markShared(new THREE.CylinderGeometry(2.6, 1.5, 7.5, 14, 1, true)),
      slalomPole: markShared(new THREE.CylinderGeometry(0.075, 0.1, 3.3, 6)),
      slalomCollar: markShared(new THREE.CylinderGeometry(0.115, 0.115, 0.85, 6)),
      slalomCap: markShared(new THREE.SphereGeometry(0.14, 8, 6)),
      slalomPad: markShared(new THREE.CylinderGeometry(0.46, 0.56, 0.18, 12)),
      slalomRing: markShared(new THREE.TorusGeometry(0.42, 0.065, 8, 18)),
      slalomBeam: markShared(new THREE.CylinderGeometry(0.44, 0.34, 11.5, 14, 1, true)),
      slalomBeamCore: markShared(new THREE.CylinderGeometry(0.14, 0.14, 10.0, 10, 1, true)),
      slalomStrip: markShared(new THREE.PlaneGeometry(1, 2.2)),
      slalomFlagTri: markShared(this._createTriFlagGeometry()),
      recordFinial: markShared(new THREE.OctahedronGeometry(0.68, 0)),
      padDeck: markShared(new THREE.PlaneGeometry(1, 1)),
      padRail: markShared(new THREE.BoxGeometry(0.22, 0.22, 1)),
      thermalCol: markShared(new THREE.CylinderGeometry(4.2, 3.0, 24, 16, 1, true)),
      thermalRing: markShared(new THREE.TorusGeometry(3.8, 0.14, 8, 22)),
      needlePillar: markShared(new THREE.CylinderGeometry(0.95, 2.1, 26, 7)),
      needleBridge: markShared(new THREE.BoxGeometry(1, 0.65, 1.4)),
      skyTargetCore: markShared(new THREE.OctahedronGeometry(2.1, 1)),
      skyTargetGyro: markShared(new THREE.TorusGeometry(3.3, 0.22, 8, 24)),
    };

    this.butterPadMat = markShared(
      new THREE.MeshBasicMaterial({
        map: this.chevrons.rail,
        color: 0x00f0ff,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.turboPadMat = markShared(
      new THREE.MeshBasicMaterial({
        map: this.chevrons.kicker,
        color: 0xffb800,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.butterRailMat = markShared(
      new THREE.MeshStandardMaterial({
        color: 0x00e5ff,
        emissive: 0x00d4ff,
        emissiveIntensity: 1.2,
        roughness: 0.2,
      })
    );
    this.turboRailMat = markShared(
      new THREE.MeshStandardMaterial({
        color: 0xffb800,
        emissive: 0xff6d00,
        emissiveIntensity: 1.3,
        roughness: 0.2,
      })
    );
    this.thermalColMat = markShared(
      new THREE.MeshBasicMaterial({
        color: 0x10ff96,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.needleSpireMat = markShared(
      new THREE.MeshStandardMaterial({
        color: 0xbfeaff,
        emissive: 0x0e4a73,
        emissiveIntensity: 0.35,
        roughness: 0.28,
        metalness: 0.15,
      })
    );
    this.skyTargetCoreMat = markShared(
      new THREE.MeshStandardMaterial({
        color: 0xff3b8d,
        emissive: 0xff1e78,
        emissiveIntensity: 1.45,
        roughness: 0.2,
        metalness: 0.3,
      })
    );
    this.skyTargetGyroMat = markShared(
      new THREE.MeshStandardMaterial({
        color: 0xffd43b,
        emissive: 0xffa800,
        emissiveIntensity: 1.3,
        roughness: 0.2,
        metalness: 0.5,
      })
    );
  }

  _createTriFlagGeometry() {
    const geo = new THREE.BufferGeometry();
    const verts = new Float32Array([
      0, 0.46, 0,
      0, -0.46, 0,
      1.32, 0.06, 0,
    ]);
    geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    geo.computeVertexNormals();
    return geo;
  }

  _disposeObject(obj) {
    obj.traverse((child) => {
      if (child.geometry && !(child.geometry.userData && child.geometry.userData.shared)) {
        child.geometry.dispose();
      }
      if (child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const m of mats) {
          if (m && !(m.userData && m.userData.shared)) {
            m.dispose();
          }
        }
      }
    });
  }

  _makeStarMesh() {
    const g = new THREE.Group();
    const oct1 = new THREE.Mesh(this.geos.starOct, this.starMat);
    oct1.scale.set(1, 1, 0.35);
    const oct2 = new THREE.Mesh(this.geos.starOct, this.starMat);
    oct2.scale.set(1, 1, 0.35);
    oct2.rotation.z = Math.PI / 4;
    g.add(oct1, oct2);
    return g;
  }

  _buildSkyRing(radius, outerMat, innerMat, tubeRadius = 0.38) {
    const g = new THREE.Group();

    // Primary glowing outer ring
    const outer = new THREE.Mesh(new THREE.TorusGeometry(radius, tubeRadius, 12, 32), outerMat);
    g.add(outer);

    // Counter-rotating luminous inner energy halo!
    const inner = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.78, tubeRadius * 0.42, 8, 28),
      innerMat
    );
    g.add(inner);

    // 4 cardinal steel/beacon fins around outer perimeter for crisp depth silhouette
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2;
      const fin = new THREE.Mesh(this.geos.ringFin, this.steelBraceMat);
      fin.position.set(Math.cos(ang) * (radius + tubeRadius * 0.6), Math.sin(ang) * (radius + tubeRadius * 0.6), 0);
      fin.rotation.z = ang + Math.PI / 2;
      g.add(fin);
    }

    g.userData.outerRing = outer;
    g.userData.innerRing = inner;
    return g;
  }

  _initTerrainRibbon() {
    const vertCount = SLICE_COUNT * CROSS_COUNT;
    const positions = new Float32Array(vertCount * 3);
    const colors = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const indices = [];

    for (let i = 0; i < SLICE_COUNT - 1; i++) {
      for (let j = 0; j < CROSS_COUNT - 1; j++) {
        const a = i * CROSS_COUNT + j;
        const b = a + 1;
        const c = (i + 1) * CROSS_COUNT + j;
        const d = c + 1;
        indices.push(a, b, d, a, d, c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);

    this.terrainGeo = geo;
    this.terrainMesh = new THREE.Mesh(geo, this.terrainMat);
    this.terrainMesh.frustumCulled = false;
    this.terrainMesh.receiveShadow = true;
    this.root.add(this.terrainMesh);
  }

  _updateTerrainRibbon(playerS) {
    const baseSlice = Math.floor((playerS - 36) / SLICE_STEP);
    const pos = this.terrainGeo.attributes.position;
    const col = this.terrainGeo.attributes.color;
    const uv = this.terrainGeo.attributes.uv;

    let idx = 0;
    for (let i = 0; i < SLICE_COUNT; i++) {
      const s = (baseSlice + i) * SLICE_STEP;
      const cx = this.terrain.centerX(s);
      const bInfo = this.terrain.getBiomeInfo(s);
      const chasm = this.terrain.getChasmInfo(s);

      // Blend biome base / accent / flank colors smoothly!
      this._tmpA.set(bInfo.biome.groundBase).lerp(this._tmpB.set(bInfo.nextBiome.groundBase), bInfo.blend);
      const baseR = this._tmpA.r;
      const baseG = this._tmpA.g;
      const baseB = this._tmpA.b;

      this._tmpC.set(bInfo.biome.wallColor).lerp(this._tmpB.set(bInfo.nextBiome.wallColor), bInfo.blend);
      const wallR = this._tmpC.r;
      const wallG = this._tmpC.g;
      const wallB = this._tmpC.b;

      for (let j = 0; j < CROSS_COUNT; j++) {
        const u = CROSS_U[j];
        const absU = Math.abs(u);

        let y = this.terrain.groundY(s, u);
        // Inside the Rift the canyon walls are the terrain: no flank hills on them
        const riftOpen = chasm.inChasm && chasm.depth > 0 ? this.terrain.voidDepth(s, u) / chasm.depth : 0;
        // Open panoramic sunlit alpine/canyon flanks — gentle rolling hills on outer edges, never blocking the sky!
        if (absU > TRACK.halfWidth && riftOpen < 0.98) {
          const out = absU - TRACK.halfWidth;
          const hillWave =
            Math.sin(s * 0.02 + u * 0.09) * 3.8 +
            Math.cos(s * 0.011 - u * 0.06) * 2.8;
          // Slight terraced rise near track edge, then sloping gracefully out into wide alpine valleys!
          y += (Math.min(5.5, out * 0.22) + hillWave * Math.min(1, out / 14) - Math.max(0, out - 24) * 0.16) * (1 - riftOpen);
        }

        pos.setXYZ(idx, cx + u, y, -s);
        uv.setXY(idx, (u + 44) / 28, s / 42);

        // Shade flanks, subtle lane center, and chasm walls for unmistakable 3D readability!
        let mixW = 0;
        if (absU > 14.5) mixW = Math.min(1, (absU - 14.5) / 18);
        let shade = 1.0;
        if (chasm.inChasm) {
          // The Rift: the canyon darkens with depth; the walls band slightly so their slope reads
          const vd = this.terrain.voidDepth(s, u);
          if (vd > 0.5) shade = Math.max(0.42, 0.8 - vd * 0.0034) * (0.94 + 0.06 * Math.sin(vd * 0.35));
          if (vd > 0.5) mixW = Math.max(mixW, Math.min(1, vd / Math.max(1, chasm.depth)) * 0.65);
        }
        const r = (baseR * (1 - mixW) + wallR * mixW) * shade;
        const g = (baseG * (1 - mixW) + wallG * mixW) * shade;
        const b = (baseB * (1 - mixW) + wallB * mixW) * shade;

        // Crisp subtle edge boundary stripe at ±15.2m
        if (absU > 14.2 && absU < 17.2) {
          col.setXYZ(idx, r * 0.9, g * 0.94, Math.min(1, b * 1.05));
        } else {
          col.setXYZ(idx, r, g, b);
        }
        idx++;
      }
    }

    pos.needsUpdate = true;
    col.needsUpdate = true;
    uv.needsUpdate = true;
    this.terrainGeo.computeVertexNormals();
    if (this.flightScenery) this._hideRibbonSlices(baseSlice);
  }

  /**
   * flight: drop the ribbon's quads inside the flight span (the flight terrain draws there).
   * The span is longer than the ribbon, so the hidden quads are always one block at the front or
   * the back of it (or all of it): a draw range shows the rest and the index buffer never changes.
   * (It used to be rewritten every slice step from 340 m before touchdown to 100 m after, and
   * over the run-in the same way: the stretch where a phone dropped the whole 3D view.) Only a
   * block in the middle, which no flight span makes, falls back to the rewrite.
   */
  _hideRibbonSlices(baseSlice) {
    const hr = this.flightScenery.hideRange;
    let a = SLICE_COUNT;
    let b = -1;
    if (hr) {
      for (let i = 0; i < SLICE_COUNT; i++) {
        const s = (baseSlice + i) * SLICE_STEP;
        if (s > hr[0] && s < hr[1]) {
          if (i < a) a = i;
          b = i;
        }
      }
    }
    const key = b < 0 ? 'none' : `${a}:${b}`;
    if (key === this._ribbonHideKey) return;
    this._ribbonHideKey = key;
    const geo = this.terrainGeo;
    const QUADS = SLICE_COUNT - 1;
    const per = (CROSS_COUNT - 1) * 6; // indices per row of quads
    // a quad row i is hidden when either of its slices is inside the span: rows a-1 .. b
    const h0 = Math.max(0, a - 1), h1 = Math.min(QUADS - 1, b);
    let start = 0, end = QUADS; // visible rows [start, end)
    if (b < 0) { /* nothing hidden */ } else if (h0 <= 0) start = h1 + 1;
    else if (h1 >= QUADS - 1) end = h0;
    else {
      this._rewriteRibbonIndex(h0, h1);
      geo.setDrawRange(0, Infinity);
      return;
    }
    if (this._ribbonIndexDirty) this._rewriteRibbonIndex(1, 0);
    start = Math.min(start, QUADS);
    geo.setDrawRange(start * per, Math.max(0, end - start) * per);
  }

  /** Rewrite the ribbon's index with rows h0..h1 degenerate (h1 < h0: the full ribbon). */
  _rewriteRibbonIndex(h0, h1) {
    const index = this.terrainGeo.index;
    const arr = index.array;
    let k = 0;
    for (let i = 0; i < SLICE_COUNT - 1; i++) {
      const hidden = i >= h0 && i <= h1;
      for (let j = 0; j < CROSS_COUNT - 1; j++) {
        const p = i * CROSS_COUNT + j;
        if (hidden) {
          arr[k++] = 0; arr[k++] = 0; arr[k++] = 0; arr[k++] = 0; arr[k++] = 0; arr[k++] = 0;
        } else {
          const q = p + 1;
          const c = p + CROSS_COUNT;
          const d = c + 1;
          arr[k++] = p; arr[k++] = q; arr[k++] = d; arr[k++] = p; arr[k++] = d; arr[k++] = c;
        }
      }
    }
    index.needsUpdate = true;
    this._ribbonIndexDirty = h1 >= h0;
  }

  /** Sync all streaming 3D course features, chasm rings, obstacles, pickups, slalom gates, mini-kickers, and scenery */
  update(game, dt) {
    this.beamNearFade.value = game.handling === 2 ? 1 : 0;
    this.jib = game.jib === 2 ? 2 : 1;
    if (this.jib === 2) this.railGoldMat.emissiveIntensity = game.mode === 'rail' ? 1.0 + 0.6 * Math.sin(game.time * 14) : 0.9;
    // flight: its own static terrain replaces the ribbon over the flight span (built ahead, in chunks)
    if (this.terrain.flight && !this.flightScenery) this.flightScenery = new FlightScenery(this.root, this);
    if (this.flightScenery) this.flightScenery.update(game, dt);
    this._updateTerrainRibbon(game.s);
    this._syncFeatures(game.course.features, game.time);
    this._syncChasms(game.course.chasmLaunchers, game.time);
    this._syncObstacles(game.course.obstacles);
    this._syncPickups(game.course.pickups, game.time);
    this._syncSlalomGates(game.course.slalomGates || [], game.time);
    this._syncMiniKickers(game.course.miniKickers || []);
    this._syncBowls(game.course.bowls || []);
    this._syncZoneGates(game.course.zoneGates || []);
    this._syncPads(game.course.pads || []);
    this._syncSkyEvents(game.course.skyEvents || [], game.time);
    this._syncBossJumps(game.course.bossJumps || [], game.s);
    if (this.bossScenery) this.bossScenery.update(game, dt);
    if (typeof game.bestDist === 'number') {
      this.syncRecordArch(game.bestDist);
    }
    this._syncScenery(game.s, game.time);
  }

  /** Sleek aerodynamic brushed-steel carbon pylon gantry with glowing accent strips & compact crisp banner */
  _buildArch(bannerTex, accentHex, width = 6.4, height = 6.2) {
    const g = new THREE.Group();
    const accentMat = this._getArchAccentMat(accentHex);

    // Find cached shared banner material if available
    let boardMat = null;
    for (const [k, tex] of Object.entries(this.banners)) {
      if (tex === bannerTex) {
        boardMat = this.bannerMats[k];
        break;
      }
    }
    if (!boardMat) {
      boardMat = new THREE.MeshBasicMaterial({ map: bannerTex });
    }

    // Sleek slim aerodynamic uprights so sightlines to features & alpine peaks stay wide open!
    for (const side of [-1, 1]) {
      const tx = (side * width) / 2;

      // Compact grounded steel base shoe
      const base = new THREE.Mesh(this.geos.unitBox, this.postMat);
      base.scale.set(0.52, 0.34, 0.56);
      base.position.set(tx, 0.16, 0);
      base.castShadow = true;
      g.add(base);

      // Slim tapered carbon-steel aerodynamic pylon leaning slightly outward
      const pylon = new THREE.Mesh(this.geos.unitBox, this.postMat);
      pylon.scale.set(0.22, height, 0.34);
      pylon.position.set(tx + side * 0.08, height * 0.5, 0);
      pylon.rotation.z = -side * 0.035;
      pylon.castShadow = true;
      g.add(pylon);

      // Clean vertical glowing LED accent strip inset on inner face
      const led = new THREE.Mesh(this.geos.unitBox, accentMat);
      led.scale.set(0.08, height * 0.86, 0.12);
      led.position.set(tx - side * 0.04, height * 0.48, 0.14);
      led.rotation.z = -side * 0.035;
      g.add(led);
    }

    // Slim horizontal carbon crossbar
    const topBeam = new THREE.Mesh(this.geos.unitBox, this.steelBraceMat);
    topBeam.scale.set(width + 0.55, 0.16, 0.28);
    topBeam.position.set(0, height + 0.28, -0.02);
    g.add(topBeam);

    // Compact twin accent LED pods on top edge
    for (const lx of [-width * 0.28, width * 0.28]) {
      const pod = new THREE.Mesh(this.geos.unitBox, this.floodLightMat);
      pod.scale.set(0.38, 0.12, 0.2);
      pod.position.set(lx, height + 0.4, 0.12);
      g.add(pod);
    }

    // Compact, crisp high-contrast overhead banner placard (leaves clear sky & track sightline below!)
    const boardH = Math.min(1.48, height * 0.23);
    const board = new THREE.Mesh(this.geos.unitBox, boardMat);
    board.scale.set(width + 0.4, boardH, 0.22);
    board.position.set(0, height - boardH * 0.38, 0.06);
    board.castShadow = true;
    g.add(board);

    return g;
  }

  _buildFeatureGroup(feat) {
    const g = new THREE.Group();
    const startPos = this.terrain.toWorld(feat.s, feat.u, 0);
    const slopePitch = Math.atan2(this.terrain.baseYSlope(feat.s), 1);

    // Overhead high-contrast Festival Truss Gantry at entry of every fork lane and every line's
    // first feature, so choices read from 130 m away (later pieces of a jib line stay clean)
    // (a boss kicker gets its own arch and dressing from BossScenery)
    if ((!feat.line || feat.lineStart) && !feat.boss) {
      const arch = this._buildArch(this.banners[feat.type], feat.color, 6.2, 6.4);
      arch.position.set(startPos.x, startPos.y, startPos.z + 2.5);
      g.add(arch);
    }

    if (feat.type === 'rail') {
      // Glowing cyan chevron lead-in strip (a jib line's later segments are hopped onto: none)
      if (!(feat.chainIdx > 0)) {
        const strip = new THREE.Mesh(this.geos.railLeadStrip, this.chevronMats.rail);
        strip.rotation.x = -Math.PI / 2 + slopePitch;
        strip.position.set(startPos.x, startPos.y + 0.14, startPos.z + 4.5);
        g.add(strip);
      }

      // Park rail or box along its shape (straight, kink, C-arc, S, down-flat-down, rainbow, down,
      // flat-down-flat, kinked dogleg)
      const pts = [];
      const segs = Math.max(8, Math.round(feat.length / 2.2));
      const postEvery = Math.max(2, Math.round(segs / Math.max(2, Math.round(feat.length / 7))));
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const rs = feat.s + t * feat.length;
        const rh = railH(feat, t);
        const wp = this.terrain.toWorld(rs, railU(feat, t), rh);
        pts.push(new THREE.Vector3(wp.x, wp.y, wp.z));

        // Support stanchions with steel base plates along the rail
        if (!feat.box && (i % postEvery === 0 || i === segs)) {
          const post = new THREE.Mesh(this.geos.unitBox, this.postMat);
          post.scale.set(0.28, rh + 0.8, 0.28);
          post.position.set(wp.x, wp.y - rh * 0.5, wp.z);
          post.castShadow = true;
          g.add(post);

          const foot = new THREE.Mesh(this.geos.unitBox, this.steelBraceMat);
          foot.scale.set(0.68, 0.14, 0.68);
          foot.position.set(wp.x, wp.y - rh - 0.02, wp.z);
          g.add(foot);
        }
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      // jib=2: the pop zone (at the biome's pace speed) is a gold piece of tube, with a hoop over the end
      const goldT = this.jib === 2 ? railT(feat, popZoneStart(feat, (BIOME_DESIGN[feat.biomeId] || {}).paceSpeed || 60)) : 1;
      const tubePieces = (radius, radial, mainMat) => {
        if (goldT >= 1) return [new THREE.Mesh(new THREE.TubeGeometry(curve, segs * 2, radius, radial, false), mainMat)];
        const piece = (t0, t1, n) => {
          const p = [];
          for (let i = 0; i <= n; i++) p.push(curve.getPoint(t0 + ((t1 - t0) * i) / n));
          return new THREE.CatmullRomCurve3(p);
        };
        const nGold = Math.max(3, Math.round(segs * (1 - goldT)));
        const nMain = Math.max(3, segs - nGold);
        return [
          new THREE.Mesh(new THREE.TubeGeometry(piece(0, goldT, nMain), nMain * 2, radius, radial, false), mainMat),
          new THREE.Mesh(new THREE.TubeGeometry(piece(goldT, 1, nGold), nGold * 2, radius * 1.08, radial, false), this.railGoldMat),
        ];
      };
      if (goldT < 1) {
        const endWp = this.terrain.toWorld(feat.sEnd, railU(feat, 1), 0);
        const hoop = new THREE.Mesh(this.geos.popHoop, this.railGoldMat);
        hoop.position.set(endWp.x, endWp.y, endWp.z);
        g.add(hoop);
      }
      if (feat.box) {
        // Jib box: a wide flat-topped slab following the line, skirted to the snow
        for (let i = 0; i < segs; i++) {
          const a = pts[i];
          const b2 = pts[i + 1];
          const slab = new THREE.Mesh(this.geos.unitBox, this.containerMats[Math.abs(feat.id || 0) % this.containerMats.length]);
          const len = a.distanceTo(b2);
          const hgt = railH(feat, (i + 0.5) / segs);
          slab.scale.set(1.5, hgt, len + 0.05);
          slab.position.set((a.x + b2.x) / 2, (a.y + b2.y) / 2 - hgt / 2, (a.z + b2.z) / 2);
          slab.lookAt(b2.x, b2.y - hgt / 2, b2.z);
          slab.castShadow = true;
          g.add(slab);
        }
        for (const top of tubePieces(0.12, 6, this.railCyanMat)) g.add(top);
      } else {
        for (const tube of tubePieces(0.24, 8, this.railCyanMat)) {
          tube.castShadow = true;
          g.add(tube);
        }
      }

      // Shredders-style corrugated graffiti shipping container bonk base under long straight rails
      if (!feat.box && feat.length >= 24 && (!feat.shape || feat.shape === 'kink' || feat.shape === 'straight')) {
        const midS = feat.s + feat.length * 0.45;
        const midWp = this.terrain.toWorld(midS, railU(feat, 0.45) + (feat.shape === 'straight' ? 0 : 0), 0.72);
        const cMat = this.containerMats[Math.abs(feat.id || Math.round(feat.s)) % this.containerMats.length];
        const container = new THREE.Mesh(this.geos.containerBox, cMat);
        container.position.set(midWp.x, midWp.y, midWp.z);
        container.rotation.x = slopePitch;
        container.castShadow = true;
        container.receiveShadow = true;
        g.add(container);
      }
    } else if (feat.type === 'kicker') {
      // Sculpted Mega Kicker ramp mesh following curved quadratic lip profile!
      const steps = 10;
      const hw = feat.width * 0.5;
      const positions = [];
      const uvs = [];
      const indices = [];

      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const ks = feat.s + t * feat.length;
        const lift = t * t * feat.lipHeight;
        const leftW = this.terrain.toWorld(ks, feat.u - hw, lift);
        const rightW = this.terrain.toWorld(ks, feat.u + hw, lift);
        positions.push(leftW.x, leftW.y, leftW.z, rightW.x, rightW.y, rightW.z);
        uvs.push(0, t * 2.5, 1, t * 2.5);
        if (i < steps) {
          const a = i * 2;
          indices.push(a, a + 1, a + 3, a, a + 3, a + 2);
        }
      }
      const deckGeo = new THREE.BufferGeometry();
      deckGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      deckGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      deckGeo.setIndex(indices);
      deckGeo.computeVertexNormals();

      const deck = new THREE.Mesh(deckGeo, this.chevronMats.kicker);
      deck.receiveShadow = true;
      g.add(deck);

      // Weathered timber park support & side truss ribs tucked cleanly underneath the lip!
      const lipWp = this.terrain.toWorld(feat.s + feat.length, feat.u, 0);
      const supH = Math.max(0.8, feat.lipHeight - 0.3);
      const support = new THREE.Mesh(this.geos.unitBox, this.woodMat);
      support.scale.set(feat.width - 0.15, supH, 2.2);
      support.position.set(lipWp.x, lipWp.y + supH * 0.5 - 0.1, lipWp.z + 1.15);
      support.castShadow = true;
      g.add(support);

      // Side timber truss posts, diagonal braces & festival flags flanking the kicker lip!
      for (const side of [-1, 1]) {
        const sx = feat.u + side * (hw + 0.12);
        for (const tFrac of [0.55, 0.85]) {
          const ks = feat.s + tFrac * feat.length;
          const lift = tFrac * tFrac * feat.lipHeight;
          const wp = this.terrain.toWorld(ks, sx, 0);
          const postH = Math.max(0.4, lift - 0.08);
          const timber = new THREE.Mesh(this.geos.unitBox, this.woodMat);
          timber.scale.set(0.28, postH, 0.28);
          timber.position.set(wp.x, wp.y + postH * 0.5, wp.z);
          timber.castShadow = true;
          g.add(timber);
        }

        // Slanting side rail timber beam
        const midSideWp = this.terrain.toWorld(feat.s + feat.length * 0.72, sx, feat.lipHeight * 0.38);
        const sideBeam = new THREE.Mesh(this.geos.unitBox, this.woodMat);
        sideBeam.scale.set(0.22, 0.26, feat.length * 0.55);
        sideBeam.position.set(midSideWp.x, midSideWp.y, midSideWp.z);
        sideBeam.rotation.x = 0.26;
        g.add(sideBeam);

        // Tall golden festival flags marking the kicker lip!
        const flagWp = this.terrain.toWorld(feat.s + feat.length, feat.u + side * (hw + 0.45), feat.lipHeight * 0.4);
        const pole = new THREE.Mesh(this.geos.flagPole, this.postMat);
        pole.position.set(flagWp.x, flagWp.y + 1.8, flagWp.z);
        const flag = new THREE.Mesh(this.geos.flagBanner, this.flagGoldMat);
        flag.position.set(flagWp.x + side * 0.6, flagWp.y + 3.05, flagWp.z);
        g.add(pole, flag);
      }
    } else if (feat.type === 'rings') {
      // Emerald thermal launch ramp
      const endWp = this.terrain.toWorld(feat.s + feat.length, feat.u, feat.lipHeight);
      const rampMesh = new THREE.Mesh(this.geos.unitBox, this.chevronMats.rings);
      rampMesh.scale.set(feat.width, 0.5, feat.length);
      const midWp = this.terrain.toWorld(feat.s + feat.length * 0.5, feat.u, feat.lipHeight * 0.45);
      rampMesh.position.set(midWp.x, midWp.y, midWp.z);
      rampMesh.rotation.x = Math.atan2(endWp.y - startPos.y, feat.length);
      g.add(rampMesh);

      // Rising glowing emerald updraft column at the lip!
      const updraft = new THREE.Mesh(this.geos.updraftCyl, this.updraftMat);
      updraft.position.set(endWp.x, endWp.y + 3.2, endWp.z);
      g.add(updraft);

      // 3 Colossal Double-Halo Glowing Aerial Sky Rings!
      g.userData.rings = [];
      for (const ring of feat.rings) {
        const rw = this.terrain.toDeckWorld(ring.s, ring.u, ring.h);
        const ringGroup = this._buildSkyRing(
          ring.radius,
          this.ringEmeraldMat,
          this.ringEmeraldInnerMat,
          0.38
        );
        ringGroup.position.set(rw.x, rw.y, rw.z);
        ringGroup.userData.ringRef = ring;
        g.add(ringGroup);
        g.userData.rings.push(ringGroup);
      }
    } else if (feat.type === 'smash') {
      // Terrain-conforming blazing coral turbo runway strip (hugs every roller flush with the ground!)
      const segs = 12;
      const hw = feat.width * 0.5;
      const sPos = [];
      const sUv = [];
      const sIdx = [];
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const ks = feat.s + t * feat.length;
        const lw = this.terrain.toWorld(ks, feat.u - hw, 0.14);
        const rw = this.terrain.toWorld(ks, feat.u + hw, 0.14);
        sPos.push(lw.x, lw.y, lw.z, rw.x, rw.y, rw.z);
        sUv.push(0, t * 5, 1, t * 5);
        if (i < segs) {
          const a = i * 2;
          sIdx.push(a, a + 1, a + 3, a, a + 3, a + 2);
        }
      }
      const stripGeo = new THREE.BufferGeometry();
      stripGeo.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
      stripGeo.setAttribute('uv', new THREE.Float32BufferAttribute(sUv, 2));
      stripGeo.setIndex(sIdx);
      stripGeo.computeVertexNormals();
      const strip = new THREE.Mesh(stripGeo, this.chevronMats.smash);
      g.add(strip);

      // 4 Destructible Festival Crates (4th crate = glowing Shield Repair crate!)
      g.userData.crates = [];
      for (const crate of feat.crates) {
        const cw = this.terrain.toWorld(crate.s, crate.u, 1.15);
        const box = new THREE.Mesh(
          this.geos.crateBox,
          crate.isRepairShard ? this.repairCrateMat : this.crateMat
        );
        box.position.set(cw.x, cw.y, cw.z);
        box.castShadow = true;
        box.receiveShadow = true;
        box.userData.crateRef = crate;
        g.add(box);
        g.userData.crates.push(box);
      }
    } else if (feat.type === 'pipe') {
      // Sweeping banked Star Quarter-Wall with hot-pink neon coping + steel rear framing + 3 floating Golden Stars!
      const wallSegs = 8;
      const segLen = feat.length / wallSegs + 0.6;
      for (let i = 0; i < wallSegs; i++) {
        const t = (i + 0.5) / wallSegs;
        const ws = feat.s + t * feat.length;
        const arc = Math.sin(t * Math.PI);
        const ww = this.terrain.toWorld(ws, feat.u + feat.wallSide * 1.4, 1.2 + arc * 1.0);

        const panel = new THREE.Mesh(this.geos.unitBox, this.pipeWallMat);
        panel.scale.set(1.1, 3.6, segLen);
        panel.position.set(ww.x, ww.y, ww.z);
        panel.rotation.z = feat.wallSide * 0.42;
        panel.rotation.x = slopePitch;
        panel.castShadow = true;
        panel.receiveShadow = true;
        g.add(panel);

        const coping = new THREE.Mesh(this.geos.unitBox, this.pipeCopingMat);
        coping.scale.set(0.45, 0.45, segLen);
        coping.position.set(ww.x - feat.wallSide * 0.55, ww.y + 1.75, ww.z);
        coping.rotation.x = slopePitch;
        g.add(coping);

        // Rear steel support strut every other panel
        if (i % 2 === 0) {
          const strut = new THREE.Mesh(this.geos.unitBox, this.postMat);
          strut.scale.set(0.28, 3.2, 0.28);
          strut.position.set(ww.x + feat.wallSide * 0.9, ww.y - 0.4, ww.z);
          strut.rotation.z = -feat.wallSide * 0.28;
          g.add(strut);
        }
      }

      g.userData.stars = [];
      for (const star of feat.stars) {
        const sw = this.terrain.toWorld(star.s, star.u, star.h);
        const sm = this._makeStarMesh();
        sm.position.set(sw.x, sw.y, sw.z);
        sm.userData.starRef = star;
        g.add(sm);
        g.userData.stars.push(sm);
      }
    }

    return g;
  }

  _syncFeatures(features, time) {
    const activeIds = new Set();
    for (const feat of features) {
      activeIds.add(feat.id);
      let mesh = this.featureMeshes.get(feat.id);
      if (!mesh) {
        mesh = this._buildFeatureGroup(feat);
        this.featureMeshes.set(feat.id, mesh);
        this.root.add(mesh);
      }
      // Animate & hide collected/smashed sub-objects cleanly
      if (mesh.userData.rings) {
        for (const r of mesh.userData.rings) {
          r.visible = !r.userData.ringRef.collected;
          r.rotation.z = time * 1.4;
          if (r.userData.innerRing) {
            r.userData.innerRing.rotation.z = -time * 3.1;
          }
        }
      }
      if (mesh.userData.crates) {
        for (const c of mesh.userData.crates) {
          c.visible = !c.userData.crateRef.smashed;
          if (c.userData.crateRef.isRepairShard) {
            c.rotation.y = time * 1.4;
          }
        }
      }
      if (mesh.userData.stars) {
        for (const st of mesh.userData.stars) {
          st.visible = !st.userData.starRef.collected;
          st.rotation.y = time * 2.6;
        }
      }
    }

    for (const [id, mesh] of this.featureMeshes) {
      if (!activeIds.has(id)) {
        this.root.remove(mesh);
        this._disposeObject(mesh);
        this.featureMeshes.delete(id);
      }
    }
  }

  _syncChasms(launchers, time) {
    const activeIds = new Set();
    for (const cl of launchers) {
      if (cl.flight) continue; // flight: the kicker and the Edge are drawn by flightScenery
      activeIds.add(cl.id);
      let g = this.chasmMeshes.get(cl.id);
      if (!g) {
        g = new THREE.Group();
        // Giant full-width WINGSUIT DROP festival truss gateway right before the chasm!
        const startWp = this.terrain.toDeckWorld(cl.s, cl.u ?? 0, 0);
        const arch = this._buildArch(this.banners.chasm, '#10e88a', 34, 9.5);
        arch.position.set(startWp.x, startWp.y, startWp.z);
        g.add(arch);

        // Launch deck at the Exit, across the run
        const cu = cl.u ?? 0;
        const deckWp = this.terrain.toDeckWorld((cl.s + cl.sLip) * 0.5, cu, 1.5);
        const deck = new THREE.Mesh(this.geos.unitBox, this.chevronMats.rings);
        deck.scale.set(30, 0.6, cl.sLip - cl.s);
        deck.position.set(deckWp.x, deckWp.y, deckWp.z);
        deck.rotation.x = 0.22;
        g.add(deck);

        // 4 Colossal Double-Halo Golden-Emerald Sky Rings spanning the Glacier Chasm!
        g.userData.rings = [];
        for (const ring of cl.rings) {
          const rw = this.terrain.toDeckWorld(ring.s, ring.u, ring.h);
          const ringGroup = this._buildSkyRing(
            ring.radius,
            this.ringGoldMat,
            this.ringGoldInnerMat,
            0.46
          );
          ringGroup.position.set(rw.x, rw.y, rw.z);
          ringGroup.userData.ringRef = ring;
          g.add(ringGroup);
          g.userData.rings.push(ringGroup);
        }

        // Glacier spires standing on the corridor floor along both walls, for scale and speed
        const rift = this.terrain.riftAt((cl.gapStart + cl.gapEnd) * 0.5);
        const uc = rift ? rift.uc : 0;
        for (let i = 0; i < 14; i++) {
          const spS = cl.gapStart + 30 + i * ((cl.gapEnd - cl.gapStart - 60) / 13);
          const r = this.terrain.riftAt(spS);
          if (!r) continue;
          const side = i % 2 === 0 ? -1 : 1;
          const spU = uc + side * (r.halfWidth + 1.5 + (i % 3) * 2);
          const spW = this.terrain.toDeckWorld(spS, spU, -this.terrain.voidDepth(spS, spU) + 6);
          const spire = new THREE.Mesh(this.geos.chasmSpireCone, this.iceMat);
          spire.scale.set(0.5, 0.6 + (i % 3) * 0.25, 0.5);
          spire.position.set(spW.x, spW.y, spW.z);
          spire.rotation.y = i * 0.9;
          g.add(spire);
        }

        // The ice arch: a natural bridge across the corridor, from its underside up to the rim
        const archInfo = rift && rift.arch;
        if (archInfo) {
          const midS = (archInfo.s0 + archInfo.s1) * 0.5;
          const ar = this.terrain.riftAt(midS);
          const thick = -archInfo.bottom;
          const aw = this.terrain.toDeckWorld(midS, uc, -thick * 0.5);
          const slab = new THREE.Mesh(this.geos.unitBox, this.iceMat);
          slab.scale.set((ar ? ar.rimHalfWidth : 20) * 2 + 6, thick, archInfo.s1 - archInfo.s0);
          slab.position.set(aw.x, aw.y, aw.z);
          slab.rotation.x = Math.atan(this.terrain.baseYSlope(midS));
          slab.castShadow = true;
          g.add(slab);
        }

        this.chasmMeshes.set(cl.id, g);
        this.root.add(g);
      }

      if (g.userData.rings) {
        for (const r of g.userData.rings) {
          r.visible = !r.userData.ringRef.collected;
          r.rotation.z = time * 1.2;
          if (r.userData.innerRing) {
            r.userData.innerRing.rotation.z = -time * 2.8;
          }
        }
      }
    }

    for (const [id, g] of this.chasmMeshes) {
      if (!activeIds.has(id)) {
        this.root.remove(g);
        this._disposeObject(g);
        this.chasmMeshes.delete(id);
      }
    }
  }

  _syncZoneGates(zoneGates) {
    const activeIds = new Set();
    for (const zg of zoneGates) {
      activeIds.add(zg.id);
      if (!this.zoneGateMeshes.has(zg.id)) {
        let bannerTex = this.zoneBannerCache.get(zg.zoneId);
        if (!bannerTex) {
          bannerTex = createBannerTexture(zg.name, zg.subtitle, zg.color);
          this.zoneBannerCache.set(zg.zoneId, bannerTex);
        }
        const arch = this._buildArch(bannerTex, zg.color, 21.5, 9.4);
        const wp = this.terrain.toDeckWorld(zg.s, 0, 0);
        arch.position.set(wp.x, wp.y, wp.z);
        this.zoneGateMeshes.set(zg.id, arch);
        this.root.add(arch);
      }
    }
    for (const [id, g] of this.zoneGateMeshes) {
      if (!activeIds.has(id)) {
        this.root.remove(g);
        this._disposeObject(g);
        this.zoneGateMeshes.delete(id);
      }
    }
  }

  _syncBossJumps(bossJumps, s = null) {
    if (!this.bossScenery && bossJumps.length === 0) return;
    if (!this.bossScenery) this.bossScenery = new BossScenery(this.root, this.terrain);
    const dispose = (o) => this._disposeObject(o);
    // A new run has a new terrain (and planner ids restart): rebuild from scratch
    if (this.bossScenery.terrain !== this.terrain) {
      this.bossScenery.clear(dispose);
      this.bossScenery.setTerrain(this.terrain);
    }
    this.bossScenery.sync(bossJumps, dispose, s);
  }

  _syncPads(pads) {
    const activeIds = new Set();
    for (const pad of pads) {
      activeIds.add(pad.id);
      let g = this.padMeshes.get(pad.id);
      if (!g) {
        g = new THREE.Group();
        const midS = pad.s + pad.length * 0.5;
        const wp = this.terrain.toWorld(midS, pad.u, 0.14);
        const slopePitch = Math.atan2(this.terrain.baseYSlope(midS), 1);
        const isButter = pad.kind === 'butter';

        const deck = new THREE.Mesh(this.geos.padDeck, isButter ? this.butterPadMat : this.turboPadMat);
        deck.scale.set(pad.width, pad.length, 1);
        deck.rotation.x = -Math.PI / 2 + slopePitch;
        deck.position.set(wp.x, wp.y, wp.z);
        g.add(deck);

        const railMat = isButter ? this.butterRailMat : this.turboRailMat;
        const rails = [];
        for (const side of [-1, 1]) {
          const rwp = this.terrain.toWorld(midS, pad.u + side * (pad.width * 0.5), 0.22);
          const rail = new THREE.Mesh(this.geos.padRail, railMat);
          rail.scale.set(1, 1, pad.length);
          rail.rotation.x = slopePitch;
          rail.position.set(rwp.x, rwp.y, rwp.z);
          g.add(rail);
          rails.push(rail);
        }

        g.userData = { deck, rails, flashed: false };
        this.padMeshes.set(pad.id, g);
        this.root.add(g);
      }

      if ((pad.triggered || pad.butterAwarded) && !g.userData.flashed) {
        g.userData.flashed = true;
        g.userData.deck.material = this.slalomStripEmeraldMat;
        for (const r of g.userData.rails) r.material = this.slalomGlowEmeraldMat;
      }
    }

    for (const [id, g] of this.padMeshes) {
      if (!activeIds.has(id)) {
        this.root.remove(g);
        this._disposeObject(g);
        this.padMeshes.delete(id);
      }
    }
  }

  _syncSkyEvents(skyEvents, time) {
    const activeIds = new Set();
    for (const se of skyEvents) {
      activeIds.add(se.id);
      let g = this.skyEventMeshes.get(se.id);
      if (!g) {
        g = new THREE.Group();
        const wp = this.terrain.toDeckWorld(se.s, se.u, se.h);

        if (se.kind === 'thermal') {
          // Tall swirling emerald-gold Thermal Updraft Column with 3 rising animated halo rings!
          const col = new THREE.Mesh(this.geos.thermalCol, this.thermalColMat);
          col.position.set(wp.x, wp.y + 4, wp.z);
          g.add(col);
          const rings = [];
          for (let i = 0; i < 3; i++) {
            const r = new THREE.Mesh(this.geos.thermalRing, this.slalomGlowEmeraldMat);
            r.rotation.x = Math.PI / 2;
            r.position.set(wp.x, wp.y - 6 + i * 7, wp.z);
            g.add(r);
            rings.push(r);
          }
          g.userData = { kind: 'thermal', baseY: wp.y - 6, rings };
        } else if (se.kind === 'needle') {
          // Giant Twin-Spire Glacier Sky Needle with glowing cyan overhead bridge arch!
          const halfGap = (se.gapWidth || 10.0) * 0.5 + 1.3;
          for (const side of [-1, 1]) {
            const spire = new THREE.Mesh(this.geos.needlePillar, this.needleSpireMat);
            spire.position.set(wp.x + side * halfGap, wp.y - 2, wp.z);
            spire.rotation.z = side * -0.06;
            g.add(spire);
            const beacon = new THREE.Mesh(this.geos.slalomRing, this.butterRailMat);
            beacon.rotation.x = Math.PI / 2;
            beacon.scale.setScalar(2.4);
            beacon.position.set(wp.x + side * halfGap, wp.y + 1.5, wp.z);
            g.add(beacon);
          }
          const bridge = new THREE.Mesh(this.geos.needleBridge, this.butterRailMat);
          bridge.scale.set(halfGap * 2, 1, 1);
          bridge.position.set(wp.x, wp.y + 6.8, wp.z);
          g.add(bridge);
          g.userData = { kind: 'needle', bridge, flashed: false };
        } else {
          // Hovering Neon Sky-Target Orb with spinning golden gyro ring!
          const core = new THREE.Mesh(this.geos.skyTargetCore, this.skyTargetCoreMat);
          core.position.set(wp.x, wp.y, wp.z);
          const gyro = new THREE.Mesh(this.geos.skyTargetGyro, this.skyTargetGyroMat);
          gyro.position.set(wp.x, wp.y, wp.z);
          g.add(core, gyro);
          g.userData = { kind: 'target', core, gyro, baseY: wp.y };
        }

        this.skyEventMeshes.set(se.id, g);
        this.root.add(g);
      }

      if (g.userData.kind === 'thermal' && g.userData.rings) {
        for (let i = 0; i < g.userData.rings.length; i++) {
          const r = g.userData.rings[i];
          const phase = ((time * 1.15 + i / 3) % 1);
          r.position.y = g.userData.baseY + phase * 22;
          const sc = 0.8 + phase * 0.45;
          r.scale.setScalar(sc);
        }
      } else if (g.userData.kind === 'needle' && se.triggered && !g.userData.flashed) {
        g.userData.flashed = true;
        g.userData.bridge.material = this.slalomGlowEmeraldMat;
      } else if (g.userData.kind === 'target') {
        if (se.triggered) {
          g.visible = false;
        } else {
          const bob = Math.sin(time * 3.6 + se.id) * 0.55;
          g.userData.core.position.y = g.userData.baseY + bob;
          g.userData.gyro.position.y = g.userData.baseY + bob;
          g.userData.core.rotation.y = time * 2.2;
          g.userData.gyro.rotation.x = time * 2.6;
          g.userData.gyro.rotation.y = time * 1.8;
        }
      }
    }

    for (const [id, g] of this.skyEventMeshes) {
      if (!activeIds.has(id)) {
        this.root.remove(g);
        this._disposeObject(g);
        this.skyEventMeshes.delete(id);
      }
    }
  }

  /** Lush 5-tiered organic snow-laden alpine evergreen (Steep & Shredders quality, castShadow = true) */
  _buildPine(scale = 1) {
    const g = new THREE.Group();

    const trunk = new THREE.Mesh(this.geos.pineTrunk, this.pineTrunkMat);
    trunk.scale.set(scale, scale, scale);
    trunk.position.y = 1.15 * scale;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    g.add(trunk);

    // 5 irregular angled foliage tiers with varied snow caps draped organically over each whorl
    const tiers = [
      { r: 2.35, h: 2.3, y: 2.35, tiltX: 0.04, tiltZ: -0.03, rotY: 0.2, snowScale: 0.68 },
      { r: 1.95, h: 2.15, y: 3.55, tiltX: -0.03, tiltZ: 0.05, rotY: 1.1, snowScale: 0.72 },
      { r: 1.55, h: 2.0, y: 4.7, tiltX: 0.05, tiltZ: 0.02, rotY: 2.2, snowScale: 0.76 },
      { r: 1.15, h: 1.85, y: 5.75, tiltX: -0.04, tiltZ: -0.04, rotY: 3.3, snowScale: 0.8 },
      { r: 0.72, h: 1.65, y: 6.72, tiltX: 0.02, tiltZ: 0.03, rotY: 4.4, snowScale: 0.84 },
    ];

    for (let i = 0; i < tiers.length; i++) {
      const t = tiers[i];
      const mat = i % 2 === 0 ? this.pineLeafMat : this.pineLeafDarkMat;

      const cone = new THREE.Mesh(this.geos.pineTier, mat);
      cone.scale.set(t.r * scale, t.h * scale, t.r * scale);
      cone.position.y = t.y * scale;
      cone.rotation.set(t.tiltX, t.rotY, t.tiltZ);
      cone.castShadow = true;
      cone.receiveShadow = true;
      g.add(cone);

      // Draped snow cap perched on upper slope of each evergreen tier
      const cap = new THREE.Mesh(this.geos.pineSnow, this.pineSnowMat);
      cap.scale.set(t.r * t.snowScale * scale, t.h * 0.44 * scale, t.r * t.snowScale * scale);
      cap.position.set(t.tiltZ * 0.25 * scale, (t.y + t.h * 0.31) * scale, -t.tiltX * 0.25 * scale);
      cap.rotation.set(t.tiltX * 0.8, t.rotY + 0.35, t.tiltZ * 0.8);
      cap.castShadow = true;
      cap.receiveShadow = true;
      g.add(cap);
    }
    return g;
  }

  /** Layered terraced Bryce Canyon sandstone hoodoo / mesa with stepped sedimentary caprocks */
  _buildHoodoo(height = 12, baseRadius = 3.2, seed = 0) {
    const g = new THREE.Group();
    const layers = [
      { yFrac: 0.0, hFrac: 0.24, rScale: 1.08, mat: this.hoodooAccentMat, offX: 0, offZ: 0 },
      { yFrac: 0.22, hFrac: 0.24, rScale: 0.84, mat: this.hoodooMat, offX: 0.06, offZ: -0.05 },
      { yFrac: 0.44, hFrac: 0.22, rScale: 0.62, mat: this.hoodooAccentMat, offX: -0.05, offZ: 0.04 },
      { yFrac: 0.64, hFrac: 0.2, rScale: 0.88, mat: this.hoodooMat, offX: 0.04, offZ: 0.03 },
      { yFrac: 0.82, hFrac: 0.18, rScale: 0.96, mat: this.hoodooCapMat, offX: -0.02, offZ: -0.02 },
    ];

    for (let i = 0; i < layers.length; i++) {
      const L = layers[i];
      const lh = height * L.hFrac;
      const lr = baseRadius * L.rScale;
      const slab = new THREE.Mesh(this.geos.hoodooCyl, L.mat);
      slab.scale.set(lr, lh, lr * (0.92 + ((seed + i) % 3) * 0.08));
      slab.position.set(
        L.offX * baseRadius,
        height * L.yFrac + lh * 0.5,
        L.offZ * baseRadius
      );
      slab.rotation.y = seed * 0.7 + i * 0.55;
      slab.castShadow = true;
      slab.receiveShadow = true;
      g.add(slab);
    }
    return g;
  }

  _syncObstacles(obstacles) {
    const activeIds = new Set();
    for (const o of obstacles) {
      if (o.smashed) continue;
      activeIds.add(o.id);
      if (!this.obstacleMeshes.has(o.id)) {
        const wp = this.terrain.toWorld(o.s, o.u, 0);
        let mesh;
        if (o.kind === 'pine') {
          mesh = this._buildPine(0.95);
        } else if (o.kind === 'hoodoo') {
          mesh = this._buildHoodoo(3.8, 1.5, Math.round(o.s));
        } else if (o.kind === 'icePillar') {
          mesh = new THREE.Mesh(this.geos.icePillarCone, this.iceMat);
          mesh.position.y = 1.8;
          mesh.castShadow = true;
        } else if (o.kind === 'crate') {
          mesh = new THREE.Mesh(this.geos.obsCrateBox, this.crateMat);
          mesh.position.y = 1.05;
          mesh.castShadow = true;
        } else {
          mesh = new THREE.Mesh(this.geos.rockDodec, this.rockMat);
          mesh.scale.set(1.2, 0.85, 1.1);
          mesh.position.y = 1.0;
          mesh.castShadow = true;
        }
        const wrapper = new THREE.Group();
        wrapper.position.set(wp.x, wp.y, wp.z);
        wrapper.add(mesh);
        this.obstacleMeshes.set(o.id, wrapper);
        this.root.add(wrapper);
      }
    }

    for (const [id, mesh] of this.obstacleMeshes) {
      if (!activeIds.has(id)) {
        this.root.remove(mesh);
        this._disposeObject(mesh);
        this.obstacleMeshes.delete(id);
      }
    }
  }

  _syncPickups(pickups, time) {
    const activeIds = new Set();
    for (const p of pickups) {
      if (p.collected) continue;
      activeIds.add(p.id);
      let m = this.pickupMeshes.get(p.id);
      if (!m) {
        const wp = this.terrain.toWorld(p.s, p.u, p.h);
        m = new THREE.Mesh(this.geos.shardOct, this.shardMat);
        m.position.set(wp.x, wp.y, wp.z);
        this.pickupMeshes.set(p.id, m);
        this.root.add(m);
      }
      m.rotation.y = time * 3.0 + p.s * 0.2;
      m.rotation.x = Math.sin(time * 2.5 + p.s) * 0.25;
    }

    for (const [id, m] of this.pickupMeshes) {
      if (!activeIds.has(id)) {
        this.root.remove(m);
        this.pickupMeshes.delete(id);
      }
    }
  }

  _buildSlalomGate(gate) {
    const g = new THREE.Group();
    const width = gate.width || 7.0;
    const hw = width * 0.5;

    const glowParts = [];
    const beams = [];
    const rings = [];

    for (const side of [-1, 1]) {
      const wp = this.terrain.toWorld(gate.s, gate.u + side * hw, 0);

      // Low-profile dark-carbon ground emitter pad
      const pad = new THREE.Mesh(this.geos.slalomPad, this.postMat);
      pad.position.set(wp.x, wp.y + 0.08, wp.z);
      g.add(pad);

      // Glowing golden-yellow emitter ring on the snow
      const ring = new THREE.Mesh(this.geos.slalomRing, this.slalomGlowGoldMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(wp.x, wp.y + 0.19, wp.z);
      g.add(ring);
      glowParts.push(ring);
      rings.push(ring);

      // Tall Riders Republic-style translucent golden-yellow vertical light beam (fades cleanly into sky)
      const beam = new THREE.Mesh(this.geos.slalomBeam, this.slalomBeamGoldMat);
      beam.position.set(wp.x, wp.y + 5.75, wp.z);
      g.add(beam);
      beams.push(beam);

      // Bright inner laser core for crisp distance readability
      const core = new THREE.Mesh(this.geos.slalomBeamCore, this.slalomBeamGoldMat);
      core.position.set(wp.x, wp.y + 5.0, wp.z);
      g.add(core);
      beams.push(core);
    }

    // Glowing golden-yellow chevron threshold across the snow between the two light beams
    const midWp = this.terrain.toWorld(gate.s, gate.u, 0.12);
    const slopePitch = Math.atan2(this.terrain.baseYSlope(gate.s), 1);
    const strip = new THREE.Mesh(this.geos.slalomStrip, this.slalomStripGoldMat);
    strip.scale.set(width, 1, 1);
    strip.rotation.x = -Math.PI / 2 + slopePitch;
    strip.position.set(midWp.x, midWp.y, midWp.z);
    g.add(strip);

    g.userData.glowParts = glowParts;
    g.userData.beams = beams;
    g.userData.rings = rings;
    g.userData.strip = strip;
    g.userData.wasPassed = false;
    g.userData.passTime = 0;
    return g;
  }

  _syncSlalomGates(gates, time) {
    const activeIds = new Set();
    for (const gate of gates) {
      activeIds.add(gate.id);
      let g = this.slalomMeshes.get(gate.id);
      if (!g) {
        g = this._buildSlalomGate(gate);
        this.slalomMeshes.set(gate.id, g);
        this.root.add(g);
      }

      // Subtle living energy pulse on the vertical light beams
      const beams = g.userData.beams;
      if (beams && !g.userData.wasPassed) {
        const pulse = 0.96 + Math.sin(time * 5.2 + gate.s * 0.15) * 0.06;
        for (let i = 0; i < beams.length; i++) {
          beams[i].scale.set(pulse, 1, pulse);
        }
      }

      // Flash crisp emerald-green and surge upward when the rider carves through the gate!
      if (gate.passed && !g.userData.wasPassed) {
        g.userData.wasPassed = true;
        g.userData.passTime = time;
        for (const p of g.userData.glowParts) p.material = this.slalomGlowEmeraldMat;
        for (const b of g.userData.beams) b.material = this.slalomBeamEmeraldMat;
        if (g.userData.strip) g.userData.strip.material = this.slalomStripEmeraldMat;
      }

      if (g.userData.wasPassed && g.userData.rings) {
        const dtPass = time - g.userData.passTime;
        const ringPulse = dtPass < 0.45 ? 1 + Math.sin((dtPass / 0.45) * Math.PI) * 0.65 : 1.0;
        for (const r of g.userData.rings) {
          r.scale.setScalar(ringPulse);
        }
        if (beams) {
          const beamFade = Math.max(0.25, 1 - dtPass * 1.4);
          for (const b of beams) {
            b.scale.set(beamFade, 1 + Math.min(0.4, dtPass * 0.9), beamFade);
          }
        }
      }
    }

    for (const [id, g] of this.slalomMeshes) {
      if (!activeIds.has(id)) {
        this.root.remove(g);
        this._disposeObject(g);
        this.slalomMeshes.delete(id);
      }
    }
  }

  _buildMiniKicker(kicker) {
    const g = new THREE.Group();
    const steps = kicker.roller ? 10 : 6;
    const hw = kicker.width * 0.5;
    const biomeId = this.terrain.getBiomeInfo(kicker.s).biome.id;
    const bodyMat =
      biomeId === 'canyon'
        ? this.miniKickerDirtMat
        : biomeId === 'chasm'
          ? this.miniKickerIceMat
          : this.miniKickerSnowMat;

    // Build terrain-conforming sculpted natural snow/dirt wedge ramp (top deck + side skirts + back face)
    const positions = [];
    const indices = [];
    const topL = [];
    const topR = [];
    const botL = [];
    const botR = [];

    // Rollers are rounded pump humps with a back side (no lip edge); kickers are wedges
    const roller = !!kicker.roller;
    const span = roller ? 1.6 : 1;
    const profile = (t) =>
      !roller
        ? t * t * kicker.lipHeight
        : t <= 1
          ? kicker.lipHeight * 0.5 * (1 - Math.cos(Math.PI * t))
          : kicker.lipHeight * 0.5 * (1 + Math.cos((Math.PI * (t - 1)) / (span - 1)));
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * span;
      const ks = kicker.s + t * kicker.length;
      const lift = profile(t);
      topL.push(this.terrain.toWorld(ks, kicker.u - hw, lift));
      topR.push(this.terrain.toWorld(ks, kicker.u + hw, lift));
      botL.push(this.terrain.toWorld(ks, kicker.u - hw * 1.12, -0.06));
      botR.push(this.terrain.toWorld(ks, kicker.u + hw * 1.12, -0.06));
    }

    const pushVert = (v) => {
      positions.push(v.x, v.y, v.z);
      return positions.length / 3 - 1;
    };

    // Top ramp surface
    for (let i = 0; i < steps; i++) {
      const a = pushVert(topL[i]);
      const b = pushVert(topR[i]);
      const c = pushVert(topL[i + 1]);
      const d = pushVert(topR[i + 1]);
      indices.push(a, b, d, a, d, c);
    }
    // Left & right sculpted snow/dirt side skirts
    for (let i = 0; i < steps; i++) {
      const a = pushVert(botL[i]);
      const b = pushVert(topL[i]);
      const c = pushVert(botL[i + 1]);
      const d = pushVert(topL[i + 1]);
      indices.push(a, b, d, a, d, c);

      const e = pushVert(topR[i]);
      const f = pushVert(botR[i]);
      const h = pushVert(topR[i + 1]);
      const k = pushVert(botR[i + 1]);
      indices.push(e, f, k, e, k, h);
    }
    // Back lip drop face
    {
      const a = pushVert(topL[steps]);
      const b = pushVert(topR[steps]);
      const c = pushVert(botL[steps]);
      const d = pushVert(botR[steps]);
      indices.push(a, d, b, a, c, d);
    }

    const moundGeo = new THREE.BufferGeometry();
    moundGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    moundGeo.setIndex(indices);
    moundGeo.computeVertexNormals();

    const mound = new THREE.Mesh(moundGeo, bodyMat);
    mound.castShadow = true;
    mound.receiveShadow = true;
    g.add(mound);
    if (roller) return g;

    // Subtle chevron guide strip hugging the ramp surface
    const cPos = [];
    const cUv = [];
    const cIdx = [];
    const chw = hw * 0.82;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const ks = kicker.s + t * kicker.length;
      const lift = t * t * kicker.lipHeight + 0.05;
      const lw = this.terrain.toWorld(ks, kicker.u - chw, lift);
      const rw = this.terrain.toWorld(ks, kicker.u + chw, lift);
      cPos.push(lw.x, lw.y, lw.z, rw.x, rw.y, rw.z);
      cUv.push(0, t * 1.6, 1, t * 1.6);
      if (i < steps) {
        const a = i * 2;
        cIdx.push(a, a + 1, a + 3, a, a + 3, a + 2);
      }
    }
    const chevGeo = new THREE.BufferGeometry();
    chevGeo.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
    chevGeo.setAttribute('uv', new THREE.Float32BufferAttribute(cUv, 2));
    chevGeo.setIndex(cIdx);
    chevGeo.computeVertexNormals();
    const chevMesh = new THREE.Mesh(chevGeo, this.miniKickerChevronMat);
    g.add(chevMesh);

    // Crisp subtle gold lip edge marker right across the takeoff edge
    const lipMid = this.terrain.toWorld(kicker.s + kicker.length, kicker.u, kicker.lipHeight + 0.02);
    const lipBar = new THREE.Mesh(this.geos.unitBox, this.miniKickerLipMat);
    lipBar.scale.set(kicker.width, 0.14, 0.24);
    lipBar.position.set(lipMid.x, lipMid.y, lipMid.z);
    g.add(lipBar);

    return g;
  }

  /** Bowl: a gold lip line across the run where the ground falls away, and a flag each side */
  _buildBowl(bowl) {
    const g = new THREE.Group();
    const hw = this.terrain.halfWidthAt ? this.terrain.halfWidthAt(bowl.lipS) : 16.5;
    const n = 12;
    for (let i = 0; i < n; i++) {
      const u0 = -hw + ((i + 0.5) / n) * hw * 2;
      const p = this.terrain.toWorld(bowl.lipS + 1.5, u0, 0.08);
      const bar = new THREE.Mesh(this.geos.unitBox, this.miniKickerLipMat);
      bar.scale.set((hw * 2) / n - 0.5, 0.12, 0.5);
      bar.position.set(p.x, p.y, p.z);
      g.add(bar);
    }
    for (const side of [-1, 1]) {
      const base = this.terrain.toWorld(bowl.lipS, side * (hw + 0.8), 0);
      const pole = new THREE.Mesh(this.geos.unitBox, this.miniKickerLipMat);
      pole.scale.set(0.25, 5, 0.25);
      pole.position.set(base.x, base.y + 2.5, base.z);
      g.add(pole);
      const flag = new THREE.Mesh(this.geos.unitBox, this.miniKickerChevronMat);
      flag.scale.set(0.08, 1.4, 2.2);
      flag.position.set(base.x, base.y + 4.2, base.z - 1.1);
      g.add(flag);
    }
    return g;
  }

  _syncBowls(bowls) {
    const ids = new Set();
    for (const b of bowls) {
      ids.add(b.id);
      if (!this.bowlMeshes.has(b.id)) {
        const m = this._buildBowl(b);
        this.bowlMeshes.set(b.id, m);
        this.root.add(m);
      }
    }
    for (const [id, m] of this.bowlMeshes) {
      if (!ids.has(id)) {
        this.root.remove(m);
        this._disposeObject(m);
        this.bowlMeshes.delete(id);
      }
    }
  }

  _syncMiniKickers(kickers) {
    const activeIds = new Set();
    for (const kicker of kickers) {
      activeIds.add(kicker.id);
      if (!this.miniKickerMeshes.has(kicker.id)) {
        const mesh = this._buildMiniKicker(kicker);
        this.miniKickerMeshes.set(kicker.id, mesh);
        this.root.add(mesh);
      }
    }

    for (const [id, mesh] of this.miniKickerMeshes) {
      if (!activeIds.has(id)) {
        this.root.remove(mesh);
        this._disposeObject(mesh);
        this.miniKickerMeshes.delete(id);
      }
    }
  }

  /** Plant a towering golden PERSONAL BEST finish-line arch right on the mountain at s = bestDist */
  syncRecordArch(bestDist) {
    if (!bestDist || bestDist < 100) {
      if (this.recordArch) {
        this.root.remove(this.recordArch);
        this._disposeObject(this.recordArch);
        if (this.recordArchTex) {
          this.recordArchTex.dispose();
          this.recordArchTex = null;
        }
        this.recordArch = null;
        this.recordArchDist = 0;
      }
      return;
    }

    const rounded = Math.round(bestDist);
    if (this.recordArch && this.recordArchDist === rounded) {
      return;
    }

    if (this.recordArch) {
      this.root.remove(this.recordArch);
      this._disposeObject(this.recordArch);
      if (this.recordArchTex) {
        this.recordArchTex.dispose();
        this.recordArchTex = null;
      }
    }

    const bannerTex = createBannerTexture(
      `PERSONAL BEST · ${rounded}M`,
      'RECORD FINISH LINE',
      '#ffd000'
    );
    const arch = this._buildArch(bannerTex, '#ffd000', 20, 9.6);

    // Gleaming golden trophy diamond finials atop both pylons
    for (const side of [-1, 1]) {
      const finial = new THREE.Mesh(this.geos.recordFinial, this.ringGoldMat);
      finial.position.set(side * 10.08, 10.35, 0);
      arch.add(finial);
    }

    // Golden ground finish-line threshold strip spanning the track
    const slopePitch = Math.atan2(this.terrain.baseYSlope(bestDist), 1);
    const finishLine = new THREE.Mesh(this.geos.slalomStrip, this.recordStripMat);
    finishLine.scale.set(20, 0.7, 1);
    finishLine.rotation.x = -Math.PI / 2 + slopePitch;
    finishLine.position.set(0, 0.14, 0);
    arch.add(finishLine);

    const wp = this.terrain.toDeckWorld(bestDist, 0, 0);
    const headingYaw = -Math.atan2(this.terrain.centerXSlope(bestDist), 1);
    arch.position.set(wp.x, wp.y, wp.z);
    arch.rotation.y = headingYaw;

    this.recordArch = arch;
    this.recordArchTex = bannerTex;
    this.recordArchDist = rounded;
    this.root.add(arch);
  }

  /** Streams lush side-of-run evergreens, Bryce Canyon terraced mesas, SSX grandstands & hot air balloons! */
  _syncScenery(playerS, time) {
    const step = 28;
    const minB = Math.floor((playerS - 45) / step);
    const maxB = Math.floor((playerS + 340) / step);
    const active = new Set();

    for (let b = minB; b <= maxB; b++) {
      if (b < 0) continue;
      active.add(b);
      let g = this.sceneryBuckets.get(b);
      if (!g) {
        g = this._buildSceneryBucket(b, b * step);
        this.sceneryBuckets.set(b, g);
        this.root.add(g);
      }
      if (g.userData.balloon) {
        g.userData.balloon.position.y = g.userData.balloonBaseY + Math.sin(time * 0.9 + b) * 2.4;
      }
    }

    for (const [b, g] of this.sceneryBuckets) {
      if (!active.has(b)) {
        this.root.remove(g);
        this._disposeObject(g);
        this.sceneryBuckets.delete(b);
      }
    }
  }

  /** Computes exact world position resting cleanly on the outer panoramic terrain flank */
  _flankWorldPos(s, u) {
    const wp = this.terrain.toWorld(s, u, 0);
    const out = Math.max(0, Math.abs(u) - TRACK.halfWidth);
    if (out > 0) {
      const hillWave = Math.sin(s * 0.02 + u * 0.09) * 3.8 + Math.cos(s * 0.011 - u * 0.06) * 2.8;
      wp.y += Math.min(5.5, out * 0.22) + hillWave * Math.min(1, out / 14) - Math.max(0, out - 24) * 0.16;
    }
    return wp;
  }

  /** Towering 18–32m Bryce Canyon striated red-rock cliff wall segment with stepped ledges & caprocks */
  _buildCanyonCliffWall(height, lengthZ, depthX, side, seed) {
    const g = new THREE.Group();
    // 4 stepped sedimentary strata slabs jutting slightly toward the canyon floor
    const tiers = [
      { yFrac: 0.0, hFrac: 0.32, xScale: 1.15, zScale: 1.04, inward: 0.0, mat: this.hoodooAccentMat },
      { yFrac: 0.28, hFrac: 0.28, xScale: 0.96, zScale: 0.96, inward: 0.55, mat: this.hoodooMat },
      { yFrac: 0.54, hFrac: 0.26, xScale: 0.84, zScale: 0.9, inward: 0.25, mat: this.hoodooAccentMat },
      { yFrac: 0.78, hFrac: 0.22, xScale: 0.94, zScale: 0.94, inward: 0.85, mat: this.hoodooCapMat },
    ];

    for (let i = 0; i < tiers.length; i++) {
      const t = tiers[i];
      const sh = height * t.hFrac;
      const sx = depthX * t.xScale;
      const sz = lengthZ * t.zScale;
      const block = new THREE.Mesh(this.geos.unitBox, t.mat);
      block.scale.set(sx, sh, sz);
      block.position.set(
        side * (sx * 0.35 - t.inward),
        height * t.yFrac + sh * 0.5,
        ((seed + i) % 3 - 1) * 1.1
      );
      block.rotation.y = ((seed * 13 + i * 7) % 11 - 5) * 0.025;
      block.castShadow = true;
      block.receiveShadow = true;
      g.add(block);
    }

    // Protruding faceted canyon rock buttress spire hugging the inner cliff face
    const spire = this._buildHoodoo(height * 0.78, 3.2 + (seed % 3) * 0.55, seed + 5);
    spire.position.set(-side * (depthX * 0.22), 0, ((seed % 2) * 2 - 1) * 4.5);
    g.add(spire);
    return g;
  }

  /** Tall X-Games / SSX Tricky Summit Stadium Floodlight Tower + Glowing Festival Banner */
  _buildFloodlightTower(side, accentMat) {
    const g = new THREE.Group();
    const h = 15.5;

    // Grounded concrete/steel base
    const base = new THREE.Mesh(this.geos.unitBox, this.postMat);
    base.scale.set(1.2, 1.0, 1.2);
    base.position.y = 0.5;
    g.add(base);

    // Tall sleek steel mast
    const mast = new THREE.Mesh(this.geos.unitBox, this.postMat);
    mast.scale.set(0.42, h, 0.42);
    mast.position.y = h * 0.5;
    mast.castShadow = true;
    g.add(mast);

    // Vertical festival accent neon strip along mast
    const strip = new THREE.Mesh(this.geos.unitBox, accentMat);
    strip.scale.set(0.14, h * 0.65, 0.14);
    strip.position.set(-side * 0.24, h * 0.48, 0.18);
    g.add(strip);

    // Angled overhead floodlight head housing & brilliant warm-white LED bank facing track
    const head = new THREE.Mesh(this.geos.unitBox, this.steelBraceMat);
    head.scale.set(1.2, 2.2, 3.4);
    head.position.set(-side * 0.65, h - 0.5, 0);
    head.rotation.z = side * 0.35;
    g.add(head);

    const lamp = new THREE.Mesh(this.geos.unitBox, this.floodLightMat);
    lamp.scale.set(0.28, 1.9, 3.1);
    lamp.position.set(-side * 1.18, h - 0.72, 0);
    lamp.rotation.z = side * 0.35;
    g.add(lamp);

    // Tall fluttering vertical festival stadium banner hung midway up the tower
    const banner = new THREE.Mesh(this.geos.unitBox, accentMat);
    banner.scale.set(0.08, 4.4, 1.45);
    banner.position.set(-side * 0.95, 7.6, 0);
    g.add(banner);

    return g;
  }

  _buildSceneryBucket(idx, s) {
    const g = new THREE.Group();
    // flight: the flight scenery owns the span from the run-in to past touchdown (nothing in the lane)
    if (this.terrain.flight) {
      const fr = this.terrain.flightAt(s);
      if (fr && s >= fr.s0 - 60 && s <= fr.s1 + 60) return g;
    }
    const biomeId = this.terrain.getBiomeInfo(s).biome.id;
    const chasm = this.terrain.getChasmInfo(s);

    if (!chasm.inChasm) {
      for (const side of [-1, 1]) {
        if (biomeId === 'canyon') {
          // Towering 18–32m Bryce Canyon striated sandstone cliff walls flanking BOTH sides of the corridor!
          const wallH = 19 + ((idx * 17 + (side > 0 ? 7 : 0)) % 14);
          const wallU = side * (TRACK.halfWidth + 4.8 + ((idx * 5 + (side > 0 ? 3 : 0)) % 4));
          const wp = this._flankWorldPos(s, wallU);
          const cliff = this._buildCanyonCliffWall(wallH, 27.5, 11.5, side, idx * 7 + (side > 0 ? 11 : 3));
          cliff.position.set(wp.x, wp.y - 2.5, wp.z);
          g.add(cliff);

          // Additional stepped sandstone pinnacle slightly further back for deep canyon parallax!
          const backU = side * (TRACK.halfWidth + 16 + ((idx * 9) % 7));
          const bwp = this._flankWorldPos(s + 9, backU);
          const mesa = this._buildHoodoo(22 + ((idx * 11) % 12), 4.6, idx * 5 + side);
          mesa.position.set(bwp.x, bwp.y - 3.0, bwp.z);
          g.add(mesa);
        } else {
          // Clustered groves of 3–4 varied-height snow-laden pines along BOTH flanks (Mammoth / Steep forest density!)
          const treeCount = biomeId === 'sunset' ? 3 : 4;
          for (let t = 0; t < treeCount; t++) {
            const seed = idx * 31 + t * 13 + (side > 0 ? 17 : 5);
            const tS = s - 11 + t * 7.5 + ((seed % 5) - 2) * 1.4;
            const tU = side * (TRACK.halfWidth + 2.4 + (t % 2) * 5.2 + (seed % 9) * 1.35);
            const twp = this._flankWorldPos(tS, tU);
            const scale = 0.88 + ((seed * 7) % 11) * 0.095;
            const tree = this._buildPine(scale);
            tree.position.set(twp.x, twp.y - 0.25, twp.z);
            tree.rotation.y = (seed * 1.37) % (Math.PI * 2);
            g.add(tree);
          }

          // Alpine boulder cluster nestled along the tree-line edge
          const bU = side * (TRACK.halfWidth + 2.2 + ((idx * 7 + (side > 0 ? 3 : 0)) % 5));
          const bwp = this._flankWorldPos(s + 4, bU);
          for (let b = 0; b < 2; b++) {
            const rock = new THREE.Mesh(this.geos.rockDodec, this.rockMat);
            const rs = 0.9 + ((idx + b * 3) % 4) * 0.35;
            rock.scale.set(rs * 1.3, rs * 0.78, rs * 1.1);
            rock.position.set(bwp.x + b * side * 1.6, bwp.y + rs * 0.35, bwp.z - b * 1.8);
            rock.rotation.set(b * 0.4, idx + b, 0);
            rock.castShadow = true;
            rock.receiveShadow = true;
            g.add(rock);
          }

          // Bright red/blue piste safety fencing (poles + safety netting ribbon along both track flanks!)
          const fenceMat = side < 0 ? this.flagRedMat : this.flagCyanMat;
          const fenceU = side * (TRACK.halfWidth - 0.35);
          const p0 = this.terrain.toWorld(s - 10, fenceU, 0);
          const p1 = this.terrain.toWorld(s + 4, fenceU, 0);
          for (const fp of [p0, p1]) {
            const pole = new THREE.Mesh(this.geos.unitBox, this.postMat);
            pole.scale.set(0.11, 1.55, 0.11);
            pole.position.set(fp.x, fp.y + 0.75, fp.z);
            g.add(pole);
          }
          // Bright safety netting ribbon connecting the two piste poles
          const midX = (p0.x + p1.x) * 0.5;
          const midY = (p0.y + p1.y) * 0.5 + 0.85;
          const midZ = (p0.z + p1.z) * 0.5;
          const segLen = Math.hypot(p1.x - p0.x, p1.y - p0.y, p1.z - p0.z);
          const net = new THREE.Mesh(this.geos.unitBox, fenceMat);
          net.scale.set(0.08, 0.78, segLen);
          net.position.set(midX, midY, midZ);
          net.rotation.x = Math.atan2(p1.y - p0.y, Math.abs(p1.z - p0.z) || 1);
          g.add(net);

          // Sunset Summit Stadium: Tall glowing floodlight towers + X-Games tiered grandstands!
          if (biomeId === 'sunset') {
            const towerU = side * (TRACK.halfWidth + 2.8);
            const twp = this._flankWorldPos(s - 4, towerU);
            const accentMat = this._getArchAccentMat(side < 0 ? '#ff6d24' : '#ffb800');
            const tower = this._buildFloodlightTower(side, accentMat);
            tower.position.set(twp.x, twp.y - 0.2, twp.z);
            g.add(tower);

            if (idx % 2 === 0 && side === 1) {
              const standU = side * (TRACK.halfWidth + 6.5);
              const swp = this._flankWorldPos(s + 6, standU);
              const stand = new THREE.Group();
              for (let tier = 0; tier < 3; tier++) {
                const stepMesh = new THREE.Mesh(this.geos.unitBox, this.postMat);
                stepMesh.scale.set(2.2, 1.35 + tier * 1.15, 16.5);
                stepMesh.position.set(tier * 1.75 - 1.5, (1.35 + tier * 1.15) * 0.5, 0);
                stepMesh.castShadow = true;
                stand.add(stepMesh);
              }
              for (const rz of [-7.5, 0, 7.5]) {
                const col = new THREE.Mesh(this.geos.unitBox, this.steelBraceMat);
                col.scale.set(0.32, 7.4, 0.32);
                col.position.set(2.4, 3.7, rz);
                stand.add(col);
              }
              const roof = new THREE.Mesh(this.geos.unitBox, this.standRoofMat);
              roof.scale.set(7.4, 0.55, 17.6);
              roof.position.set(0.2, 7.5, 0);
              roof.rotation.z = 0.08;
              roof.castShadow = true;
              const lightBar = new THREE.Mesh(this.geos.unitBox, this.floodLightMat);
              lightBar.scale.set(0.55, 0.75, 15.5);
              lightBar.position.set(-2.9, 6.95, 0);
              stand.add(roof, lightBar);
              stand.position.set(swp.x, swp.y, swp.z);
              g.add(stand);
            }
          }
        }

        // Bright festival slalom flags marking the outer track edge every 2 buckets!
        if (idx % 2 === 0) {
          const edgeU = side * (TRACK.halfWidth - 0.5);
          const ew = this.terrain.toWorld(s, edgeU, 0);
          const pole = new THREE.Mesh(this.geos.flagPole, this.postMat);
          pole.position.set(ew.x, ew.y + 1.8, ew.z);
          const flag = new THREE.Mesh(
            this.geos.flagBanner,
            side < 0 ? this.flagRedMat : this.flagCyanMat
          );
          flag.position.set(ew.x + side * 0.58, ew.y + 3.0, ew.z);
          flag.rotation.y = side * 0.14;
          g.add(pole, flag);
        }
      }
    }

    // Riders Republic floating colorful hot-air balloon in the mountain sky every 7 buckets!
    if (idx % 7 === 2) {
      const bSide = idx % 2 === 0 ? -1 : 1;
      const bw = this.terrain.toDeckWorld(s, bSide * 38, 32 + (idx % 3) * 8);
      const balloon = new THREE.Group();
      const envelope = new THREE.Mesh(
        this.geos.balloonSphere,
        this.balloonMats[idx % this.balloonMats.length]
      );
      envelope.scale.set(1, 1.22, 1);
      const stripe = new THREE.Mesh(this.geos.balloonStripe, this.whiteBasicMat);
      stripe.rotation.x = Math.PI / 2;
      const basket = new THREE.Mesh(this.geos.balloonBasket, this.woodMat);
      basket.position.y = -9.5;
      balloon.add(envelope, stripe, basket);
      balloon.position.set(bw.x, bw.y, bw.z);
      g.add(balloon);
      g.userData.balloon = balloon;
      g.userData.balloonBaseY = bw.y;
    }

    return g;
  }
}
