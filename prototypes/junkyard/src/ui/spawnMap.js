// The Glacier's spawn selector: a small top-down map of the mountain (uphill at the top, the rider's left on the right,
// as a trail map is drawn) with the game's spawn points on it, and one button per spawn beside it. A tap on a dot or a
// button picks that spawn: the rider goes there now and RESTART uses it from then on (game.js saves the choice).
// Built on the first open and removed on close, so it costs no DOM nodes or frames while riding.
import { hfAt } from '../park/heightfield.js';

const CSS = `
#spawnmap { position: fixed; inset: 0; z-index: 30; background: rgba(27,31,59,0.7); display: flex; align-items: center; justify-content: center; font-family: system-ui, sans-serif; touch-action: none; }
#spawnmap .box { background: #1B1F3B; color: #fff; padding: 10px 12px; display: flex; gap: 12px; max-height: 94vh; max-width: 96vw; box-sizing: border-box; border-top: 3px solid #FFC21A; }
#spawnmap canvas { height: min(86vh, 720px); width: auto; aspect-ratio: var(--ar); background: #0d1024; touch-action: none; cursor: pointer; }
#spawnmap .side { display: flex; flex-direction: column; gap: 6px; min-width: 150px; overflow-y: auto; }
#spawnmap h2 { margin: 0 0 2px; font: 800 18px/1.1 system-ui, sans-serif; color: #FFC21A; letter-spacing: 0.04em; }
#spawnmap .side > small { color: #C9D2F0; font-size: 11px; line-height: 1.3; }
#spawnmap button { font: 800 13px/1.15 system-ui, sans-serif; text-align: left; background: #2A3060; color: #fff; border: 0; padding: 7px 9px; border-left: 4px solid transparent; cursor: pointer; }
#spawnmap button small { display: block; font-weight: 600; font-size: 10.5px; color: #C9D2F0; }
#spawnmap button.on { border-left-color: #FFC21A; background: #3A4180; }
#spawnmap button b { display: inline-block; min-width: 1.3em; color: #FFC21A; }
#spawnmap .close { margin-top: auto; text-align: center; background: #FF2E88; }
`;

/** View box of the map (map metres): px (left to right), pz (top to bottom). */
export const VIEW = { px0: -820, px1: 360, pz0: -150, pz1: 1760 };
const STEP = 5; // metres per shade sample

/** Map point to canvas pixel (w, h: the canvas size). */
export const toCanvas = (px, pz, w, h) => [((px - VIEW.px0) / (VIEW.px1 - VIEW.px0)) * w, ((pz - VIEW.pz0) / (VIEW.pz1 - VIEW.pz0)) * h];

/** The spawn nearest a canvas point (canvas pixels), within `r` pixels, or null. */
export function spawnAtCanvas(spawns, x, y, w, h, r = 24) {
  let best = null, bd = r;
  for (const s of spawns) { const [cx, cy] = toCanvas(s.px, s.pz, w, h); const d = Math.hypot(cx - x, cy - y); if (d <= bd) { bd = d; best = s; } }
  return best;
}

let shade = null; // the hillshade, made once (ImageData-sized RGBA)
function hillshade(w, h, regionAt) {
  const img = new Uint8ClampedArray(w * h * 4);
  const lx = -0.55, lz = -0.45, ly = 0.7; // light from up-left
  const lo = -700, hi = 40;
  const e = [0, 0];
  for (let j = 0; j < h; j++) {
    const pz = VIEW.pz0 + ((j + 0.5) / h) * (VIEW.pz1 - VIEW.pz0);
    if (regionAt) regionAt(pz, e);
    for (let i = 0; i < w; i++) {
      const px = VIEW.px0 + ((i + 0.5) / w) * (VIEW.px1 - VIEW.px0);
      const y = hfAt(px, pz), dx = (hfAt(px + 2, pz) - hfAt(px - 2, pz)) / 4, dz = (hfAt(px, pz + 2) - hfAt(px, pz - 2)) / 4;
      const n = 1 / Math.hypot(dx, 1, dz), lit = Math.max(0, (-dx * lx + ly - dz * lz) * n);
      const t = Math.min(1, Math.max(0, (y - lo) / (hi - lo)));
      const inside = !regionAt || (px >= e[0] && px <= e[1]);
      const k = (0.35 + 0.75 * lit) * (inside ? 1 : 0.45);
      const o = (j * w + i) * 4;
      img[o] = (150 + 90 * t) * k; img[o + 1] = (172 + 75 * t) * k; img[o + 2] = (205 + 50 * t) * k; img[o + 3] = 255;
    }
  }
  return img;
}

/**
 * spawns: [{ id, name, sub, px, pz, heading (deg) }]; lines: { name: [[px, pz]...] }; lift: [[px, pz], [px, pz]];
 * regionAt(pz, out): the play region's edges; onPick(id); where(): the rider's { x, z } now.
 */
export function createSpawnMap({ spawns, lines = {}, lift = null, regionAt = null, onPick, onClose, where = () => null }) {
  let root = null, current = 'start';
  const W = Math.round((VIEW.px1 - VIEW.px0) / STEP), H = Math.round((VIEW.pz1 - VIEW.pz0) / STEP);

  function draw(cv) {
    const dpr = Math.min(2, (typeof devicePixelRatio === 'number' && devicePixelRatio) || 1);
    const cw = Math.round(W * dpr * 1.6), ch = Math.round(H * dpr * 1.6);
    cv.width = cw; cv.height = ch;
    const g = cv.getContext('2d');
    if (!g) return;
    if (!shade) shade = hillshade(W, H, regionAt);
    const base = document.createElement('canvas'); base.width = W; base.height = H;
    base.getContext('2d').putImageData(new ImageData(shade, W, H), 0, 0);
    g.imageSmoothingEnabled = true; g.drawImage(base, 0, 0, cw, ch);
    const P = (px, pz) => toCanvas(px, pz, cw, ch), u = cw / W / 1.6; // u: one css-ish unit
    // run lines
    g.lineWidth = 1.6 * u; g.strokeStyle = 'rgba(255,255,255,0.45)'; g.setLineDash([5 * u, 4 * u]);
    for (const [name, pts] of Object.entries(lines)) {
      if (name === 'main' || !pts || pts.length < 2) continue;
      g.beginPath(); pts.forEach(([x, z], i) => { const [a, b] = P(x, z); i ? g.lineTo(a, b) : g.moveTo(a, b); }); g.stroke();
    }
    g.setLineDash([]);
    // the lift
    if (lift) { g.strokeStyle = '#1B1F3B'; g.lineWidth = 2.2 * u; g.beginPath(); const [a, b] = P(...lift[0]), [c, d] = P(...lift[1]); g.moveTo(a, b); g.lineTo(c, d); g.stroke();
      g.fillStyle = '#1B1F3B'; g.font = `700 ${10 * u}px system-ui, sans-serif`; g.fillText('LIFT', (a + c) / 2 + 5 * u, (b + d) / 2); }
    // the rider
    const r = where();
    if (r) { const [a, b] = P(r.x, r.z); g.fillStyle = '#19D3F3'; g.strokeStyle = '#fff'; g.lineWidth = 1.5 * u; g.beginPath(); g.arc(a, b, 4.5 * u, 0, 7); g.fill(); g.stroke(); }
    // the spawns: a dot, a facing tick and a number
    spawns.forEach((s, i) => {
      const [a, b] = P(s.px, s.pz), on = s.id === current, R = (on ? 11 : 9) * u, h = s.heading * Math.PI / 180;
      g.strokeStyle = on ? '#FFC21A' : '#FF2E88'; g.lineWidth = 3 * u;
      g.beginPath(); g.moveTo(a, b); g.lineTo(a + Math.sin(h) * R * 2.1, b + Math.cos(h) * R * 2.1); g.stroke();
      g.fillStyle = on ? '#FFC21A' : '#FF2E88'; g.beginPath(); g.arc(a, b, R, 0, 7); g.fill();
      g.strokeStyle = '#1B1F3B'; g.lineWidth = 2 * u; g.stroke();
      g.fillStyle = '#1B1F3B'; g.font = `800 ${12 * u}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(i + 1), a, b + 0.5 * u);
      g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = `800 ${11 * u}px system-ui, sans-serif`;
      g.lineWidth = 3 * u; g.strokeStyle = 'rgba(27,31,59,0.85)';
      const lx = s.px > 100 ? a - R - 4 * u - g.measureText(s.name).width : a + R + 4 * u;
      g.strokeText(s.name, lx, b); g.fillText(s.name, lx, b);
    });
  }

  function pick(id) { current = id; close(); onPick && onPick(id); }

  function open(cur) {
    if (cur) current = cur;
    if (root) return;
    if (!document.getElementById('spawnmap-css')) { const st = document.createElement('style'); st.id = 'spawnmap-css'; st.textContent = CSS; document.head.appendChild(st); }
    root = document.createElement('div'); root.id = 'spawnmap';
    root.innerHTML = `<div class="box"><canvas style="--ar:${W}/${H}"></canvas><div class="side"><h2>SPAWN POINTS</h2><small>The Glacier's spawns, from the game. Tap a dot or a name.</small>${
      spawns.map((s, i) => `<button data-id="${s.id}" class="${s.id === current ? 'on' : ''}"><b>${i + 1}</b>${s.name}<small>${s.sub}</small></button>`).join('')}<button class="close">BACK</button></div></div>`;
    document.body.appendChild(root);
    const cv = root.querySelector('canvas');
    draw(cv);
    const stop = (e) => { e.stopPropagation(); };
    root.addEventListener('pointerdown', (e) => {
      stop(e);
      const b = e.target.closest('button');
      if (b) { e.preventDefault(); if (b.classList.contains('close')) { close(); onClose && onClose(); } else pick(b.dataset.id); return; }
      if (e.target === cv) {
        e.preventDefault();
        const rc = cv.getBoundingClientRect();
        const s = spawnAtCanvas(spawns, ((e.clientX - rc.left) / rc.width) * W, ((e.clientY - rc.top) / rc.height) * H, W, H, 9);
        if (s) pick(s.id);
        return;
      }
      if (e.target === root) { close(); onClose && onClose(); }
    });
    for (const t of ['pointerup', 'pointermove', 'touchstart', 'touchmove']) root.addEventListener(t, stop, { passive: true });
  }

  function close() { if (root) { root.remove(); root = null; } }

  return { open, close, get visible() { return !!root; }, get current() { return current; }, set current(v) { current = v; } };
}
