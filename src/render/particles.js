// APEX DROP — High-Performance Pooled 3D Particle & Trail FX System

import * as THREE from 'three';

const MAX_PARTICLES = 360;

export class ParticleSystem {
  constructor(scene) {
    this.pool = [];
    this.cursor = 0;

    const geo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.mesh = new THREE.InstancedMesh(geo, mat, MAX_PARTICLES);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;

    this.dummy = new THREE.Object3D();
    this.tmpColor = new THREE.Color();

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.pool.push({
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
        gravity: 16,
        spin: 0,
        r: 1,
        g: 1,
        b: 1,
      });
      this.dummy.scale.set(0, 0, 0);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, this.tmpColor.setRGB(1, 1, 1));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    scene.add(this.mesh);
  }

  spawn({ x, y, z, vx, vy, vz, color = 0xffffff, size = 1, life = 0.55, gravity = 14, spin = 4 }) {
    const p = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % MAX_PARTICLES;
    p.alive = true;
    p.life = life;
    p.maxLife = life;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.size = Math.min(1.35, size);
    p.gravity = gravity;
    p.spin = spin;
    this.tmpColor.set(color);
    p.r = this.tmpColor.r;
    p.g = this.tmpColor.g;
    p.b = this.tmpColor.b;
  }

  burst(x, y, z, count, { color = 0xffffff, speed = 8, up = 6, size = 0.9, life = 0.55, gravity = 18 } = {}) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.75) * speed;
      // Bias Z gently forward/sideways so particles never fly straight into the chase camera lens!
      const vz = Math.min(2.0, Math.sin(ang) * spd * 0.5 - 3.5);
      this.spawn({
        x: x + (Math.random() - 0.5) * 0.7,
        y: y + Math.random() * 0.6,
        z: z - 0.4 + (Math.random() - 0.5) * 0.6,
        vx: Math.cos(ang) * spd,
        vy: up * (0.35 + Math.random() * 0.8),
        vz,
        color,
        size: size * (0.55 + Math.random() * 0.55),
        life: life * (0.65 + Math.random() * 0.45),
        gravity,
        spin: (Math.random() - 0.5) * 14,
      });
    }
  }

  emitContinuous(game, riderPos, dt) {
    const surface = game.getBiomeInfo().biome.surface;
    const sprayColor = surface === 'dirt' ? 0xe07b39 : surface === 'ice' ? 0xb5f0ff : 0xf4faff;

    // 1. Snow powder spray / Terracotta dirt dust plumes behind rider!
    if (game.mode === 'ground' && game.speed > 18) {
      const count = game.carveIntensity > 0.35 ? 3 : 1;
      for (let i = 0; i < count; i++) {
        this.spawn({
          x: riderPos.x + (Math.random() - 0.5) * 0.7,
          y: riderPos.y + 0.15,
          z: riderPos.z + 0.8,
          vx: -game.steerSmooth * 5.5 + (Math.random() - 0.5) * 3.2,
          vy: 2.2 + Math.random() * 3.5 + game.carveIntensity * 2.5,
          vz: 6 + Math.random() * 5,
          color: sprayColor,
          size: surface === 'dirt' ? 1.65 : 1.25,
          life: 0.42,
          gravity: 11,
        });
      }
    }

    // 2. Electric cyan/gold sparks when grinding a Flow Rail!
    if (game.mode === 'rail') {
      for (let i = 0; i < 4; i++) {
        this.spawn({
          x: riderPos.x + (Math.random() - 0.5) * 0.3,
          y: riderPos.y + 0.08,
          z: riderPos.z + 0.2,
          vx: (Math.random() - 0.5) * 11,
          vy: 2.5 + Math.random() * 5.5,
          vz: 8 + Math.random() * 6,
          color: i % 2 === 0 ? 0x00f5ff : 0xffe44d,
          size: 0.65,
          life: 0.32,
          gravity: 18,
        });
      }
    }

    // 3. Blazing Nitro Boost / APEX Overdrive jet trail!
    if (game.boosting || game.apexActiveT > 0) {
      const flameCol = game.apexActiveT > 0 ? (Math.random() > 0.45 ? 0xffb800 : 0xff3b5c) : 0x00e5ff;
      for (let i = 0; i < 3; i++) {
        this.spawn({
          x: riderPos.x + (Math.random() - 0.5) * 0.55,
          y: riderPos.y + 0.65 + (Math.random() - 0.5) * 0.3,
          z: riderPos.z + 1.0,
          vx: (Math.random() - 0.5) * 2.2,
          vy: (Math.random() - 0.5) * 1.8,
          vz: 14 + Math.random() * 8,
          color: flameCol,
          size: game.apexActiveT > 0 ? 1.4 : 1.0,
          life: 0.26,
          gravity: 0,
        });
      }
    }

    // 4. Twin glowing wingtip vortex trails in Wingsuit air flight!
    if (game.vehicle === 'wing' && game.mode === 'air') {
      const col = game.proximityActive ? 0xffd000 : 0x10ff96;
      for (const sx of [-1.55, 1.55]) {
        this.spawn({
          x: riderPos.x + sx,
          y: riderPos.y + 0.72,
          z: riderPos.z + 0.5,
          vx: 0,
          vy: 0,
          vz: 12,
          color: col,
          size: 0.55,
          life: 0.35,
          gravity: 0,
        });
      }
    }
  }

  update(dt) {
    let anyChanged = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.pool[i];
      if (!p.alive) continue;
      anyChanged = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.alive = false;
        this.dummy.scale.set(0, 0, 0);
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }

      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      const t = p.life / p.maxLife;
      const sc = p.size * t;
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.rotation.set(p.life * p.spin, p.life * p.spin * 0.7, 0);
      this.dummy.scale.set(sc, sc, sc);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, this.tmpColor.setRGB(p.r, p.g, p.b));
    }

    if (anyChanged) {
      this.mesh.instanceMatrix.needsUpdate = true;
      if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    }
  }
}
