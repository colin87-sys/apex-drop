// The Glacier's own spawn points, as the real game has them (Shredders, Shredders_Data/level2, the main world scene: the
// GameObjects under SPAWNS/ named SPAWN_GLACIER_*, each with the game's Spawn component; caption = its FallbackCaption,
// i2 = its localisation key). `world` is the transform's position (x east, y up, z north) and `yaw` its facing in degrees
// (Unity, clockwise from north), read with UnityPy and checked against our heightmap: every y is within 0.4 m of the snow.
// `px, pz, heading` are the same points in this map's frame (heightfield.js worldToMap; heading 0 = +pz, down the map),
// so the rider starts where the game puts you, facing the way the game faces you (every one faces downhill).
// The game's own snowmobile stops (LIFTS/Glacier_Snowmobile_*) are not spawns and are not listed.
// `start` is this prototype's own crest start (play.js START), kept first as the default.
export const GLACIER_SPAWNS = [
  { id: 'start', name: 'Start row', sub: 'our crest start (default)', px: -30, pz: -112, heading: 0, game: null },
  { id: 'top', name: 'Glacier Top', sub: 'by the lift top station', px: 0.7, pz: -11.4, heading: -149.6, game: { go: 'SPAWN_GLACIER_TOP', caption: 'Side', i2: 'Spawns/Glacier/Top', world: [4024.11, 840.8, -2952.31], yaw: 136.7 } },
  { id: 'pipe', name: 'Pipe', sub: 'top of the halfpipe ridge', px: -89.9, pz: -55.5, heading: 8.6, game: { go: 'SPAWN_GLACIER_PIPE', caption: 'Pipe', i2: 'Spawns/Park2024/Peak', world: [4041.14, 821.62, -3051.64], yaw: -65.1 } },
  { id: 'bx', name: 'Boardercross', sub: 'the boardercross start', px: 146.0, pz: 352.5, heading: -50.1, game: { go: 'SPAWN_GLACIER_BOARDERCROSS', caption: 'Boardercross', i2: 'Spawns/Park2024/Boardercross', world: [3715.49, 590.66, -2710.99], yaw: -123.8 } },
  { id: 'peak', name: 'Glacier Peak', sub: 'right side, above the mid park', px: 286.4, pz: 428.9, heading: 35.5, game: { go: 'SPAWN_GLACIER_PEAK', caption: 'Side', i2: 'Spawns/Glacier/Peak', world: [3681.45, 630.71, -2554.81], yaw: -38.2 } },
  { id: 'backcountry', name: 'Backcountry', sub: 'far left, low down', px: -767.1, pz: 1449.6, heading: 40.0, game: { go: 'SPAWN_GLACIER_BACKCOUNTRY', caption: 'Backcountry', i2: 'Spawns/Glacier/Backcountry', world: [2406.66, 522.01, -3280.48], yaw: -33.7 } },
];
export const SPAWN_KEY = 'junkyard-jam-glacier-spawn';
const DEG = Math.PI / 180;

/** The chosen spawn's id: ?spawn=<id> (also saved), else the saved choice, else 'start'. */
export function chosenSpawnId({ search, storage } = {}) {
  const ok = (id) => (GLACIER_SPAWNS.some((s) => s.id === id) ? id : null);
  let id = null;
  try { id = ok(new URLSearchParams(search || '').get('spawn')); } catch (e) { id = null; }
  if (id) { try { storage?.setItem(SPAWN_KEY, id); } catch (e) { /* private mode */ } return id; }
  try { id = ok(storage?.getItem(SPAWN_KEY)); } catch (e) { id = null; }
  return id || 'start';
}

/** A spawn as the rider reads it ({ x, z, y, heading } in radians), with groundAt for y. */
export const spawnPoint = (s, groundAt) => ({ id: s.id, x: s.px, z: s.pz, y: groundAt(s.px, s.pz), heading: s.heading * DEG });
