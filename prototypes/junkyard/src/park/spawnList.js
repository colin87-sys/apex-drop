// Every map's spawn points in one shape, for the map menu (src/ui/mapMenu.js) and game.js:
//   [{ id, name, sub, px, pz, heading (radians) }], the first one the map's default start.
// Where they come from, in order, so a new map needs no work here:
//   1. the Glacier: its own list (layout/glacier/spawns.js, the game's SPAWN_GLACIER_* points)
//   2. a layout that exports SPAWNS ({ label, x, z, heading }, as Frozen Wood does): those, named from their labels
//   3. map 1 (junkyard): the summit pad and the Scrap Garden deck
//   4. any other map: its start (PARK.SPAWN)
// The choice is saved per map (`junkyard-jam-spawn-<map>`; the Glacier keeps its older key), and ?spawn=<id> picks one.
import { GLACIER_SPAWNS, SPAWN_KEY as GLACIER_KEY } from './layout/glacier/spawns.js';

const DEG = Math.PI / 180;
export const spawnKey = (mapId) => (mapId === 'glacier' ? GLACIER_KEY : `junkyard-jam-spawn-${mapId}`);

/** 'LIFT (4) top' -> 'Lift 4 top', 'SOFTPEAK_TOP' -> 'Softpeak top', 'default' -> 'Start'. */
export function spawnName(label) {
  const s = String(label || '').replace(/[()]/g, '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  if (!s || s === 'default') return 'Start';
  return s[0].toUpperCase() + s.slice(1);
}
const slug = (label) => String(label || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'start';

/** The spawn list for `mapId`. `layoutSpawns`: the layout's SPAWNS; `park`: the layout's PARK ({ SPAWN, GARDEN_SPAWN }). */
export function spawnsOf(mapId, { layoutSpawns = [], park = null } = {}) {
  if (mapId === 'glacier') return GLACIER_SPAWNS.map((s) => ({ id: s.id, name: s.name, sub: s.sub, px: s.px, pz: s.pz, heading: s.heading * DEG }));
  if (layoutSpawns && layoutSpawns.length) {
    const out = [];
    for (const s of layoutSpawns) {
      // (two labels on one point, as Frozen Wood's default and the lift that tops out there: the first is kept)
      if (out.some((o) => Math.hypot(o.px - s.x, o.pz - s.z) < 3)) continue;
      let id = out.length ? slug(s.label) : 'start';
      while (out.some((o) => o.id === id)) id += '-2';
      out.push({ id, name: out.length ? spawnName(s.label) : (s.name || 'Start'), sub: out.length ? (s.sub || '') : 'the default start', px: s.x, pz: s.z, heading: s.heading || 0 });
    }
    return out;
  }
  const S = park?.SPAWN || { px: 0, pz: 0, heading: 0 };
  const list = [{ id: 'start', name: mapId === 'junkyard' ? 'Summit pad' : 'Start', sub: mapId === 'junkyard' ? 'top of the hill (default)' : 'the start gate', px: S.px, pz: S.pz, heading: S.heading || 0 }];
  const G = park?.GARDEN_SPAWN;
  if (mapId === 'junkyard' && G && Math.hypot(G.px - S.px, G.pz - S.pz) > 3) list.push({ id: 'garden', name: 'Scrap Garden', sub: 'the old start deck', px: G.px, pz: G.pz, heading: G.heading || 0 });
  return list;
}

/** The chosen spawn's id for `mapId`: ?spawn=<id> (also saved), else the saved choice, else the first. */
export function chosenSpawn(mapId, spawns, { search, storage } = {}) {
  const ok = (id) => (spawns.some((s) => s.id === id) ? id : null);
  let id = null;
  try { id = ok(new URLSearchParams(search || '').get('spawn')); } catch (e) { id = null; }
  if (id) { try { storage?.setItem(spawnKey(mapId), id); } catch (e) { /* private mode */ } return id; }
  try { id = ok(storage?.getItem(spawnKey(mapId))); } catch (e) { id = null; }
  return id || spawns[0]?.id || 'start';
}

/** A spawn as the rider reads it: { id, x, z, y, heading }. */
export const spawnAt = (s, groundAt) => ({ id: s.id, x: s.px, z: s.pz, y: groundAt(s.px, s.pz), heading: s.heading });
