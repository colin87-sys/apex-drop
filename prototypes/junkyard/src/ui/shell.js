// The shell (plan, "Teaching without a tutorial" and the title screen): the title card over the orbiting camera,
// the three hints and the local save. Plain DOM inside #hud, never in the way of a touch.
//
// Hints appear in context and each stops after two successes (counted across sessions in the save):
//   tap    the word TAP on the gold zone the rider is heading into; success = a PERFECT POP off a kicker
//          (air plan L2: no ring, it sat on the rider; and at most TAP_SHOWINGS kickers, a success or not)
//   flick  a FLICK arrow on an air longer than 0.6 s; success = a trick started in the air
//   lean   a LEAN arrow on a rail; success = changing the rail style by leaning
import { SPOTS } from '../sim/score.js';
import { BAR } from '../config.js';
import { MAP_ID, labelOf } from '../park/map.js';

const CSS = `
#hud .title { position: absolute; left: 50%; top: 9%; transform: translateX(-50%) rotate(-5deg); text-align: center; transition: opacity 0.3s, transform 0.3s; white-space: nowrap; }
#hud .title .l1, #hud .title .l2 { display: block; line-height: 0.92; -webkit-text-stroke: 2.5px var(--ink); paint-order: stroke fill;
  text-shadow: 0 5px 0 var(--ink), 0 0 18px rgba(25,211,243,0.55); }
#hud .title .l1 { font: 46px "JJ Spray", system-ui, sans-serif; color: #FFE14A; letter-spacing: 1px; }
#hud .title .l2 { font: 74px "JJ Sedgwick", "JJ Spray", system-ui, sans-serif; color: #FF2E88; margin-top: -6px; }
#hud .title .best { display: inline-block; margin-top: 8px; font: 800 13px system-ui, sans-serif; --accent: #FFC21A; }
#hud.title-on .score, #hud.title-on .tricks, #hud.title-on .speed, #hud.title-on .pause, #hud.title-on .grade, #hud.title-on .stamp, #hud.title-on .word { opacity: 0; }
#hud .title.gone { opacity: 0; transform: translateX(-50%) rotate(-5deg) scale(1.2); pointer-events: none; }
#hud .hint { position: absolute; opacity: 0; transition: opacity 0.2s; font-size: 22px; color: #fff; -webkit-text-stroke: 1.2px var(--ink); text-shadow: 0 3px 0 var(--ink); text-align: center; }
#hud .hint.show { opacity: 1; }
#hud .hint.tap { z-index: 2; /* two-thumb playtest: above the lane banner it can fall under */ transform: translate(-50%, -50%); color: #FFC21A; font-size: 20px; letter-spacing: 1px; animation: jjtapword 0.8s ease-in-out infinite; }
@keyframes jjtapword { 0%, 100% { transform: translate(-50%, -50%) scale(0.9); } 50% { transform: translate(-50%, -50%) scale(1.08); } }
#hud .hint.flick { left: 50%; top: 9%; /* two-thumb playtest: above the rider in the air (31% sat on it) */ transform: translateX(-50%); }
#hud .hint.flick b { display: block; font-size: 46px; line-height: 0.8; animation: jjflick 0.7s ease-in-out infinite; }
#hud .hint.lean { left: 50%; bottom: calc(env(safe-area-inset-bottom) + 18%); transform: translateX(-50%); white-space: nowrap; }
#hud .hint.lean b { display: inline-block; font-size: 34px; animation: jjlean 0.9s ease-in-out infinite; }
#hud .hint.lean b.r { animation-direction: reverse; }
@keyframes jjring { 0%, 100% { transform: scale(0.85); } 50% { transform: scale(1.1); } }
@keyframes jjflick { 0%, 100% { transform: translateY(6px); opacity: 0.6; } 50% { transform: translateY(-8px); opacity: 1; } }
@keyframes jjlean { 0%, 100% { transform: translateX(-6px); } 50% { transform: translateX(6px); } }
#hud .mapchip { position: absolute; left: 14px; bottom: calc(env(safe-area-inset-bottom) + 14px); pointer-events: auto; text-align: left; font: 800 14px/1.1 system-ui, sans-serif; letter-spacing: 1px;
  color: #1B1F3B; background: #FFC21A; border: 2px solid #fff; border-radius: 14px; padding: 9px 14px; touch-action: manipulation; box-shadow: 0 3px 0 rgba(27,31,59,0.5); cursor: pointer; }
#hud .mapchip small { display: block; margin-top: 2px; font-size: 10px; letter-spacing: 0.5px; font-weight: 700; opacity: 0.8; }
#hud:not(.title-on) .mapchip { display: none; }
#hud .riderchip { left: auto; right: 14px; text-align: right; background: var(--skin-primary, #FF5A1F); color: #fff; -webkit-text-stroke: 0; text-shadow: 0 1px 0 rgba(27,31,59,0.6); }
@media (orientation: portrait) { #hud .title { top: 13%; } #hud .title .l1 { font-size: 38px; } #hud .title .l2 { font-size: 62px; } }
`;

const KEY = 'junkyard-jam-save-v1';
export const HINT_SUCCESSES = 2;
// air plan L2 / H1: a hint stops after this many showings too (a player who pops early or late never clears TAP)
export const TAP_SHOWINGS = 3;
export const FLICK_SHOWINGS = 2;

/** The local save: { best, spots: { id: true }, tags: [ids], hints: { tap, flick, lean }, settings: { sound, cues, buzz } }. Never throws. */
export function loadSave(storage = globalThis.localStorage) {
  // (v2-circles2 A2: settings, the pause panel's SOUND / CUES / BUZZ; all on by default, so an old save reads fine)
  const empty = { best: 0, spots: {}, tags: [], hints: { tap: 0, flick: 0, lean: 0 }, settings: { sound: true, cues: true, buzz: true } };
  try {
    const raw = storage && storage.getItem(KEY);
    if (!raw) return empty;
    const v = JSON.parse(raw);
    return { ...empty, ...v, hints: { ...empty.hints, ...(v.hints || {}) }, settings: { ...empty.settings, ...(v.settings || {}) }, spots: { ...(v.spots || {}) }, tags: Array.isArray(v.tags) ? v.tags : [] };
  } catch {
    return empty;
  }
}
export function writeSave(data, storage = globalThis.localStorage) {
  try { storage && storage.setItem(KEY, JSON.stringify(data)); return true; } catch { return false; }
}

/** The part of the save one map owns: map 1 keeps today's fields on the save itself (its shape never changes); the glacier
 *  keeps { best, spots, tags } in save.maps.glacier (and every other map in save.maps.<id>), created on first use. Hints and settings stay shared. */
export function progressOf(save, mapId) {
  if (mapId === 'junkyard' || !mapId) return save;
  const maps = (save.maps = save.maps && typeof save.maps === 'object' ? save.maps : {});
  const g = (maps[mapId] = maps[mapId] && typeof maps[mapId] === 'object' ? maps[mapId] : {});
  if (!(g.best > 0)) g.best = 0;
  g.spots = g.spots && typeof g.spots === 'object' ? g.spots : {};
  g.tags = Array.isArray(g.tags) ? g.tags : [];
  return g;
}
/**
 * The target layer's part of one map's progress (TARGET_LAYER_PLAN.md 2.3 and 2.5), created on first use:
 * { found: { hiddenId: true }, arcs: { arcId: true } } (an arc done once, for the finish card's count).
 */
export function targetsOf(save, mapId) {
  const p = progressOf(save, mapId);
  const t = (p.targets = p.targets && typeof p.targets === 'object' ? p.targets : {});
  t.found = t.found && typeof t.found === 'object' ? t.found : {};
  t.arcs = t.arcs && typeof t.arcs === 'object' ? t.arcs : {};
  return t;
}
/** Bank `total` as this map's best if it is higher; true when it was. */
export function recordBest(save, mapId, total) {
  const p = progressOf(save, mapId);
  if (total > p.best) { p.best = total; return true; }
  return false;
}

/**
 * The hint logic, without DOM (tests use it directly). feed(e) with rider events while playing; state(ctx) each
 * frame says which hint shows: ctx = { mode, zoneAhead }.
 */
export function createHintLogic(counts) {
  const h = { counts, flickAir: false, onRail: false, shown: { tap: 0, flick: 0, lean: 0 } };
  h.feed = (e) => {
    if (e.type === 'takeoff') { h.flickAir = e.kind !== 'rail' && (e.air || 0) > 0.6; h.flickNew = h.flickAir; }
    if (e.type === 'trick-start' && h.flickAir) { h.counts.flick++; h.flickAir = false; h.changed = true; }
    if (e.type === 'land' || e.type === 'respawn') h.flickAir = false;
    if (e.type === 'pop' && e.perfect && e.zone && !e.rail) { h.counts.tap++; h.changed = true; }
    if (e.type === 'grind') h.onRail = true;
    if (e.type === 'grind-end' || e.type === 'respawn') h.onRail = false;
    if (e.type === 'grind-style' && e.style !== '5050' && h.onRail) { h.counts.lean++; h.onRail = false; h.changed = true; }
  };
  h.state = ({ mode, zoneAhead }) => {
    let tap = h.counts.tap < HINT_SUCCESSES && mode === 'RIDE' && !!zoneAhead;
    // one showing per kicker approached
    if (tap) {
      const id = zoneAhead.id ?? zoneAhead;
      if (h.tapZone !== id) {
        if ((h.counts.tapShown || 0) >= TAP_SHOWINGS) tap = false;
        else { h.counts.tapShown = (h.counts.tapShown || 0) + 1; h.tapZone = id; h.changed = true; }
      }
    } else h.tapZone = null;
    let flick = h.counts.flick < HINT_SUCCESSES && mode === 'AIR' && h.flickAir;
    if (flick && h.flickNew) {
      h.flickNew = false;
      if ((h.counts.flickShown || 0) >= FLICK_SHOWINGS) { h.flickAir = false; flick = false; }
      else { h.counts.flickShown = (h.counts.flickShown || 0) + 1; h.changed = true; }
    }
    return { tap, flick, lean: h.counts.lean < HINT_SUCCESSES && mode === 'GRIND' && h.onRail };
  };
  return h;
}

export function createShell(hud, { title = true, save = loadSave(), onMaps = null, onRiders = null, riderName = '', spawnName = '', spawnCount = 1 } = {}) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const root = hud.root;
  const add = (html) => { const d = document.createElement('div'); d.innerHTML = html; const el = d.firstElementChild; root.appendChild(el); return el; };
  const titleEl = add(`<div class="title"><span class="l1">JUNKYARD</span><span class="l2">JAM</span><div><span class="chip best"><span></span></span></div></div>`);
  const tapEl = add('<div class="hint tap">TAP</div>');
  const flickEl = add('<div class="hint flick"><b>&#8679;</b>FLICK</div>');
  const leanEl = add('<div class="hint lean"><b>&#8678;</b> LEAN <b class="r">&#8680;</b></div>');
  // the map chip: the map (and spawn) you are on; a tap opens the map menu (src/ui/mapMenu.js, opened by game.js)
  const mapChip = add(`<button class="mapchip">${labelOf(MAP_ID)} &#9656; MAPS<small></small></button>`);
  mapChip.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); onMaps && onMaps(); });
  // the rider chip: the rider you ride as; a tap opens the rider select (src/ui/riderSelect.js, opened by game.js)
  const riderChip = onRiders ? add(`<button class="mapchip riderchip"><span></span> &#9656; RIDER<small>CHANGE RIDER</small></button>`) : null;
  if (riderChip) riderChip.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); onRiders(); });
  const setRiderName = (n) => { if (riderChip) riderChip.firstChild.textContent = String(n).toUpperCase(); };
  setRiderName(riderName);
  const setSpawnName = (n) => { mapChip.querySelector('small').textContent = spawnCount > 1 ? `SPAWN: ${String(n).toUpperCase()}` : 'CHANGE MAP'; };
  setSpawnName(spawnName);
  const progress = () => progressOf(save, MAP_ID);
  const bestEl = titleEl.querySelector('.best');
  const setBest = () => { const b = progress().best; bestEl.style.display = b > 0 ? '' : 'none'; bestEl.firstChild.textContent = `BEST LINE ${Math.round(b).toLocaleString('en-US')}`; };
  setBest();
  if (title) root.classList.add('title-on'); else titleEl.classList.add('gone');
  const hints = createHintLogic(save.hints);

  const shell = {
    save, hints,
    setSpawnName, setRiderName,
    get titleVisible() { return !titleEl.classList.contains('gone'); },
    hideTitle() { titleEl.classList.add('gone'); root.classList.remove('title-on'); },
    /** Rider event while playing. */
    event(e) {
      hints.feed(e);
      if (hints.changed) { hints.changed = false; writeSave(save); }
    },
    best(total) { if (recordBest(save, MAP_ID, total)) { setBest(); writeSave(save); } },
    spot(id) { const p = progress(); if (!p.spots[id]) { p.spots[id] = true; writeSave(save); } },
    tag(id) { const p = progress(); if (!p.tags.includes(id)) { p.tags.push(id); writeSave(save); } },
    /** The target layer: a hidden target found, an arc done (both once ever, saved). */
    found(id) { const t = targetsOf(save, MAP_ID); if (!t.found[id]) { t.found[id] = true; writeSave(save); } },
    arc(id) { const t = targetsOf(save, MAP_ID); if (!t.arcs[id]) { t.arcs[id] = true; writeSave(save); } },
    /** Every frame while playing: which hints show, and where the TAP ring sits (screen px, or null). */
    update({ mode, zoneAhead, ring, busy = false }) {
      const st = hints.state({ mode, zoneAhead });
      // (two-thumb playtest: no FLICK prompt over a grab or a trick already turning)
      if (busy) st.flick = false;
      for (const k of ['tap', 'flick', 'lean']) if (st[k] && !hints.shown[k]) hints.shown[k] = 1;
      tapEl.classList.toggle('show', st.tap && !!ring);
      if (st.tap && ring) {
        // (two-thumb playtest: a zone card over the lip would cover the word; it then sits just under the card)
        let y = ring[1];
        const card = root.querySelector('.zone.show');
        if (card) { const c = card.getBoundingClientRect(), o = root.getBoundingClientRect(); if (y > c.top - o.top - 14 && y < c.bottom - o.top + 14 && Math.abs(ring[0] - (c.left + c.right) / 2 + o.left) < c.width / 2 + 30) y = c.bottom - o.top + 16; }
        tapEl.style.left = `${ring[0]}px`; tapEl.style.top = `${y}px`;
      }
      flickEl.classList.toggle('show', st.flick);
      leanEl.classList.toggle('show', st.lean);
      return st;
    },
    /** Active-reload plan 1.4: the words GRAB and LAND over the timing bar's blocks (and the corner words) for the
     * first BAR.LABELS bars; true while they still show. */
    barAir() {
      const n = save.hints.barAirs || 0;
      if (n >= BAR.LABELS) return false;
      save.hints.barAirs = n + 1; writeSave(save);
      return true;
    },
    hideHints() { for (const el of [tapEl, flickEl, leanEl]) el.classList.remove('show'); },
  };
  return shell;
}

export { SPOTS };
