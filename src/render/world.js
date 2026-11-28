// APEX DROP — Streaming 3D Alpine/Canyon World, 3-Feature Setpieces & Festival Scenery

import * as THREE from 'three';
import { TRACK } from '../sim/constants.js';
import {
  createBannerTexture,
  createChevronTexture,
  createCrateTexture,
  createTerrainTexture,
} from './textures.js';

const SLICE_COUNT = 96;
const SLICE_STEP = 4.5; // covers ~432m lengthwise smoothly!
const CROSS_U = [
  -44, -34, -26, -20, -16.5, -14, -11.5, -9, -6.5, -4, -1.8, 0,
  1.8, 4, 6.5, 9, 11.5, 14, 16.5, 20, 26, 34, 44,
];
const CROSS_COUNT = CROSS_U.length;

function makeStarMesh(mat) {
  const g = new THREE.Group();
  const oct1 = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), mat);
  oct1.scale.set(1, 1, 0.35);
  const oct2 = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), mat);
  oct2.scale.set(1, 1, 0.35);
  oct2.rotation.z = Math.PI / 4;
  g.add(oct1, oct2);
  return g;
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
    this.sceneryBuckets = new Map(); // keyed by bucket index (every 28m)

    this._initSharedMaterials();
    this._initTerrainRibbon();
    this._tmpA = new THREE.Color();
    this._tmpB = new THREE.Color();
    this._tmpC = new THREE.Color();
  }

  _initSharedMaterials() {
    this.terrainTex = createTerrainTexture();
    this.terrainMat = new THREE.MeshLambertMaterial({
      map: this.terrainTex,
      vertexColors: true,
    });

    this.banners = {
      rail: createBannerTexture('FLOW RAIL', 'SAFE LINK · +BOOST', '#00e5ff'),
      kicker: createBannerTexture('BIG AIR', 'MEGA TRICKS · +APEX', '#ffb800'),
      rings: createBannerTexture('SKY RINGS', 'WINGSUIT [4] · +3×', '#10e88a'),
      smash: createBannerTexture('SMASH LANE', 'MTB BIKE [3] · SHIELD', '#ff5533'),
      pipe: createBannerTexture('STAR WALL', 'MULTIPLIER ★ · FLOW', '#ff3b8d'),
      chasm: createBannerTexture('SKY CHASM DROP!', 'FLARE WINGSUIT [Q]', '#10e88a'),
    };

    this.chevrons = {
      rail: createChevronTexture('#00e5ff', '#0b2236'),
      kicker: createChevronTexture('#ffb800', '#2b1908'),
      rings: createChevronTexture('#10e88a', '#0a291f'),
      smash: createChevronTexture('#ff5533', '#2e110c'),
      pipe: createChevronTexture('#ff3b8d', '#2b0d20'),
    };

    this.crateMat = new THREE.MeshLambertMaterial({ map: createCrateTexture(false) });
    this.repairCrateMat = new THREE.MeshLambertMaterial({
      map: createCrateTexture(true),
      emissive: 0x0a4d35,
      emissiveIntensity: 0.4,
    });

    this.postMat = new THREE.MeshLambertMaterial({ color: 0x1a2438 });
    this.railCyanMat = new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x00b8e6,
      emissiveIntensity: 0.65,
      metalness: 0.6,
      roughness: 0.25,
    });
    this.containerMat = new THREE.MeshLambertMaterial({ color: 0xb84624 });
    this.ringEmeraldMat = new THREE.MeshStandardMaterial({
      color: 0x10ff96,
      emissive: 0x00cc70,
      emissiveIntensity: 0.75,
      roughness: 0.2,
    });
    this.ringGoldMat = new THREE.MeshStandardMaterial({
      color: 0xffd23f,
      emissive: 0xff9900,
      emissiveIntensity: 0.75,
      roughness: 0.2,
    });
    this.starMat = new THREE.MeshStandardMaterial({
      color: 0xffe14d,
      emissive: 0xff9900,
      emissiveIntensity: 0.7,
      roughness: 0.2,
    });
    this.shardMat = new THREE.MeshStandardMaterial({
      color: 0xffd447,
      emissive: 0xff8800,
      emissiveIntensity: 0.65,
      roughness: 0.25,
    });
    this.pineTrunkMat = new THREE.MeshLambertMaterial({ color: 0x5c3c24 });
    this.pineLeafMat = new THREE.MeshLambertMaterial({ color: 0x1d5c42 });
    this.pineSnowMat = new THREE.MeshLambertMaterial({ color: 0xedf6ff });
    this.rockMat = new THREE.MeshLambertMaterial({ color: 0x67758a, flatShading: true });
    this.hoodooMat = new THREE.MeshLambertMaterial({ color: 0xc95528, flatShading: true });
    this.iceMat = new THREE.MeshStandardMaterial({
      color: 0x8ae8ff,
      emissive: 0x1b7ca8,
      emissiveIntensity: 0.35,
      roughness: 0.15,
      flatShading: true,
    });
    this.woodMat = new THREE.MeshLambertMaterial({ color: 0x8c562c });
    this.pipeWallMat = new THREE.MeshLambertMaterial({ color: 0xf0f6ff });
    this.pipeCopingMat = new THREE.MeshStandardMaterial({
      color: 0xff3b8d,
      emissive: 0xd91868,
      emissiveIntensity: 0.65,
    });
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
        // Open panoramic sunlit alpine/canyon flanks — gentle rolling hills on outer edges, never blocking the sky!
        if (absU > TRACK.halfWidth) {
          const out = absU - TRACK.halfWidth;
          const hillWave =
            Math.sin(s * 0.02 + u * 0.09) * 3.8 +
            Math.cos(s * 0.011 - u * 0.06) * 2.8;
          // Slight terraced rise near track edge, then sloping gracefully out into wide alpine valleys!
          y += Math.min(5.5, out * 0.22) + hillWave * Math.min(1, out / 14) - Math.max(0, out - 24) * 0.16;
        }

        pos.setXYZ(idx, cx + u, y, -s);
        uv.setXY(idx, (u + 44) / 28, s / 42);

        // Shade flanks, subtle lane center, and chasm walls for unmistakable 3D readability!
        let mixW = 0;
        if (absU > 14.5) mixW = Math.min(1, (absU - 14.5) / 18);
        let shade = 1.0;
        if (chasm.inChasm) shade = 0.68;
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
  }

  /** Sync all streaming 3D course features, chasm rings, obstacles, pickups, and scenery */
  update(game, dt) {
    this._updateTerrainRibbon(game.s);
    this._syncFeatures(game.course.features, game.time);
    this._syncChasms(game.course.chasmLaunchers, game.time);
    this._syncObstacles(game.course.obstacles);
    this._syncPickups(game.course.pickups, game.time);
    this._syncScenery(game.s, game.time);
  }

  _buildArch(bannerTex, accentHex, width = 6.4, height = 6.2) {
    const g = new THREE.Group();
    const pillarGeo = new THREE.BoxGeometry(0.45, height, 0.45);
    const leftP = new THREE.Mesh(pillarGeo, this.postMat);
    leftP.position.set(-width / 2, height / 2, 0);
    const rightP = new THREE.Mesh(pillarGeo, this.postMat);
    rightP.position.set(width / 2, height / 2, 0);

    const accentMat = new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: 0.65,
    });
    const stripGeo = new THREE.BoxGeometry(0.18, height * 0.85, 0.5);
    const ls = new THREE.Mesh(stripGeo, accentMat);
    ls.position.set(-width / 2, height / 2, 0);
    const rs = new THREE.Mesh(stripGeo, accentMat);
    rs.position.set(width / 2, height / 2, 0);

    const board = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.8, 1.85, 0.35),
      new THREE.MeshBasicMaterial({ map: bannerTex })
    );
    board.position.set(0, height - 0.3, 0);

    g.add(leftP, rightP, ls, rs, board);
    return g;
  }

  _buildFeatureGroup(feat) {
    const g = new THREE.Group();
    const startPos = this.terrain.toWorld(feat.s, feat.u, 0);
    const slopePitch = Math.atan2(this.terrain.baseYSlope(feat.s), 1);

    // Overhead high-contrast Festival Arch at entry of EVERY lane so 3 choices read from 130m away!
    const arch = this._buildArch(this.banners[feat.type], feat.color, 6.2, 6.4);
    arch.position.set(startPos.x, startPos.y, startPos.z + 2.5);
    g.add(arch);

    if (feat.type === 'rail') {
      // Glowing cyan chevron lead-in strip
      const strip = new THREE.Mesh(
        new THREE.PlaneGeometry(3.4, 9),
        new THREE.MeshBasicMaterial({ map: this.chevrons.rail, transparent: true, opacity: 0.92 })
      );
      strip.rotation.x = -Math.PI / 2 + slopePitch;
      strip.position.set(startPos.x, startPos.y + 0.14, startPos.z + 4.5);
      g.add(strip);

      // Curved double-kink steel park rail built cleanly along the mountain slope!
      const pts = [];
      const segs = 14;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const rs = feat.s + t * feat.length;
        const ru = feat.u + Math.sin(t * Math.PI) * feat.kinkU;
        const wp = this.terrain.toWorld(rs, ru, feat.height);
        pts.push(new THREE.Vector3(wp.x, wp.y, wp.z));

        // Support stanchions along the rail
        if (i % 3 === 0) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, feat.height + 0.8, 0.28), this.postMat);
          post.position.set(wp.x, wp.y - feat.height * 0.5, wp.z);
          g.add(post);
        }
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.24, 8, false), this.railCyanMat);
      g.add(tube);

      // Shredders-style shipping container bonk base under middle of rail!
      const midS = feat.s + feat.length * 0.45;
      const midWp = this.terrain.toWorld(midS, feat.u + feat.kinkU * 0.9, 0.65);
      const container = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.5, 9.5), this.containerMat);
      container.position.set(midWp.x, midWp.y, midWp.z);
      container.rotation.x = slopePitch;
      g.add(container);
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

      const deck = new THREE.Mesh(
        deckGeo,
        new THREE.MeshBasicMaterial({ map: this.chevrons.kicker, side: THREE.DoubleSide })
      );
      g.add(deck);

      // Sculpted wooden park support tucked cleanly underneath the lip!
      const lipWp = this.terrain.toWorld(feat.s + feat.length, feat.u, 0);
      const support = new THREE.Mesh(
        new THREE.BoxGeometry(feat.width - 0.15, feat.lipHeight - 0.35, 2.2),
        this.woodMat
      );
      support.position.set(lipWp.x, lipWp.y + (feat.lipHeight - 0.35) * 0.5 - 0.1, lipWp.z + 1.15);
      g.add(support);
    } else if (feat.type === 'rings') {
      // Emerald thermal launch ramp
      const endWp = this.terrain.toWorld(feat.s + feat.length, feat.u, feat.lipHeight);
      const rampMesh = new THREE.Mesh(
        new THREE.BoxGeometry(feat.width, 0.5, feat.length),
        new THREE.MeshBasicMaterial({ map: this.chevrons.rings })
      );
      const midWp = this.terrain.toWorld(feat.s + feat.length * 0.5, feat.u, feat.lipHeight * 0.45);
      rampMesh.position.set(midWp.x, midWp.y, midWp.z);
      rampMesh.rotation.x = Math.atan2(endWp.y - startPos.y, feat.length);
      g.add(rampMesh);

      // Rising glowing emerald updraft column at the lip!
      const updraft = new THREE.Mesh(
        new THREE.CylinderGeometry(2.6, 1.5, 7.5, 12, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0x10ff96,
          transparent: true,
          opacity: 0.24,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      updraft.position.set(endWp.x, endWp.y + 3.2, endWp.z);
      g.add(updraft);

      // 3 Colossal Glowing Aerial Sky Rings!
      g.userData.rings = [];
      for (const ring of feat.rings) {
        const rw = this.terrain.toDeckWorld(ring.s, ring.u, ring.h);
        const torus = new THREE.Mesh(new THREE.TorusGeometry(ring.radius, 0.38, 10, 28), this.ringEmeraldMat);
        torus.position.set(rw.x, rw.y, rw.z);
        torus.userData.ringRef = ring;
        g.add(torus);
        g.userData.rings.push(torus);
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
      const strip = new THREE.Mesh(
        stripGeo,
        new THREE.MeshBasicMaterial({ map: this.chevrons.smash, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
      );
      g.add(strip);

      // 4 Destructible Festival Crates (4th crate = glowing Shield Repair crate!)
      g.userData.crates = [];
      for (const crate of feat.crates) {
        const cw = this.terrain.toWorld(crate.s, crate.u, 1.15);
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(2.2, 2.2, 2.2),
          crate.isRepairShard ? this.repairCrateMat : this.crateMat
        );
        box.position.set(cw.x, cw.y, cw.z);
        box.userData.crateRef = crate;
        g.add(box);
        g.userData.crates.push(box);
      }
    } else if (feat.type === 'pipe') {
      // Sweeping banked Star Quarter-Wall with hot-pink neon coping + 3 floating Golden Stars!
      const wallSegs = 8;
      for (let i = 0; i < wallSegs; i++) {
        const t = (i + 0.5) / wallSegs;
        const ws = feat.s + t * feat.length;
        const arc = Math.sin(t * Math.PI);
        const ww = this.terrain.toWorld(ws, feat.u + feat.wallSide * 1.4, 1.2 + arc * 1.0);
        const panel = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.6, feat.length / wallSegs + 0.6), this.pipeWallMat);
        panel.position.set(ww.x, ww.y, ww.z);
        panel.rotation.z = feat.wallSide * 0.42;
        panel.rotation.x = slopePitch;
        g.add(panel);

        const coping = new THREE.Mesh(
          new THREE.BoxGeometry(0.45, 0.45, feat.length / wallSegs + 0.6),
          this.pipeCopingMat
        );
        coping.position.set(ww.x - feat.wallSide * 0.55, ww.y + 1.75, ww.z);
        coping.rotation.x = slopePitch;
        g.add(coping);
      }

      g.userData.stars = [];
      for (const star of feat.stars) {
        const sw = this.terrain.toWorld(star.s, star.u, star.h);
        const sm = makeStarMesh(this.starMat);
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
          r.rotation.z = time * 1.6;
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
        this.featureMeshes.delete(id);
      }
    }
  }

  _syncChasms(launchers, time) {
    const activeIds = new Set();
    for (const cl of launchers) {
      activeIds.add(cl.id);
      let g = this.chasmMeshes.get(cl.id);
      if (!g) {
        g = new THREE.Group();
        // Giant full-width WINGSUIT DROP festival gateway right before the chasm!
        const startWp = this.terrain.toDeckWorld(cl.s, 0, 0);
        const arch = this._buildArch(this.banners.chasm, '#10e88a', 20, 9.5);
        arch.position.set(startWp.x, startWp.y, startWp.z);
        g.add(arch);

        // Wide glowing launch deck into the abyss
        const deckWp = this.terrain.toDeckWorld((cl.s + cl.sLip) * 0.5, 0, 1.5);
        const deck = new THREE.Mesh(
          new THREE.BoxGeometry(19, 0.6, cl.sLip - cl.s),
          new THREE.MeshBasicMaterial({ map: this.chevrons.rings })
        );
        deck.position.set(deckWp.x, deckWp.y, deckWp.z);
        deck.rotation.x = 0.22;
        g.add(deck);

        // 4 Colossal Golden-Emerald Sky Rings spanning the Glacier Chasm!
        g.userData.rings = [];
        for (const ring of cl.rings) {
          const rw = this.terrain.toDeckWorld(ring.s, ring.u, ring.h);
          const torus = new THREE.Mesh(new THREE.TorusGeometry(ring.radius, 0.45, 10, 32), this.ringGoldMat);
          torus.position.set(rw.x, rw.y, rw.z);
          torus.userData.ringRef = ring;
          g.add(torus);
          g.userData.rings.push(torus);
        }

        // Dramatic glacier spires jutting up from chasm abyss below for thrilling sense of height!
        for (let i = 0; i < 6; i++) {
          const spS = cl.gapStart + 14 + i * 16;
          const spU = (i % 2 === 0 ? -1 : 1) * (10 + (i % 3) * 4);
          const spW = this.terrain.toDeckWorld(spS, spU, -16);
          const spire = new THREE.Mesh(new THREE.ConeGeometry(4.2, 28, 5), this.iceMat);
          spire.position.set(spW.x, spW.y, spW.z);
          g.add(spire);
        }

        this.chasmMeshes.set(cl.id, g);
        this.root.add(g);
      }

      if (g.userData.rings) {
        for (const r of g.userData.rings) {
          r.visible = !r.userData.ringRef.collected;
          r.rotation.z = time * 1.4;
        }
      }
    }

    for (const [id, g] of this.chasmMeshes) {
      if (!activeIds.has(id)) {
        this.root.remove(g);
        this.chasmMeshes.delete(id);
      }
    }
  }

  _buildPine(scale = 1) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 2.2, 6), this.pineTrunkMat);
    trunk.position.y = 1.1;
    g.add(trunk);

    for (let i = 0; i < 3; i++) {
      const r = (2.1 - i * 0.48) * scale;
      const h = (2.6 - i * 0.25) * scale;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), this.pineLeafMat);
      cone.position.y = 2.6 + i * 1.55 * scale;
      g.add(cone);

      // Snow cap on evergreen branches (like Steep & Shredders!)
      const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.65, h * 0.42, 7), this.pineSnowMat);
      cap.position.y = cone.position.y + h * 0.32;
      g.add(cap);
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
          mesh = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.65, 3.4, 6), this.hoodooMat);
          mesh.position.y = 1.6;
        } else if (o.kind === 'icePillar') {
          mesh = new THREE.Mesh(new THREE.ConeGeometry(1.3, 3.8, 5), this.iceMat);
          mesh.position.y = 1.8;
        } else if (o.kind === 'crate') {
          mesh = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.1, 2.1), this.crateMat);
          mesh.position.y = 1.05;
        } else {
          mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45, 0), this.rockMat);
          mesh.scale.set(1.2, 0.85, 1.1);
          mesh.position.y = 1.0;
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
        m = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), this.shardMat);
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

  /** Streams lush side-of-run evergreens, Bryce Canyon mesas, SSX grandstands & hot air balloons! */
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
        this.sceneryBuckets.delete(b);
      }
    }
  }

  _buildSceneryBucket(idx, s) {
    const g = new THREE.Group();
    const biomeId = this.terrain.getBiomeInfo(s).biome.id;
    const chasm = this.terrain.getChasmInfo(s);

    if (!chasm.inChasm) {
      for (const side of [-1, 1]) {
        const u = side * (19.5 + ((idx * 17 + (side > 0 ? 7 : 0)) % 14));
        const wp = this.terrain.toWorld(s, u, 0);
        // Match open panoramic flank elevation cleanly!
        const out = Math.abs(u) - TRACK.halfWidth;
        const hillWave = Math.sin(s * 0.02 + u * 0.09) * 3.8 + Math.cos(s * 0.011 - u * 0.06) * 2.8;
        wp.y += Math.min(5.5, out * 0.22) + hillWave * Math.min(1, out / 14) - Math.max(0, out - 24) * 0.16;

        if (biomeId === 'canyon') {
          // Tall Bryce Canyon terraced red-rock hoodoo pillar!
          const h = 10 + ((idx * 13) % 14);
          const pillar = new THREE.Mesh(
            new THREE.CylinderGeometry(2.0, 3.6, h, 6),
            this.hoodooMat
          );
          pillar.position.set(wp.x, wp.y + h * 0.42, wp.z);
          g.add(pillar);
        } else if (biomeId === 'sunset' && idx % 3 === 0 && side === 1) {
          // SSX Tricky Festival Grandstand & Floodlight Tower!
          const stand = new THREE.Group();
          const deck = new THREE.Mesh(new THREE.BoxGeometry(6, 4.5, 16), this.postMat);
          deck.position.y = 2.2;
          const roof = new THREE.Mesh(
            new THREE.BoxGeometry(7, 0.5, 17),
            new THREE.MeshBasicMaterial({ color: 0xff6d24 })
          );
          roof.position.y = 7.2;
          const lightBar = new THREE.Mesh(
            new THREE.BoxGeometry(0.6, 0.8, 15),
            new THREE.MeshBasicMaterial({ color: 0xfff0b3 })
          );
          lightBar.position.set(-2.5, 6.7, 0);
          stand.add(deck, roof, lightBar);
          stand.position.set(wp.x, wp.y, wp.z);
          g.add(stand);
        } else {
          // Crisp snow-dusted alpine evergreen trees!
          const tree = this._buildPine(1.25 + ((idx * 11) % 6) * 0.14);
          tree.position.set(wp.x, wp.y, wp.z);
          g.add(tree);
        }

        // Bright festival slalom flags marking the outer track edge every 2 buckets!
        if (idx % 2 === 0) {
          const edgeU = side * (TRACK.halfWidth - 0.5);
          const ew = this.terrain.toWorld(s, edgeU, 0);
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.6, 5), this.postMat);
          pole.position.set(ew.x, ew.y + 1.8, ew.z);
          const flag = new THREE.Mesh(
            new THREE.BoxGeometry(1.1, 0.85, 0.08),
            new THREE.MeshBasicMaterial({ color: side < 0 ? 0xff4522 : 0x00d4ff })
          );
          flag.position.set(ew.x + side * 0.55, ew.y + 3.0, ew.z);
          g.add(pole, flag);
        }
      }
    }

    // Riders Republic floating colorful hot-air balloon in the mountain sky every 7 buckets!
    if (idx % 7 === 2) {
      const bSide = idx % 2 === 0 ? -1 : 1;
      const bw = this.terrain.toDeckWorld(s, bSide * 38, 32 + (idx % 3) * 8);
      const balloon = new THREE.Group();
      const colors = [0xff5533, 0xffd000, 0x00d4ff, 0x10e88a];
      const envelope = new THREE.Mesh(
        new THREE.SphereGeometry(6.5, 12, 10),
        new THREE.MeshLambertMaterial({ color: colors[idx % colors.length] })
      );
      envelope.scale.set(1, 1.22, 1);
      const stripe = new THREE.Mesh(
        new THREE.TorusGeometry(6.4, 0.75, 6, 16),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      stripe.rotation.x = Math.PI / 2;
      const basket = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.6, 2.0), this.woodMat);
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
