// D1: re-record tests/fixtures/glacier-fall10m.json against the native raster at the corrected origin (x0 2199.21875).
// The table's world positions stay (they are the pack's); the elevation and the 10 m grade (centred difference over +-5 m along
// the line, as tools/glacier/parity-rest.mjs measures it) are re-read from the decoded native raster in full precision.
//   node tools/glacier/rerecord-fall10m.mjs
import fs from 'node:fs';
const H = await import('../../src/park/heightfield.js');
const url = new URL('../../tests/fixtures/glacier-fall10m.json', import.meta.url);
const d = JSON.parse(fs.readFileSync(url, 'utf8'));
const F = d.rows, DEG = Math.PI / 180, el = (x, z) => H.elevationAtWorld(x, z);
const out = F.map((r, i) => {
  const P = F[Math.max(0, i - 1)], Q = F[Math.min(F.length - 1, i + 1)], dx = Q[1] - P[1], dz = Q[2] - P[2], l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l;
  const g = Math.atan2(el(r[1] - ux * 5, r[2] - uz * 5) - el(r[1] + ux * 5, r[2] + uz * 5), 10) / DEG;
  return [r[0], r[1], r[2], +el(r[1], r[2]).toFixed(2), r[4], r[5] === null ? null : +g.toFixed(1)];
});
d.rows = out;
d.source += '; D1 re-recorded: elev_m and grade_deg re-read from the native raster at x0 2199.21875 (positions are the pack\'s)';
fs.writeFileSync(url, JSON.stringify(d));
console.log('rows', out.length);
