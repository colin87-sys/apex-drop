// The two timing circles (coin's feedback on the timing bar, CIRCLES in src/config.js): the bar's rules and windows
// drawn as two small growing circles next to the rider instead of a bar at the top of the screen.
//
//   PEAK: a border ring just above and ahead of the rider. An inner circle grows from R0 to the border, reaching it
//         at the middle of the lime GRAB block (the top of the air). The block is a lime band across the border:
//         a tap while the inner circle is inside it is PERFECT GRAB; anywhere else before the cut-off a plain grab.
//   LAND: a ring on the snow at the predicted landing point (src/render/landCircle.js). Its inner circle reaches the
//         border at the touchdown: the gold band is the STOMP window, the pale band inside it GOOD.
//
// Pure parts (tests/timingCircles.test.mjs): circleTimes(lay, grabAt), circleRadius(t, from, at, u0),
// circlesAt(lay, t, ...), peakSpot(...), sweepAngles(u, band, lead) and landPhase(land). The DOM views are CIRCLE_CSS,
// CIRCLE_HTML, createSweepView(root) (the PEAK circle) and createRingView(root, sel) (the LAND circle's stand-in, and
// the PEAK circle with ?peak=ring). All radii are shares of the border's radius (1 = on the border).
//
// The look (v2-circles2 plan 1.1): thin strokes only, each with an ink edge, flat colour, no fill, no glow, no blur.
// The moving part is the rider's secondary skin colour (--skin-secondary); gold (GOLD) means "tap now" and nothing else.
import { CIRCLES } from '../config.js';
import { GOLD, INK } from '../render/skins.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** The border's radius in CSS px for a screen of w x h. */
export const circleR = (w, h) => clamp((CIRCLES.R * Math.min(w, h)) / CIRCLES.REF_H, CIRCLES.R_MIN, CIRCLES.R_MAX);
/** The inner circle's starting radius as a share of the border's. */
export const U0 = CIRCLES.R0 / CIRCLES.R;

/** The inner circle's radius (a share of the border's) at t: u0 at `from`, 1 at `at`, growing on at the same pace. */
export function circleRadius(t, from, at, u0 = U0) {
  const span = Math.max(1e-3, at - from);
  return Math.max(u0, u0 + ((1 - u0) * (t - from)) / span);
}

/**
 * When each circle shows, for a bar layout `lay` (src/sim/timingBar.js). `grabAt`: when a grab was taken (or a grab
 * jam happened), else null. Returns { peak: { from, at, to } | null, land: { from, at, to } | null }: the circle shows
 * from `from` to `to`, its inner circle on the border at `at`.
 */
export function circleTimes(lay, grabAt = null) {
  if (!lay) return { peak: null, land: null };
  let peak = null;
  if (lay.grab) {
    const at = (lay.grab[0] + lay.grab[1]) / 2;
    let to = lay.grab[1] + CIRCLES.PEAK_FADE;
    // a grab taken while it shows: its flash, then gone (a grab before it shows: no PEAK circle on this air)
    if (grabAt !== null && grabAt >= lay.show && grabAt <= to) to = grabAt + CIRCLES.HIT_HOLD;
    if (!(grabAt !== null && grabAt < lay.show)) peak = { from: lay.show, at, to };
  }
  const T = lay.T;
  const from = Math.max(T - CIRCLES.LAND_LEAD, peak ? peak.to + CIRCLES.GAP : 0, 0.1);
  const land = from < T - 0.05 ? { from, at: T, to: lay.end } : null;
  return { peak, land };
}

/**
 * What the circles show at t (s from the take-off): { peak, land }, each null or
 *   peak: { u, band: [u at the lime block's start, u at its end], lead: s from showing to the block's middle }
 *   land: { u, good: [u, u] | null (the pale GOOD band), gold: [u, u] (the STOMP window) }
 */
export function circlesAt(lay, t, grabAt = null) {
  const ct = circleTimes(lay, grabAt);
  let peak = null, land = null;
  if (ct.peak && t >= ct.peak.from && t <= ct.peak.to) {
    const { from, at } = ct.peak, r = (x) => circleRadius(x, from, at);
    peak = { u: r(grabAt !== null && grabAt <= t ? grabAt : t), band: [r(lay.grab[0]), r(lay.grab[1])], lead: at - from };
  }
  if (ct.land && t >= ct.land.from && t <= ct.land.to + 1e-9) {
    const { from, at } = ct.land, r = (x) => circleRadius(x, from, at);
    const g0 = r(lay.land.bright[0]);
    land = { u: r(t), good: lay.land.good[1] > ct.land.from ? [r(lay.land.good[0]), g0] : null, gold: [g0, r(lay.land.bright[1])] };
  }
  return { peak, land };
}

/**
 * Where the PEAK circle goes on screen (CSS px): just above and ahead of the rider, kept in view and out of the
 * top centre. head: [x, y] the rider's head on screen; dir: -1, 0 or 1, the side the rider travels to on screen;
 * w, h: the screen; R: the border's radius.
 */
export function peakSpot(head, dir, w, h, R) {
  const side = dir || 1; // straight away from the camera: to the right
  let x = head[0] + side * CIRCLES.AHEAD * R, y = head[1] - CIRCLES.ABOVE * R;
  const m = R + 10;
  // kept in view (off the score at the top, off the thumbs at the bottom); if the screen edge pushes it back onto
  // the rider, it goes to the other side
  if (x > w - m || x < m) x = head[0] - side * CIRCLES.AHEAD * R;
  x = clamp(x, m, w - m);
  y = clamp(y, m + 0.06 * h, h - m - 0.18 * h);
  // never the top centre (the old bar's place): there it slides out beside the rider instead (smoothly, over the
  // last R above the band)
  const k = clamp((CIRCLES.TOP_BAND * h + R - y) / R, 0, 1), off = CIRCLES.TOP_HALF * w * k;
  if (Math.abs(x - w / 2) < off) x = clamp(w / 2 + (x >= w / 2 ? 1 : -1) * off, m, w - m);
  return [x, y];
}

/**
 * The PEAK circle as a sweep (plan 1.3): angles in degrees clockwise from 12 o'clock. The sweep starts at `start`
 * when the circle appears and its head reaches 0 (12 o'clock) at the middle of the lime block; the window arc
 * [win0, win1] is the lime block. Same `u` as the growing circle: the head is inside the window arc exactly when the
 * marker is in the block. lead: s from the circle showing to the block's middle.
 */
export function sweepAngles(u, band, lead) {
  const A = Math.min(CIRCLES.SWEEP_DEG_S * Math.max(0, lead), CIRCLES.SWEEP_MAX);
  const f = (x) => (x - U0) / (1 - U0);
  return { A, start: -A, head: A * (f(u) - 1), win: [A * (f(band[0]) - 1), A * (f(band[1]) - 1)] };
}

/** The LAND circle's phase from its radii: 'gold' (the STOMP window), 'good' (the pale GOOD block) or 'early'. */
export function landPhase(land) {
  if (!land) return null;
  if (land.u >= land.gold[0] - 1e-9) return 'gold';
  if (land.good && land.u >= land.good[0] - 1e-9) return 'good';
  return 'early';
}

export const CIRCLE_CSS = `
#hud .pcirc { position: absolute; left: 0; top: 0; width: 0; height: 0; pointer-events: none; opacity: 0; will-change: transform; }
#hud .pcirc.on { opacity: 1; transition: opacity 0.1s linear; }
#hud .pcirc.gone { opacity: 0; transition: opacity 0.15s linear; }
#hud .pcirc svg { position: absolute; overflow: visible; }
#hud .pcirc circle { fill: none; stroke-linecap: round; }
#hud .pcirc .ink { stroke: ${INK}; }
#hud .pcirc .edge { stroke: #fff; stroke-opacity: 0.9; stroke-width: 1.5; }
#hud .pcirc .edge.ink { stroke: ${INK}; stroke-opacity: 0.6; stroke-width: 3.5; }
#hud .pcirc .sweep { stroke: var(--skin-secondary, #fff); stroke-width: 3; }
#hud .pcirc .sweep.ink { stroke: ${INK}; stroke-opacity: 0.7; stroke-width: 5; }
#hud .pcirc .inner.ink { stroke: ${INK}; stroke-opacity: 0.7; stroke-width: 4; }
#hud .pcirc.ph-gold .inner.ink { stroke-width: 5; }
#hud .pcirc .win { stroke: ${GOLD}; stroke-opacity: 0.6; stroke-width: 4; stroke-linecap: butt; }
#hud .pcirc .win.ink { stroke: ${INK}; stroke-opacity: 0.6; stroke-width: 6; }
#hud .pcirc .bead { fill: ${INK}; stroke: #fff; stroke-width: 1.5; }
#hud .pcirc .inner { stroke: #fff; stroke-opacity: 0.6; stroke-width: 2; }
#hud .pcirc .gate { stroke: ${GOLD}; stroke-opacity: 0.6; stroke-width: 2; stroke-linecap: butt; }
#hud .pcirc .gate.ink { stroke: ${INK}; stroke-opacity: 0.6; stroke-width: 4; }
#hud .pcirc .burst { stroke: #FFE08A; stroke-width: 2; opacity: 0; vector-effect: non-scaling-stroke; }
#hud .pcirc.ph-good .inner:not(.ink) { stroke: var(--skin-secondary, #fff); stroke-opacity: 1; }
#hud .pcirc.ph-gold .inner:not(.ink), #hud .pcirc.in .inner:not(.ink) { stroke: ${GOLD}; stroke-opacity: 1; stroke-width: 3; }
#hud .pcirc.in .win:not(.ink), #hud .pcirc.in .gate:not(.ink) { stroke-opacity: 1; }
#hud .pcirc.in .bead { fill: ${GOLD}; }
#hud .pcirc.lc.in .edge:not(.ink), #hud .pcirc.rg.in .edge:not(.ink) { stroke: ${GOLD}; stroke-opacity: 1; }
#hud .pcirc.in svg { animation: jjcpop ${CIRCLES.POP_T}s ease-out; }
#hud .pcirc .lbl { position: absolute; left: 0; font: 900 9px/1 system-ui, sans-serif; letter-spacing: 1px; color: #fff;
  text-shadow: 0 1px 0 ${INK}, 1px 0 0 ${INK}, -1px 0 0 ${INK}, 0 -1px 0 ${INK}; white-space: nowrap; }
#hud .pcirc.lc .lbl, #hud .pcirc.rg .lbl { transform: translateX(-50%); }
#hud .pcirc.sw .lbl { transform: translateY(-50%); }
#hud .pcirc .lbl b { display: none; font-weight: 900; color: ${GOLD}; }
#hud .pcirc.in .lbl b { display: inline; }
#hud .pcirc.in .lbl i { display: none; }
#hud .pcirc .lbl i { font-style: normal; }
#hud .pcirc.perfect circle:not(.ink):not(.burst) { stroke: ${GOLD}; stroke-opacity: 1; }
#hud .pcirc.perfect .bead { fill: ${GOLD}; }
#hud .pcirc.perfect svg { animation: jjchit ${CIRCLES.HIT_HOLD}s ease-out forwards; }
#hud .pcirc.perfect .burst { animation: jjcburst ${(CIRCLES.HIT_HOLD - CIRCLES.HOLD).toFixed(2)}s ease-out ${CIRCLES.HOLD}s forwards; }
#hud .pcirc.plain circle:not(.ink):not(.burst) { stroke: #fff; stroke-opacity: 1; }
#hud .pcirc.plain .bead { fill: #fff; }
#hud .pcirc.plain svg { animation: jjcplain 0.15s ease-out forwards; }
#hud .pcirc.jam circle:not(.ink):not(.burst) { stroke: #8A8FA3; stroke-opacity: 1; }
#hud .pcirc.jam .bead { fill: #8A8FA3; }
#hud .pcirc.jam svg { animation: jjcjam 0.3s ease-out forwards; }
@keyframes jjcpop { 0% { transform: scale(${1 + CIRCLES.POP}); } 100% { transform: scale(1); } }
@keyframes jjchit { 0% { transform: scale(1); } 20% { transform: scale(1.15); } 100% { transform: scale(1.15); } }
@keyframes jjcburst { 0% { opacity: 1; transform: scale(1); } 100% { opacity: 0; transform: scale(1.7); } }
@keyframes jjcplain { 0% { transform: scale(1); opacity: 1; } 100% { transform: scale(1.05); opacity: 0; } }
@keyframes jjcjam { 0% { transform: scale(1); opacity: 1; } 100% { transform: scale(0.96); opacity: 0; } }
`;

// each stroke is a pair: an ink under-stroke and the line on it (the ink edge, instead of a blurred drop shadow)
const PAIR = (k, extra = '') => `<circle class="${k} ink"${extra}/><circle class="${k}"${extra}/>`;
// the PEAK circle as a sweep: the border, the gold window arc, the sweep, the bead (docked at 12 o'clock), the burst
const SWEEP = `<div class="pcirc pk sw"><svg>${PAIR('edge')}<g class="wg">${PAIR('win')}</g><g class="sg">${PAIR('sweep')}</g><circle class="bead"/><circle class="burst"/></svg><span class="lbl"><i>GRAB</i><b>TAP!</b></span></div>`;
// a ring: the border, the growing inner ring, the two gold gate arcs where the window opens, the burst
const RING = (k, word) => `<div class="pcirc ${k} rg"><svg>${PAIR('edge')}<g class="gg">${PAIR('gate')}</g><g class="ig">${PAIR('inner')}</g><circle class="burst"/></svg><span class="lbl"><i>${word}</i><b>TAP!</b></span></div>`;
// the PEAK circle (a sweep, or a ring with ?peak=ring), and the LAND circle's stand-in by the rider when the one on
// the snow cannot be seen
export const circleHtml = (peakStyle = CIRCLES.PEAK_STYLE) => (peakStyle === 'ring' ? RING('pk', 'GRAB') : SWEEP) + RING('lc', 'LAND');
export const CIRCLE_HTML = circleHtml();

const svgSize = (svg, R, set) => {
  const S = R * 4;
  set(svg, 'width', S); set(svg, 'height', S); set(svg, 'viewBox', `${-S / 2} ${-S / 2} ${S} ${S}`);
  svg.style.left = `${-S / 2}px`; svg.style.top = `${-S / 2}px`; svg.style.transformOrigin = '50% 50%';
};

// the shared part of both views: on and off, the place, the size, `in`, the label, the result
function viewBase(root, sel) {
  const el = root.querySelector(sel), base = el.className, svg = el.querySelector('svg'), lbl = el.querySelector('.lbl');
  const v = { el, svg, lbl, on: false, state: null, R: 0, xy: '', inOn: null, lblOn: null };
  v.set = (e, k, val) => e.setAttribute(k, val);
  v.all = (s) => [...el.querySelectorAll(s)];
  /** Returns false when there is nothing more to draw this frame (off, or fading out). */
  v.begin = (s) => {
    if (!s || s.gone) { if (v.on) { el.classList.remove('on'); el.classList.add('gone'); v.on = false; v.state = null; } return false; }
    if (!v.on) { el.className = `${base} on`; v.on = true; v.state = null; v.inOn = null; v.phase = null; }
    const k = `${s.x.toFixed(0)},${s.y.toFixed(0)}`;
    if (k !== v.xy) { v.xy = k; el.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px)`; }
    return true;
  };
  v.end = (s) => {
    const inNow = !!s.in && !s.state;
    if (inNow !== v.inOn) { v.inOn = inNow; el.classList.toggle('in', inNow); }
    if (!!s.labels !== v.lblOn) { v.lblOn = !!s.labels; lbl.style.display = v.lblOn ? '' : 'none'; }
    if (s.state && s.state !== v.state) { v.state = s.state; el.classList.add(v.state); }
  };
  return v;
}

/**
 * The PEAK circle as a sweep (plan 1.3) inside #hud (root). draw(s): s null fades it out, else
 *   { x, y, R (px), u, band: [u, u] (the lime block), lead (s), in (the marker is in the block), state: null |
 *     'perfect' | 'plain' | 'jam', labels }
 * One attribute written a frame while only u changes (the sweep group's stroke-dasharray).
 */
export function createSweepView(root, sel = '.pcirc.pk') {
  const v = viewBase(root, sel), { el, svg, lbl, set } = v;
  const edges = v.all('.edge'), wins = v.all('.win'), sweeps = v.all('.sweep'), bead = el.querySelector('.bead'), burst = el.querySelector('.burst');
  const wg = el.querySelector('.wg'), sg = el.querySelector('.sg');
  let winKey = '', rotKey = '', lenKey = '';
  const C = () => 2 * Math.PI * (v.R - CIRCLES.SWEEP_INSET);
  return {
    el,
    draw(s) {
      if (!v.begin(s)) return;
      if (s.R !== v.R) {
        v.R = s.R; svgSize(svg, v.R, set);
        for (const e of edges) set(e, 'r', v.R);
        for (const e of wins) set(e, 'r', v.R);
        for (const e of sweeps) set(e, 'r', v.R - CIRCLES.SWEEP_INSET);
        set(bead, 'r', 7); set(bead, 'cx', 0); set(bead, 'cy', -v.R);
        set(burst, 'r', v.R);
        lbl.style.left = '12px'; lbl.style.top = `${(-v.R - 6).toFixed(0)}px`;
        winKey = rotKey = lenKey = '';
      }
      const a = sweepAngles(s.u, s.band, s.lead ?? 0.7);
      // the window arc: set once per layout (a re-predicted layout moves it)
      const wk = `${a.win[0].toFixed(1)},${a.win[1].toFixed(1)}`;
      if (wk !== winKey) {
        winKey = wk;
        const Cw = 2 * Math.PI * v.R, len = ((a.win[1] - a.win[0]) / 360) * Cw;
        set(wg, 'stroke-dasharray', `${len.toFixed(2)} ${Cw.toFixed(2)}`);
        set(wg, 'transform', `rotate(${(a.win[0] - 90).toFixed(2)})`);
      }
      // the sweep: a fixed start per air, its length grows (SVG strokes start at 3 o'clock and run clockwise)
      const rk = a.start.toFixed(1);
      if (rk !== rotKey) { rotKey = rk; set(sg, 'transform', `rotate(${(a.start - 90).toFixed(2)})`); }
      const len = Math.max(0.01, ((a.head - a.start) / 360) * C());
      const lk = len.toFixed(1);
      if (lk !== lenKey) { lenKey = lk; set(sg, 'stroke-dasharray', `${lk} ${(C() + 10).toFixed(1)}`); }
      v.end(s);
    },
  };
}

/**
 * A ring (plan 1.4): the LAND circle's stand-in ('.pcirc.lc') or the PEAK circle with ?peak=ring. draw(s): s null fades
 * it out, else
 *   { x, y, R (px), u, band: [u, u] (the bright window: the gate arcs sit at its start), good: [u, u] | null (pale),
 *     in, state: null | 'perfect' | 'plain' | 'jam', labels }
 * One attribute written a frame while only u changes (the inner ring's r, on its group's children).
 */
export function createRingView(root, sel = '.pcirc.lc') {
  const v = viewBase(root, sel), { el, svg, lbl, set } = v;
  const edges = v.all('.edge'), gates = v.all('.gate'), inners = v.all('.inner'), burst = el.querySelector('.burst');
  const gg = el.querySelector('.gg'), ig = el.querySelector('.ig');
  let gateKey = '', uKey = '';
  return {
    el,
    draw(s) {
      if (!v.begin(s)) return;
      if (s.R !== v.R) {
        v.R = s.R; svgSize(svg, v.R, set);
        for (const e of edges) set(e, 'r', v.R);
        set(burst, 'r', v.R);
        lbl.style.left = '0px'; lbl.style.top = `${(v.R + 6).toFixed(0)}px`;
        gateKey = uKey = '';
      }
      // the two gate arcs at 3 and 9 o'clock, at the radius where the window opens
      const gk = s.band[0].toFixed(3);
      if (gk !== gateKey) {
        gateKey = gk;
        const r = Math.min(0.97, s.band[0]) * v.R, C = 2 * Math.PI * r, g = (CIRCLES.GATE_DEG / 360) * C;
        for (const e of gates) set(e, 'r', r.toFixed(2));
        set(gg, 'stroke-dasharray', `${g.toFixed(2)} ${(C / 2 - g).toFixed(2)}`);
        set(gg, 'stroke-dashoffset', (g / 2).toFixed(2));
      }
      const uk = s.u.toFixed(3);
      if (uk !== uKey) { uKey = uk; const r = Math.max(1, s.u * v.R).toFixed(2); for (const e of inners) set(e, 'r', r); }
      const ph = landPhase({ u: s.u, gold: s.band, good: s.good });
      if (ph !== v.phase) { if (v.phase) el.classList.remove(`ph-${v.phase}`); v.phase = ph; el.classList.add(`ph-${ph}`); }
      v.end(s);
    },
  };
}

/** The old name: the PEAK circle's view in the configured style. */
export const createPeakView = (root, sel = '.pcirc.pk') => (root.querySelector(sel).classList.contains('sw') ? createSweepView(root, sel) : createRingView(root, sel));
