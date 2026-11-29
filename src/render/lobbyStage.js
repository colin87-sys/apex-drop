// APEX DROP — 3D Interactive Alpine Festival Character Customization Stage
// Sculpted neon-ring turntable pedestal, 3-point studio/festival rim lights, floating snow motes,
// smooth drag-to-rotate (mouse & touch), auto-turntable spin, and snappy swap scale-bounce.

import * as THREE from 'three';
import { createRadialGlowTexture } from './textures.js';

const BASE_RIDER_SCALE = 1.24;

export class LobbyStage {
  constructor(scene, domElement) {
    this.scene = scene;
    this.domElement = domElement || null;

    this.root = new THREE.Group();
    this.root.name = 'LobbyTurntableStage';
    this.root.visible = false;
    scene.add(this.root);

    this.active = false;
    this.yaw = -0.32; // Heroic 3/4 front-facing angle
    this.yawVel = 0;
    this.autoSpinPauseT = 0;
    this.time = 0;

    // Snappy swap scale-bounce spring state
    this.bounceScale = 1.0;
    this.bounceVel = 0;
    this.ringFlash = 0;

    // Pointer drag state
    this._dragging = false;
    this._ptrId = null;
    this._lastX = 0;

    this._buildPedestal();
    this._buildLights();
    this._buildSnowMotes();
    this._bindPointer();
  }

  _buildPedestal() {
    this.pedestalGroup = new THREE.Group();
    this.root.add(this.pedestalGroup);

    const carbonMat = new THREE.MeshStandardMaterial({
      color: 0x0b1220,
      roughness: 0.42,
      metalness: 0.58,
    });
    const trimMetalMat = new THREE.MeshStandardMaterial({
      color: 0x24334a,
      roughness: 0.28,
      metalness: 0.82,
    });
    const deckSurfaceMat = new THREE.MeshStandardMaterial({
      color: 0x162236,
      roughness: 0.34,
      metalness: 0.45,
      emissive: 0x071324,
      emissiveIntensity: 0.35,
    });

    this.cyanRingMat = new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x00d9ff,
      emissiveIntensity: 1.45,
      roughness: 0.22,
      metalness: 0.1,
    });

    this.magentaRingMat = new THREE.MeshStandardMaterial({
      color: 0xff2e93,
      emissive: 0xff248e,
      emissiveIntensity: 1.35,
      roughness: 0.22,
      metalness: 0.1,
    });

    // Deep lower carbon plinth (extends well below Y=0 so it anchors solidly into sloped snow with zero clipping!)
    const lowerPlinth = new THREE.Mesh(
      new THREE.CylinderGeometry(2.22, 2.62, 0.92, 12),
      carbonMat
    );
    lowerPlinth.position.y = -0.58;
    lowerPlinth.receiveShadow = true;
    this.pedestalGroup.add(lowerPlinth);

    // Upper stepped metallic bevel platform (top flush at Y = -0.03)
    const upperPlinth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.98, 2.18, 0.14, 24),
      trimMetalMat
    );
    upperPlinth.position.y = -0.1;
    upperPlinth.receiveShadow = true;
    this.pedestalGroup.add(upperPlinth);

    // Sleek dark obsidian-slate turntable surface (top flush at Y = 0.0 -> maximum contrast for white Yeti & vehicles!)
    const deckSurface = new THREE.Mesh(
      new THREE.CylinderGeometry(1.86, 1.9, 0.04, 48),
      deckSurfaceMat
    );
    deckSurface.position.y = -0.02;
    deckSurface.receiveShadow = true;
    this.pedestalGroup.add(deckSurface);

    // Rotating turntable inlay group (spins gently with the rider)
    this.turntableRingGroup = new THREE.Group();
    this.pedestalGroup.add(this.turntableRingGroup);

    // Crisp radial metallic deck ribs
    const ribGeo = new THREE.BoxGeometry(0.05, 0.012, 1.66);
    for (let i = 0; i < 6; i++) {
      const rib = new THREE.Mesh(ribGeo, trimMetalMat);
      rib.position.y = 0.002;
      rib.rotation.y = (i / 6) * Math.PI;
      rib.receiveShadow = true;
      this.turntableRingGroup.add(rib);
    }

    // Outer glowing cyan festival neon ring
    this.outerRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.94, 0.036, 12, 64),
      this.cyanRingMat
    );
    this.outerRing.rotation.x = Math.PI / 2;
    this.outerRing.position.y = -0.01;
    this.pedestalGroup.add(this.outerRing);

    // Inner glowing magenta accent ring
    this.innerRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.48, 0.02, 10, 48),
      this.magentaRingMat
    );
    this.innerRing.rotation.x = Math.PI / 2;
    this.innerRing.position.y = 0.005;
    this.pedestalGroup.add(this.innerRing);

    // Subtle outer pulse halo ring (expands on swap)
    this.pulseRingMat = new THREE.MeshBasicMaterial({
      color: 0x00f5ff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.pulseRing = new THREE.Mesh(
      new THREE.RingGeometry(1.92, 2.12, 48),
      this.pulseRingMat
    );
    this.pulseRing.rotation.x = -Math.PI / 2;
    this.pulseRing.position.y = 0.015;
    this.pedestalGroup.add(this.pulseRing);

    // Grounded dark contact-shadow AO decal directly beneath rider & vehicle on the turntable deck
    this.contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 1.9),
      new THREE.MeshBasicMaterial({
        map: createRadialGlowTexture('rgba(3, 6, 14, 0.86)', 'rgba(3, 6, 14, 0)'),
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      })
    );
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.contactShadow.position.y = 0.009;
    this.turntableRingGroup.add(this.contactShadow);

    // 2 Sleek flanking alpine festival light stanchions framed cleanly inside the left-center stage
    const stanchionGeo = new THREE.BoxGeometry(0.14, 2.45, 0.14);
    const stripGeo = new THREE.BoxGeometry(0.048, 2.05, 0.048);
    for (const side of [-1, 1]) {
      const pylon = new THREE.Group();
      pylon.position.set(side * 1.98, 0.88, -1.58);
      pylon.rotation.z = side * -0.12;
      pylon.rotation.y = side * -0.32;

      const body = new THREE.Mesh(stanchionGeo, carbonMat);
      const strip = new THREE.Mesh(stripGeo, side < 0 ? this.cyanRingMat : this.magentaRingMat);
      strip.position.set(0, 0.05, 0.075);
      pylon.add(body, strip);
      this.pedestalGroup.add(pylon);
    }
  }

  _buildLights() {
    this.lightsGroup = new THREE.Group();
    this.root.add(this.lightsGroup);

    // Balanced warm front-left studio key light (zero white blowout on snow/white archetypes)
    this.keyLight = new THREE.DirectionalLight(0xfff4e2, 0.85);
    this.keyLight.position.set(-3.4, 4.2, 5.4);
    this.lightsGroup.add(this.keyLight);
    this.lightsGroup.add(this.keyLight.target);
    this.keyLight.target.position.set(0, 1.25, 0);

    // Punchy electric cyan rim light (back-left) for crisp silhouette separation against snow
    this.cyanRim = new THREE.PointLight(0x00e5ff, 9.5, 13, 1.6);
    this.cyanRim.position.set(-2.3, 2.25, -1.65);
    this.lightsGroup.add(this.cyanRim);

    // Punchy festival magenta rim light (back-right) for warm/cool edge contrast
    this.magentaRim = new THREE.PointLight(0xff2e93, 8.5, 13, 1.6);
    this.magentaRim.position.set(2.3, 2.05, -1.55);
    this.lightsGroup.add(this.magentaRim);

    // Subtle cool under-bounce from the glowing pedestal deck (kept gentle to prevent glare)
    this.deckBounce = new THREE.PointLight(0x38bdf8, 1.0, 6.0, 2.0);
    this.deckBounce.position.set(0, 0.4, 1.2);
    this.lightsGroup.add(this.deckBounce);
  }

  _buildSnowMotes() {
    const count = 88;
    const positions = new Float32Array(count * 3);
    this._moteSeeds = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 1.4 + Math.random() * 3.1;
      const y = 0.25 + Math.random() * 3.4;
      positions[i * 3] = Math.cos(ang) * rad;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(ang) * rad;

      this._moteSeeds[i * 3] = ang;
      this._moteSeeds[i * 3 + 1] = rad;
      this._moteSeeds[i * 3 + 2] = 0.25 + Math.random() * 0.55;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const tex = createRadialGlowTexture('rgba(235, 250, 255, 0.95)', 'rgba(120, 225, 255, 0)');
    const mat = new THREE.PointsMaterial({
      map: tex,
      color: 0xffffff,
      size: 0.14,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.motes = new THREE.Points(geo, mat);
    this.root.add(this.motes);
  }

  _bindPointer() {
    if (!this.domElement) return;

    this._onPointerDown = (e) => {
      if (!this.active) return;
      if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
      this._dragging = true;
      this._ptrId = e.pointerId;
      this._lastX = e.clientX;
      this.yawVel = 0;
      this.autoSpinPauseT = 2.6;
      if (this.domElement.setPointerCapture) {
        try {
          this.domElement.setPointerCapture(e.pointerId);
        } catch (_) {}
      }
    };

    this._onPointerMove = (e) => {
      if (!this.active || !this._dragging || e.pointerId !== this._ptrId) return;
      const dx = e.clientX - this._lastX;
      this._lastX = e.clientX;
      const deltaYaw = dx * 0.0085;
      this.yaw += deltaYaw;
      this.yawVel = deltaYaw * 18;
      this.autoSpinPauseT = 2.6;
    };

    this._onPointerUp = (e) => {
      if (!this._dragging || (this._ptrId !== null && e.pointerId !== this._ptrId)) return;
      this._dragging = false;
      this._ptrId = null;
    };

    this.domElement.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerUp);
  }

  setActive(active, anchorPos = null) {
    this.active = Boolean(active);
    this.root.visible = this.active;
    if (this.active) {
      if (anchorPos) {
        this.root.position.set(anchorPos.x, anchorPos.y + 0.52, anchorPos.z);
      }
      this.yaw = -0.48;
      this.yawVel = 0;
      this.autoSpinPauseT = 0.8;
      this.bounceScale = 1.0;
      this.bounceVel = 0;
    } else {
      this._dragging = false;
      this._ptrId = null;
    }
  }

  /** Trigger a snappy scale-bounce & neon ring flash whenever the player swaps an item! */
  triggerSwapBounce() {
    this.bounceScale = 0.88;
    this.bounceVel = 3.6;
    this.ringFlash = 1.0;
  }

  update(dt, rider, camera, vehicleKey = 'board') {
    if (!this.active) return;
    const stepDt = Math.min(dt || 0.016, 0.05);
    this.time += stepDt;

    // Elevate turntable & rider cleanly above the sloped summit snow so pedestal & vehicle never clip
    const stageY = rider.root.position.y + 0.52;
    this.root.position.set(rider.root.position.x, stageY, rider.root.position.z);
    rider.root.position.y = stageY;

    // Smooth drag inertia + gentle auto-turntable spin
    if (!this._dragging) {
      if (Math.abs(this.yawVel) > 0.002) {
        this.yaw += this.yawVel * stepDt;
        this.yawVel *= Math.exp(-6.5 * stepDt);
      }
      if (this.autoSpinPauseT > 0) {
        this.autoSpinPauseT = Math.max(0, this.autoSpinPauseT - stepDt);
      } else {
        this.yaw += 0.28 * stepDt;
      }
    }

    // Rotate rider to face camera (front is -Z, so +PI faces +Z camera) + turntable yaw
    rider.root.rotation.set(0, Math.PI + this.yaw, 0);
    this.turntableRingGroup.rotation.y = this.yaw;

    // Snappy spring scale-bounce on swap
    const springK = 190;
    const springDamp = 15;
    this.bounceVel += ((1.0 - this.bounceScale) * springK - this.bounceVel * springDamp) * stepDt;
    this.bounceScale = Math.max(0.76, Math.min(1.16, this.bounceScale + this.bounceVel * stepDt));
    rider.root.scale.setScalar(BASE_RIDER_SCALE * this.bounceScale);

    // Animate glowing neon rings + swap pulse halo (crisp selective bloom without glare)
    const breath = Math.sin(this.time * 2.6) * 0.14;
    this.ringFlash = Math.max(0, this.ringFlash - stepDt * 2.6);
    this.cyanRingMat.emissiveIntensity = 1.38 + breath + this.ringFlash * 1.1;
    this.magentaRingMat.emissiveIntensity = 1.28 - breath * 0.5 + this.ringFlash * 0.9;

    if (this.ringFlash > 0.01) {
      const p = 1 - this.ringFlash;
      this.pulseRing.visible = true;
      this.pulseRing.scale.setScalar(1.0 + p * 0.42);
      this.pulseRingMat.opacity = this.ringFlash * 0.55;
    } else {
      this.pulseRing.visible = false;
    }

    // Drift floating snow motes softly around the pedestal
    const posAttr = this.motes.geometry.attributes.position;
    const arr = posAttr.array;
    const count = posAttr.count;
    for (let i = 0; i < count; i++) {
      const baseAng = this._moteSeeds[i * 3];
      const rad = this._moteSeeds[i * 3 + 1];
      const spd = this._moteSeeds[i * 3 + 2];
      const ang = baseAng + this.time * 0.16 * spd;
      arr[i * 3] = Math.cos(ang) * rad;
      arr[i * 3 + 2] = Math.sin(ang) * rad;
      let y = arr[i * 3 + 1] + stepDt * (0.24 * spd);
      if (y > 3.7) y = 0.2;
      arr[i * 3 + 1] = y;
    }
    posAttr.needsUpdate = true;

    // Frame camera cleanly: full glowing pedestal + character sit in open left-center, NEVER clipped!
    const aspect = camera.aspect || 16 / 9;
    const isDesktopWide = aspect >= 1.12;
    const isWideVehicle = vehicleKey === 'bike' || vehicleKey === 'wing';

    const dist = (isDesktopWide ? 6.85 : 7.4) + (isWideVehicle ? 0.45 : 0);
    // Positive X shifts camera & lookAt to the right -> places the rider cleanly in the left-center ~35% of viewport!
    const shiftRight = isDesktopWide ? 1.08 : 0.0;
    const camHeight = isDesktopWide ? 2.02 : 2.15;
    const lookY = isDesktopWide ? 0.98 : 0.72;

    const targetCamX = this.root.position.x + shiftRight;
    const targetCamY = this.root.position.y + camHeight;
    const targetCamZ = this.root.position.z + dist;

    const smooth = 1 - Math.exp(-9 * stepDt);
    camera.position.x += (targetCamX - camera.position.x) * smooth;
    camera.position.y += (targetCamY - camera.position.y) * smooth;
    camera.position.z += (targetCamZ - camera.position.z) * smooth;

    camera.lookAt(
      this.root.position.x + shiftRight,
      this.root.position.y + lookY,
      this.root.position.z
    );
    camera.rotation.z = 0;

    const targetFov = isDesktopWide ? 40 : 45;
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov += (targetFov - camera.fov) * smooth;
      camera.updateProjectionMatrix();
    }
  }

  /** Snap camera immediately into lobby framing (zero slide-in delay). */
  snapCamera(rider, camera, vehicleKey = 'board') {
    const stageY = rider.root.position.y + 0.52;
    this.root.position.set(rider.root.position.x, stageY, rider.root.position.z);
    if (!camera) return;
    const aspect = camera.aspect || 16 / 9;
    const isDesktopWide = aspect >= 1.12;
    const isWideVehicle = vehicleKey === 'bike' || vehicleKey === 'wing';
    const dist = (isDesktopWide ? 6.85 : 7.4) + (isWideVehicle ? 0.45 : 0);
    const shiftRight = isDesktopWide ? 1.08 : 0.0;
    const camHeight = isDesktopWide ? 2.02 : 2.15;
    const lookY = isDesktopWide ? 0.98 : 0.72;

    camera.position.set(
      this.root.position.x + shiftRight,
      this.root.position.y + camHeight,
      this.root.position.z + dist
    );
    camera.lookAt(
      this.root.position.x + shiftRight,
      this.root.position.y + lookY,
      this.root.position.z
    );
    camera.rotation.z = 0;
    camera.fov = isDesktopWide ? 40 : 45;
    camera.updateProjectionMatrix();
  }
}
