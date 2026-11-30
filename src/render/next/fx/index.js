// APEX DROP next — effects (WS10): toy-world spray, dust, landing rings, jet trails, sparkles,
// speed lines and carve trenches. Replaces the legacy TrailTracks + ParticleSystem adapter.
//
// Draws (all tagged userData.budget = 'fx', no shadow pass, no extra scene pass, no depth reads):
//   puffs     1  InstancedMesh, lit toon blob (80 tris x live puffs, cap 288)
//   bits      1  InstancedMesh, flat stars/diamonds (8 tris x live bits, cap 420)
//   ribbons   1  jet trails, local + 6 remote wingsuits (896 tris)
//   streaks   1  speed lines in camera space (only at speed)
//   trench    1  multiply-blended carve band (only while one is live)
// Interface kept for src/main.js and shots.js:
//   tracks:    update(game, riderPos, dt), clear()
//   particles: burst(x, y, z, count, opts), emitContinuous(game, riderPos, dt),
//              update(dt, camera, game)
// plus setLocalRider(rider) (trail accent colour) and warmup(game, riderPos, camera) for staged
// shots, which replays the last ~0.9 s of riding so a still frame shows the effects in flight.

import * as THREE from 'three';
import { ToyParticles } from './system.js';
import { CarveTrench } from './trench.js';

export function createFx(ctx) {
  const particles = new ToyParticles(ctx);
  const tracks = new CarveTrench(ctx.scene, ctx.ground || null);
  const _p = new THREE.Vector3();
  let saved = new Float64Array(64);

  function warmup(game, riderPos, camera, seconds = 0.9) {
    if (!game || !game.terrain) return;
    const t = game.terrain;
    const dt = 1 / 60;
    const steps = Math.max(1, Math.round(seconds / dt));
    const s0 = game.s;
    const u = game.u;
    const speed = game.speed || 0;
    const rivals = game.rivals || [];
    if (saved.length < rivals.length) saved = new Float64Array(rivals.length);
    for (let i = 0; i < rivals.length; i++) saved[i] = rivals[i].s;
    const air = game.mode !== 'ground';
    const ref = (s) => (air ? t.baseY(s) + t.crossOffset(s, u) : t.groundY(s, u));
    const ox = riderPos.x - (t.centerX(s0) + u);
    const oy = riderPos.y - ref(s0);
    particles.clear();
    tracks.clear();
    try {
      for (let i = 0; i < steps; i++) {
        const back = (steps - 1 - i) * dt;
        const s = s0 - speed * back;
        game.s = s;
        for (let k = 0; k < rivals.length; k++) rivals[k].s = saved[k] - (rivals[k].speed || 0) * back;
        _p.set(t.centerX(s) + u + ox, ref(s) + oy, -s);
        tracks.update(game, _p, dt);
        particles.emitContinuous(game, _p, dt);
        particles.update(dt, camera, game);
      }
    } finally {
      game.s = s0;
      for (let k = 0; k < rivals.length; k++) rivals[k].s = saved[k];
    }
  }

  return {
    tracks,
    particles,
    warmup,
    setLocalRider: (rider) => particles.setLocalRider(rider),
  };
}
