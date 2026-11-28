// APEX DROP — Dynamic High-Octane Chase Camera (Tight Heroic Framing, Zero Slope Lag, FOV Warp & Title Vista)

import * as THREE from 'three';

export class ChaseCamera {
  constructor(camera) {
    this.camera = camera;
    this.offsetX = 0;
    this.offsetY = 3.1;
    this.offsetZ = 7.8;
    this.lookOffX = 0;
    this.lookOffY = 1.6;
    this.fov = 66;
    this.roll = 0;
    this.shake = 0;
    this.titleAngle = 0.35;
  }

  addShake(amount) {
    this.shake = Math.min(1.4, this.shake + amount);
  }

  snap(game, riderPos) {
    this.offsetX = 0;
    this.offsetY = 3.0;
    this.offsetZ = 7.6;
    this.lookOffX = 0;
    this.lookOffY = 1.4;
    this.roll = 0;
    this.shake = 0;
    this.update(game, riderPos, 1 / 60, 'play');
  }

  update(game, riderPos, dt, state = 'play') {
    if (state === 'title') {
      // Sweeping heroic showcase framing the sunlit alpine peak, bluebird sky & rider!
      this.titleAngle += dt * 0.22;
      const orbitX = riderPos.x + Math.sin(this.titleAngle) * 6.5;
      const orbitY = riderPos.y + 2.6 + Math.sin(this.titleAngle * 0.6) * 0.4;
      const orbitZ = riderPos.z + 7.2 + Math.cos(this.titleAngle) * 1.4;
      this.camera.position.set(orbitX, orbitY, orbitZ);
      this.camera.lookAt(riderPos.x, riderPos.y + 1.1, riderPos.z - 18);
      this.camera.fov += (62 - this.camera.fov) * Math.min(1, dt * 5);
      this.camera.updateProjectionMatrix();
      return;
    }

    const isWingAir = game.vehicle === 'wing' && game.mode === 'air';
    const speedRatio = Math.max(0, Math.min(1, (game.speed - 28) / 55));

    // Tight Riders Republic / SSX Tricky camera offsets relative to rider (ZERO downhill vertical lag!)
    let targetBack = 7.4 + speedRatio * 1.3;
    let targetUp = 2.95;
    let targetLookUp = 1.1;
    let lookAhead = 32;

    if (game.mode === 'air' && !isWingAir) {
      // Heroic SSX Big-Air framing — rider silhouette pops against sunlit bluebird sky & distant peaks!
      targetBack = 8.8 + Math.min(2.2, game.h * 0.14);
      targetUp = 2.0 - Math.min(1.1, game.h * 0.06);
      targetLookUp = 0.6 - Math.min(1.5, game.h * 0.08);
    } else if (isWingAir) {
      // Sweeping Steep / Riders Republic wingsuit dive sweep!
      targetBack = 7.0 + (game.proximityActive ? -0.9 : 0.7);
      targetUp = 2.25;
      targetLookUp = -0.3;
      lookAhead = 44;
    } else if (game.mode === 'rail') {
      targetBack = 6.9;
      targetUp = 2.7;
    }

    // Track tangent smoothly curves camera around sweeping mountain bends!
    const xSlope = game.terrain.centerXSlope(game.s);
    const targetOffX = -xSlope * targetBack * 0.65 - game.steerSmooth * 1.15;

    const smooth = Math.min(1, dt * 9.0);
    this.offsetX += (targetOffX - this.offsetX) * smooth;
    this.offsetY += (targetUp - this.offsetY) * smooth;
    this.offsetZ += (targetBack - this.offsetZ) * smooth;

    // Impact shake decay
    this.shake = Math.max(0, this.shake - dt * 4.0);
    const sx = (Math.random() - 0.5) * this.shake * 0.7;
    const sy = (Math.random() - 0.5) * this.shake * 0.7;

    // Position locked directly to rider + damped local offsets, clamped cleanly ABOVE terrain crest at camera S!
    const camX = riderPos.x + this.offsetX;
    const camZ = riderPos.z + this.offsetZ;
    const camS = Math.max(0, -camZ);
    const camU = camX - game.terrain.centerX(camS);
    const terrainAtCam = game.terrain.getChasmInfo(camS).inChasm
      ? -99999
      : game.terrain.groundY(camS, camU);
    const minCamY = terrainAtCam + 2.6;
    const camY = Math.max(riderPos.y + this.offsetY, minCamY);

    this.camera.position.set(camX + sx, camY + sy, camZ);

    // Look down the curved mountain horizon so sky, distant peaks AND upcoming 3-feature arches shine!
    const aheadS = game.s + lookAhead;
    const aheadCenterX = game.terrain.centerX(aheadS);
    const targetLookX = aheadCenterX + game.u * 0.62 - riderPos.x;
    // Slightly elevated look horizon keeps the sunlit alpine sky occupying the top ~42% of the viewport!
    const slopeDrop = game.terrain.baseY(aheadS) - game.terrain.baseY(game.s);
    const targetLookY = slopeDrop * 0.42 + targetLookUp;

    this.lookOffX += (targetLookX - this.lookOffX) * Math.min(1, dt * 10);
    this.lookOffY += (targetLookY - this.lookOffY) * Math.min(1, dt * 8);

    this.camera.lookAt(
      riderPos.x + this.lookOffX,
      riderPos.y + this.lookOffY,
      riderPos.z - lookAhead
    );

    // Dynamic carve/wingsuit banking roll for kinetic flow!
    const targetRoll = -game.steerSmooth * (isWingAir ? 0.13 : 0.05);
    this.roll += (targetRoll - this.roll) * Math.min(1, dt * 7.5);
    this.camera.rotation.z += this.roll;

    // Speed + Boost + APEX Overdrive FOV Warp!
    const targetFov =
      64 +
      speedRatio * 13 +
      (game.boosting ? 5.0 : 0) +
      (game.apexActiveT > 0 ? 6.0 : 0) +
      (game.proximityActive ? 4.0 : 0);
    this.fov += (targetFov - this.fov) * Math.min(1, dt * 6);
    this.camera.fov = this.fov;
    this.camera.updateProjectionMatrix();
  }
}
