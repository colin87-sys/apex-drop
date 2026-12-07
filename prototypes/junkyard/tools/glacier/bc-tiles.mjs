// S7 dense: triangle count of every level-0 tile over the backcountry window (the tiles test caps a tile at 9,000). usage: node tools/glacier/bc-tiles.mjs
process.env.JJ_MAP = 'glacier';
const TB = await import('../../src/render/tilebuild.js');
export function bcTiles(x0 = -576, x1 = -192, z0 = 704, z1 = 1280) {
  const out = [];
  for (let z = z0; z < z1; z += 64) for (let x = x0; x < x1; x += 64) { const a = TB.runToEnd(TB.buildTile(x, z)); out.push({ x, z, triangles: a.triangles, samples: a.samples }); }
  return out;
}
if (process.argv[1] && process.argv[1].endsWith('bc-tiles.mjs')) {
  const t = bcTiles();
  t.sort((a, b) => b.triangles - a.triangles);
  console.log('tiles', t.length, 'max', t[0].triangles, 'sum', t.reduce((s, a) => s + a.triangles, 0));
  console.log(t.slice(0, 12).map((a) => `${a.x},${a.z}:${a.triangles}`).join(' '));
}
