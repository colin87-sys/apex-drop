// THREE LINES: Shredders' own ground surfaces (layout/threelines/surfaceMap.js, tools/threelines/surface_map.py).
//   S1 the map decodes (the hub pad is groomed)
//   S2 the three lines ride on the game's groomed snow (Peak 85 %, Maple 86 %, Petrov 100 % of their guide points), deep snow is most of the map, rock where
//      the game painted it, and a built feature is groomed Snow whatever lies under it
//   S3 the frictions are the shipped asset's ratios to Snow (DeepSnow 0.05, Rock 0.3, Snow 0.015)
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.JJ_MAP = 'threelines';
const L = await import('../src/park/layout.js');
const T = await import('../src/park/terrain.js');
const M = L.SURFACE_MAP;

test('S1: the map decodes over the whole composite', () => {
  assert.ok(M && M.tex.data.length === M.tex.nx * M.tex.nz * 2);
  assert.equal(M.kindAt(0, 0), 'groomed'); // the hub pad
});

test('S2: deep snow off the corridor, rock where painted, features are Snow', async () => {
  const F = await import('../src/park/layout/threelines/data/features.real.js');
  const frac = {};
  for (const [id, line] of Object.entries(F.LINES)) {
    const k = line.pts.map(([x, z]) => M.kindAt(x, z));
    frac[id] = k.filter((v) => v === 'groomed').length / k.length;
  }
  assert.ok(frac.peak > 0.8 && frac.maple > 0.8 && frac.petrov > 0.95, JSON.stringify(frac));
  // across the whole map: deep snow is most of it, groomed and rock both present
  let n = { groomed: 0, deep: 0, rock: 0 };
  const [x0, z0, x1, z1] = F.BOUNDS;
  for (let x = x0 + 5; x < x1; x += 23) for (let z = z0 + 5; z < z1; z += 23) n[M.kindAt(x, z)]++;
  const tot = n.groomed + n.deep + n.rock;
  assert.ok(n.deep / tot > 0.6 && n.groomed / tot > 0.04 && n.rock / tot > 0.03, JSON.stringify(n));
  // a kicker standing in deep snow still rides as Snow
  const k = L.KICKERS.find((q) => M.kindAt(q.c[0], q.c[1] - q.L * 0.5) !== 'groomed' && T.shapesAt(q.c[0], q.c[1] - q.L * 0.3) > 0.3);
  if (k) assert.equal(T.surfaceAt(k.c[0], k.c[1] - k.L * 0.3), 'groomed');
});

test('S3: the frictions are the shipped ratios', () => {
  const S = L.PARAMS.surfaces;
  assert.ok(Math.abs(S.deep.F - 0.05 / 0.015) < 1e-9 && Math.abs(S.rock.F - 0.3 / 0.015) < 1e-9 && S.groomed.F === 1);
  assert.ok(Math.abs(L.PARAMS.ground.mu - 0.015 * 0.8) < 1e-9);
});
