// Map selection. Junkyard Jam has four maps: 'junkyard' (the default), 'glacier', 'indy540' (540 INDY) and 'frozenwood' (FROZEN WOOD). The id is resolved once at load
// (every park module caches its data at import), so changing maps reloads the page.
// Precedence: env JJ_MAP (Node tests and tools) or globalThis.JJ_MAP, then a worker name 'jj-map:<id>' (the tile
// worker has no page URL and no storage), then ?map=<id> (also written to storage), then storage, then 'junkyard'.
export const MAPS = ['junkyard', 'glacier', 'indy540', 'frozenwood', 'peakpark', 'maplepetrov', 'threelines'];
export const MAP_LABEL = { junkyard: 'JUNKYARD', glacier: 'GLACIER', indy540: '540 INDY', frozenwood: 'FROZEN WOOD', peakpark: 'PEAK PARK', maplepetrov: 'MAPLE & PETROV', threelines: 'THREE LINES' };
// PEAK PARK and MAPLE & PETROV are THREE LINES cut in two (docs-plan/MAP_SPLIT_STREAMING.md): the same code and the same data, each map with its own lines
// and ground. The family is the map whose code a map runs (layout, real-map data, props, look); the id itself keeps its own saves and progress.
export const FAMILY = { peakpark: 'threelines', maplepetrov: 'threelines' };
export const familyOf = (id) => FAMILY[id] || id;
// THREE LINES (all three lines from one hub) is left out of the map menu and the map chip's cycle; a link (?map=threelines) still opens it (the tools and
// tests ride it, and it is the side-by-side reference for the two cut maps)
export const MENU_HIDDEN = new Set(['threelines']);
export const MENU_MAPS = MAPS.filter((id) => !MENU_HIDDEN.has(id));
export const labelOf = (id) => MAP_LABEL[id] || String(id).toUpperCase();
/** The map menu's card for each map (src/ui/mapMenu.js): a one-line description and an accent. A map without a row still gets a card (its label, a rotating accent). */
export const MAP_INFO = {
  junkyard: { blurb: 'Scrapyard snow park, three terraces', accent: '#FF2E88' },
  glacier: { blurb: 'The Glacier, rebuilt from the game', accent: '#19D3F3' },
  indy540: { blurb: 'Slopestyle course, start to finish', accent: '#FFC21A' },
  frozenwood: { blurb: 'Free ride: forest, villages, four lifts', accent: '#B6F01E' },
  peakpark: { blurb: 'Big airs from the hub to the bottom lift', accent: '#FF4FA3' },
  maplepetrov: { blurb: 'One hub, two lines: park and street', accent: '#FF7A1A' },
  threelines: { blurb: 'One hub, three real lines: air, park, street', accent: '#FF7A1A' },
};
const ACCENTS = ['#FF2E88', '#19D3F3', '#FFC21A', '#B6F01E', '#FF4FA3', '#FF7A1A', '#FF7A1A'];
export const infoOf = (id) => ({ id, label: labelOf(id), blurb: '', accent: ACCENTS[Math.max(0, MAPS.indexOf(id)) % ACCENTS.length], ...(MAP_INFO[id] || {}) });
export const MAP_KEY = 'junkyard-jam-map';
const WORKER_PREFIX = 'jj-map:';
const valid = (id) => (MAPS.includes(id) ? id : null);

export function resolveMap({ env, workerName, search, hash, storage } = {}) {
  if (valid(env)) return env;
  if (typeof workerName === 'string' && workerName.startsWith(WORKER_PREFIX)) {
    const id = valid(workerName.slice(WORKER_PREFIX.length));
    if (id) return id;
  }
  let fromUrl = null;
  try {
    const v = new URLSearchParams(search || '').get('map');
    fromUrl = valid(v);
  } catch (e) { fromUrl = null; }
  // a framed page (an artifact viewer) may pass only a plain #name: '#glacier' or '#map-glacier'
  if (!fromUrl && typeof hash === 'string') fromUrl = valid(hash.replace(/^#(map-)?/, ''));
  if (fromUrl) {
    try { storage?.setItem(MAP_KEY, fromUrl); } catch (e) { /* private mode */ }
    return fromUrl;
  }
  try {
    const s = valid(storage?.getItem(MAP_KEY));
    if (s) return s;
  } catch (e) { /* private mode */ }
  return 'junkyard';
}

const safe = (f) => { try { return f(); } catch (e) { return undefined; } };
const inPage = typeof window !== 'undefined' && typeof location !== 'undefined';

export const MAP_ID = resolveMap({
  env: safe(() => (typeof process !== 'undefined' ? process.env?.JJ_MAP : undefined)) || safe(() => globalThis.JJ_MAP),
  workerName: safe(() => (typeof self !== 'undefined' ? self.name : undefined)),
  search: inPage ? safe(() => location.search) : undefined,
  hash: inPage ? safe(() => location.hash) : undefined,
  storage: inPage ? safe(() => localStorage) : undefined,
});
/** In the snow tile worker (render/tileWorker.js; JJ_TILE_WORKER=1 in Node, to test it): a map module may leave out what the snow never reads
 *  (render-only meshes, solid scenery, route guidance), docs-plan/MAP_SPLIT_STREAMING.md 3.4. */
export const IN_TILE_WORKER = safe(() => typeof process !== 'undefined' && process.env?.JJ_TILE_WORKER === '1') || safe(() => typeof window === 'undefined' && typeof self !== 'undefined' && String(self.name || '').startsWith(WORKER_PREFIX)) || false;
/** The family of the chosen map (FAMILY): 'threelines' on PEAK PARK and MAPLE & PETROV. */
export const MAP_FAMILY = familyOf(MAP_ID);

/** Switch maps from the UI: store the other id and reload (every park module caches at load).
 *  When the choice was stored, a plain reload is enough (and works in a framed page that cannot take a new query);
 *  otherwise the address carries it: ?map= on a normal page, #map-<id> when the page is framed. */
export function setMapAndReload(id) {
  if (!inPage || !valid(id)) return;
  let stored = false;
  try { localStorage.setItem(MAP_KEY, id); stored = localStorage.getItem(MAP_KEY) === id; } catch (e) { /* private mode */ }
  try { sessionStorage.setItem('jj-map-switched', id); } catch (e) { /* private mode */ } // the map menu opens again on arrival, on the spawn list (game.js)
  try {
    const u = new URL(location.href);
    u.searchParams.delete('map');
    u.hash = `map-${id}`; // wins over a stale stored choice on the next load, and shows in the link
    if (stored) { history.replaceState(null, '', u.toString()); location.reload(); return; }
    location.href = u.toString();
    location.reload();
  } catch (e) { location.reload(); }
}
/** The next map in MAPS (wrapping): the map chip cycles junkyard > glacier > 540 INDY > frozen wood > junkyard. */
export const NEXT_MAP = (id) => MENU_MAPS[(MENU_MAPS.indexOf(id) + 1) % MENU_MAPS.length];
export const OTHER_MAP = NEXT_MAP; // kept for the old name
