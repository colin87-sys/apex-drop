// The pause screen's trail map (Frozen Wood): the whole mountain from above (uphill at the top), with every zone outlined and named, every rideable
// feature (kickers as arrows, rails as lines, boxes, pillows, buildings and the rest as dots), the chairlifts, the lift-top routes, each of the real
// map's chained lines in its own colour with a numbered start, and the rider. A tap on a numbered start (on the map or in the list) drops you in there.
// ZOOM toggles the whole map and a close view around the rider; drag pans. RESUME rides on; MENU shows the usual pause panel.
// Built on open and removed on close: no DOM nodes or frames while riding. Data: layout TRAIL, FLOW, FLOW_ROUTES, LIFT_LINES (frozenwood/index.js).
import { hfAt } from '../park/heightfield.js';

const CSS = `
#trailmap { position: fixed; inset: 0; z-index: 28; background: rgba(15,18,40,0.82); display: flex; align-items: center; justify-content: center;
  font-family: system-ui, sans-serif; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; }
#trailmap .box { background: #1B1F3B; color: #fff; display: flex; gap: 10px; padding: 8px; box-sizing: border-box; max-width: 98vw; max-height: 98vh; border-top: 3px solid #FFC21A; }
#trailmap .mapwrap { position: relative; flex: 0 0 auto; }
#trailmap canvas { display: block; background: #0d1024; touch-action: none; }
#trailmap .side { display: flex; flex-direction: column; gap: 5px; min-width: 160px; max-width: 220px; overflow-y: auto; overscroll-behavior: contain; touch-action: pan-y; }
#trailmap h2 { margin: 0; font: 800 17px/1.1 system-ui, sans-serif; color: #FFC21A; letter-spacing: 0.04em; }
#trailmap .side > small { color: #C9D2F0; font-size: 10.5px; line-height: 1.3; }
#trailmap button { font: 800 12.5px/1.15 system-ui, sans-serif; text-align: left; background: #2A3060; color: #fff; border: 0; padding: 7px 8px; cursor: pointer; border-left: 5px solid var(--c, transparent); touch-action: manipulation; }
#trailmap button small { display: block; font-weight: 600; font-size: 10px; color: #C9D2F0; }
#trailmap button b { display: inline-block; min-width: 1.4em; color: var(--c, #FFC21A); }
#trailmap .acts { display: flex; gap: 6px; }
#trailmap .acts button { flex: 1; text-align: center; border-left: 0; padding: 9px 6px; font-size: 13px; }
#trailmap .acts .resume { background: #FFC21A; color: #1B1F3B; }
#trailmap .acts .menu { background: #fff; color: #1B1F3B; }
#trailmap .acts .zoom { background: #7FD8FF; color: #1B1F3B; }
#trailmap .legend { font: 600 10px/1.5 system-ui, sans-serif; color: #C9D2F0; }
#trailmap .legend i { display: inline-block; width: 9px; height: 9px; margin: 0 4px 0 8px; vertical-align: -1px; border-radius: 2px; }
#trailmap .legend i:first-child { margin-left: 0; }
@media (orientation: portrait) { #trailmap .box { flex-direction: column; } #trailmap .side { max-width: none; max-height: 30vh; } }
`;

export const LINE_COLOURS = ['#FF2E88', '#FFC21A', '#19D3F3', '#B6F01E', '#FF7A1A', '#B07CFF', '#21E6A8', '#FF5C5C', '#5C8DFF', '#F7E35C', '#FF9FD6', '#9CF0FF'];
const DOT = { BOX: '#2B2F77', PILLOW: '#C03BD6', BLDG: '#7A5A30', ROCK: '#5A5F6E', BRIDGE: '#7A5A30', QP: '#E0561B', PIPE: '#E0561B', HIP: '#E0561B', SPINE: '#E0561B', GAP: '#E0561B', BALL: '#2B2F77', SLOPE: '#5A5F6E', SNOW: '#5A5F6E' };
const STEP = 6; // m per hillshade sample

let shadeCanvas = null;
function hillshade(range) {
  if (shadeCanvas) return shadeCanvas;
  const [X0, Z0, X1, Z1] = range, W = Math.round((X1 - X0) / STEP), H = Math.round((Z1 - Z0) / STEP);
  const img = new Uint8ClampedArray(W * H * 4);
  let lo = Infinity, hi = -Infinity;
  for (let j = 0; j < H; j += 4) for (let i = 0; i < W; i += 4) { const y = hfAt(X0 + i * STEP, Z0 + j * STEP); lo = Math.min(lo, y); hi = Math.max(hi, y); }
  for (let j = 0; j < H; j++) {
    const pz = Z0 + (j + 0.5) * STEP;
    for (let i = 0; i < W; i++) {
      const px = X0 + (i + 0.5) * STEP;
      const y = hfAt(px, pz), dx = (hfAt(px + 3, pz) - hfAt(px - 3, pz)) / 6, dz = (hfAt(px, pz + 3) - hfAt(px, pz - 3)) / 6;
      const n = 1 / Math.hypot(dx, 1, dz), lit = Math.max(0, (dx * 0.55 + 0.7 + dz * 0.45) * n);
      const t = Math.min(1, Math.max(0, (y - lo) / (hi - lo || 1)));
      const k = 0.42 + 0.68 * lit, o = (j * W + i) * 4;
      img[o] = Math.min(255, (168 + 80 * t) * k); img[o + 1] = Math.min(255, (186 + 66 * t) * k); img[o + 2] = Math.min(255, (214 + 41 * t) * k); img[o + 3] = 255;
    }
  }
  shadeCanvas = document.createElement('canvas'); shadeCanvas.width = W; shadeCanvas.height = H;
  shadeCanvas.getContext('2d').putImageData(new ImageData(img, W, H), 0, 0);
  return shadeCanvas;
}

/** The numbered entries of the list and the map: the lines (with their spawn ids) and the lift tops. Pure; exported for the tests. */
export function trailEntries(flow, spawns, routes = {}) {
  const near = (x, z) => spawns.find((s) => Math.hypot(s.px - x, s.pz - z) < 0.5);
  const lines = flow.map((l, i) => ({ n: i + 1, kind: 'line', id: l.id, name: l.label, sub: `${l.ids.length} features`, colour: LINE_COLOURS[i % LINE_COLOURS.length], start: l.start, heading: l.heading, pts: l.pts, exit: l.exit ? [l.pts[l.pts.length - 1], ...l.exit.pts] : null, spawn: near(l.start[0], l.start[1])?.id || null }));
  const lifts = spawns.filter((s) => /^lift/i.test(s.id) || /^Lift/.test(s.name)).map((s, i) => {
    const r = Object.entries(routes).find(([k]) => k.replace(/[^0-9]/g, '') === s.name.replace(/[^0-9]/g, ''));
    const into = r ? flow.find((l) => l.id === r[1].line) : null;
    return { n: lines.length + i + 1, kind: 'lift', id: s.id, name: s.name, sub: into ? `route into ${into.label}` : '', colour: '#FFFFFF', start: [s.px, s.pz], heading: s.heading, spawn: s.id, route: r ? r[1].pts : null };
  });
  return [...lines, ...lifts];
}

/**
 * trail: layout TRAIL; flow: layout FLOW; routes: FLOW_ROUTES; lifts: LIFT_LINES; spawns: the spawn list ({ id, name, px, pz, heading });
 * where(): the rider's { x, z, heading }; onPick(spawnId); onResume(); onMenu().
 */
export function createTrailMap({ trail, flow, routes = {}, lifts = [], spawns, where = () => null, onPick, onResume, onMenu }) {
  if (!trail) return null;
  const [X0, Z0, X1, Z1] = trail.range;
  const entries = trailEntries(flow, spawns, routes);
  let root = null, cv = null, view = null, zoomed = false, drag = null, current = null;

  const fit = () => ({ s: 1, cx: (X0 + X1) / 2, cz: (Z0 + Z1) / 2 });
  function sizeCanvas() {
    const portrait = innerHeight > innerWidth;
    const maxW = portrait ? innerWidth * 0.96 - 16 : innerWidth * 0.98 - 250, maxH = portrait ? innerHeight * 0.62 : innerHeight * 0.94 - 16;
    const ar = (X1 - X0) / (Z1 - Z0), w = Math.min(maxW, maxH * ar), h = w / ar;
    const dpr = Math.min(2, devicePixelRatio || 1);
    cv.style.width = `${Math.round(w)}px`; cv.style.height = `${Math.round(h)}px`; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  }
  // map (px, pz) -> canvas pixel under the view (scale s about centre cx, cz)
  const base = () => cv.width / (X1 - X0);
  const P = (px, pz) => { const k = base() * view.s; return [cv.width / 2 + (px - view.cx) * k, cv.height / 2 + (pz - view.cz) * k]; };
  const unP = (x, y) => { const k = base() * view.s; return [view.cx + (x - cv.width / 2) / k, view.cz + (y - cv.height / 2) / k]; };
  function clampView() {
    const hw = (X1 - X0) / 2 / view.s, hh = (cv.height / base()) / 2 / view.s;
    view.cx = Math.min(X1 - hw, Math.max(X0 + hw, view.cx)); view.cz = Math.min(Z1 - hh, Math.max(Z0 + hh, view.cz));
  }

  function draw() {
    const g = cv.getContext('2d'); if (!g) return;
    const u = cv.width / 700 * Math.sqrt(view.s); // one drawing unit
    g.fillStyle = '#0d1024'; g.fillRect(0, 0, cv.width, cv.height);
    const sh = hillshade(trail.range), [a0, b0] = P(X0, Z0), [a1, b1] = P(X1, Z1);
    g.imageSmoothingEnabled = true; g.drawImage(sh, a0, b0, a1 - a0, b1 - b0);
    const path = (pts) => { g.beginPath(); pts.forEach((p, i) => { const [x, y] = P(p[0], p[1]); i ? g.lineTo(x, y) : g.moveTo(x, y); }); };
    // zones
    g.lineWidth = 1.2 * u; g.strokeStyle = 'rgba(27,31,59,0.35)'; g.setLineDash([4 * u, 3 * u]);
    for (const z of trail.zones) { path([...z.poly, z.poly[0]]); g.stroke(); }
    g.setLineDash([]);
    // lifts
    for (const l of lifts) {
      g.strokeStyle = '#1B1F3B'; g.lineWidth = 2.4 * u; path(l.path.map((p) => [p[0], p[2]])); g.stroke();
      const [x, y] = P(...l.top); g.fillStyle = '#1B1F3B'; g.fillRect(x - 3 * u, y - 3 * u, 6 * u, 6 * u);
    }
    // lift-top routes
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 2 * u; g.setLineDash([6 * u, 5 * u]);
    for (const e of entries) if (e.route) { path(e.route); g.stroke(); }
    g.setLineDash([]);
    // line exits: the line's colour, dashed, to the lift bottom station where the run ends
    g.lineWidth = 2.4 * u; g.setLineDash([5 * u, 4 * u]);
    for (const e of entries) if (e.kind === 'line' && e.exit) { g.strokeStyle = e.colour; path(e.exit); g.stroke(); }
    g.setLineDash([]);
    // lines (under the features)
    for (const e of entries) if (e.kind === 'line') {
      g.strokeStyle = 'rgba(27,31,59,0.55)'; g.lineWidth = 6 * u; g.lineJoin = 'round'; path([e.start, ...e.pts]); g.stroke();
      g.strokeStyle = e.colour; g.lineWidth = 3.4 * u; path([e.start, ...e.pts]); g.stroke();
    }
    // features
    g.strokeStyle = '#D81B7A'; g.lineWidth = 2 * u; g.lineCap = 'round';
    for (const r of trail.rails) { path(r); g.stroke(); }
    for (const [cls, x0, z0] of trail.features) { if (cls === 'AJ' || cls === 'PK') continue; const [x, y] = P(x0, z0); g.fillStyle = DOT[cls] || '#333'; g.beginPath(); g.arc(x, y, 2.1 * u, 0, 7); g.fill(); }
    g.fillStyle = '#E0561B';
    for (const [x0, z0, rot] of trail.kickers) {
      const [x, y] = P(x0, z0), h = rot * Math.PI / 180, f = [Math.sin(h), Math.cos(h)], R = 3.6 * u;
      g.beginPath(); g.moveTo(x + f[0] * R, y + f[1] * R); g.lineTo(x - f[0] * R * 0.7 - f[1] * R * 0.8, y - f[1] * R * 0.7 + f[0] * R * 0.8); g.lineTo(x - f[0] * R * 0.7 + f[1] * R * 0.8, y - f[1] * R * 0.7 - f[0] * R * 0.8); g.closePath(); g.fill();
    }
    // zone names
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${9.5 * u}px system-ui, sans-serif`; g.lineJoin = 'round';
    for (const z of trail.zones) {
      const cx = z.poly.reduce((a, p) => a + p[0], 0) / z.poly.length, cz = z.poly.reduce((a, p) => a + p[1], 0) / z.poly.length, [x, y] = P(cx, cz);
      g.lineWidth = 3 * u; g.strokeStyle = 'rgba(255,255,255,0.85)'; g.strokeText(z.name.toUpperCase(), x, y); g.fillStyle = '#1B1F3B'; g.fillText(z.name.toUpperCase(), x, y);
    }
    // numbered starts
    for (const e of entries) {
      const [x, y] = P(...e.start), on = e.spawn && e.spawn === current, R = (on ? 9.5 : 8) * u;
      g.strokeStyle = '#1B1F3B'; g.lineWidth = 3 * u; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(e.heading) * R * 2, y + Math.cos(e.heading) * R * 2); g.stroke();
      g.fillStyle = e.colour; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); g.lineWidth = (on ? 3 : 2) * u; g.strokeStyle = on ? '#fff' : '#1B1F3B'; g.stroke();
      g.fillStyle = '#1B1F3B'; g.font = `800 ${10.5 * u}px system-ui, sans-serif`; g.fillText(String(e.n), x, y + 0.5 * u);
    }
    // the rider
    const r = where();
    if (r) {
      const [x, y] = P(r.x, r.z), h = r.heading || 0, R = 8 * u, f = [Math.sin(h), Math.cos(h)];
      g.fillStyle = '#19D3F3'; g.strokeStyle = '#fff'; g.lineWidth = 2 * u;
      g.beginPath(); g.moveTo(x + f[0] * R * 1.3, y + f[1] * R * 1.3); g.lineTo(x - f[0] * R * 0.8 - f[1] * R * 0.8, y - f[1] * R * 0.8 + f[0] * R * 0.8); g.lineTo(x - f[0] * R * 0.3, y - f[1] * R * 0.3); g.lineTo(x - f[0] * R * 0.8 + f[1] * R * 0.8, y - f[1] * R * 0.8 - f[0] * R * 0.8); g.closePath(); g.fill(); g.stroke();
      g.font = `800 ${10 * u}px system-ui, sans-serif`; g.lineWidth = 3 * u; g.strokeStyle = '#1B1F3B'; g.strokeText('YOU', x, y - R * 1.9); g.fillStyle = '#19D3F3'; g.fillText('YOU', x, y - R * 1.9);
    }
  }

  function entryAt(x, y) {
    const u = cv.width / 700 * Math.sqrt(view.s); let best = null, bd = 16 * u;
    for (const e of entries) { const [a, b] = P(...e.start), d = Math.hypot(a - x, b - y); if (d < bd) { bd = d; best = e; } }
    return best;
  }

  function setZoom(on) {
    zoomed = on;
    const r = where();
    view = on ? { s: 3.2, cx: r ? r.x : (X0 + X1) / 2, cz: r ? r.z : (Z0 + Z1) / 2 } : fit();
    clampView(); draw();
    const b = root.querySelector('.zoom'); if (b) b.textContent = on ? 'WHOLE MAP' : 'ZOOM';
  }

  function open(cur) {
    current = cur || current;
    if (root) { draw(); return; }
    if (!document.getElementById('trailmap-css')) { const st = document.createElement('style'); st.id = 'trailmap-css'; st.textContent = CSS; document.head.appendChild(st); }
    root = document.createElement('div'); root.id = 'trailmap';
    const legend = `<div class="legend"><i style="background:#E0561B"></i>jumps <i style="background:#D81B7A"></i>rails <i style="background:#2B2F77"></i>boxes <i style="background:#C03BD6"></i>pillows <i style="background:#7A5A30"></i>buildings <i style="background:#1B1F3B;box-shadow:0 0 0 1px #C9D2F0"></i>lifts <i style="background:#19D3F3"></i>you</div>`;
    root.innerHTML = `<div class="box"><div class="mapwrap"><canvas></canvas></div><div class="side">
      <div class="acts"><button class="resume">RESUME</button><button class="zoom">ZOOM</button><button class="menu">MENU</button></div>
      <h2>FROZEN WOOD</h2><small>Coloured lines are the park lines; dashed white routes lead from each lift top into a park; each line runs on, dashed, to a lift, where the run ends and scores its medal. Tap a number to drop in there.</small>${legend}
      ${entries.map((e) => `<button data-sp="${e.spawn || ''}" style="--c:${e.colour}"><b>${e.n}</b>${e.name}<small>${e.sub}</small></button>`).join('')}
    </div></div>`;
    document.body.appendChild(root);
    cv = root.querySelector('canvas');
    sizeCanvas(); view = fit(); clampView(); draw();
    root.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      const b = e.target.closest('button');
      if (b) {
        e.preventDefault();
        if (b.classList.contains('resume')) { close(); onResume && onResume(); return; }
        if (b.classList.contains('menu')) { close(); onMenu && onMenu(); return; }
        if (b.classList.contains('zoom')) { setZoom(!zoomed); return; }
        if (b.dataset.sp) { close(); onPick && onPick(b.dataset.sp); }
        return;
      }
      if (e.target === cv) { e.preventDefault(); const rc = cv.getBoundingClientRect(); drag = { x: e.clientX, y: e.clientY, cx: view.cx, cz: view.cz, k: cv.width / rc.width, moved: false }; cv.setPointerCapture?.(e.pointerId); }
    });
    cv.addEventListener('pointermove', (e) => {
      e.stopPropagation(); if (!drag) return;
      const dx = (e.clientX - drag.x) * drag.k, dy = (e.clientY - drag.y) * drag.k;
      if (Math.hypot(dx, dy) > 6) drag.moved = true;
      if (drag.moved && view.s > 1) { const k = base() * view.s; view.cx = drag.cx - dx / k; view.cz = drag.cz - dy / k; clampView(); draw(); }
    });
    cv.addEventListener('pointerup', (e) => {
      e.stopPropagation(); if (!drag) return;
      const d = drag; drag = null;
      if (d.moved) return;
      const rc = cv.getBoundingClientRect(), hit = entryAt((e.clientX - rc.left) * d.k, (e.clientY - rc.top) * d.k);
      if (hit && hit.spawn) { close(); onPick && onPick(hit.spawn); }
    });
    for (const t of ['pointerup', 'pointermove', 'touchstart']) root.addEventListener(t, (e) => e.stopPropagation(), { passive: true });
    root.addEventListener('touchmove', (e) => { e.stopPropagation(); if (!e.target.closest('.side')) e.preventDefault(); }, { passive: false });
    window.addEventListener('keydown', onKey, true);
  }
  function onKey(e) { if (!root) return; e.stopPropagation(); if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { close(); onResume && onResume(); } }
  function close() { if (root) { root.remove(); root = null; cv = null; drag = null; zoomed = false; window.removeEventListener('keydown', onKey, true); } }

  return { open, close, entries, get visible() { return !!root; } };
}
