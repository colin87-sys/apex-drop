// The timing bar on the HUD (FABLE-ACTIVE-RELOAD-AND-ANIMATION-PLAN 1.2 to 1.4, stage R1): the active reload. Since the
// timing circles (src/ui/timingCircles.js) the bar is drawn only with ?bar=1; the controller still drives both. One
// straight bar per air at the top centre; a white marker crosses it once at a steady pace and reaches the right end
// at touchdown. A lime GRAB block around the top of the air, a pale GOOD block and a bright gold LAND block at the
// end. A tap with the marker in a bright block is a flashy hit; ignoring the bar costs nothing.
//
// Two parts: createBarController() is pure (no DOM; tests/timingBar.test.mjs): it turns the rider's landing view,
// the top of the air and the air's events into what to draw, the sounds and the board rim each frame. BAR_CSS and
// createBarView() draw it inside #hud.
import { BAR } from '../config.js';
import { barLayout, barZone } from '../sim/timingBar.js';
import { circlesAt } from './timingCircles.js';

const EASE_T = 0.1; // s: a new prediction of the touchdown moves the blocks over this long

/**
 * The bar's state over the airs. frame() each frame with
 *   { air: in the air, key: the air's id, t: the air clock (s from the take-off), lv: rider.landView() (or null),
 *     top: the top of the air (s), dt, portrait, labels: words over the blocks }
 * returns { draw, cues, rim }: draw for the view (null: nothing), cues the sounds and haptics this frame
 * ('peak-open', 'tick1', 'tick2', 'tick3', 'land-open', and the results 'hit:peak:perfect', 'hit:peak:good',
 * 'hit:land:perfect', 'hit:land:good', 'miss': src/audio/cues.js), rim the board rim's colour ('lime' | 'gold' | null).
 * grab(peaked) when a tap latches a grab; land(kind) when the simulation judges a landing touch; jam(word) for a
 * jam ('EARLY' | 'LATE', stage R2).
 */
export function createBarController() {
  let key = null, Ts = null, lay = null, opts = null, last = null, gone = 0;
  let grabbed = null, landHit = null, stopAt = null, jam = null, ticks = 0, limeIn = false, goldIn = false, labels = false, touchedSeen = false, blink = 0;
  // the two timing circles (src/ui/timingCircles.js): when the grab was taken (or jammed) on the air clock
  let grabAt = null, grabPending = false, jamAt = null, jamPending = false;
  // v2-circles2 A1: the results' cues, queued by grab(), land(), jam() and returned by the next frame(); landCue is the
  // landing result already played ('good' | 'perfect'), so a better verdict upgrades it once and a worse one is silent
  let queued = [], landCue = null;
  const reset = () => { landCue = null; Ts = null; lay = null; grabbed = null; landHit = null; stopAt = null; jam = null; ticks = 0; limeIn = false; goldIn = false; touchedSeen = false; grabAt = null; grabPending = false; jamAt = null; jamPending = false; };
  // the circles' state this frame: the radii from the layout, the hit or jam each shows
  function circleDraw(l, mt, t) {
    const c = circlesAt(l, t, grabbed === 'perfect' || grabbed === 'plain' ? grabAt ?? t : null);
    let peak = c.peak ? { ...c.peak, in: barZone(l, mt) === 'grab' && !grabbed, state: grabbed === 'perfect' || grabbed === 'plain' ? grabbed : null } : null;
    // a grab tap after the cut-off: a grey puff where the PEAK circle was, unless the LAND circle is already up
    if (!peak && grabbed === 'jam' && jamAt !== null && t - jamAt < 0.3 && !c.land) peak = { u: 1, band: [1, 1], in: false, state: 'jam' };
    let land = null;
    if (c.land) {
      const st = jam ? 'jam' : landHit;
      land = { ...c.land, u: stopAt !== null ? (circlesAt(l, stopAt).land?.u ?? c.land.u) : c.land.u, in: barZone(l, mt) === 'land' && !touchedSeen, state: st };
    }
    return { peak, land };
  }
  const ctl = {
    frame({ air, key: k, t, lv, top, dt = 1 / 60, portrait = false, labels: words = false }) {
      if (air && k !== key) { key = k; reset(); labels = words; }
      const cues = queued; queued = [];
      // (active-reload plan A4: a wall air gets the bar; a pipe push-off and a wall hop do not)
      const up = air && lv && lv.T >= BAR.MIN_AIR && !lv.hit && lv.kind !== 'push' && lv.kind !== 'wall-hop';
      if (!up) {
        // the touchdown (or a smack ahead): what was up fades (a hit holds its flash a little longer)
        if (last && !last.gone) { last = { ...last, gone: true }; gone = 0; }
        if (last) { gone += dt; if (gone > 0.4) last = null; }
        lay = null;
        return { draw: last, cues, rim: null };
      }
      // the touchdown's prediction, eased so the blocks do not jump
      Ts = Ts === null ? lv.T : Ts + (lv.T - Ts) * Math.min(1, dt / EASE_T);
      if (Math.abs(lv.T - Ts) < 0.002 || lv.left < 0.6) Ts = lv.T; // the last 0.6 s is predicted every step
      opts = { portrait };
      lay = barLayout(Ts, top ?? Ts / 2, lv.W, { ...opts, d: lv.d ?? 1 });
      if (grabPending) { grabPending = false; grabAt = t; }
      if (jamPending) { jamPending = false; jamAt = t; }
      if (!lay || t < lay.show) { last = null; return { draw: null, cues, rim: null }; }
      // the landing touch: the marker stops where it was, the block it was in flashes
      if (lv.jam === 'EARLY' && !jam) jam = 'EARLY';
      if (lv.touched && !touchedSeen) {
        touchedSeen = true;
        stopAt = t;
        landHit = landHit || (barZone(lay, t) === 'land' ? 'STOMPED' : 'GOOD');
        // the answer at the tap, on the frame the touch is seen (the thump stays at the touchdown)
        if (!landCue) { landCue = landHit === 'STOMPED' ? 'perfect' : 'good'; cues.push(`hit:land:${landCue}`); }
      }
      const mt = stopAt ?? t;
      const zone = barZone(lay, mt);
      // the ticks: entering the lime block; 2 W and W before the gold block and entering it (the three rising ticks)
      if (zone === 'grab' && !limeIn && !grabbed) { limeIn = true; cues.push('peak-open'); }
      if (!lv.touched) {
        const Wd = lv.Wd ?? lv.W;
        while (ticks < 3 && lv.left <= Wd + (2 - ticks) * lv.W + 1e-6) { ticks++; cues.push(`tick${ticks}`); }
        if (zone === 'land' && !goldIn) { goldIn = true; cues.push('land-open'); }
      }
      const rim = zone === 'grab' && !grabbed ? 'lime' : zone === 'land' && !lv.touched ? 'gold' : null;
      const x = (a) => lay.px(a);
      last = {
        L: lay.L, y: portrait ? BAR.Y_PORTRAIT : BAR.Y, marker: x(mt), td: x(lay.T), cut: lay.grab ? x(lay.cut) : null,
        grab: lay.grab ? [x(lay.grab[0]), x(lay.grab[1])] : null, good: [x(lay.land.good[0]), x(lay.land.good[1])], bright: [x(lay.land.bright[0]), x(lay.land.bright[1])],
        grabbed, landHit, jam, labels, blink, gone: false,
        circles: circleDraw(lay, mt, t),
      };
      return { draw: last, cues, rim };
    },
    /** A tap latched a grab (PEAKED: the marker was in the lime block). */
    grab(peaked) { if (!grabbed) { grabbed = peaked ? 'perfect' : 'plain'; grabPending = true; queued.push(peaked ? 'hit:peak:perfect' : 'hit:peak:good'); } },
    /** The simulation's verdict on the landing touch (a late STOMP after the touchdown flashes what is left). */
    land(kind) {
      landHit = kind === 'STOMPED' ? 'STOMPED' : 'GOOD';
      if (!jam) {
        const want = landHit === 'STOMPED' ? 'perfect' : 'good';
        if (!landCue || (landCue === 'good' && want === 'perfect')) { landCue = want; queued.push(`hit:land:${want}`); }
      }
      // (v2-circles2 D1: the LAND circle shows the verdict too, as jam() does; a late STOMP after the touchdown flashed nothing)
      if (last) last = { ...last, landHit, circles: last.circles && last.circles.land && !jam ? { ...last.circles, land: { ...last.circles.land, state: landHit } } : last.circles };
    },
    /** A jam: 'EARLY' or 'LATE' (the landing tap; the whole bar greys) or 'GRAB' (a grab tap after the cut-off: the lime
     * block greys and says LATE; the landing tap is still there). */
    jam(word) {
      queued.push('miss');
      if (word === 'GRAB') { if (!grabbed) jamPending = true; grabbed = grabbed || 'jam'; if (last) last = { ...last, grabbed }; return; }
      jam = word; if (last) last = { ...last, jam, circles: last.circles && last.circles.land ? { ...last.circles, land: { ...last.circles.land, state: 'jam' } } : last.circles };
    },
    /** Active-reload A2: an input the lifecycle refused: the marker blinks once. */
    refuse() { blink++; if (last) last = { ...last, blink }; },
    get layout() { return lay; },
  };
  return ctl;
}

export const BAR_CSS = `
#hud .tbar { position: absolute; left: 50%; top: 22%; width: 200px; height: 40px; margin-left: -100px; margin-top: -20px; pointer-events: none;
  opacity: 0; transform: scaleX(0.6); transition: opacity 0.1s linear, transform 0.1s ease-out; }
#hud .tbar.on { opacity: 1; transform: scaleX(1); }
#hud .tbar.gone { opacity: 0; transform: scaleX(1); transition: opacity 0.15s linear; }
#hud .tbar.gone.hit { transform: scale(1.15); transition: opacity 0.25s linear 0.1s, transform 0.14s ease-out; }
#hud .tbar .track { position: absolute; left: 0; right: 0; top: 16px; height: 8px; border-radius: 4px; background: rgba(27,31,59,0.72);
  box-shadow: 0 0 0 1.5px rgba(255,255,255,0.85); overflow: hidden; }
#hud .tbar .past { position: absolute; left: 0; top: 0; bottom: 0; width: 0; background: rgba(27,31,59,0.6); }
#hud .tbar .blk { position: absolute; top: 16px; height: 8px; }
#hud .tbar .good { background: rgba(255,255,255,0.45); }
#hud .tbar .gold, #hud .tbar .lime { top: 13px; height: 14px; border-radius: 3px; }
#hud .tbar .gold { background: #FFC83D; box-shadow: 0 0 8px #FFC83D; }
#hud .tbar .lime { background: #C6F432; box-shadow: 0 0 8px #C6F432; }
#hud .tbar .lime.taken { background: transparent; box-shadow: inset 0 0 0 1.5px #C6F432; }
#hud .tbar .lime.jammed { background: #8A8FA3; box-shadow: none; }
#hud .tbar .why.fade { animation: jjbarwhy 0.6s linear forwards; }
@keyframes jjbarwhy { 0%, 60% { opacity: 1; } 100% { opacity: 0; } }
#hud .tbar .blk.hit { animation: jjbarhit 0.2s linear; }
@keyframes jjbarhit { 0%, 30% { background: #fff; box-shadow: 0 0 12px #fff; } 31%, 100% { } }
#hud .tbar .notch { position: absolute; top: 13px; height: 14px; width: 1.5px; margin-left: -0.75px; background: #1B1F3B; }
#hud .tbar .notch.cut { width: 1px; margin-left: -0.5px; top: 14px; height: 12px; background: #fff; }
#hud .tbar .marker { position: absolute; top: 8px; left: 0; width: 3px; height: 24px; margin-left: -1.5px; background: #fff; box-shadow: 0 0 0 1px #1B1F3B; will-change: transform; }
#hud .tbar .marker::before { content: ''; position: absolute; left: -2px; top: -7px; border: 3.5px solid transparent; border-top: 6px solid #fff; }
#hud .tbar .lbl { position: absolute; top: 0; font: 900 9px/1 system-ui, sans-serif; letter-spacing: 1px; color: #fff; text-shadow: 0 1px 0 #1B1F3B, 0 0 3px #1B1F3B; transform: translateX(-50%); }
#hud .tbar .why { position: absolute; left: 50%; top: 31px; font: 900 9px/1 system-ui, sans-serif; letter-spacing: 1px; color: #fff; text-shadow: 0 1px 0 #1B1F3B; transform: translateX(-50%); }
#hud .tbar.jam .track, #hud .tbar.jam .blk { filter: grayscale(1); background-color: #8A8FA3; box-shadow: none; }
#hud .tbar.jam .marker { animation: jjbarshake 0.15s linear; }
#hud .tbar .marker.blink { animation: jjbarblink 0.24s steps(2, jump-none) 1; }
@keyframes jjbarblink { 0% { opacity: 0.15; } 100% { opacity: 1; } }
@keyframes jjbarshake { 0%, 100% { translate: 0; } 25% { translate: -3px; } 75% { translate: 3px; } }
`;

export const BAR_HTML = '<div class="tbar"><div class="track"><div class="past"></div></div><div class="blk good"></div><div class="blk lime"></div><div class="blk gold"></div><div class="notch cut"></div><div class="notch td"></div><div class="marker"></div><span class="lbl lg">GRAB</span><span class="lbl ll">LAND</span><span class="why"></span></div>';

/** The DOM view inside #hud (root): draw(state) each frame, state from the controller (null hides it). */
export function createBarView(root) {
  const el = root.querySelector('.tbar');
  const q = (s) => el.querySelector(s);
  const past = q('.past'), good = q('.good'), lime = q('.lime'), gold = q('.gold'), cut = q('.cut'), td = q('.td'), marker = q('.marker'), lg = q('.lg'), ll = q('.ll'), why = q('.why');
  let key = '', on = false, grabbed = null, landHit = null, jam = null, blink = 0;
  const span = (e, a, b) => { e.style.left = `${a.toFixed(1)}px`; e.style.width = `${Math.max(0, b - a).toFixed(1)}px`; };
  const hit = (e) => { e.classList.remove('hit'); void e.offsetWidth; e.classList.add('hit'); };
  return {
    el,
    draw(s) {
      if (!s) {
        if (on || el.classList.contains('gone')) { el.className = 'tbar'; on = false; key = ''; grabbed = landHit = jam = null; }
        return;
      }
      if (s.gone) {
        if (on) { el.classList.add('gone'); el.classList.toggle('hit', !!s.landHit); on = false; }
        if (s.jam && !jam) { jam = s.jam; el.classList.add('jam'); why.textContent = jam; } // a late jam, as it fades
        return;
      }
      if (!on) { el.className = 'tbar on'; on = true; grabbed = landHit = jam = null; why.textContent = ''; why.classList.remove('fade'); lime.classList.remove('taken', 'jammed', 'hit'); gold.classList.remove('hit'); good.classList.remove('hit'); }
      const k = `${s.L.toFixed(0)}|${s.y}|${s.grab ? s.grab.map((v) => v.toFixed(0)).join() : ''}|${s.good.map((v) => v.toFixed(0)).join()}|${s.bright[0].toFixed(0)}|${s.labels}`;
      if (k !== key) {
        key = k;
        el.style.width = `${s.L.toFixed(0)}px`; el.style.marginLeft = `${(-s.L / 2).toFixed(0)}px`; el.style.top = `${s.y}%`;
        span(good, s.good[0], s.good[1]); span(gold, s.bright[0], s.bright[1]);
        lime.style.display = s.grab ? '' : 'none'; cut.style.display = s.cut !== null ? '' : 'none';
        if (s.grab) span(lime, s.grab[0], s.grab[1]);
        if (s.cut !== null) cut.style.left = `${s.cut.toFixed(1)}px`;
        td.style.left = `${s.td.toFixed(1)}px`;
        lg.style.display = s.grab && s.labels ? '' : 'none'; ll.style.display = s.labels ? '' : 'none';
        if (s.grab) lg.style.left = `${((s.grab[0] + s.grab[1]) / 2).toFixed(0)}px`;
        ll.style.left = `${((s.bright[0] + s.bright[1]) / 2).toFixed(0)}px`;
      }
      marker.style.transform = `translateX(${s.marker.toFixed(1)}px)`;
      if ((s.blink || 0) !== blink) { blink = s.blink || 0; marker.classList.remove('blink'); void marker.offsetWidth; marker.classList.add('blink'); }
      if (s.grabbed && !grabbed) {
        grabbed = s.grabbed; lime.classList.add(grabbed === 'jam' ? 'jammed' : 'taken'); if (grabbed === 'perfect') hit(lime); past.style.width = `${s.marker.toFixed(1)}px`;
        if (grabbed === 'jam') { why.textContent = 'LATE'; why.classList.remove('fade'); void why.offsetWidth; why.classList.add('fade'); }
      }
      if (grabbed) past.style.width = `${s.marker.toFixed(1)}px`;
      if (s.landHit && !landHit) { landHit = s.landHit; hit(landHit === 'STOMPED' ? gold : good); }
      if (s.jam && !jam) { jam = s.jam; el.classList.add('jam'); why.textContent = jam; why.classList.remove('fade'); }
    },
  };
}
