// APEX DROP — Multi-Vehicle Trick System, Style Grabs, ÜBER Tricks & Fresh/Stale Variety

import { MANUAL_LABELS, SCORING, VEHICLES } from './constants.js';

export const VEHICLE_GRABS = {
  board: [
    { id: 'indy', name: 'INDY GRAB', pose: 'grabIndy', pts: 320 },
    { id: 'method', name: 'METHOD AIR', pose: 'grabMethod', pts: 420 },
    { id: 'melon', name: 'MELON TWEAK', pose: 'grabMelon', pts: 380 },
    { id: 'japan', name: 'JAPAN AIR', pose: 'grabJapan', pts: 460 },
    { id: 'tail', name: 'TAIL PRESS', pose: 'grabTail', pts: 360 },
  ],
  ski: [
    { id: 'mute', name: 'MUTE GRAB', pose: 'grabIndy', pts: 340 },
    { id: 'safety', name: 'SAFETY GRAB', pose: 'grabMelon', pts: 360 },
    { id: 'screamin', name: 'SCREAMIN SEAMEN', pose: 'grabMethod', pts: 440 },
    { id: 'daffy', name: 'DAFFY SPLIT', pose: 'grabJapan', pts: 460 },
    { id: 'tailcross', name: 'TAIL CROSS', pose: 'grabTail', pts: 400 },
  ],
  bike: [
    { id: 'whip', name: 'MOTO WHIP', pose: 'grabMethod', pts: 400 },
    { id: 'superman', name: 'SUPERMAN', pose: 'grabJapan', pts: 520 },
    { id: 'tailwhip', name: 'TAILWHIP', pose: 'grabTail', pts: 480 },
    { id: 'nohand', name: 'NO-HANDER', pose: 'grabIndy', pts: 420 },
    { id: 'tabletop', name: 'TABLETOP', pose: 'grabMelon', pts: 380 },
  ],
  wing: [
    { id: 'roll', name: 'AERO ROLL', pose: 'grabMethod', pts: 420 },
    { id: 'flare', name: 'SKY FLARE', pose: 'grabJapan', pts: 440 },
    { id: 'bank', name: 'KNIFE EDGE', pose: 'grabIndy', pts: 380 },
    { id: 'cobra', name: 'COBRA DIVE', pose: 'grabTail', pts: 460 },
  ],
};

export const GRIND_NAMES = {
  board: ['50-50 GRIND', 'BOARDSLIDE', 'NOSEPRESS', 'TAILPRESS', 'BLUNTSLIDE'],
  ski: ['SWITCH GRIND', 'SHIFTY SLIDE', 'PRETZEL GRIND', 'NOSE BUTTER'],
  bike: ['PEG GRIND', 'SPROCKET SLIDE', 'FEEBLE GRIND', 'SMITH GRIND'],
  wing: ['WING SKIM', 'RAIL BUZZ'],
};

export function getManualLabel(vehicleId) {
  return MANUAL_LABELS[vehicleId] || 'MANUAL';
}

// Bike grabs whose clip swings the frame away from the rider (whip/tailwhip/tabletop). Layered on a spin or flip
// they turn the frame edge-on to the camera and hide a wheel behind the rider, so a rotating bike gets the
// rider-only grabs instead.
export const BIKE_FRAME_GRABS = new Set(['whip', 'tailwhip', 'tabletop']);
export function isFrameGrab(vehicleId, grabId) {
  return vehicleId === 'bike' && BIKE_FRAME_GRABS.has(grabId);
}

/** opts.rotating: the rider is mid spin/flip, so skip grabs that move the bike frame. */
export function pickGrab(vehicleId, steerDir, indexSeed, opts) {
  let list = VEHICLE_GRABS[vehicleId] || VEHICLE_GRABS.board;
  if (opts?.rotating && vehicleId === 'bike') {
    list = list.filter((g) => !BIKE_FRAME_GRABS.has(g.id));
    // superman for a left push, no-hander otherwise, so the choice still follows the stick
    if (steerDir < -0.25) return list[0];
    if (steerDir > 0.25) return list[1 % list.length];
    return list[Math.abs(indexSeed) % list.length];
  }
  if (steerDir < -0.25) return list[1 % list.length];
  if (steerDir > 0.25) return list[2 % list.length];
  return list[Math.abs(indexSeed) % list.length];
}

export function formatSpinName(spinDeg, flipCount, vehicleId) {
  const absSpin = Math.round(Math.abs(spinDeg) / 180) * 180;
  const absFlip = Math.abs(flipCount);

  if (absSpin >= 360 && absFlip >= 1) {
    if (vehicleId === 'ski' || absSpin >= 720) {
      return absFlip >= 2 ? `DOUBLE CORK ${absSpin}` : `CORK ${absSpin}`;
    }
    return `RODEO ${absSpin}`;
  }
  if (absFlip >= 1) {
    const dir = flipCount > 0 ? 'BACKFLIP' : 'FRONTFLIP';
    if (absFlip === 1) return dir;
    if (absFlip === 2) return `DOUBLE ${dir}`;
    return `${absFlip}× ${dir}`;
  }
  if (absSpin >= 180) {
    return `${absSpin}° SPIN`;
  }
  return '';
}

/** Air tricks v2 names from completed units: 540 SPIN, CORK 720, DOUBLE CORK 1080, RODEO 540, DOUBLE BACKFLIP. */
export function formatTrickV2(sum, vehicleId) {
  if (!sum) return '';
  if (sum.spinDeg > 0) {
    if (sum.offAxis && sum.spinDeg >= 360) {
      const base = sum.offAxis.toUpperCase();
      return `${Math.abs(sum.flips) >= 2 ? 'DOUBLE ' : ''}${base} ${sum.spinDeg}`;
    }
    return `${sum.spinDeg} SPIN`;
  }
  const f = Math.abs(sum.flips);
  if (f >= 1) {
    const dir = sum.flips > 0 ? 'BACKFLIP' : 'FRONTFLIP';
    if (f === 1) return dir;
    if (f === 2) return `DOUBLE ${dir}`;
    if (f === 3) return `TRIPLE ${dir}`;
    if (f === 4) return `QUAD ${dir}`;
    return `${f}× ${dir}`;
  }
  return '';
}

export class FreshTracker {
  constructor(windowSize = 4) {
    this.windowSize = windowSize;
    this.recent = [];
  }

  reset() {
    this.recent.length = 0;
  }

  /** Returns { freshness: 'FRESH'|'NORMAL'|'STALE', mul: number } and records signature */
  evaluate(signature) {
    if (!signature) return { freshness: 'NORMAL', mul: 1.0 };
    const count = this.recent.filter((x) => x === signature).length;
    this.recent.push(signature);
    if (this.recent.length > this.windowSize) this.recent.shift();

    if (count === 0) return { freshness: 'FRESH', mul: SCORING.freshMul };
    if (count === 1) return { freshness: 'NORMAL', mul: 1.0 };
    return { freshness: 'STALE', mul: SCORING.staleMul };
  }
}

export function scoreAirTrick({
  vehicleId,
  spinDeg,
  flipCount,
  grabName,
  grabDuration,
  tweaked,
  uberDone,
  perfectPop,
  stomped,
  railSpinOut,
  landingQuality, // 'clean' | 'sketchy'
  freshMul,
  nameOverride = '', // air tricks v2: name from completed units
  extraMul = 1, // air tricks v2: PERFECT landing and its chain
  perfect = false,
}) {
  const veh = VEHICLES[vehicleId] || VEHICLES.board;
  let pts = 0;
  const parts = [];

  const spin180s = Math.round(Math.abs(spinDeg) / 180);
  const flips = Math.abs(flipCount);

  if (spin180s > 0) {
    // Escalating spin payout so 720/1080 feels awesome!
    pts += spin180s * SCORING.per180 * (1 + (spin180s - 1) * 0.24);
  }
  if (flips > 0) {
    pts += flips * SCORING.perFlip * (1 + (flips - 1) * 0.35);
  }
  if (spin180s >= 2 && flips >= 1) {
    pts *= 1.35; // Cork / Rodeo off-axis bonus!
  }

  const rotLabel = nameOverride || formatSpinName(spinDeg, flipCount, vehicleId);
  if (rotLabel) parts.push(rotLabel);

  if (grabName && grabDuration > 0.05) {
    let gPts = (SCORING.grabBase + grabDuration * SCORING.grabPerSec) * veh.grabBonus;
    if (tweaked) gPts *= SCORING.tweakMul;
    pts += gPts;
    parts.push(tweaked ? `TWEAKED ${grabName}` : grabName);
  }

  if (uberDone) {
    pts += SCORING.uberTrick;
    parts.unshift(`★ ÜBER ${veh.uberName}`);
  }

  if (railSpinOut) {
    pts += SCORING.railSpinOut;
    parts.push('RAIL SPIN-OUT');
  }

  if (perfectPop) pts += SCORING.perfectPop;
  if (stomped) pts += SCORING.stompBonus;

  if (pts <= 0) return { points: 0, title: '' };

  pts *= freshMul || 1.0;
  pts *= extraMul;
  if (landingQuality === 'clean') pts *= SCORING.cleanMul;
  else if (landingQuality === 'sketchy') pts *= SCORING.sketchyMul;

  return {
    points: Math.round(pts / 10) * 10,
    title: parts.join(' + ') || 'BIG AIR',
  };
}
