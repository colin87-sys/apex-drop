// The playable riders (project-files characters/README.md): the roster the rider select shows (src/ui/riderSelect.js),
// and the saved choice. Pure data and storage: no three.js, no DOM (tests/riders.test.mjs).
//
//   preview  a static turntable model (the Tripo HD mesh, its 4K texture cut to 1024: about 0.45 MB each)
//   model    the rigged, game-ready GLB (Mixamo skeleton, texture cut to 1024: about 1.4 MB), driven by the game's poses
//            (src/render/riggedRider.js); null, a failed load or ?rigged=0 rides the procedural rider in the rider's
//            colours (RIDER_SKINS in src/render/skins.js) instead
import { RIDER_SKINS } from '../render/skins.js';

export const RIDER_KEY = 'junkyard-jam-rider';
export const DEFAULT_RIDER = 'kai';

const asset = (f) => `assets/riders/${f}`;
export const RIDERS = [
  { id: 'kai', name: 'KAI WALKER', tag: 'THE SHOWBOAT', accent: '#FF5A1F',
    line: 'Grins through every slam, headphones up, and calls his trick before he drops in.' },
  { id: 'mia', name: 'MIA LANE', tag: 'THE CHARMER', accent: '#FF2E88',
    line: 'Cat ears, a belt of charms and the smoothest butters in the park. Never stops winking.' },
  { id: 'dane', name: 'DANE MERCER', tag: 'THE PATROLLER', accent: '#2F66FF',
    line: 'Ski patrol on weekdays, rail killer on weekends. Carries a shovel, just in case.' },
  { id: 'luna', name: 'LUNA HAYES', tag: 'THE FILMER', accent: '#9A38F0',
    line: 'Films every line on her chest cam and only posts the ones nobody else could land.' },
  { id: 'freya', name: 'FREYA LUND', tag: 'THE ICE QUEEN', accent: '#E0123C',
    line: 'Grew up on Nordic glaciers. Quiet, precise, and never misses a landing.' },
].map((r) => ({ ...r, skin: r.id, colours: RIDER_SKINS[r.id], face: asset(`${r.id}_face.jpg`), preview: asset(`${r.id}_preview.glb`), model: asset(`${r.id}_rigged.glb`) }));

export const riderById = (id) => RIDERS.find((r) => r.id === id) || null;

/** The saved rider's id (the default when none or unknown). Never throws. */
export function loadRider(storage = globalThis.localStorage) {
  try { const v = storage && storage.getItem(RIDER_KEY); return riderById(v) ? v : DEFAULT_RIDER; } catch { return DEFAULT_RIDER; }
}
/** True once the player has picked a rider on this device. */
export function hasPicked(storage = globalThis.localStorage) {
  try { return !!(storage && riderById(storage.getItem(RIDER_KEY))); } catch { return false; }
}
export function saveRider(id, storage = globalThis.localStorage) {
  if (!riderById(id)) return false;
  try { storage && storage.setItem(RIDER_KEY, id); return true; } catch { return false; }
}
/** The roster index `step` places from `id`, wrapping. */
export function stepRider(id, step) {
  const i = Math.max(0, RIDERS.findIndex((r) => r.id === id));
  return RIDERS[(i + step + RIDERS.length * 8) % RIDERS.length].id;
}
