// APEX DROP — Render backend selector.
//
// src/main.js talks to one RenderBackend object and never to a concrete renderer. Two exist:
//   legacy  the original renderer (src/render/*.js), the default
//   next    the AAA renderer under src/render/next/, opt-in with ?gfx=next
// Each is a dynamic import so a player downloads only the backend they run.
//
// RenderBackend interface (see src/render/legacy/backend.js for the reference implementation):
//   kind, renderer, scene, camera
//   world      { update(game, dt), terrain }           course features + environment
//   rivals     { update(game, dt) }                     remote riders
//   tracks     { update(game, riderPos, dt), clear() }  carve tracks
//   particles  { burst(...), emitContinuous(...), update(dt, camera, game) }
//   resize(w, h)
//   initWorld(game)          after the sim exists, before the local rider is built
//   initActors()             after the local rider is built
//   adoptRider(rider)        let the backend adapt the local rider's materials
//   resetForRun(game, bestDist), setTerrain(game)
//   updateLighting(cameraPos, biomeInfo, riderPos)
//   setApexIntensity(k)
//   render()
//   optional: whenReady() -> Promise, shotWarmup(game, rider, spec) -> Promise

export function getRenderBackendKind(search = '') {
  const params = withQueryDefaults(new URLSearchParams(search));
  return params.get('gfx') === 'next' ? 'next' : 'legacy';
}

/**
 * A build hosted where the URL can't carry a query (the claude.ai artifact test build) sets
 * window.__apexQueryDefaults = 'gfx=next&...' before the game loads; the page's own query wins.
 */
export function withQueryDefaults(params) {
  const d = typeof window !== 'undefined' && window.__apexQueryDefaults;
  if (d) for (const [k, v] of new URLSearchParams(d)) if (!params.has(k)) params.set(k, v);
  return params;
}

export async function createRenderBackend(kind, ctx) {
  const mod =
    kind === 'next'
      ? await import('./next/backend.js')
      : await import('./legacy/backend.js');
  return mod.createBackend(ctx);
}
