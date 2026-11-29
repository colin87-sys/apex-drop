// APEX DROP next — effects: spray, dust, jet trails, carve tracks, ambient particles (WS10).
//
// WS0 adapter: legacy TrailTracks + ParticleSystem, tagged 'legacyFx'. WS10 replaces them; keep
// the interface used by src/main.js:
//   tracks:    update(game, riderPos, dt), clear()
//   particles: burst(x, y, z, count, opts), emitContinuous(game, riderPos, dt),
//              update(dt, camera, game)

import { TrailTracks } from '../../tracks.js';
import { ParticleSystem } from '../../particles.js';

function captureAdded(scene, build, category) {
  const before = new Set(scene.children);
  const obj = build();
  for (const c of scene.children) if (!before.has(c)) c.userData.budget = category;
  return obj;
}

export function createFx(ctx) {
  const tracks = captureAdded(ctx.scene, () => new TrailTracks(ctx.scene), 'legacyFx');
  const particles = captureAdded(ctx.scene, () => new ParticleSystem(ctx.scene), 'legacyFx');
  return { tracks, particles };
}
