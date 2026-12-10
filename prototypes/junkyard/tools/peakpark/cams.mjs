// PEAK PARK AAA overhaul (PLAN.md 3.7): the fixed stills. Pure: a list of shots, each { name, view, tier, q, tp?, note }.
//   q   the page query after ?map=peakpark (the runner adds hud=0, adapt=0, drive=1, freeze=1, tricks=0, tier=<tier>)
//   tp  [px, pz, heading]: the runner moves the rider there after load (a dev teleport from outside the game: no game code, so it runs at the baseline too)
// Free cameras use the game's own `cam=at:px,h,pz,lookPx,lookH,lookPz,fov` (shotCams.js: heights above the built ground). Never change a shot once the
// baseline is shot: add a new name instead.
import { groundAt, surfaceAt } from '../../src/park/terrain.js';
import { camStr } from '../threelines/cams.mjs';

const line = (pts) => {
  const S = [0];
  for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const at = (d) => { const i = S.findIndex((v) => v >= d); return pts[i < 0 ? pts.length - 1 : i]; };
  const head = (d) => { const a = at(d - 6), b = at(d + 6); return Math.atan2(b[0] - a[0], b[1] - a[1]); };
  return { at, head, total: S[S.length - 1] };
};
// the share of a disc (radius r, m) whose surface is `kind`
const share = (x, z, r, kind) => { let n = 0, k = 0; for (let a = 0; a < 16; a++) for (const f of [0.35, 0.7, 1]) { n++; if (surfaceAt(x + Math.cos(a * 0.3927) * r * f, z + Math.sin(a * 0.3927) * r * f) === kind) k++; } return k / n; };
/** The first point from `d0` m down the line (searching sideways up to 120 m) where a disc of `r` m is all `kind`. */
function findSpot(Ln, kind, d0, r) {
  for (let d = d0; d < Ln.total - 60; d += 20) {
    const p = Ln.at(d), h = Ln.head(d);
    for (const o of [0, 15, -15, 30, -30, 45, -45, 60, -60, 80, -80, 100, -100, 120, -120]) {
      const x = p[0] + Math.cos(h) * o, z = p[1] - Math.sin(h) * o;
      if (share(x, z, r, kind) === 1 && share(x + Math.sin(h) * 25, z + Math.cos(h) * 25, r, kind) >= 0.8) return { x, z, h, d, o };
    }
  }
  return null;
}
const f2 = (v) => +v.toFixed(2);

export function peakShots(L) {
  const P = line(L.LINES.peak);
  const out = [];
  const add = (name, view, q, extra = {}) => out.push({ name, view, tier: 'medium', q, ...extra });
  const free = (e, l, fov) => `cam=${encodeURIComponent(camStr(e, l, fov))}`;
  const eye = (d, up, ahead, lookUp = 0) => { const e = P.at(d), l = P.at(d + ahead); return [[e[0], groundAt(e[0], e[1]) + up, e[1]], [l[0], groundAt(l[0], l[1]) + lookUp, l[1]]]; };
  // 1-2 the owner's phone screenshot (feedback/user-phone-mid-mountains.png): just past the hub, the PEAK card on screen, the chase camera looking
  // down-valley at the mid ranges and the painted peaks. A ride frame: the autopilot on the Peak line, fast-forwarded.
  add('P01-user-view', 'portrait', 'line=peak&t=11', { note: 'the owner\'s screenshot view (PEAK card moment, down-valley)' });
  add('P02-user-view-land', 'landscape', 'line=peak&t=11');
  // 3-4 vistas: 25 m over the line, 150 m down it (tools/threelines/cams.mjs vista_* poses)
  { const [e, l] = eye(80, 25, 150); add('P03-vista-top', 'portrait', free(e, l, 65)); }
  { const [e, l] = eye(780, 25, 150); add('P04-vista-mid', 'portrait', free(e, l, 65)); }
  // 5-8 the rider on groomed snow and in powder (chase camera at rider height), portrait and landscape
  const g = findSpot(P, 'groomed', 1500, 8), w = findSpot(P, 'deep', 1500, 14);
  if (g) { add('P05-groomed-rider', 'portrait', 'line=peak&t=0.01&paint=0', { tp: [f2(g.x), f2(g.z), f2(g.h)] }); add('P06-groomed-rider-land', 'landscape', 'line=peak&t=0.01&paint=0', { tp: [f2(g.x), f2(g.z), f2(g.h)] }); }
  if (w) { add('P07-powder-rider', 'portrait', 'line=peak&t=0.01&paint=0', { tp: [f2(w.x), f2(w.z), f2(w.h)] }); add('P08-powder-rider-land', 'landscape', 'line=peak&t=0.01&paint=0', { tp: [f2(w.x), f2(w.z), f2(w.h)] }); }
  // 9 the groomed / powder boundary at eye height: across the piste edge nearest the groomed spot
  if (g) {
    let b = null;
    for (let o = 4; o < 120 && !b; o += 2) for (const s of [1, -1]) { const x = g.x + Math.cos(g.h) * o * s, z = g.z - Math.sin(g.h) * o * s; if (surfaceAt(x, z) === 'deep') { b = { x, z, s }; break; } }
    if (b) { const ex = b.x - Math.sin(g.h) * 14, ez = b.z - Math.cos(g.h) * 14; add('P09-boundary', 'portrait', free([ex, groundAt(ex, ez) + 1.7, ez], [b.x + Math.sin(g.h) * 12, groundAt(b.x, b.z), b.z + Math.cos(g.h) * 12], 65)); }
  }
  // 10 the rock band (Peak's cliffs around 900-1100 m down the line), from the line 30 m up, looking across at it
  { const r = findSpot(P, 'rock', 850, 6); if (r) { const p = P.at(r.d), dx = p[0] - r.x, dz = p[1] - r.z, n = Math.hypot(dx, dz) || 1, ex = r.x + dx / n * Math.max(70, n), ez = r.z + dz / n * Math.max(70, n);
    add('P10-rock-band', 'portrait', free([ex, groundAt(ex, ez) + 30, ez], [r.x, groundAt(r.x, r.z), r.z], 65)); } }
  // 11 shade: beside the powder spot at rider height, across the fall line into the terrain's and the firs' cast shadow
  if (w) { const ex = w.x - Math.cos(w.h) * 6, ez = w.z + Math.sin(w.h) * 6, lx = w.x + Math.cos(w.h) * 30 + Math.sin(w.h) * 10, lz = w.z - Math.sin(w.h) * 30 + Math.cos(w.h) * 10;
    add('P11-shade-across', 'portrait', free([ex, groundAt(ex, ez) + 1.8, ez], [lx, groundAt(lx, lz) + 2, lz], 65)); }
  // 12 a landing: the autopilot just after a big air on the Peak line
  add('P12-landing', 'portrait', 'line=peak&t=LAND', { note: 'the runner replaces LAND with the first landing after 20 s (found by a probe ride)' });
  // 13 the finish: the last 70 m into the Peak Park lift gate
  { const gt = L.LIFT_GATES.find((q) => q.line === 'peak'), e = P.at(P.total - 70); add('P13-finish', 'portrait', free([e[0], groundAt(e[0], e[1]) + 3.2, e[1]], [gt.at[0], groundAt(gt.at[0], gt.at[1]) + 2, gt.at[1]], 65)); }
  // 14-15 the screenshot view at the low and high tiers
  add('P14-user-view-low', 'portrait', 'line=peak&t=11', { tier: 'low' });
  add('P15-user-view-high', 'portrait', 'line=peak&t=11', { tier: 'high' });
  // 16-17 (WP1, PLAN_REV2 R2.2): the owner's other two phone screenshots (feedback/user-phone-3.png, user-phone-2.png), matched by composition with free cameras:
  // 16 from the line about 1,600 m down, 30 m up, looking left across the valley at the near shell (the pose a probe found, fixed as numbers); 17 from 1,200 m down, 20 m up, down the
  // line and 6 degrees down at the valley, the painted peaks ahead
  const side = (d, deg, up, dist, pitch) => { const e = P.at(d), h = P.head(d) + deg * Math.PI / 180, ey = groundAt(e[0], e[1]) + up;
    return free([e[0], ey, e[1]], [e[0] + Math.sin(h) * dist, ey - dist * Math.tan(pitch * Math.PI / 180), e[1] + Math.cos(h) * dist], 65); };
  add('P16-phone3-view', 'portrait', `cam=${encodeURIComponent('at:-786.69,30,-744.16,-1142.71,115.02,-1095.23,65')}`, { note: 'feedback/user-phone-3.png: the valley and the near shell' });
  add('P17-phone2-view', 'portrait', side(1200, 0, 20, 600, 6), { note: 'feedback/user-phone-2.png: down-valley, the peaks ahead' });
  // S01-S13 (the review loop, fable-loop/): the scenery up close. Free cameras a little above the snow. The sun is ahead of the fall line, so the rider
  // mostly sees scenery from its shaded side ("sun" / "shade" shots look up-sun); "lit" shots look back at the sunlit side.
  const at = (ex, ez, up, lx, lz, lup, fov = 60) => free([ex, groundAt(ex, ez) + up, ez], [lx, groundAt(lx, lz) + lup, lz], fov);
  add('S01-house-sun', 'portrait', at(-104, -298, 2.2, -117.7, -332.8, 5));
  add('S02-house-lit', 'portrait', at(-100, -372, 2.4, -117.7, -332.8, 6));
  add('S03-court', 'portrait', at(52, -38, 2.2, 70.2, -68.6, 4));
  add('S07-tree-lined', 'portrait', at(-829, -606, 2.0, -827, -650, 5, 65));
  add('S08-sunward', 'portrait', at(-831, -612, 2.0, -838, -652, 26, 65));
  { const r = findSpot(P, 'rock', 850, 6); if (r) { const p = P.at(r.d), dx = p[0] - r.x, dz = p[1] - r.z, n = Math.hypot(dx, dz) || 1, ex = r.x + dx / n * 26, ez = r.z + dz / n * 26;
    add('S09-rock-face', 'portrait', free([ex, groundAt(ex, ez) + 3, ez], [r.x, groundAt(r.x, r.z) + 2, r.z], 60)); } }
  add('S11-fir-shade', 'portrait', at(-823, -633.5, 2.2, -821.8, -648.5, 6.5, 62));
  add('S12-fir-lit', 'portrait', at(-826, -664, 3.0, -821.8, -648.5, 7, 62));
  add('S14-rock-wall', 'portrait', at(-330, -312, 4, -372, -372, 30, 62));
  // E01-E06 (horizon round 3: the owner's "far procedural trees look terrible" near the end of the line): desktop frames of the Peak line's last 30%.
  // E01, E06 ride frames (the autopilot in the air over the last park, and on the run-in to the finish jumps); E02-E05 free cameras from the line 1,600 to
  // 2,000 m down it, 8 to 20 m up, looking down-valley and across at the far firs and the open distance
  add('E01-ride-86', 'desktop', 'line=peak&t=86', { note: 'ride frame: the last park from the air, far firs on every slope' });
  add('E02-down-valley', 'desktop', side(1900, 0, 8, 600, 4));
  add('E03-right-open', 'desktop', side(1900, 70, 8, 600, 4));
  add('E04-far-ridges', 'desktop', side(1600, 35, 20, 600, 8));
  add('E05-left-slope', 'desktop', side(2000, -40, 12, 600, 5));
  add('E06-ride-90', 'desktop', 'line=peak&t=90', { note: 'ride frame: the run-in to the finish jumps' });
  // D01-D08 (our Tripo decorations, peak/decor.js): the rider stood 18 to 40 m from a piece that filled one of Shredders' gaps, the chase camera
  // looking at it (tp); compare with &decor=0
  const toward = (name, px, pz, dist, ang) => { const ex = px + Math.sin(ang) * dist, ez = pz + Math.cos(ang) * dist; add(name, 'desktop', 'line=peak&t=0', { tp: [f2(ex), f2(ez), f2(Math.atan2(px - ex, pz - ez))] }); };
  toward('D01-top-house', -201.51, 32.28, 34, 2.2);
  toward('D02-car-park', -598, -1228, 30, 1.2);
  toward('D03-helipad', -489.27, -1285.47, 26, 0.9);
  toward('D04-fence-run', -513.6, -917.63, 16, 1.2);
  toward('D05-eagle', -731.38, -815.81, 26, 1.6);
  toward('D06-gate-bottom', -761.52, -846.16, 36, 1.0);
  toward('D07-pillars-bottom', -714.94, -1264.7, 20, 0.8);
  toward('D08-hub-helipad', 0.4, 19.02, 30, 2.6);
  return { shots: out, spots: { groomed: g, powder: w } };
}
