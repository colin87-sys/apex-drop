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
// circlesAt(lay, t, ...) and peakSpot(...). The DOM view of the PEAK circle is CIRCLE_CSS, CIRCLE_HTML and
// createPeakView(root). All radii are shares of the border's radius (1 = on the border).
import { CIRCLES } from '../config.js';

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
 *   peak: { u, band: [u at the lime block's start, u at its end] }
 *   land: { u, good: [u, u] | null (the pale GOOD band), gold: [u, u] (the STOMP window) }
 */
export function circlesAt(lay, t, grabAt = null) {
  const ct = circleTimes(lay, grabAt);
  let peak = null, land = null;
  if (ct.peak && t >= ct.peak.from && t <= ct.peak.to) {
    const { from, at } = ct.peak, r = (x) => circleRadius(x, from, at);
    peak = { u: r(grabAt !== null && grabAt <= t ? grabAt : t), band: [r(lay.grab[0]), r(lay.grab[1])] };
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

export const CIRCLE_CSS = `
#hud .pcirc { position: absolute; left: 0; top: 0; width: 0; height: 0; pointer-events: none; opacity: 0; will-change: transform; }
#hud .pcirc.on { opacity: 1; transition: opacity 0.1s linear; }
#hud .pcirc.gone { opacity: 0; transition: opacity 0.15s linear; }
#hud .pcirc svg { position: absolute; overflow: visible; }
#hud .pcirc .band { fill: none; stroke: #C6F432; stroke-opacity: 0.25; }
#hud .pcirc .good { fill: none; stroke: #fff; stroke-opacity: 0.35; }
#hud .pcirc.lc .band { stroke: #FFC83D; stroke-opacity: 0.6; }
#hud .pcirc.lc.in .band { stroke-opacity: 1; }
#hud .pcirc.lc.in .edge { stroke: #FFC83D; filter: drop-shadow(0 0 4px #FFC83D); }
#hud .pcirc.in .band { stroke-opacity: 0.7; }
#hud .pcirc.in .edge { stroke: #C6F432; stroke-width: 3; filter: drop-shadow(0 0 4px #C6F432); }
#hud .pcirc .edge { fill: none; stroke: #fff; stroke-width: 2.5; stroke-opacity: 0.95; }
#hud .pcirc .back { fill: rgba(27,31,59,0.35); }
#hud .pcirc .inner { fill: rgba(255,255,255,0.55); stroke: #fff; stroke-width: 1.5; }
#hud .pcirc .inner, #hud .pcirc .edge, #hud .pcirc .band { paint-order: stroke; }
#hud .pcirc .lbl { position: absolute; left: 0; font: 900 9px/1 system-ui, sans-serif; letter-spacing: 1px; color: #fff;
  text-shadow: 0 1px 0 #1B1F3B, 0 0 3px #1B1F3B; transform: translateX(-50%); white-space: nowrap; }
#hud .pcirc.perfect svg { animation: jjcircgold 0.28s ease-out forwards; }
#hud .pcirc.perfect .inner, #hud .pcirc.perfect .band { fill: #FFC83D; stroke: #FFC83D; stroke-opacity: 1; }
#hud .pcirc.plain svg { animation: jjcircplain 0.28s ease-out forwards; }
#hud .pcirc.plain .inner { fill: rgba(255,255,255,0.6); }
#hud .pcirc.jam svg { animation: jjcircpuff 0.3s ease-out forwards; }
#hud .pcirc.jam .inner, #hud .pcirc.jam .band, #hud .pcirc.jam .edge { stroke: #8A8FA3; fill: rgba(138,143,163,0.35); }
@keyframes jjcircgold { 0% { transform: scale(1); filter: drop-shadow(0 0 10px #FFC83D); } 100% { transform: scale(1.25); opacity: 0; } }
@keyframes jjcircplain { 0% { transform: scale(1); } 100% { transform: scale(1.12); opacity: 0; } }
@keyframes jjcircpuff { 0% { transform: scale(1); opacity: 1; } 100% { transform: scale(1.35); opacity: 0; } }
`;

const ONE = (k, word) => `<div class="pcirc ${k}"><svg><circle class="back"/><circle class="good"/><circle class="band"/><circle class="edge"/><circle class="inner"/></svg><span class="lbl">${word}</span></div>`;
// the PEAK circle, and the LAND circle's stand-in by the rider when the one on the snow cannot be seen
export const CIRCLE_HTML = ONE('pk', 'GRAB') + ONE('lc', 'LAND');

/**
 * A circle's DOM view inside #hud (root): the PEAK circle ('.pcirc.pk') or the LAND circle's stand-in ('.pcirc.lc').
 * draw(s): s null fades it out, else
 *   { x, y, R (px), u, band: [u, u] (lime, or the LAND circle's gold), good: [u, u] | null (pale), in (the inner circle is in the band), state: null | 'perfect' | 'plain' | 'jam',
 *     labels }
 */
export function createPeakView(root, sel = '.pcirc.pk') {
  const el = root.querySelector(sel), base = el.className;
  const svg = el.querySelector('svg'), back = el.querySelector('.back'), band = el.querySelector('.band'), good = el.querySelector('.good'), edge = el.querySelector('.edge'), inner = el.querySelector('.inner'), lbl = el.querySelector('.lbl');
  let on = false, state = null, R = 0, bandKey = '', xy = '', uKey = '', lblOn = null, inOn = null;
  const set = (e, k, v) => e.setAttribute(k, v);
  return {
    el,
    draw(s) {
      if (!s || s.gone) { if (on) { el.classList.remove('on'); el.classList.add('gone'); on = false; state = null; } return; } // fades out
      if (!on) { el.className = `${base} on`; on = true; state = null; inOn = null; }
      const k = `${s.x.toFixed(0)},${s.y.toFixed(0)}`;
      if (k !== xy) { xy = k; el.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px)`; }
      if (s.R !== R) {
        R = s.R;
        const S = R * 3;
        set(svg, 'width', S); set(svg, 'height', S); set(svg, 'viewBox', `${-S / 2} ${-S / 2} ${S} ${S}`);
        svg.style.left = `${-S / 2}px`; svg.style.top = `${-S / 2}px`; svg.style.transformOrigin = '50% 50%';
        set(back, 'r', R); set(edge, 'r', R);
        lbl.style.top = `${(R + 6).toFixed(0)}px`;
        bandKey = ''; uKey = '';
      }
      const bk = `${s.band.map((v) => v.toFixed(3)).join()}|${s.good ? s.good.map((v) => v.toFixed(3)).join() : ''}`;
      if (bk !== bandKey) {
        bandKey = bk;
        const a = s.band[0] * R, b = s.band[1] * R;
        set(band, 'r', ((a + b) / 2).toFixed(2)); set(band, 'stroke-width', Math.max(3, b - a).toFixed(2));
        const g = s.good; // the LAND circle's pale GOOD band inside the gold one
        good.style.display = g ? '' : 'none';
        if (g) { set(good, 'r', (((g[0] + g[1]) / 2) * R).toFixed(2)); set(good, 'stroke-width', Math.max(1, (g[1] - g[0]) * R).toFixed(2)); }
      }
      const uk = s.u.toFixed(3);
      if (uk !== uKey) { uKey = uk; set(inner, 'r', Math.max(1, s.u * R).toFixed(2)); }
      if (!!s.in !== inOn) { inOn = !!s.in; el.classList.toggle('in', inOn); }
      if (!!s.labels !== lblOn) { lblOn = !!s.labels; lbl.style.display = lblOn ? '' : 'none'; }
      if (s.state && s.state !== state) { state = s.state; el.classList.add(state); }
    },
  };
}
