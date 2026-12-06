// Top-down debug map, drawn from the layout data only. Same scale and framing as docs-plan/park-map.png
// (1344 x 1392 px, 5.3 px per metre, park corner at 282.5, 112.5) so the two can be overlaid feature for feature.
import { kickerSpan, KICKERS, RAMPS, MOUNDS, SPINES, QUARTERS, BOXES, STAIRS, RAILS, BONKS, HOOP, TOWS, LINES, GARDEN_RESPAWNS as RESPAWNS, GARDEN_DECK as START_PAD, GARDEN, SCENERY, TREES } from '../park/layout.js';
import { MAP_ID } from '../park/layout.js';
import { quarterExtent } from '../park/footprints.js';
import { POP_ZONES } from '../park/zones.js';

export const MAP_W = 1344, MAP_H = 1392;
const S = 5.3, OX = 282.5 + 66 * S, OY = 112.5 + 14 * S;
export const mapX = (px) => OX + px * S;
// park v2: this map shows the Scrap Garden (today's park), so pz is read back into today's frame
export const mapY = (pz) => OY + (pz - GARDEN.DZ) * S;
const gz = (pz) => pz + GARDEN.DZ; // a pz written in today's frame
const PARK = { PX_LIMIT: 66, PZ_MIN: gz(-14), PZ_MAX: gz(195) };

const LINE_COLOURS = { gardenCentre: 'rgba(120,160,225,0.55)', gardenLeft: 'rgba(236,150,128,0.5)', gardenRight: 'rgba(110,200,170,0.5)' };

export function drawParkMap(ctx, { rider = null, showScenery = true } = {}) {
  if (MAP_ID !== 'junkyard') { // the Garden-only debug view (tools/map.mjs draws the other maps)
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, MAP_W, MAP_H); ctx.fillStyle = '#1b1f2a'; ctx.font = '600 24px system-ui, sans-serif';
    ctx.fillText('map view: junkyard only', 42, 50);
    return;
  }
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, MAP_W, MAP_H);
  ctx.fillStyle = '#1b1f2a';
  ctx.font = '600 24px system-ui, sans-serif';
  ctx.fillText('Debug map, drawn from src/park/layout.js', 42, 50);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = '#555';
  ctx.fillText('Same scale and framing as park-map.png. Start at the top, downhill down the page.', 42, 80);

  // park outline and terraces
  const x0 = mapX(-PARK.PX_LIMIT), x1 = mapX(PARK.PX_LIMIT), y0 = mapY(PARK.PZ_MIN), y1 = mapY(PARK.PZ_MAX);
  roundRect(ctx, x0, y0, x1 - x0, y1 - y0, 10);
  ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.fillStyle = '#ececeb';
  for (const [a, b] of [[-14, 70], [82, 135], [147, 213]]) ctx.fillRect(x0 + 1, mapY(gz(a)), x1 - x0 - 2, mapY(gz(b)) - mapY(gz(a)));
  ctx.strokeStyle = '#c3c2b7'; ctx.lineWidth = 2;
  roundRect(ctx, x0, y0, x1 - x0, y1 - y0, 10); ctx.stroke();

  // suggested lines
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [name, pts] of Object.entries(LINES)) {
    if (!LINE_COLOURS[name]) continue; // the Garden's lines only
    ctx.strokeStyle = LINE_COLOURS[name]; ctx.lineWidth = 16;
    ctx.beginPath();
    pts.forEach(([px, pz], i) => (i ? ctx.lineTo(mapX(px), mapY(pz)) : ctx.moveTo(mapX(px), mapY(pz))));
    ctx.stroke();
  }

  // tows (dashed) with an arrow at the release
  ctx.setLineDash([7, 7]); ctx.strokeStyle = '#b5b5ad'; ctx.lineWidth = 2;
  for (const t of TOWS) {
    ctx.beginPath();
    t.pts.forEach(([px, pz], i) => (i ? ctx.lineTo(mapX(px), mapY(pz)) : ctx.moveTo(mapX(px), mapY(pz))));
    ctx.stroke();
  }
  ctx.setLineDash([]);
  for (const t of TOWS) {
    const a = t.pts[t.pts.length - 2], b = t.pts[t.pts.length - 1];
    arrowHead(ctx, mapX(a[0]), mapY(a[1]), mapX(b[0]), mapY(b[1]), '#b5b5ad');
    label(ctx, t.id, mapX(t.pts[2][0]) + (t.pts[2][0] < 0 ? -26 : 8), mapY(gz(100)));
  }

  // The Edge: the berm is gone, the Garden's run-out rolls over into the Last Send at pz 1829
  ctx.strokeStyle = '#c3c2b7'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(mapX(-60), mapY(GARDEN.pz1)); ctx.lineTo(mapX(60), mapY(GARDEN.pz1)); ctx.stroke();
  label(ctx, 'The Edge', mapX(0) - 30, mapY(GARDEN.pz1) + 20);

  // start pad
  ctx.fillStyle = 'rgba(214,214,208,0.85)'; ctx.strokeStyle = '#9d9d95'; ctx.lineWidth = 2;
  rectPz(ctx, START_PAD.px0, START_PAD.px1, START_PAD.pz0, START_PAD.pz1, true);
  label(ctx, 'Garden deck', mapX(-8.5), mapY(gz(-6.5)));

  // landing mounds (dashed circles over their footprint)
  ctx.setLineDash([6, 5]); ctx.strokeStyle = '#a8a8a0'; ctx.lineWidth = 2;
  for (const m of MOUNDS) {
    const cz = (m.pz0 + m.pz1) / 2, r = Math.min(m.W, m.pz1 - m.pz0) / 2 * S * 1.05;
    ctx.beginPath(); ctx.arc(mapX(m.px), mapY(cz), r, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.setLineDash([]);
  for (const m of MOUNDS) label(ctx, m.id, mapX(m.px) - 10, mapY((m.pz0 + m.pz1) / 2) + 6, '#777');

  // quarter pipes: grey band behind a thick lip line
  for (const q of QUARTERS) {
    const e = quarterExtent(q);
    ctx.fillStyle = '#deded9';
    ctx.fillRect(mapX(q.lipPx), mapY(q.pz0), (e.deck + 1.4) * S, (q.pz1 - q.pz0) * S);
    thick(ctx, q.lipPx, q.pz0, q.lipPx, q.pz1, '#111', 5);
    ctx.fillStyle = 'rgba(160,160,150,0.25)';
    ctx.fillRect(mapX(e.x0), mapY(q.pz0), (q.lipPx - e.x0) * S, (q.pz1 - q.pz0) * S);
    label(ctx, q.id, mapX(q.lipPx) - 38, mapY((q.pz0 + q.pz1) / 2) + 6);
  }

  // spine
  for (const s of SPINES) {
    ctx.fillStyle = 'rgba(214,214,208,0.9)'; ctx.strokeStyle = '#a8a8a0'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(mapX(s.px), mapY(s.pzPeak), s.W / 2 * S, (s.pz1 - s.pz0) / 2 * S, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    label(ctx, 'SP, R6', mapX(s.px + 6), mapY(s.pzPeak) + 6);
  }

  // boxes and stairs
  for (const b of BOXES) {
    ctx.fillStyle = 'rgba(214,214,208,0.85)'; ctx.strokeStyle = '#9d9d95'; ctx.lineWidth = 2;
    rectPz(ctx, b.c[0] - b.sx / 2, b.c[0] + b.sx / 2, b.c[1] - b.sz / 2, b.c[1] + b.sz / 2, true);
  }
  for (const s of STAIRS) {
    ctx.strokeStyle = '#9d9d95'; ctx.lineWidth = 1.5;
    for (let i = 0; i <= s.steps; i++) {
      const pz = s.pz0 + (s.pz1 - s.pz0) * i / s.steps;
      ctx.beginPath(); ctx.moveTo(mapX(s.px0), mapY(pz)); ctx.lineTo(mapX(s.px1), mapY(pz)); ctx.stroke();
    }
  }

  // ramps: outline with a thick top edge
  for (const r of RAMPS) {
    ctx.strokeStyle = '#9d9d95'; ctx.lineWidth = 2; ctx.fillStyle = 'rgba(255,255,255,0.6)';
    rectPz(ctx, r.px - r.W / 2, r.px + r.W / 2, r.pz0, r.pz1, true);
    const high = typeof r.h1 !== 'number' || r.h1 > 0 ? r.pz1 : r.pz0;
    if (!r.part) thick(ctx, r.px - r.W / 2, high, r.px + r.W / 2, high, '#111', 4);
  }

  // kickers: outline of the run-up, thick lip line, gold pop zone
  for (const k of KICKERS) {
    const { z0, lip } = kickerSpan(k);
    ctx.strokeStyle = '#9d9d95'; ctx.lineWidth = 2; ctx.fillStyle = 'rgba(255,255,255,0.6)';
    rectPz(ctx, k.c[0] - k.W / 2, k.c[0] + k.W / 2, z0, lip, true);
    thick(ctx, k.c[0] - k.W / 2, lip, k.c[0] + k.W / 2, lip, '#111', 4);
  }
  for (const z of POP_ZONES) {
    ctx.fillStyle = 'rgba(240,190,40,0.35)';
    ctx.fillRect(mapX(z.px0), mapY(z.pz0), (z.px1 - z.px0) * S, (z.pz1 - z.pz0) * S);
  }

  // rails and pipes
  for (const r of RAILS) {
    const pipe = r.shape === 'pipe';
    ctx.strokeStyle = pipe ? '#b8b5ab' : '#111';
    ctx.lineWidth = pipe ? 7 : 4;
    ctx.beginPath();
    r.pts.forEach(([px, pz], i) => (i ? ctx.lineTo(mapX(px), mapY(pz)) : ctx.moveTo(mapX(px), mapY(pz))));
    ctx.stroke();
  }

  // bonks and hoop
  for (const b of BONKS) { ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(mapX(b.at[0]), mapY(b.at[1]), 5, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = '#111'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(mapX(HOOP.at[0]), mapY(HOOP.at[1]), 8, 0, Math.PI * 2); ctx.stroke();

  // labels (to the right of each feature, as on the plan's map)
  const lab = (id, px, pz, dx = 10, dy = 6, abs = false) => {
    ctx.textAlign = dx < 0 ? 'right' : 'left';
    label(ctx, id, mapX(px) + dx, mapY(abs ? pz : gz(pz)) + dy);
    ctx.textAlign = 'left';
  };
  for (const k of KICKERS) lab(k.id, k.c[0] + k.W / 2, k.c[1], 10, 6, true);
  lab('D1', 6.1, 37); lab('D2', -29.4, 49, -10); lab('R2', -26.7, 49); lab('D3', 5.5, 101);
  lab('F1', -13.7, 126, -10); lab('R5', -10.5, 126); lab('D5', -33, 162);
  lab('S1', -33.6, 170, -10); lab('R7 to R9', -26, 170); lab('W1', -29.9, 41, -10); lab('W2', -27.7, 83, -10); lab('W5', -37.2, 151, -10);
  lab('R1', -28.6, 26, -10); lab('R3a', -26.6, 91, -10); lab('R3b', -25.6, 104, -10);
  lab('P1', 29.5, 25); lab('P2', 27, 45); lab('P3', 25.5, 160, -10); lab('P4', 33, 178, -12);
  lab('R4a', 34, 93); lab('R4b', 29, 108); lab('H1', 8, 142);
  for (const b of BONKS) if (!['B1', 'B2'].includes(b.id)) label(ctx, b.id, mapX(b.at[0]) + 7, mapY(b.at[1]) - 6, '#888', 12);

  // respawn points
  ctx.strokeStyle = '#d23'; ctx.lineWidth = 2;
  for (const [px, pz] of RESPAWNS) {
    const x = mapX(px), y = mapY(pz);
    ctx.beginPath(); ctx.moveTo(x - 4, y - 4); ctx.lineTo(x + 4, y + 4); ctx.moveTo(x + 4, y - 4); ctx.lineTo(x - 4, y + 4); ctx.stroke();
  }

  if (showScenery) {
    // scenery outside the park (not on the plan's map): trees, walls, cranes
    ctx.fillStyle = 'rgba(70,110,100,0.5)';
    for (const t of TREES) { if (Math.abs(t.px) < 120 && t.pz > gz(-30) && t.pz < gz(250)) { ctx.beginPath(); ctx.arc(mapX(t.px), mapY(t.pz), 3, 0, Math.PI * 2); ctx.fill(); } }
    ctx.fillStyle = 'rgba(160,80,60,0.35)';
    for (const w of [...SCENERY.containerWalls, ...SCENERY.carWalls]) ctx.fillRect(mapX(w.px0), mapY(w.pz0), (w.px1 - w.px0) * S, (w.pz1 - w.pz0) * S);
    for (const c of SCENERY.towerCranes) {
      ctx.strokeStyle = 'rgba(200,150,20,0.7)'; ctx.lineWidth = 2;
      ctx.strokeRect(mapX(c.at[0]) - 6, mapY(c.at[1]) - 6, 12, 12);
    }
  }

  // scale bar
  ctx.strokeStyle = '#333'; ctx.lineWidth = 2;
  const sx = 1012, sy = 1003;
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 20 * S, sy); ctx.moveTo(sx, sy - 7); ctx.lineTo(sx, sy + 7); ctx.moveTo(sx + 20 * S, sy - 7); ctx.lineTo(sx + 20 * S, sy + 7); ctx.stroke();
  label(ctx, '20 m', sx + 20 * S + 14, sy + 6, '#333', 18);

  if (rider) {
    const x = mapX(rider.px), y = mapY(rider.pz);
    ctx.fillStyle = '#e5242e'; ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e5242e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y);
    ctx.lineTo(x + Math.sin(rider.heading) * 18, y + Math.cos(rider.heading) * 18); ctx.stroke();
  }
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function rectPz(ctx, px0, px1, pz0, pz1, fill) {
  const x = mapX(Math.min(px0, px1)), y = mapY(Math.min(pz0, pz1)), w = Math.abs(px1 - px0) * S, h = Math.abs(pz1 - pz0) * S;
  if (fill) ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x, y, w, h);
}
function thick(ctx, ax, az, bx, bz, colour, width) {
  ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.lineCap = 'butt';
  ctx.beginPath(); ctx.moveTo(mapX(ax), mapY(az)); ctx.lineTo(mapX(bx), mapY(bz)); ctx.stroke();
  ctx.lineCap = 'round';
}
function label(ctx, text, x, y, colour = '#222', size = 19) {
  ctx.fillStyle = colour; ctx.font = `${size}px system-ui, sans-serif`;
  ctx.fillText(text, x, y);
}
function arrowHead(ctx, ax, ay, bx, by, colour) {
  const a = Math.atan2(by - ay, bx - ax);
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.moveTo(bx, by);
  ctx.lineTo(bx - 12 * Math.cos(a - 0.4), by - 12 * Math.sin(a - 0.4));
  ctx.lineTo(bx - 12 * Math.cos(a + 0.4), by - 12 * Math.sin(a + 0.4));
  ctx.closePath(); ctx.fill();
}

/** A full-screen overlay canvas showing the map, toggled with M. */
export function createMapOverlay() {
  const wrap = document.createElement('div');
  wrap.style.cssText = 'position:fixed;inset:0;background:rgba(255,255,255,0.96);display:none;z-index:20;align-items:center;justify-content:center;';
  const c = document.createElement('canvas');
  c.width = MAP_W; c.height = MAP_H;
  c.style.cssText = 'max-width:100%;max-height:100%;object-fit:contain;';
  wrap.appendChild(c);
  document.body.appendChild(wrap);
  const ctx = c.getContext('2d');
  return {
    canvas: c,
    get visible() { return wrap.style.display !== 'none'; },
    show(v, opts) { wrap.style.display = v ? 'flex' : 'none'; if (v) drawParkMap(ctx, opts); },
    toggle(opts) { this.show(!this.visible, opts); },
    draw(opts) { drawParkMap(ctx, opts); },
  };
}
