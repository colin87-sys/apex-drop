// Glacier look plan PR 5: the valley town, the far lift lines and the forest-card placement, as plain arrays (pure: no three.js).
// All of it is authored from a seed: 70 timber chalets with pitched snow roofs, a church spire, a road, a frozen lake, two lift lines. Seen from the start it
// must read as a cluster of dark specks with white roofs in the valley, not as detailed buildings, so the boxes are large (14 to 28 m).
import { rng } from './generate.js';

const srgb = (h) => { const n = parseInt(h.slice(1), 16); return [16, 8, 0].map((s) => { const c = ((n >> s) & 255) / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }); };

/** A tiny triangle soup writer: positions are park axes in, world (px, y, -pz) out; one colour per triangle. */
function soup() {
  const pos = [], col = [];
  const tri = (a, b, c, rgb) => { for (const p of [a, b, c]) { pos.push(p[0], p[1], -p[2]); col.push(rgb[0], rgb[1], rgb[2]); } };
  const quad = (a, b, c, d, rgb) => { tri(a, b, c, rgb); tri(a, c, d, rgb); };
  return { tri, quad, done: () => ({ pos: new Float32Array(pos), col: new Float32Array(col), tris: pos.length / 9 }) };
}
const mulC = (c, k) => c.map((v) => v * k);

/** A gabled box: footprint w (across, along rot) x d, wall height h, ridge `rise` above it. Walls timber, roof snow. */
function chalet(S, x, y, z, rot, w, d, h, rise, C, rnd) {
  const c = Math.cos(rot), s = Math.sin(rot);
  const P = (u, v, hh) => [x + u * c - v * s, y + hh, z + u * s + v * c];
  const hw = w / 2, hd = d / 2, sun = 1.0;
  const wall = mulC(C.timber, 0.85 + rnd() * 0.3);
  const corner = [P(-hw, -hd, 0), P(hw, -hd, 0), P(hw, hd, 0), P(-hw, hd, 0)], top = [P(-hw, -hd, h), P(hw, -hd, h), P(hw, hd, h), P(-hw, hd, h)];
  // four walls (shade by facing: the +v side toward the sun is lighter)
  S.quad(corner[0], corner[1], top[1], top[0], mulC(wall, 0.7 * sun)); S.quad(corner[1], corner[2], top[2], top[1], mulC(wall, 0.85)); S.quad(corner[2], corner[3], top[3], top[2], mulC(wall, 1.15)); S.quad(corner[3], corner[0], top[0], top[3], mulC(wall, 0.8));
  // gable roof along the d axis: ridge at u = 0
  const r0 = P(0, -hd - 1, h + rise), r1 = P(0, hd + 1, h + rise);
  const slate = rnd() < 0.55, rl = slate ? C.slateLit : C.roofLit, rs = slate ? C.slateShade : C.roofShade; // half the roofs are bare slate, so the town reads against the snow
  S.quad(P(-hw - 1, -hd - 1, h), P(-hw - 1, hd + 1, h), r1, r0, rl); S.quad(P(hw + 1, hd + 1, h), P(hw + 1, -hd - 1, h), r0, r1, rs);
  S.tri(P(-hw, -hd, h), P(hw, -hd, h), P(0, -hd, h + rise), mulC(wall, 0.7)); S.tri(P(hw, hd, h), P(-hw, hd, h), P(0, hd, h + rise), mulC(wall, 1.1));
  if (rnd() < 0.3) { const q = 1.6; S.quad(P(-q, hd + 0.15, h * 0.35), P(q, hd + 0.15, h * 0.35), P(q, hd + 0.15, h * 0.7), P(-q, hd + 0.15, h * 0.7), C.window); } // a warm window
}

/**
 * @param B the backdrop (generate.js)
 * @param colours hex colours { snowSun, ... } (only a few are used)
 * @returns { town: {pos, col, tris}, lifts: {pos, col, tris}, merged }
 */
export function buildTown(B, seed = 4242) {
  const rnd = rng(seed), S = soup();
  const C = { timber: srgb('#2E2420'), roofLit: srgb('#E6E8F2'), roofShade: srgb('#B9C0DA'), window: srgb('#F0C26A'), slateLit: srgb('#5A5C6A'), slateShade: srgb('#3C3E4C'), road: srgb('#8C93A8'), lake: srgb('#4C5F80'), spire: srgb('#2B2830'), pylon: srgb('#262A33'), cable: srgb('#1D2028'), piste: srgb('#EEF0F8') };
  const [cx, cz] = B.townCentre(), y0 = B.townCentre()[2];
  const flat = (x, z) => B.heightAt(x, z);
  // the road: a ribbon along the valley axis through the town, and a spur to the lake
  { const pts = []; for (let k = -6; k <= 6; k++) { const z = cz + k * 90; pts.push([B.axisX(z) + (B.comp.town.dx || 0) + Math.sin(k * 0.9) * 14, z]); }
    for (let i = 0; i < pts.length - 1; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], w = 7; S.quad([x0 - w, flat(x0, z0) + 0.6, z0], [x0 + w, flat(x0, z0) + 0.6, z0], [x1 + w, flat(x1, z1) + 0.6, z1], [x1 - w, flat(x1, z1) + 0.6, z1], C.road); } }
  // the lake: a flat disc, a little above the levelled patch
  { const L = B.comp.town.lake, lx = cx + L.dx, lz = cz + L.dz, n = 28; for (let i = 0; i < n; i++) { const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2; S.tri([lx, y0 + 0.3, lz], [lx + Math.cos(a0) * L.r, y0 + 0.3, lz + Math.sin(a0) * L.r * 0.75], [lx + Math.cos(a1) * L.r, y0 + 0.3, lz + Math.sin(a1) * L.r * 0.75], C.lake); } }
  // 70 chalets on a jittered grid, denser toward the church, none in the lake
  const L = B.comp.town.lake; let placed = 0;
  for (let gz = -4; gz <= 4 && placed < 70; gz++) for (let gx = -4; gx <= 4 && placed < 70; gx++) {
    const x = cx + gx * 104 + (rnd() - 0.5) * 56, z = cz + gz * 104 + (rnd() - 0.5) * 56, dc = Math.hypot(x - cx, z - cz);
    if (dc > 400 || rnd() < 0.08 + dc / 1500) continue;
    if (Math.hypot(x - cx - L.dx, (z - cz - L.dz) / 0.75) < L.r + 40) continue;
    if (Math.abs(x - (B.axisX(z) + (B.comp.town.dx || 0) + Math.sin(((z - cz) / 90) * 0.9) * 14)) < 24) continue; // keep the road clear
    const w = 26 + rnd() * 22, d = 20 + rnd() * 16, h = 11 + rnd() * 6;
    chalet(S, x, flat(x, z), z, (rnd() - 0.5) * 0.5 + Math.round(rnd()) * Math.PI / 2 * 0, w, d, h, 7 + rnd() * 5, C, rnd); placed++;
  }
  // the church: a tower and a spire
  { const x = cx - 60, z = cz - 110, y = flat(x, z), w = 20;
    const P = (u, v, hh) => [x + u, y + hh, z + v];
    for (const [a, b] of [[[-w / 2, -w / 2], [w / 2, -w / 2]], [[w / 2, -w / 2], [w / 2, w / 2]], [[w / 2, w / 2], [-w / 2, w / 2]], [[-w / 2, w / 2], [-w / 2, -w / 2]]]) S.quad(P(a[0], a[1], 0), P(b[0], b[1], 0), P(b[0], b[1], 42), P(a[0], a[1], 42), C.timber.map((v) => v * 1.25));
    for (const [a, b] of [[[-w / 2, -w / 2], [w / 2, -w / 2]], [[w / 2, -w / 2], [w / 2, w / 2]], [[w / 2, w / 2], [-w / 2, w / 2]], [[-w / 2, w / 2], [-w / 2, -w / 2]]]) S.tri(P(a[0], a[1], 42), P(b[0], b[1], 42), P(0, 0, 86), C.spire);
    chalet(S, x + 10, y, z + 50, 0, 30, 50, 16, 11, C, rnd); } // the nave
  const town = S.done();

  // lift lines: pylons (thin boxes), a cable ribbon between their tops, and a short bottom station
  const T = soup();
  for (const lift of B.comp.lifts || []) {
    const pts = []; for (let i = 0; i < lift.n; i++) { const t = i / (lift.n - 1), x = lift.a[0] + (lift.b[0] - lift.a[0]) * t, z = lift.a[1] + (lift.b[1] - lift.a[1]) * t; pts.push([x, z, B.heightAt(x, z)]); }
    for (const [x, z, y] of pts) { const w = 0.9, h = 15; const P = (u, v, hh) => [x + u, y - 1 + hh, z + v];
      for (const [a, b] of [[[-w, -w], [w, -w]], [[w, -w], [w, w]], [[w, w], [-w, w]], [[-w, w], [-w, -w]]]) T.quad(P(a[0], a[1], 0), P(b[0], b[1], 0), P(b[0], b[1], h), P(a[0], a[1], h), C.pylon);
      T.quad(P(-4, -0.5, h), P(4, -0.5, h), P(4, 0.5, h), P(-4, 0.5, h), C.pylon); } // the cross-arm
    for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], w = 0.5; T.quad([a[0] - 3, a[2] + 14, a[1]], [a[0] + 3, a[2] + 14, a[1]], [b[0] + 3, b[2] + 14, b[1]], [b[0] - 3, b[2] + 14, b[1]], C.cable); void w; } // the cable ribbon (two lines read as one dark thread at distance)
    // the piste: a pale lane the length of the line, 70 m wide, on the snow
    for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), nx = -dz / l * 35, nz = dx / l * 35; for (let k = 0; k < 4; k++) { const t0 = k / 4, t1 = (k + 1) / 4, p0 = [a[0] + dx * t0, a[1] + dz * t0], p1 = [a[0] + dx * t1, a[1] + dz * t1]; T.quad([p0[0] - nx, B.heightAt(p0[0] - nx, p0[1] - nz) + 0.8, p0[1] - nz], [p0[0] + nx, B.heightAt(p0[0] + nx, p0[1] + nz) + 0.8, p0[1] + nz], [p1[0] + nx, B.heightAt(p1[0] + nx, p1[1] + nz) + 0.8, p1[1] + nz], [p1[0] - nx, B.heightAt(p1[0] - nx, p1[1] - nz) + 0.8, p1[1] - nz], C.piste); } }
  }
  const lifts = T.done();
  // one merged mesh
  const pos = new Float32Array(town.pos.length + lifts.pos.length), col = new Float32Array(town.col.length + lifts.col.length);
  pos.set(town.pos); pos.set(lifts.pos, town.pos.length); col.set(town.col); col.set(lifts.col, town.col.length);
  return { town, lifts, merged: { pos, col, tris: town.tris + lifts.tris }, chalets: placed };
}

/** Where the forest cards stand: up to `max` trees on the near shell, 300 m to 1.2 km outside the play rect, where the forest mask says so. */
export function forestCards(B, max = 2500, seed = 99) {
  const rnd = rng(seed), R = B.rect, out = [];
  const margin = 1200;
  for (let tries = 0; tries < max * 40 && out.length < max; tries++) {
    const px = R.x0 - margin + rnd() * (R.x1 - R.x0 + 2 * margin), pz = R.z0 - margin + rnd() * (R.z1 - R.z0 + 2 * margin);
    const d = B.outside(px, pz); if (d < 300 || d > margin) continue;
    const y = B.heightAt(px, pz), e = 6, slope = 1 - 1 / Math.hypot(1, (B.heightAt(px + e, pz) - B.heightAt(px - e, pz)) / (2 * e), (B.heightAt(px, pz + e) - B.heightAt(px, pz - e)) / (2 * e));
    if (!B.forestAt(px, y, pz, slope, rnd())) continue;
    out.push({ px, y, pz, rot: rnd() * Math.PI, scale: 2.4 + rnd() * 2.2 });
  }
  return out;
}
