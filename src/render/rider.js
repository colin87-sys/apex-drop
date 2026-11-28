// APEX DROP — Articulated 3D Rider + 4 Complete Swappable Vehicle Rigs (Board, Ski, MTB Bike, Rocket Wingsuit)

import * as THREE from 'three';
import { createRadialGlowTexture } from './textures.js';

export class RiderRig {
  constructor(scene) {
    this.root = new THREE.Group();
    this.root.scale.setScalar(1.24);
    scene.add(this.root);

    // Squash & stretch + trick rotation hierarchy
    this.scalePivot = new THREE.Group();
    this.rotPivot = new THREE.Group();
    this.scalePivot.add(this.rotPivot);
    this.root.add(this.scalePivot);

    // Build rider body + 4 distinct vehicle sub-rigs
    this.bodyGroup = this._buildRiderBody();
    this.rotPivot.add(this.bodyGroup);

    this.vehicles = {
      board: this._buildSnowboard(),
      ski: this._buildSkis(),
      bike: this._buildBike(),
      wing: this._buildWingsuit(),
    };
    for (const v of Object.values(this.vehicles)) {
      v.visible = false;
      this.rotPivot.add(v);
    }

    // Expanding glowing Morph Ring shown briefly on Vehicle Swap!
    this.swapRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.5, 0.14, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0 })
    );
    this.swapRing.rotation.x = Math.PI / 2;
    this.root.add(this.swapRing);

    // Glowing APEX Overdrive aura ring around rider
    this.apexHalo = new THREE.Mesh(
      new THREE.TorusGeometry(1.35, 0.09, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xffb800, transparent: true, opacity: 0 })
    );
    this.apexHalo.position.y = 1.2;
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
    scene.add(this.shadow);

    this.squashY = 1;
    this.squashVy = 0;
    this.wheelSpin = 0;
  }

  _buildRiderBody() {
    const g = new THREE.Group();

    const jacketMat = new THREE.MeshLambertMaterial({ color: 0xff4522 }); // Vivid alpine crimson-orange!
    const trimMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const pantsMat = new THREE.MeshLambertMaterial({ color: 0x1c2536 });
    const helmetMat = new THREE.MeshLambertMaterial({ color: 0x131b2b });
    const goggleMat = new THREE.MeshStandardMaterial({
      color: 0x00f5ff,
      emissive: 0x00a8cc,
      emissiveIntensity: 0.6,
      roughness: 0.15,
    });
    const gloveMat = new THREE.MeshLambertMaterial({ color: 0x111622 });
    const packMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
    const packAccentMat = new THREE.MeshBasicMaterial({ color: 0xffc400 });

    // Legs
    this.leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.76, 0.26), pantsMat);
    this.leftLeg.position.set(-0.18, 0.56, 0);
    this.rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.76, 0.26), pantsMat);
    this.rightLeg.position.set(0.18, 0.56, 0);
    g.add(this.leftLeg, this.rightLeg);

    // Upper torso group (pivots for crouch / grab / lean)
    this.torso = new THREE.Group();
    this.torso.position.set(0, 0.94, 0);
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.72, 0.36), jacketMat);
    chest.position.y = 0.36;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.14, 0.38), trimMat);
    stripe.position.y = 0.52;
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 0.24), packMat);
    pack.position.set(0, 0.38, 0.26);
    const packBar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.26), packAccentMat);
    packBar.position.set(0, 0.48, 0.26);
    this.torso.add(chest, stripe, pack, packBar);

    // Helmet + Glowing Iridescent Goggles
    const head = new THREE.Group();
    head.position.set(0, 0.88, 0);
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), helmetMat);
    const goggles = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.13, 0.16), goggleMat);
    goggles.position.set(0, 0.02, -0.17);
    head.add(helmet, goggles);
    this.torso.add(head);

    // Animated vibrant scarf tail fluttering in the wind!
    this.scarf = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.12, 0.85),
      new THREE.MeshBasicMaterial({ color: 0xffd000 })
    );
    this.scarf.position.set(0, 0.68, 0.55);
    this.torso.add(this.scarf);

    // Articulated Arms
    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-0.38, 0.62, 0);
    const la = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.58, 0.18), jacketMat);
    la.position.y = -0.24;
    const lg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), gloveMat);
    lg.position.y = -0.54;
    this.leftArm.add(la, lg);

    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.38, 0.62, 0);
    const ra = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.58, 0.18), jacketMat);
    ra.position.y = -0.24;
    const rg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), gloveMat);
    rg.position.y = -0.54;
    this.rightArm.add(ra, rg);

    this.torso.add(this.leftArm, this.rightArm);
    g.add(this.torso);
    return g;
  }

  _buildSnowboard() {
    const g = new THREE.Group();
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0x00d4ff,
      emissive: 0x005c7a,
      emissiveIntensity: 0.3,
      roughness: 0.25,
    });
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xff3b8d });
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 2.05), deckMat);
    base.position.y = 0.08;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 1.85), stripeMat);
    stripe.position.y = 0.085;

    // Upturned twin tips
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.07, 0.32), deckMat);
    nose.position.set(0, 0.14, -1.1);
    nose.rotation.x = 0.36;
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.07, 0.32), deckMat);
    tail.position.set(0, 0.14, 1.1);
    tail.rotation.x = -0.36;

    g.add(base, stripe, nose, tail);
    return g;
  }

  _buildSkis() {
    const g = new THREE.Group();
    const skiMat = new THREE.MeshStandardMaterial({
      color: 0xffe12b,
      emissive: 0x806000,
      emissiveIntensity: 0.25,
      roughness: 0.25,
    });
    const tipMat = new THREE.MeshBasicMaterial({ color: 0xff3b5c });

    for (const sx of [-0.21, 0.21]) {
      const ski = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 2.25), skiMat);
      ski.position.set(sx, 0.07, 0);
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.35), tipMat);
      tip.position.set(sx, 0.14, -1.2);
      tip.rotation.x = 0.42;
      g.add(ski, tip);
    }

    // Athletic twin ski poles extending cleanly beside the rider!
    const poleMat = new THREE.MeshLambertMaterial({ color: 0xff3b5c });
    for (const sx of [-0.68, 0.68]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.35, 6), poleMat);
      pole.position.set(sx, 0.92, 0.25);
      pole.rotation.x = 0.72;
      pole.rotation.z = sx < 0 ? 0.24 : -0.24;
      g.add(pole);
    }
    return g;
  }

  _buildBike() {
    const g = new THREE.Group();
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0xff6d24,
      emissive: 0x662200,
      emissiveIntensity: 0.25,
      metalness: 0.5,
      roughness: 0.35,
    });
    const tireMat = new THREE.MeshLambertMaterial({ color: 0x181d26 });
    const rimMat = new THREE.MeshBasicMaterial({ color: 0xffd000 });
    const metalMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });

    const makeWheel = (zPos) => {
      const wg = new THREE.Group();
      wg.position.set(0, 0.48, zPos);
      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.11, 8, 18), tireMat);
      tire.rotation.y = Math.PI / 2;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.035, 6, 16), rimMat);
      rim.rotation.y = Math.PI / 2;
      const spoke1 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.72, 0.05), metalMat);
      const spoke2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.72), metalMat);
      wg.add(tire, rim, spoke1, spoke2);
      return wg;
    };

    this.frontWheel = makeWheel(-0.92);
    this.rearWheel = makeWheel(0.86);
    g.add(this.frontWheel, this.rearWheel);

    // Sloped MTB downhill frame + fork + wide handlebars!
    const topTube = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 1.32), frameMat);
    topTube.position.set(0, 0.92, -0.04);
    topTube.rotation.x = 0.22;
    const downTube = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 1.15), frameMat);
    downTube.position.set(0, 0.66, -0.25);
    downTube.rotation.x = -0.58;
    const seatStay = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.95), frameMat);
    seatStay.position.set(0, 0.68, 0.45);
    seatStay.rotation.x = 0.42;
    const fork = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.98, 0.1), metalMat);
    fork.position.set(0, 0.85, -0.78);
    fork.rotation.x = -0.28;
    const bars = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.07, 0.07), metalMat);
    bars.position.set(0, 1.32, -0.64);
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.36), tireMat);
    saddle.position.set(0, 1.06, 0.25);

    g.add(topTube, downTube, seatStay, fork, bars, saddle);
    return g;
  }

  _buildWingsuit() {
    const g = new THREE.Group();
    const wingMat = new THREE.MeshStandardMaterial({
      color: 0x10e88a,
      emissive: 0x05804d,
      emissiveIntensity: 0.45,
      side: THREE.DoubleSide,
      roughness: 0.3,
    });
    const edgeMat = new THREE.MeshBasicMaterial({ color: 0x00f5ff });

    // Wide sculpted aerodynamic delta wing spanning outstretched arms & legs!
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0.8);
    wingShape.lineTo(-1.75, -0.15);
    wingShape.lineTo(-0.75, -1.25);
    wingShape.lineTo(0.75, -1.25);
    wingShape.lineTo(1.75, -0.15);
    wingShape.closePath();

    const wingMesh = new THREE.Mesh(new THREE.ShapeGeometry(wingShape), wingMat);
    wingMesh.rotation.x = -Math.PI / 2;
    wingMesh.position.set(0, 0.78, 0.15);
    g.add(wingMesh);

    // Glowing leading-edge wingtip strips
    for (const side of [-1, 1]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.06, 0.1), edgeMat);
      strip.position.set(side * 0.88, 0.82, -0.25);
      strip.rotation.y = side * -0.45;
      g.add(strip);
    }

    // Twin rocket thruster pods with animated exhaust flame cones!
    const podMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const flameMat = new THREE.MeshBasicMaterial({
      color: 0x00f5ff,
      transparent: true,
      opacity: 0.9,
    });
    this.wingFlames = [];
    for (const sx of [-0.26, 0.26]) {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.56, 8), podMat);
      pod.rotation.x = Math.PI / 2;
      pod.position.set(sx, 0.96, 0.45);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.95, 8), flameMat);
      flame.rotation.x = Math.PI / 2;
      flame.position.set(sx, 0.96, 1.15);
      g.add(pod, flame);
      this.wingFlames.push(flame);
    }
    return g;
  }

  triggerSquash(impulse) {
    this.squashVy += impulse;
  }

  update(game, dt) {
    const wp = game.terrain.toDeckWorld(game.s, game.u, game.h);
    const chasm = game.terrain.getChasmInfo(game.s);
    const groundWp = game.terrain.toWorld(game.s, game.u, 0);

    // Place rider cleanly on slope or in air
    this.root.position.set(wp.x, chasm.inChasm ? wp.y : groundWp.y + game.h, wp.z);

    // Match active vehicle visibility
    for (const [id, mesh] of Object.entries(this.vehicles)) {
      mesh.visible = id === game.vehicle;
    }

    // Squash & stretch spring physics for crisp tactile landings & pops!
    const k = 120;
    const damp = 14;
    this.squashVy += ((1 - this.squashY) * k - this.squashVy * damp) * dt;
    this.squashY = Math.max(0.62, Math.min(1.38, this.squashY + this.squashVy * dt));
    const xzScale = 1 / Math.sqrt(this.squashY);
    this.scalePivot.scale.set(xzScale, this.squashY, xzScale);

    // Follow mountain heading + slope pitch
    const headingYaw = -Math.atan2(game.terrain.centerXSlope(game.s), 1);
    const slopePitch = game.mode === 'ground' ? Math.atan2(game.terrain.baseYSlope(game.s), 1) : 0;
    this.root.rotation.set(0, headingYaw, 0);

    // Vehicle-specific rider posture & trick animations!
    const isWingAir = game.vehicle === 'wing' && game.mode === 'air';
    const isBike = game.vehicle === 'bike';
    const isBoard = game.vehicle === 'board';

    // Reset base body transforms cleanly
    this.bodyGroup.position.set(0, isBike ? 0.52 : 0, 0);
    this.bodyGroup.rotation.set(0, isBoard ? Math.PI * 0.36 : 0, 0);

    if (isWingAir) {
      // Superman horizontal aerodynamic wingsuit flight posture!
      this.bodyGroup.rotation.set(-Math.PI * 0.44, 0, 0);
      this.bodyGroup.position.set(0, 0.72, 0.55);
      this.leftArm.rotation.set(0, 0, -1.35);
      this.rightArm.rotation.set(0, 0, 1.35);
    } else if (isBike) {
      // Aggressive downhill MTB attack stance gripping handlebars!
      this.torso.rotation.x = -0.45 - game.crouchCharge * 0.25;
      this.leftArm.rotation.set(-1.05, 0, -0.25);
      this.rightArm.rotation.set(-1.05, 0, 0.25);
    } else {
      // Snowboard / Ski athletic posture
      const crouch = game.crouchCharge * 0.45 + (game.boosting ? 0.25 : 0);
      this.torso.rotation.x = -0.18 - crouch;
      this.leftArm.rotation.set(0, 0, -0.52 - game.carveIntensity * 0.35);
      this.rightArm.rotation.set(0, 0, 0.52 + game.carveIntensity * 0.35);
    }

    // Grab / ÜBER pose overrides in air!
    if (game.mode === 'air' && !isWingAir) {
      if (game.uberInAir) {
        // Outrageous SSX-style ÜBER Superman/Heli stretch pose!
        this.torso.rotation.x = -0.95;
        this.leftArm.rotation.set(-2.4, 0, -0.9);
        this.rightArm.rotation.set(-2.4, 0, 0.9);
      } else if (game.grabbing) {
        // Crisp stylized grab tuck!
        this.torso.rotation.x = -0.78;
        this.leftArm.rotation.set(-0.9, 0, 0.35);
        this.rightArm.rotation.set(-0.2, 0, 1.25);
      }
    }

    // Rotate MTB wheels dynamically with ground speed!
    if (isBike && this.frontWheel) {
      this.wheelSpin -= game.speed * dt * 2.1;
      this.frontWheel.rotation.x = this.wheelSpin;
      this.rearWheel.rotation.x = this.wheelSpin;
    }

    // Animate Wingsuit rocket exhaust flames!
    if (game.vehicle === 'wing' && this.wingFlames) {
      const fScale = (game.boosting || game.apexActiveT > 0 ? 1.85 : 1.0) + Math.sin(game.time * 42) * 0.22;
      for (const fl of this.wingFlames) {
        fl.scale.set(1, fScale, 1);
      }
    }

    // Fluttering scarf!
    this.scarf.rotation.x = 0.25 + Math.sin(game.time * 22) * 0.18;
    this.scarf.rotation.y = -game.steerSmooth * 0.45 + Math.cos(game.time * 17) * 0.14;

    // Apply overall Trick Spin / Flip / Carve Lean / Wipeout Tumble!
    if (game.mode === 'wipeout') {
      this.rotPivot.rotation.set(game.time * 12, game.time * 9, game.time * 14);
    } else if (game.mode === 'air') {
      const spinRad = THREE.MathUtils.degToRad(game.spinDeg);
      const flipRad = THREE.MathUtils.degToRad(game.flipDeg);
      const bankRad = isWingAir ? -game.steerSmooth * 0.72 : -game.steerSmooth * 0.22;
      const pitchRad = isWingAir ? Math.max(-0.35, Math.min(0.35, game.vy * 0.035)) : flipRad;
      this.rotPivot.rotation.set(pitchRad, spinRad, bankRad);
    } else if (game.mode === 'rail') {
      const grindYaw = game.vehicle === 'board' ? (game.railSwitchCount % 2 === 0 ? 0.55 : -0.55) : 0;
      this.rotPivot.rotation.set(slopePitch, grindYaw, Math.sin(game.time * 14) * 0.08);
    } else {
      const carveRoll = -game.steerSmooth * (game.vehicle === 'ski' ? 0.46 : 0.36);
      const carveYaw = -game.steerSmooth * 0.22;
      this.rotPivot.rotation.set(slopePitch, carveYaw, carveRoll);
    }

    // Morph Swap Shockwave Ring FX
    if (game.swapFlashT > 0) {
      const p = 1 - game.swapFlashT / 0.45;
      this.swapRing.visible = true;
      this.swapRing.position.y = 0.9;
      this.swapRing.scale.setScalar(0.6 + p * 2.2);
      this.swapRing.material.opacity = (1 - p) * 0.95;
      this.swapRing.material.color.set(game.getVehicleSpec().color);
    } else {
      this.swapRing.visible = false;
    }

    // APEX Overdrive glowing halo
    if (game.apexActiveT > 0) {
      this.apexHalo.visible = true;
      this.apexHalo.material.opacity = 0.85;
      this.apexHalo.rotation.y = game.time * 5;
      this.apexHalo.rotation.x = Math.sin(game.time * 4) * 0.45;
    } else {
      this.apexHalo.visible = false;
    }

    // Update dynamic blob shadow directly on terrain beneath rider
    if (chasm.inChasm) {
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
