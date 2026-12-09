// The trail tools' map table: how to load a map's trail adapter. A later map adds one row (and its adapter file src/park/layout/<map>/trail.js).
export const TRAIL_MAPS = {
  threelines: { adapter: '../../src/park/layout/threelines/trail.js', data: 'src/park/layout/threelines/data/trail_census.js', lines: ['peak', 'maple', 'petrov'] },
};
export async function loadMap(map) {
  const m = TRAIL_MAPS[map]; if (!m) throw new Error(`no trail adapter for map "${map}" (tools/trail/maps.mjs)`);
  process.env.JJ_MAP = map;
  const adapter = await import(m.adapter);
  return { ...m, map, adapter };
}
