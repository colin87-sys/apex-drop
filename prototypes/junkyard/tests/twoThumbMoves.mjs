// The move list (/mnt/project-files/move-list/MOVES-CHEAT-SHEET.md) as two-thumb scripts for tests/twoThumbs.mjs:
// what the player does (cheat sheet wording), the thumb actions, the kickers it is tried on, and what counts.
// Times are seconds from the take-off as the player means them (each is jittered per trial).
import { flick, tap, still, stick, grabIds, trickNames } from './twoThumbs.mjs';
import { stickGrab } from '../src/sim/tricks.js';

// the main line's kickers by air (simulation s): small 0.73, medium 1.22 (the first that fits a regrab), big 2.26, huge 4.0 (the doubles)
export const KICKERS = { small: 'WRK1', medium: 'WAK1', big: 'BFS1', huge: 'LSK1' };
const ALL = ['small', 'medium', 'big'];

const T_FLICK = 0.15; // a player flicks just after leaving the lip
const T_GRAB = 0.22; // and swipes the left thumb a moment later

const has = (re) => (o) => trickNames(o).some((n) => re.test(n));
const spinOnly = (o) => { const n = trickNames(o); return n.some((x) => /\b(FS|BS|CAB)( HARDWAY)? \d+/.test(x) || /^(SW )?(FS|BS|CAB)/.test(x)) && !n.some((x) => /CORK|RODEO|FLIP/.test(x)); };
const spinHalves = (o) => { let best = 0; for (const n of trickNames(o)) { if (/CORK|RODEO|FLIP/.test(n)) continue; const m = n.match(/\b(\d{3,4})\b/); if (m) best = Math.max(best, +m[1]); } return best; };
/** The grab the cheat sheet promises for that stick, riding the stance the rider took off in. */
const grabWant = (dir) => (o) => stickGrab(dir, !o.takeoff.switchAt);
const grabIs = (dir) => (o) => grabIds(o).includes(grabWant(dir)(o));
const gotGrab = (id) => (o) => grabIds(o).includes(id);

/** The pop the player adds on half the trials: a tap in the gold zone just before the lip (`cued`). */
export const POP = () => tap('right', -0.05, { cued: true });

export const MOVES = [
  // 1. spins, flips, corks (right thumb)
  { id: 'spin-left', name: 'Spin (flick left)', on: ALL, script: () => [flick('left', T_FLICK)], ok: spinOnly },
  { id: 'spin-right', name: 'Spin (flick right)', on: ALL, script: () => [flick('right', T_FLICK)], ok: spinOnly },
  { id: 'spin-540', name: 'Spin 540 (flick, keep circling half a turn)', on: ['big'], script: () => [flick('left', T_FLICK, { wind: 180 })], ok: (o) => spinOnly(o) && spinHalves(o) >= 540 },
  { id: 'spin-720', name: 'Spin 720 (flick, keep circling a full turn)', on: ['big', 'huge'], script: () => [flick('right', T_FLICK, { wind: 360 })], ok: (o) => spinOnly(o) && spinHalves(o) >= 720 },
  { id: 'backflip', name: 'Backflip (flick up)', on: ALL, script: () => [flick('up', T_FLICK)], ok: has(/BACKFLIP/) },
  { id: 'frontflip', name: 'Frontflip (flick down)', on: ALL, script: () => [flick('down', T_FLICK)], ok: has(/FRONTFLIP/) },
  { id: 'double-back', name: 'Double backflip (flick up, keep circling a circle)', on: ['big', 'huge'], script: () => [flick('up', T_FLICK, { wind: 360 })], ok: has(/DOUBLE BACKFLIP/) },
  { id: 'cork-ul', name: 'Cork (flick up-left)', on: ALL, script: () => [flick('up-left', T_FLICK)], ok: has(/CORK/) },
  { id: 'cork-ur', name: 'Cork (flick up-right)', on: ALL, script: () => [flick('up-right', T_FLICK)], ok: has(/CORK/) },
  { id: 'rodeo-dl', name: 'Rodeo (flick down-left)', on: ALL, script: () => [flick('down-left', T_FLICK)], ok: has(/RODEO/) },
  { id: 'rodeo-dr', name: 'Rodeo (flick down-right)', on: ALL, script: () => [flick('down-right', T_FLICK)], ok: has(/RODEO/) },
  { id: 'cork-spin-up', name: 'Cork (flick sideways, then up while it turns)', on: ['medium', 'big'], script: () => [flick('left', T_FLICK), flick('up', T_FLICK + 0.22)], ok: has(/CORK/) },
  // 2. lawn dart
  { id: 'lawn-dart', name: 'Lawn dart (flick a flip, lift, press still)', on: ALL, script: () => [flick('down', T_FLICK, { keep: 0 }), still(T_FLICK + 0.3, [0.3, 0.8])], ok: has(/LAWN DART/) },
  // 3. one-hand grabs (left thumb)
  { id: 'indy', name: 'INDY (left tap)', on: ALL, script: () => [tap('left', T_GRAB)], ok: gotGrab('indy') },
  ...[['up', 'NOSE GRAB'], ['down', 'TAIL GRAB'], ['right', 'MUTE (regular)'], ['left', 'MELON (regular)'], ['up-right', 'JAPAN (regular)'], ['up-left', 'METHOD (regular)'], ['down-right', 'CRAIL (regular)'], ['down-left', 'SEATBELT (regular)']].map(([d, n]) => (
    { id: `grab-${d}`, name: `${n} (left swipe ${d})`, on: ALL, script: () => [stick(d, T_GRAB, { hold: 0.7, lastBefore: 0.08 })], ok: grabIs(d), want: grabWant(d) })),
  { id: 'stalefish', name: 'STALEFISH (left press and keep still)', on: ALL, script: () => [stick('press', T_GRAB, { hold: 0.7, lastBefore: 0.08 })], ok: gotGrab('stalefish') },
  // 4. two-hand grabs and regrab
  { id: 'bloody', name: 'BLOODY DRACULA (tail, then right tap)', on: ALL, script: () => [stick('down', T_GRAB, { hold: 0.8, lastBefore: 0.08 }), tap('right', T_GRAB + 0.25)], ok: gotGrab('bloody') },
  { id: 'rocket', name: 'ROCKET AIR (nose, then right tap)', on: ALL, script: () => [stick('up', T_GRAB, { hold: 0.8, lastBefore: 0.08 }), tap('right', T_GRAB + 0.25)], ok: gotGrab('rocket') },
  { id: 'double', name: 'DOUBLE HANDER (left tap, then right tap)', on: ALL, script: () => [tap('left', T_GRAB), tap('right', T_GRAB + 0.25)], ok: gotGrab('double') },
  { id: 'regrab', name: 'REGRAB (tail, lift, swipe right)', on: ['medium', 'big'], script: (air) => [stick('down', T_GRAB, { hold: Math.min(0.45, air * 0.25) }), stick('right', T_GRAB + Math.min(0.45, air * 0.25) + 0.12, { hold: 0.5, lastBefore: 0.08 })], ok: (o) => new Set(grabIds(o)).size >= 2 },
  // 5. landing
  { id: 'stomp', name: 'STOMP (tap when the ring fills)', on: ALL, script: () => [flick('left', T_FLICK), tap('right', 0, { cued: true, beforeLand: 0.06 })], ok: (o) => !!o.land && o.stomp === 'STOMPED' },
];
