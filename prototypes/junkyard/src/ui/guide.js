// "How to trick" (controls fix): the air gestures as they work, drawn with arrows. Opened from the pause menu (tap
// anywhere to go back), and shown on its own for GUIDE_AUTO_MS the first time a player starts riding, without
// blocking the touch (it only reads; the ride goes on underneath). Plain DOM inside the HUD root.
//
//   const g = createGuide(hud.root, { onClose });
//   g.show({ auto })   // auto: the first-run glance, gone by itself
//   g.hide()
//   g.firstRun()       // true once per device (localStorage, guarded: private mode just shows it every run)
const KEY = 'junkyard-jam-guide-seen';
export const GUIDE_AUTO_MS = 6000;

const CSS = `
#hud .guide { position: absolute; inset: 0; z-index: 5; display: none; align-items: center; justify-content: center; background: rgba(27,31,59,0.62); pointer-events: auto; }
#hud .guide.show { display: flex; }
#hud .guide.auto { pointer-events: none; background: rgba(27,31,59,0.35); animation: jjguidein 0.25s ease-out; }
#hud .guide.auto.out { opacity: 0; transition: opacity 0.5s; }
@keyframes jjguidein { from { opacity: 0; } to { opacity: 1; } }
#hud .guide .gp { background: var(--ink); padding: 10px 16px 12px; transform: skewX(-6deg); max-width: 94vw; max-height: 92vh; overflow: hidden; }
#hud .guide .gp > * { transform: skewX(6deg); }
#hud .guide h2 { margin: 0 0 6px; font: 24px "JJ Spray", system-ui, sans-serif; color: #FFC21A; font-weight: normal; }
#hud .guide h2 small { font: 700 11px system-ui, sans-serif; color: #8E94B8; margin-left: 8px; letter-spacing: 0.5px; }
#hud .guide .row { display: flex; gap: 14px; align-items: flex-start; }
#hud .guide .cell { text-align: center; font: 700 11px/1.3 system-ui, sans-serif; color: #C9D2F0; }
#hud .guide .cell b { display: block; font: 15px "JJ Spray", system-ui, sans-serif; font-weight: normal; color: #fff; margin-bottom: 2px; }
#hud .guide svg { display: block; margin: 0 auto; }
#hud .guide svg text { font: 800 9.5px system-ui, sans-serif; fill: #fff; }
#hud .guide svg .k-spin { fill: #19D3F3; } #hud .guide svg .k-flip { fill: #FF2E88; } #hud .guide svg .k-grab { fill: #B6F01E; } #hud .guide svg .k-dim { fill: #8E94B8; }
#hud .guide .list { text-align: left; margin: 0; padding: 0; list-style: none; font: 700 12px/1.55 system-ui, sans-serif; color: #fff; }
#hud .guide .list i { font-style: normal; color: #FFC21A; }
#hud .guide .park { margin-top: 6px; font: 700 11px/1.4 system-ui, sans-serif; color: #C9D2F0; text-align: center; }
#hud .guide .park i { font-style: normal; color: #FFC21A; margin-right: 4px; } #hud .guide .park b { color: #fff; }
#hud .guide .park .k-r { color: #B6F01E; } #hud .guide .park .k-o { color: #FF7A1A; } #hud .guide .park .k-g { color: #FFC21A; }
#hud .guide .foot { margin-top: 6px; font: 700 11px system-ui, sans-serif; color: #8E94B8; text-align: center; }
@media (max-height: 360px) { #hud .guide .gp { padding: 6px 12px 8px; } #hud .guide h2 { font-size: 20px; margin-bottom: 2px; } #hud .guide svg { width: 196px; height: 136px; } }
@media (max-width: 760px) and (orientation: landscape) { #hud .guide svg { width: 196px; height: 136px; } #hud .guide .list { font-size: 11px; } }
@media (orientation: portrait) { #hud .guide .row { flex-wrap: wrap; justify-content: center; } }
`;

// an arrow from the centre (80, 80) toward `deg` (screen: 0 right, 90 down), its label beyond the head
function arrow(deg, label, cls, r0 = 16, r1 = 46, rl = 64) {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  const x0 = 80 + c * r0, y0 = 80 + s * r0, x1 = 80 + c * r1, y1 = 80 + s * r1;
  const hx = -s * 5, hy = c * 5, bx = x1 - c * 9, by = y1 - s * 9;
  const lx = 80 + c * rl, ly = 80 + s * rl + 3.5;
  const anchor = Math.abs(c) < 0.3 ? 'middle' : c > 0 ? 'start' : 'end';
  const lines = label.split('|');
  const tl = lines.map((t, i) => `<tspan x="${lx.toFixed(1)}" dy="${i ? 10.5 : (lines.length - 1) * -5.25}">${t}</tspan>`).join('');
  return `<line x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${bx.toFixed(1)}" y2="${by.toFixed(1)}" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>`
    + `<polygon points="${x1.toFixed(1)},${y1.toFixed(1)} ${(bx + hx).toFixed(1)},${(by + hy).toFixed(1)} ${(bx - hx).toFixed(1)},${(by - hy).toFixed(1)}" fill="currentColor"/>`
    + `<text class="${cls}" x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${anchor}">${tl}</text>`;
}

export const FLICKS = [
  [0, 'BS SPIN', 'k-spin'], [180, 'FS SPIN', 'k-spin'], [-90, 'BACKFLIP', 'k-flip'], [90, 'FRONTFLIP', 'k-flip'],
  [-45, 'CORK', 'k-flip'], [-135, 'CORK', 'k-flip'], [45, 'RODEO', 'k-flip'], [135, 'RODEO', 'k-flip'],
];
export const GRABS = [[-90, 'METHOD'], [90, 'TAIL'], [180, 'MUTE'], [0, 'STALEFISH']];

function flickSvg() {
  return `<svg width="230" height="160" viewBox="-35 0 230 160" style="color:#fff">${FLICKS.map(([d, l, c]) => arrow(d, l, c)).join('')}`
    + '<circle cx="80" cy="80" r="9" fill="none" stroke="#fff" stroke-width="2.5"/></svg>';
}
function holdSvg() {
  return `<svg width="230" height="160" viewBox="-35 0 230 160" style="color:#B6F01E">${GRABS.map(([d, l]) => arrow(d, l, 'k-grab', 18, 42, 58)).join('')}`
    + '<circle cx="80" cy="80" r="13" fill="#B6F01E" opacity="0.35"/><circle cx="80" cy="80" r="8" fill="#B6F01E"/></svg>';
}

/** True the first time on this device (and marks it seen); storage that is missing or throws counts as a first run. */
export function guideFirstRun(storage = globalThis.localStorage) {
  try {
    if (storage && storage.getItem(KEY)) return false;
    if (storage) storage.setItem(KEY, '1');
  } catch { /* private mode or blocked storage: show it */ }
  return true;
}

export function createGuide(root, { onClose } = {}) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const el = document.createElement('div');
  el.className = 'guide';
  el.innerHTML = `<div class="gp"><h2>HOW TO TRICK<small>IN THE AIR</small></h2><div class="row">
      <div class="cell"><b>FLICK</b>${flickSvg()}a trick each flick</div>
      <div class="cell"><b>TOUCH &amp; HOLD</b>${holdSvg()}keep still: indy &middot; drag: pick the grab</div>
      <div class="cell"><ul class="list">
        <li><i>TAP</i> shifty</li>
        <li><i>FLICK &times; 3</i> three tricks in a big air: CHAIN x1.5, x2, x2.5</li>
        <li><i>FLICK + KEEP DOWN</i> go bigger, with a grab</li>
        <li><i>HOLD 0.5 s</i> tweaked grab</li>
        <li><i>DOUBLE TAP</i> boost, when the bar is full</li>
        <li><i>KEEP HITTING</i> within 4 s to keep the line and chain</li>
      </ul></div></div>
      <div class="park"><i>IN THE PARK</i> fly through the <b class="k-r">RINGS</b> (gold glow: you're on line) &middot; hit anything <b class="k-o">ORANGE</b> &middot; skim the <b>TREES</b> &middot; ride the <b>GATES</b> &middot; smash the <b>PROPS</b> &middot; grab the gold <b class="k-g">NUTS</b></div>
      <div class="foot">tap to close</div></div>`;
  root.appendChild(el);
  let timer = 0;
  const g = {
    el,
    get visible() { return el.classList.contains('show'); },
    show({ auto = false } = {}) {
      clearTimeout(timer);
      el.classList.remove('out');
      el.classList.toggle('auto', auto);
      el.querySelector('.foot').textContent = auto ? 'pause (top left) to see this again' : 'tap to close';
      el.classList.add('show');
      if (auto) timer = setTimeout(() => { el.classList.add('out'); timer = setTimeout(() => g.hide(), 500); }, GUIDE_AUTO_MS);
    },
    hide() { clearTimeout(timer); el.classList.remove('show', 'auto', 'out'); },
    firstRun: guideFirstRun,
  };
  el.addEventListener('pointerdown', (e) => {
    if (el.classList.contains('auto')) return;
    e.stopPropagation(); e.preventDefault();
    g.hide();
    onClose && onClose();
  });
  return g;
}
