// APEX DROP — Lightweight 3D Animated Rival Pack (Pooled 4-Rider Riders-Republic Mass Race Pack)

import * as THREE from 'three';
import { createRadialGlowTexture } from './textures.js';

const RIVAL_PALETTES = [
  { name: 'LIME', jacket: 0x38f57b, accent: 0x10291a, glow: 0x38f57b },
  { name: 'MAGENTA', jacket: 0xff2e93, accent: 0x2b0d1e, glow: 0xff2e93 },
  { name: 'COBALT', jacket: 0x00d4ff, accent: 0x0a2333, glow: 0x00d4ff },
  { name: 'GOLD', jacket: 0xffc400, accent: 0x302306, glow: 0xffc400 },
];

function createDeltaWingGeometry() {
  const geo = new THREE.BufferGeometry();
  const verts = new Float32Array([
    // Top airfoil surface (left & right delta panels)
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
    this.pool = RIVAL_PALETTES.map((pal) => this._buildRivalUnit(pal));
  }

  _initSharedAssets() {
    this.geos = {
      torso: new THREE.CylinderGeometry(0.24, 0.19, 0.58, 8),
      shoulder: new THREE.BoxGeometry(0.56, 0.18, 0.24),
      legs: new THREE.BoxGeometry(0.34, 0.62, 0.22),
      arm: new THREE.BoxGeometry(0.11, 0.44, 0.11),
      helmet: new THREE.SphereGeometry(0.21, 10, 8),
      visor: new THREE.BoxGeometry(0.32, 0.11, 0.14),
      pack: new THREE.BoxGeometry(0.26, 0.34, 0.14),
      board: new THREE.BoxGeometry(0.46, 0.06, 2.08),
      ski: new THREE.BoxGeometry(0.14, 0.05, 2.02),
      skiPole: new THREE.CylinderGeometry(0.015, 0.012, 1.15, 5),
      bikeFrame: new THREE.BoxGeometry(0.14, 0.54, 1.32),
      bikeWheel: new THREE.TorusGeometry(0.36, 0.075, 6, 12),
      bikeBar: new THREE.BoxGeometry(0.76, 0.065, 0.065),
      wing: createDeltaWingGeometry(),
      jetPod: new THREE.CylinderGeometry(0.075, 0.09, 0.46, 6),
      chevron: new THREE.ConeGeometry(0.38, 0.62, 3),
      shadow: new THREE.PlaneGeometry(2.1, 2.8),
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

  _buildRivalUnit(pal) {
    const root = new THREE.Group();
    root.scale.setScalar(1.18);
    root.visible = false;
    this.root.add(root);

    const rotPivot = new THREE.Group();
    root.add(rotPivot);

    const bodyPivot = new THREE.Group();
    rotPivot.add(bodyPivot);

    const jacketMat = new THREE.MeshStandardMaterial({
      color: pal.jacket,
      emissive: pal.accent,
      emissiveIntensity: 0.25,
      roughness: 0.4,
      metalness: 0.08,
    });
    const wingMat = new THREE.MeshStandardMaterial({
      color: pal.jacket,
      emissive: pal.glow,
      emissiveIntensity: 0.3,
      roughness: 0.36,
      metalness: 0.15,
      side: THREE.DoubleSide,
    });
    const markerMat = new THREE.MeshBasicMaterial({ color: pal.glow });

    // Stylized athletic rider silhouette
    const legs = new THREE.Mesh(this.geos.legs, this.mats.pants);
    legs.position.y = 0.46;
    legs.castShadow = true;
    bodyPivot.add(legs);

    const torso = new THREE.Mesh(this.geos.torso, jacketMat);
    torso.position.y = 1.04;
    torso.castShadow = true;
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

    // Helmet + reflective visor
    const helmet = new THREE.Mesh(this.geos.helmet, this.mats.helmet);
    helmet.position.set(0, 1.54, -0.02);
    helmet.castShadow = true;
    bodyPivot.add(helmet);

    const visor = new THREE.Mesh(this.geos.visor, this.mats.visor);
    visor.position.set(0, 1.54, -0.17);
    bodyPivot.add(visor);

    // 4 lightweight vehicle silhouettes (swapped cleanly per rival.vehicle)
    const vehicles = {};

    // 1. Snowboard
    const boardGroup = new THREE.Group();
    const boardMesh = new THREE.Mesh(this.geos.board, jacketMat);
    boardMesh.position.y = 0.08;
    boardMesh.castShadow = true;
    boardGroup.add(boardMesh);
    vehicles.board = boardGroup;

    // 2. Twin-Tip Skis
    const skiGroup = new THREE.Group();
    for (const side of [-1, 1]) {
      const ski = new THREE.Mesh(this.geos.ski, jacketMat);
      ski.position.set(side * 0.18, 0.07, 0);
      ski.castShadow = true;
      skiGroup.add(ski);

      const pole = new THREE.Mesh(this.geos.skiPole, this.mats.whiteStripe);
      pole.position.set(side * 0.44, 0.64, 0.18);
      pole.rotation.x = 0.72;
      skiGroup.add(pole);
    }
    vehicles.ski = skiGroup;

    // 3. Downhill MTB Bike
    const bikeGroup = new THREE.Group();
    const frame = new THREE.Mesh(this.geos.bikeFrame, jacketMat);
    frame.position.set(0, 0.54, 0);
    frame.castShadow = true;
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

    // 4. Rocket Wingsuit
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

    // Floating overhead downward chevron marker so rivals read clearly from 80m uphill!
    const marker = new THREE.Mesh(this.geos.chevron, markerMat);
    marker.rotation.x = Math.PI; // point downward toward rival
    marker.position.y = 3.1;
    root.add(marker);

    // Individual ground shadow blob (shares shadowTex & geometry)
    const shadow = new THREE.Mesh(
      this.geos.shadow,
      new THREE.MeshBasicMaterial({
        map: this.shadowTex,
        transparent: true,
        opacity: 0.6,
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
      vehicles,
      wheels,
      marker,
      shadow,
      leanSmooth: 0,
      tumblePhase: 0,
    };
  }

  update(game, dt) {
    const rivals = (game && game.rivals) || [];
    const time = (game && game.time) || 0;
    const stepDt = Math.min(dt || 0.016, 0.05);

    for (let i = 0; i < this.pool.length; i++) {
      const unit = this.pool[i];
      const r = rivals[i];

      if (!r || !game.terrain || r.s < game.s - 35 || r.s > game.s + 280) {
        unit.root.visible = false;
        unit.shadow.visible = false;
        continue;
      }

      unit.root.visible = true;

      const h = r.h || 0;
      const wp = game.terrain.toDeckWorld(r.s, r.u, h);
      const chasm = game.terrain.getChasmInfo(r.s);
      const groundWp = game.terrain.toWorld(r.s, r.u, 0);
      const baseY = chasm.inChasm ? wp.y : groundWp.y + h;
      const downed = (r.downedT || 0) > 0;
      const bounceY = downed ? Math.abs(Math.sin(time * 10 + i)) * 0.65 : 0;

      unit.root.position.set(wp.x, baseY + bounceY, wp.z);

      const headingYaw = -Math.atan2(game.terrain.centerXSlope(r.s), 1);
      const slopePitch = h <= 0.25 && !chasm.inChasm ? Math.atan2(game.terrain.baseYSlope(r.s), 1) : 0;
      unit.root.rotation.set(0, headingYaw, 0);

      // Toggle active vehicle silhouette
      const veh = r.vehicle && unit.vehicles[r.vehicle] ? r.vehicle : 'board';
      unit.vehicles.board.visible = veh === 'board';
      unit.vehicles.ski.visible = veh === 'ski';
      unit.vehicles.bike.visible = veh === 'bike';
      unit.vehicles.wing.visible = veh === 'wing';

      // Smooth carving lean from lateral velocity or steer input
      const rawSteer =
        typeof r.steer === 'number'
          ? Math.max(-1, Math.min(1, r.steer))
          : Math.max(-1, Math.min(1, (r.vu || 0) / 14));
      unit.leanSmooth += (rawSteer - unit.leanSmooth) * Math.min(1, stepDt * 10);

      if (downed) {
        // Dramatic spinning tumble after a Takedown!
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

        unit.marker.visible = true;
        unit.marker.position.y = (isWing && inAir ? 2.45 : 3.15) + Math.sin(time * 5.2 + i * 1.7) * 0.22;
        unit.marker.rotation.y = time * 2.2 + i;

        if (isWing && inAir) {
          // Prone aerodynamic wingsuit glide posture
          unit.bodyPivot.rotation.set(-1.12, 0, 0);
          const pitch = Math.max(-0.32, Math.min(0.32, (r.vy || 0) * 0.03));
          unit.rotPivot.rotation.set(pitch, 0, -unit.leanSmooth * 0.65);
        } else if (inAir) {
          // Stylish tucked air posture
          unit.bodyPivot.rotation.set(-0.36, veh === 'board' ? 0.45 : 0, unit.leanSmooth * 0.16);
          unit.rotPivot.rotation.set(
            -0.2 + Math.sin(time * 6 + i) * 0.12,
            -unit.leanSmooth * 0.28,
            -unit.leanSmooth * 0.34
          );
        } else {
          // Aggressive high-speed carving stance
          unit.bodyPivot.rotation.set(-0.22, veh === 'board' ? 0.55 : 0, 0);
          unit.rotPivot.rotation.set(slopePitch, -unit.leanSmooth * 0.24, -unit.leanSmooth * 0.42);
        }
      }

      // Update ground shadow blob
      if (chasm.inChasm) {
        unit.shadow.visible = false;
      } else {
        unit.shadow.visible = true;
        unit.shadow.position.set(groundWp.x, groundWp.y + 0.09, groundWp.z);
        const altFade = Math.max(0.15, 1 - h / 16);
        unit.shadow.scale.setScalar(0.85 + h * 0.05);
        unit.shadow.material.opacity = altFade * 0.62;
      }
    }
  }
}
