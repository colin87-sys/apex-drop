import { CONTROLS } from '../config.js';
// "How to trick" (controls fix): the gestures as they work, drawn with arrows. Three pages (trick depth stage 3):
// IN THE AIR, ON A RAIL, ON THE SNOW; a tap goes to the next, the last tap closes. Opened from the pause menu, and
// page 1 shown on its own for GUIDE_AUTO_MS the first time a player starts riding, without blocking the touch (it
// only reads; the ride goes on underneath). Plain DOM inside the HUD root.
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
#hud .guide svg text.pl { font-size: 8.5px; } #hud .guide svg .pad { fill: rgba(255,255,255,0.06); stroke: #8E94B8; stroke-width: 1; } #hud .guide svg .pad.mid { fill: rgba(255,194,26,0.18); }
#hud .guide svg .scr { fill: rgba(255,255,255,0.05); stroke: #8E94B8; stroke-width: 1.5; } #hud .guide svg .cut { stroke: #8E94B8; stroke-dasharray: 3 3; }
#hud .guide .beats { gap: 18px; margin-bottom: 4px; } #hud .guide .beats .cell { width: 118px; }
@media (max-height: 360px) { #hud .guide svg.beat { width: 80px; height: 80px; } }
@media (orientation: portrait) { #hud .guide .beats { gap: 6px; } #hud .guide .beats .cell { width: 44%; } #hud .guide svg.beat { width: 84px; height: 84px; } }
#hud .guide .page { display: none; } #hud .guide .page.on { display: block; }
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
// control review C2: a second finger grabs where the hand goes (riding forward: the toe edge on the right; switch
// mirrors it), top row the front hand (the split at 55% of the height); a drag from there changes it
export const GRAB_PLACES = [['top', 'left', 'MELON'], ['top', 'right', 'MUTE'], ['bottom', 'left', 'STALEFISH'], ['bottom', 'right', 'INDY']];
export const GRAB_DRAGS = [['up', 'NOSE GRAB'], ['down', 'TAIL GRAB']];
// trick depth 1.4: the stance pad on a rail, rows press up / none / down, columns lean left / none / right
export const STANCE_PAD = [
  ['NOSE SLIDE', 'NOSE PRESS', 'NOSE BLUNT'],
  ['BOARDSLIDE', '50-50', 'LIPSLIDE'],
  ['TAIL SLIDE', 'TAIL PRESS', 'BLUNT SLIDE'],
];

function flickSvg() {
  return `<svg width="230" height="160" viewBox="-35 0 230 160" style="color:#fff">${FLICKS.map(([d, l, c]) => arrow(d, l, c)).join('')}`
    + '<circle cx="80" cy="80" r="9" fill="none" stroke="#fff" stroke-width="2.5"/></svg>';
}
function holdSvg() {
  // the screen as the board seen from behind: four places, the front-hand row above the 55% line
  const W = 200, H = 120, x0 = 15, y0 = 20, split = y0 + H * 0.55;
  const q = GRAB_PLACES.map(([row, col, l]) => `<text class="k-grab" x="${x0 + (col === 'left' ? W / 4 : (3 * W) / 4)}" y="${row === 'top' ? y0 + H * 0.3 : y0 + H * 0.8}" text-anchor="middle">${l}</text>`).join('');
  return `<svg width="230" height="160" viewBox="0 0 230 160" style="color:#B6F01E"><rect class="scr" x="${x0}" y="${y0}" width="${W}" height="${H}" rx="8"/>`
    + `<line class="cut" x1="${x0}" y1="${split}" x2="${x0 + W}" y2="${split}"/><line class="cut" x1="${x0 + W / 2}" y1="${y0}" x2="${x0 + W / 2}" y2="${y0 + H}"/>${q}`
    + `<text class="k-dim" x="${x0 + W / 2}" y="12" text-anchor="middle">drag up: NOSE &middot; down: TAIL</text>`
    + `<text class="k-dim" x="${x0 + W / 2}" y="${y0 + H + 14}" text-anchor="middle">front hand above &middot; back hand below</text></svg>`;
}
/** Throw and Hold E4: the left thumb's stick, a cross round where it lands: swipe for NOSE, TAIL, MELON or MUTE. */
function stickSvg() {
  const t = (x, y, l, c = 'k-grab') => `<text class="${c}" x="${x}" y="${y}" text-anchor="middle">${l}</text>`;
  return '<svg width="230" height="160" viewBox="0 0 230 160" style="color:#B6F01E">'
    + `${ARROW(115, 66, 115, 30, '#B6F01E')}${ARROW(115, 94, 115, 130, '#B6F01E')}${ARROW(97, 80, 52, 80, '#B6F01E')}${ARROW(133, 80, 178, 80, '#B6F01E')}`
    + `${t(115, 20, 'NOSE')}${t(115, 150, 'TAIL')}${t(30, 84, 'MELON')}${t(200, 84, 'MUTE')}`
    + `<circle cx="115" cy="80" r="9" fill="rgba(255,255,255,0.18)" stroke="#fff" stroke-width="2.5"/>`
    + `${t(115, 70, 'TAP: INDY', 'k-dim')}${t(115, 100, 'HOLD: STALEFISH', 'k-dim')}</svg>`;
}
function padSvg() {
  // the nine stances around the steering thumb
  const c = 56, x0 = 31, y0 = 8;
  const cells = STANCE_PAD.flatMap((row, i) => row.map((l, j) => `<rect class="pad${i === 1 && j === 1 ? ' mid' : ''}" x="${x0 + j * c}" y="${y0 + i * 48}" width="${c - 3}" height="45" rx="4"/>`
    + `<text x="${x0 + j * c + (c - 3) / 2}" y="${y0 + i * 48 + 26}" text-anchor="middle" class="pl${i === 1 && j === 1 ? '' : ' k-dim'}">${l.replace(' ', '|').split('|').map((t, k) => `<tspan x="${x0 + j * c + (c - 3) / 2}" dy="${k ? 10 : -3}">${t}</tspan>`).join('')}</text>`)).join('');
  return `<svg width="230" height="160" viewBox="0 0 230 160">${cells}<circle cx="${x0 + c * 1.5 - 1.5}" cy="${y0 + 48 + 37}" r="5" fill="#FFC21A"/></svg>`;
}
function snowSvg() {
  // a thumb dragged down or up and kept (a press), then a side flick (a butter)
  return `<svg width="230" height="160" viewBox="-35 0 230 160" style="color:#fff">${arrow(-90, 'NOSE', 'k-spin', 16, 42, 58)}${arrow(90, 'TAIL', 'k-spin', 16, 42, 58)}`
    + `${arrow(0, 'BUTTER', 'k-grab', 16, 42, 50)}${arrow(180, 'BUTTER', 'k-grab', 16, 42, 50)}`
    + '<circle cx="80" cy="80" r="9" fill="none" stroke="#fff" stroke-width="2.5"/></svg>';
}

// Air plan H1: page 1's four beats, one thumb each (110 x 110)
const THUMB = (x, y) => `<circle cx="${x}" cy="${y}" r="8" fill="rgba(255,255,255,0.18)" stroke="#fff" stroke-width="2.5"/>`;
const ARROW = (x0, y0, x1, y1, c) => {
  const a = Math.atan2(y1 - y0, x1 - x0), hx = Math.cos(a), hy = Math.sin(a), bx = x1 - hx * 8, by = y1 - hy * 8;
  return `<line x1="${x0}" y1="${y0}" x2="${bx.toFixed(1)}" y2="${by.toFixed(1)}" stroke="${c}" stroke-width="4" stroke-linecap="round"/>`
    + `<polygon points="${x1},${y1} ${(bx - hy * 5).toFixed(1)},${(by + hx * 5).toFixed(1)} ${(bx + hy * 5).toFixed(1)},${(by - hx * 5).toFixed(1)}" fill="${c}"/>`;
};
export function beatSvg(kind) {
  const open = '<svg class="beat" width="110" height="110" viewBox="0 0 110 110">';
  if (kind === 'pop') {
    return `${open}<path d="M8 96 L62 96 Q86 94 98 66 L98 96 Z" fill="rgba(255,194,26,0.25)" stroke="#FFC21A" stroke-width="2"/>`
      + `<rect x="58" y="88" width="34" height="8" fill="#FFC21A" opacity="0.8"/>${ARROW(55, 70, 55, 18, '#fff')}${THUMB(55, 74)}</svg>`;
  }
  if (kind === 'trick') {
    return `${open}${ARROW(55, 55, 96, 55, '#19D3F3')}${ARROW(55, 55, 14, 55, '#19D3F3')}${ARROW(55, 55, 55, 14, '#FF2E88')}${ARROW(55, 55, 55, 96, '#FF2E88')}${THUMB(55, 55)}</svg>`;
  }
  if (kind === 'grab') {
    return `${open}<rect class="scr" x="8" y="14" width="94" height="82" rx="7"/><line class="cut" x1="8" y1="59" x2="102" y2="59"/><line class="cut" x1="55" y1="14" x2="55" y2="96"/>`
      + `<rect x="57" y="16" width="43" height="41" rx="5" fill="rgba(182,240,30,0.3)"/><text class="k-grab" x="78" y="31" text-anchor="middle">MUTE</text>${THUMB(78, 44)}</svg>`;
  }
  if (kind === 'stick') {
    // Throw and Hold: the left thumb swipes (left half of the screen), the right thumb throws
    return `${open}<rect class="scr" x="8" y="14" width="94" height="82" rx="7"/><line class="cut" x1="43" y1="14" x2="43" y2="96"/>`
      + `${ARROW(25, 70, 25, 28, '#B6F01E')}${THUMB(25, 72)}<text class="k-grab" x="25" y="24" text-anchor="middle">NOSE</text>`
      + `${ARROW(72, 62, 94, 62, '#19D3F3')}${THUMB(66, 62)}</svg>`;
  }
  // land (the timing circles): the LAND circle, its inner disc filling the ring in the gold band, tapped
  return `${open}<circle cx="55" cy="38" r="24" fill="rgba(27,31,59,0.28)"/><circle cx="55" cy="38" r="17.5" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="5"/>`
    + `<circle cx="55" cy="38" r="23" fill="none" stroke="#FFC83D" stroke-width="7"/><circle cx="55" cy="38" r="21" fill="rgba(255,255,255,0.6)" stroke="#fff" stroke-width="1.5"/>`
    + `<circle cx="55" cy="38" r="23" fill="none" stroke="#fff" stroke-width="2"/>${THUMB(55, 80)}</svg>`;
}
/** Throw and Hold: the same four beats, the grab's words and picture changed. */
export const BEATS_THROW = [
  ['pop', 'POP', 'tap at the lip, or swipe up'],
  ['trick', 'TRICK', 'right thumb: flick once'],
  ['stick', 'GRAB', 'left thumb: tap or swipe'],
  ['land', 'LAND', 'tap when the circle fills the ring'],
];
export const BEATS = [
  ['pop', 'POP', 'tap at the lip, or swipe up'],
  ['trick', 'TRICK', 'flick once: spin or flip'],
  ['grab', 'GRAB', 'tap a corner: it stays on'],
  ['land', 'LAND', 'tap when the circle fills the ring'],
];

// The pages' text (tests/controlsfix.test.mjs reads it)
export const PAGES = [
  { tag: 'IN THE AIR', list: [
    ['POP, TRICK, GRAB, LAND', 'one touch each, in that order'],
    ['SWIPE UP AND SIDEWAYS', 'pop into a spin &middot; SLIDE DOWN TO LOAD, FLICK UP TO POP'],
    ['TAP A CORNER', 'grab: the corner picks it (MUTE, MELON, INDY, STALEFISH) and it stays on; with the circle filling the ring: PERFECT GRAB'],
    ['TAP WHEN THE CIRCLE FILLS THE RING', 'on the snow where you land: in the gold, STOMP (and the grab lets go) &middot; early or late: a jam, just no bonus'],
    ['FLICK THE OTHER WAY', 'shifty'],
    ['DOUBLE TAP', 'boost, when the bar is full'],
  ] },
  { tag: 'MORE IN THE AIR', list: [
    ['FLICK AGAIN THE SAME WAY', 'a half turn more, or a second flip'],
    ['ONE ROTATION AT A TIME', 'spin or flip: the other waits for a big air &middot; a diagonal flick is a cork or rodeo'],
    ['FLICK, THEN TAP A CORNER', 'the grab adds points (it stays on; only keeping your thumb down makes the spin bigger)'],
    ['FLICK + KEEP DOWN', 'go bigger, with a grab'],
    ['HOLD 0.5 s', 'tweaked grab (a tweaked MELON is a METHOD)'],
  ] },
  { tag: 'ON A RAIL', list: [
    ['SLIDE YOUR THUMB', 'pick the slide: lean left or right, drag up or down'],
    ['CHANGE SLIDES', 'each new one scores: RAIL x1.25, x1.5, x1.75'],
    ['FLICK DOWN', 'switch-up'],
    ['TAP', 'pop off (in the gold zone: PERFECT)'],
    ['FLICK SIDEWAYS', 'spin off: SPIN OUT'],
    ['FLICK SIDEWAYS JUST BEFORE THE RAIL', 'spin on: SPIN ON'],
    ['LEAN THE WAY YOU SPIN', '270 on or off'],
  ] },
  { tag: 'ON THE SNOW', list: [
    ['SLIDE DOWN, KEEP', 'CROUCH: tuck for speed and load the pop &middot; LET GO to pop (the longer the crouch, the higher)'],
    ['SWIPE UP, KEEP', 'SLASH: brakes for as long as you hold it (a quick flick up pops)'],
    ['PIPE: SWIPE UP AT THE LIP', 'pops out of the wall (on the gold lip: PERFECT) &middot; at an angle: a spin'],
    ['PIPE: FLICK BACK OFF THE WALL', 'PUSH-OFF &middot; drag down and hold at the lip: HANDPLANT'],
    ['TAP AT A WALL', 'wall tap (in the air: WALL BONK)'],
    ['TAP AS YOU BONK', 'TAPPED BONK'],
    ['STYLE', 'grab your spins, land PERFECT, link your manuals: up to +50%'],
  ] },
];
/** Throw and Hold (the default scheme): the air pages say the new gestures; the rail and snow pages are shared. */
export const PAGES_THROW = [
  { tag: 'IN THE AIR', list: [
    ['POP, TRICK, GRAB, LAND', 'one touch each, in that order'],
    ['SWIPE UP AND SIDEWAYS', 'pop into a spin &middot; SLIDE DOWN TO LOAD, FLICK UP TO POP'],
    ['FLICK (RIGHT THUMB)', 'spin: left or right &middot; flip: up or down'],
    ['LEFT THUMB: TAP OR SWIPE', 'grab: TAP INDY, SWIPE NOSE, TAIL, MELON or MUTE, KEEP IT DOWN: STALEFISH; with the circle filling the ring: PERFECT GRAB'],
    ['LEFT THUMB: SWIPE A DIAGONAL', 'up: JAPAN (toe side) or METHOD (heel side) &middot; down: CRAIL (toe side) or SEATBELT (heel side)'],
    ['TAP WHEN THE CIRCLE FILLS THE RING', 'on the snow where you land: in the gold, STOMP (and the grab lets go) &middot; early or late: a jam, just no bonus'],
    ['DOUBLE TAP', 'boost, when the bar is full'],
  ] },
  { tag: 'MORE IN THE AIR', list: [
    ['FLICK', 'a spin or a flip, sized to the air'],
    ['KEEP CIRCLING', '+180 for each half circle (a flip: each full circle), as far as the air fits'],
    ['FLICK UP OR DOWN WHILE YOU SPIN', 'CORK (up) or RODEO (down); or flick a diagonal to start one &middot; corks and doubles need a pop or an early flick'],
    ['FLICK THE OTHER WAY', 'stop at a 180'],
    ['LEFT THUMB', 'the grabs: two different ones an air; lift and pick again for the second'],
    ['TAP THE OTHER THUMB', 'for the other hand: TAIL is BLOODY DRACULA, NOSE ROCKET AIR, INDY or MUTE DOUBLE HANDER'],
    ['FLIP, LIFT, THEN PRESS AND HOLD THE RIGHT THUMB', 'LAWN DART: the flip hangs; let go to tuck (press in the first half of the flip)'],
    ['KEEP IT DOWN 0.5 s', 'tweaked grab (a tweaked MELON is a METHOD, a tweaked MUTE a JAPAN)'],
    ['KEEP THE CROUCH THUMB DOWN AND TAP WITH THE OTHER', 'a thumb that lifts at the lip loses the crouch'],
  ] },
  { tag: 'ON A RAIL', list: [
    ['LEFT THUMB: SLIDE IT', 'pick the slide: lean left or right, drag up or down (a quick side swipe leans too, it never hops you off)'],
    ['CHANGE SLIDES', 'each new one scores: RAIL x1.25, x1.5, x1.75'],
    ['RIGHT THUMB: FLICK LEFT OR RIGHT', 'spin on the rail: 180 a flick, flick again for a 360'],
    ['FLICK DOWN', 'switch-up'],
    ['TAP OR FLICK UP', 'pop off (in the gold zone: PERFECT)'],
    ['RIGHT THUMB: FLICK SIDEWAYS IN THE GOLD ZONE', 'spin off: SPIN OUT'],
    ['FLICK SIDEWAYS JUST BEFORE THE RAIL', 'spin on: SPIN ON'],
  ] },
  PAGES[3],
];
const list = (p) => `<ul class="list">${p.list.map(([k, v]) => `<li><i>${k}</i> ${v}</li>`).join('')}</ul>`;

/** True the first time on this device (and marks it seen); storage that is missing or throws counts as a first run. */
export function guideFirstRun(storage = globalThis.localStorage) {
  try {
    if (storage && storage.getItem(KEY)) return false;
    if (storage) storage.setItem(KEY, '1');
  } catch { /* private mode or blocked storage: show it */ }
  return true;
}

export function createGuide(root, { onClose } = {}) {
  const T = CONTROLS.THROW, PG = T ? PAGES_THROW : PAGES, BT = T ? BEATS_THROW : BEATS;
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const el = document.createElement('div');
  el.className = 'guide';
  el.innerHTML = `<div class="gp"><h2>HOW TO TRICK<small></small></h2>
      <div class="page"><div class="row beats">${BT.map(([k, t, v]) => `<div class="cell"><b>${t}</b>${beatSvg(k)}${v}</div>`).join('')}</div>
        <div class="row">${list(PG[0])}</div>
        <div class="park"><i>IN THE PARK</i> fly through the <b class="k-r">RINGS</b> (gold glow: you're on line) &middot; hit anything <b class="k-o">ORANGE</b> &middot; skim the <b>TREES</b> &middot; ride the <b>GATES</b> &middot; smash the <b>PROPS</b> &middot; grab the gold <b class="k-g">NUTS</b></div></div>
      <div class="page"><div class="row">
        <div class="cell"><b>${T ? 'RIGHT THUMB' : 'FLICK'}</b>${flickSvg()}${T ? 'flick, then keep circling' : 'a trick each flick'}</div>
        <div class="cell"><b>${T ? 'LEFT THUMB' : 'SECOND FINGER'}</b>${T ? stickSvg() : holdSvg()}${T ? 'swipe from where it lands' : 'touch where your hand goes'}</div>
        <div class="cell">${list(PG[1])}</div></div></div>
      <div class="page"><div class="row">
        <div class="cell"><b>STANCE PAD</b>${padSvg()}slide your thumb: pick the slide</div>
        <div class="cell">${list(PG[2])}</div></div></div>
      <div class="page"><div class="row">
        <div class="cell"><b>PRESS</b>${snowSvg()}drag and keep, then flick</div>
        <div class="cell">${list(PAGES[3])}</div></div></div>
      <div class="foot">tap for the next page</div></div>`;
  root.appendChild(el);
  let timer = 0, page = 0;
  const pages = [...el.querySelectorAll('.page')], tag = el.querySelector('h2 small'), foot = el.querySelector('.foot');
  const setPage = (i, auto = false) => {
    page = i;
    pages.forEach((p, k) => p.classList.toggle('on', k === i));
    tag.textContent = `${PG[i].tag}${auto ? '' : ` \u00b7 ${i + 1}/${PG.length}`}`;
    foot.textContent = auto ? 'pause (top left) to see this again' : i + 1 < PG.length ? 'tap for the next page' : 'tap to close';
  };
  const g = {
    el,
    get visible() { return el.classList.contains('show'); },
    get page() { return page; },
    show({ auto = false } = {}) {
      clearTimeout(timer);
      el.classList.remove('out');
      el.classList.toggle('auto', auto);
      setPage(0, auto); // the first-run glance shows page 1 only
      el.classList.add('show');
      if (auto) timer = setTimeout(() => { el.classList.add('out'); timer = setTimeout(() => g.hide(), 500); }, GUIDE_AUTO_MS);
    },
    hide() { clearTimeout(timer); el.classList.remove('show', 'auto', 'out'); },
    firstRun: guideFirstRun,
  };
  el.addEventListener('pointerdown', (e) => {
    if (el.classList.contains('auto')) return;
    e.stopPropagation(); e.preventDefault();
    if (page + 1 < PG.length) { setPage(page + 1); return; }
    g.hide();
    onClose && onClose();
  });
  return g;
}
