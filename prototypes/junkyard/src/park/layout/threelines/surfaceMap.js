// THREE LINES: Shredders' own ground surfaces (tools/threelines/surface_map.py, data/surface.js). The game picks the board's ground material from the terrain's
// splat weights under the contact point (WorldMaterialSamplerSingleton.GetMaterialInfo, read from the disassembly): rock where layer 3 > 0.3, groomed snow
// ("Snow") where layer 1 >= 0.49, deep snow ("DeepSnow") everywhere else. Placed objects (kickers, stamps, pads) are Snow. In Peak Park that is the groomed park
// corridor and its pistes inside deep snow, with rock bands on the cliffs.
//   SURFACE_MAP.at(px, pz, out)   [groomed 0..1, rock 0..1], bilinear
//   SURFACE_MAP.kindAt(px, pz)    'groomed', 'deep' or 'rock' (the game's thresholds, on the bilinear weights)
//   SURFACE_MAP.tex               { data (Uint8Array nx * nz * 2: groomed, rock), nx, nz, x0, z0, cell } for the snow shader's texture
import { SURF, SURF_B64 } from './data/surface.js';
import { inflateZlib } from '../../inflate.js';

function decode() {
  const bin = atob(SURF_B64.trim()), src = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) src[i] = bin.charCodeAt(i);
  const n = SURF.nx * SURF.nz, planes = inflateZlib(src, 2 * n), data = new Uint8Array(2 * n);
  for (let i = 0; i < n; i++) { data[2 * i] = planes[i]; data[2 * i + 1] = planes[n + i]; }
  return data;
}

export function makeSurfaceMap() {
  const data = decode(), { nx, nz, x0, z0, cell } = SURF, inv = 1 / cell;
  const at = (px, pz, out = [0, 0]) => {
    const fx = Math.min(nx - 1.001, Math.max(0, (px - x0) * inv)), fz = Math.min(nz - 1.001, Math.max(0, (pz - z0) * inv));
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = (j * nx + i) * 2, k2 = k + nx * 2;
    for (let c = 0; c < 2; c++) {
      const a = data[k + c], b = data[k + 2 + c], d = data[k2 + c], e = data[k2 + 2 + c];
      out[c] = ((a + (b - a) * u) * (1 - v) + (d + (e - d) * u) * v) / 255;
    }
    return out;
  };
  const tmp = [0, 0];
  const kindAt = (px, pz) => { at(px, pz, tmp); return tmp[1] > SURF.rock ? 'rock' : tmp[0] >= SURF.groomed ? 'groomed' : 'deep'; };
  return { at, kindAt, tex: { data, nx, nz, x0, z0, cell }, GROOMED: SURF.groomed, ROCK: SURF.rock };
}
