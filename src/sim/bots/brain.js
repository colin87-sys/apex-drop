// APEX DROP — Bot brain v2 (plans/bots-and-progression/PLAN.md section 5).
//
// Bots play by the player's rules: the same pace function, the same surface synergy, the same
// Nitro and APEX economy, the same perfect-swap, slipstream and landing values. Skill only
// decides how well a bot uses those rules (line efficiency <= 1, swap reaction, Nitro timing,
// mistake rate). All randomness is hash32(seed, botId, ...): no Math.random, no clocks.

import { BALANCE_V2, PHYSICS, SYNERGY, TICK, TRACK, VEHICLES } from '../constants.js';
import { suitsTerrain } from '../balance.js';
import { paceTarget, stepSpeed } from '../pace.js';
import { recommendVehicle } from '../recommend.js';
import { hash32, rand01, randRange } from '../rng.js';
import { LANDING_GRADES } from '../grammar.js';
import { railH, railT, railU } from '../rails.js';
import {
  DEFAULT_RIVALS,
  LADDER_BY_ID,
  rollTraits,
  scaleTraits,
  tierCounts,
} from './roster.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a, b, t) => a + (b - a) * t;

/** Brain runs at 10 Hz: bot i thinks on ticks where tick % 6 === i % 6. */
export const BRAIN_EVERY = 6;
const BRAIN_DT = BRAIN_EVERY * TICK;

/**
 * Speed and gauge gains that mirror what the player gets from the same feature
 * (values copied from ApexGame: landings, pads, rings, gates, sky events, swaps, slipstream).
 * A bot can only go above its pace top through one of these.
 */
export const KICKS = {
  kicker: { speed: 3.5, boost: 0.12, apex: 0.06 },   // clean landing (board/ski) + trick income
  pump: { speed: 7, boost: 0.1, apex: 0.05 },        // MTB clean landing pump
  rail: { speed: 0, boost: 0.14, apex: 0.08 },       // grind income
  turbo: { speed: 14, boost: 0.22, apex: 0.08 },     // turbo pad
  butter: { speed: 0, boost: 0.24, apex: 0.1 },      // butter pad
  smash: { speed: 3.5, boost: 0.22, apex: 0.11 },    // crate on the bike
  rings: { speed: 6, boost: 0.22, apex: 0.16 },      // sky ring
  thermal: { speed: 8, boost: 0.28, apex: 0.1 },     // wingsuit thermal
  needle: { speed: 10, boost: 0.25, apex: 0.14 },    // sky needle
  gate: { speed: 7.5, boost: 0.22, apex: 0.08 },     // ski slalom gate
  perfectSwap: { speed: 5.5, boost: 0.2, apex: 0.12 },
  wingLaunch: { speed: 6, boost: 0, apex: 0 },        // swap into wingsuit near a chasm (min 46)
  apexIgnite: { speed: PHYSICS.apexSpeedBoost, boost: 0, apex: 0 },
  draft: { speed: 4.5, boost: 0.08, apex: 0 },        // per second while in a slipstream
  slingshot: { speed: 11, boost: 0.18, apex: 0.08 },
  sweetSpot: { speed: LANDING_GRADES.sweet.speedAdd, boost: LANDING_GRADES.sweet.boost, apex: 0 }, // designed-table sweet spot
};

// Designed-table landing grades use the player's own LANDING_GRADES. These are how often each
// happens per A-line jump, scaled by consistency. Fitted to the scripted racer on the
// redesigned course: about 15% flat, a few short, almost no sweet spots.
const LANDING = { flat: LANDING_GRADES.flat.speedMul, short: LANDING_GRADES.short.speedMul };
// plans/course-pacing 6.6: the band-wide landings work, so far fewer flat landings than before
const LANDING_ODDS = { flat: 0.15, short: 0.1, sweet: 0.08 };

// What a bot meets along each zone, with the mistake profile of each feature.
// sketchy: speed x0.84 (player's sketchy landing); wipe: 0.85 s wipeout; miss: no gain.
const FEATURE_MIX = {
  freeride: [['kicker', 0.4], ['rail', 0.25], ['turbo', 0.2], ['butter', 0.15]],
  board: [['rail', 0.4], ['kicker', 0.4], ['butter', 0.2]],
  bike: [['smash', 0.4], ['pump', 0.4], ['turbo', 0.2]],
  wing: [['rings', 0.5], ['thermal', 0.3], ['needle', 0.2]],
  ski: [['gate', 0.6], ['turbo', 0.25], ['kicker', 0.15]],
};
const MISTAKES = {
  kicker: { sketchy: 0.2, wipe: 0.06 },
  pump: { sketchy: 0.2, wipe: 0.06 },
  rail: { sketchy: 0.1, wipe: 0.03 },
  smash: { sketchy: 0, wipe: 0.03 },
  turbo: { sketchy: 0, wipe: 0 },
  butter: { sketchy: 0, wipe: 0 },
  rings: { miss: 0.1, wipe: 0 },
  thermal: { miss: 0.1, wipe: 0 },
  needle: { miss: 0.15, wipe: 0.02 },
  gate: { miss: 0.1, wipe: 0.02 },
};
const OBSTACLE_WIPE = 0.04;

/** Tuning that the race harness calibrates (tools/bots/race-sim.mjs). */
export const BOT_TUNING = {
  featureSpacing: [170, 290], // metres between feature encounters (plans/course-pacing 6.6: about half the features per metre)
  incomeScale: 0.93, // multiplies feature gauge income (fitted so nitroIQ 1 ~ the racer profile's uptime)
  // Start grid: [min, max] metres ahead of the start gate per tier
  grid: {
    rival: [120, 300],
    contender: [60, 320],
    midpack: [10, 260],
    filler: [-4, 200],
  },
  soloGrid: [38, 140],
};

const CALLSIGNS = [
  'BLITZ', 'VEX', 'ASH', 'ROK', 'JET', 'ZED', 'NYX', 'ACE', 'FLUX', 'SOL', 'RUSH', 'KIRA',
  'MAV', 'ECHO', 'TORQ', 'ZANE', 'LYRA', 'DRIFT', 'PULSE', 'VIBE', 'STRIX', 'BOLT', 'ONYX', 'RIFT',
];
const PALETTE = [
  '#38f57b', '#ff2e93', '#00d4ff', '#ffc400', '#ff6b2b', '#b967ff',
  '#10e88a', '#ff4d6d', '#38bdf8', '#facc15', '#fb923c', '#e879f9',
];

function zoneKind(zone) {
  return zone.exclusive || 'freeride';
}

/** Build the field: named rivals first, then contenders, midpack and filler. */
export function createBotField(game, opts = {}) {
  const seed = game.seed | 0;
  const botCount = game.massDrop ? Math.max(4, game.packSize - 1) : 4;
  const rivalIds = (opts.rivals && opts.rivals.length ? opts.rivals : DEFAULT_RIVALS)
    .filter((id) => LADDER_BY_ID[id])
    .slice(0, 4);
  const counts = tierCounts(botCount, rivalIds.length);
  const skillScale = clamp(opts.skillScale ?? 1, 0.5, 1);
  const order = [];
  rivalIds.forEach((id) => order.push({ tier: 'rival', id }));
  for (const tier of ['contender', 'midpack', 'filler']) for (let k = 0; k < counts[tier]; k++) order.push({ tier });

  const maxU = TRACK.halfWidth - 2.4;
  const bots = [];
  order.forEach((slot, idx) => {
    const spec = slot.tier === 'rival' ? LADDER_BY_ID[slot.id] : null;
    const traits = scaleTraits(spec ? spec.traits : rollTraits(slot.tier, seed, idx), skillScale);
    const grid = game.massDrop ? BOT_TUNING.grid[slot.tier] : BOT_TUNING.soloGrid;
    // Better riders start nearer the front of their tier's window
    const skillT = clamp(traits.pace, 0, 1);
    const g = rand01(seed, idx, 7);
    let startS = lerp(grid[0], grid[1], clamp(0.35 * g + 0.65 * (game.massDrop ? skillT : idx / 3), 0, 1));
    if (!game.massDrop) startS = lerp(grid[0], grid[1], idx / 3);
    const frac = ((idx * 0.61803398875 + (seed % 19) * 0.05) % 1 + 1) % 1;
    let startU = (frac * 2 - 1) * maxU;
    if (Math.abs(startS) < 12 && Math.abs(startU) < 2.4) startU = startU >= 0 ? 3.2 : -3.2;

    const home = spec ? spec.home : ['board', 'ski', 'bike', 'board', 'ski'][hash32(seed, idx, 3) % 5];
    const startVeh = pickVehicle(game.terrain, Math.max(0, startS), startU, home === 'any' ? 'board' : home, home, spec?.style);
    const startBiome = game.terrain.getBiomeInfo(Math.max(0, startS)).biome;
    const pace0 = paceTarget({
      vehicle: startVeh,
      surface: startBiome.surface,
      biomeId: startBiome.id,
      balance: game.balance,
      tier: 1,
    });
    const nameIdx = idx - rivalIds.length;
    bots.push({
      id: idx,
      name: spec ? spec.name : `${CALLSIGNS[nameIdx % CALLSIGNS.length]}-${String(nameIdx + 1).padStart(2, '0')}`,
      botTier: slot.tier,
      rivalId: spec ? spec.id : null,
      rivalTag: spec ? spec.tag : null,
      rivalLine: spec ? spec.line : null,
      style: spec ? spec.style : null,
      outfitSet: spec ? spec.outfitSet : null,
      color: spec ? spec.color : PALETTE[idx % PALETTE.length],
      traits,
      tier: traits.pace, // 0..1 skill, kept for the renderer and older tools
      home,
      vehicle: startVeh,
      baseVehicle: home === 'any' ? startVeh : home,
      s: startS,
      u: startU,
      h: startVeh === 'wing' ? 6.2 + (idx % 5) * 1.1 : 0,
      vu: 0,
      speed: pace0.cruise * 0.95,
      laneTargetU: startU,
      overtaken: startS < 0,
      downedT: 0,
      boosting: false,
      boost: 0.65, // same starting gauge as the player
      apex: 0,
      apexT: 0,
      // brain state
      lineEff: 0.9 + 0.1 * traits.pace,
      want: startVeh,
      wantT: 0,
      lastSwapT: -10,
      lastPerfectT: -10,
      zoneKey: -1,
      mistakeVeh: null,
      mistakeUntil: 0,
      stubbornUntil: 0,
      apexHoldUntil: 0,
      nextFeatureS: Math.max(40, startS) + randRange(...BOT_TUNING.featureSpacing, seed, idx, 11),
      featureIdx: 0,
      draftTarget: null,
      draftT: 0,
      draftCd: 0,
      inLull: false,
      paceTop: pace0.top,
      kickTotal: 0, // cumulative speed gained from KICKS (tests check the cap with it)
      wipeouts: 0,
      wrongVehT: 0,
      freeT: 0,
      lowSynT: 0,
      maxLowSynT: 0,
      finishT: null,
      _prevS: startS,
    });
  });
  return bots;
}

/** The vehicle a bot wants at distance s (the HUD cue, plus home-vehicle preference). */
function pickVehicle(terrain, s, u, current, home, style) {
  const rec = recommendVehicle(terrain, null, s, u, current).vehicle;
  const zone = terrain.getZoneInfo(s).zone;
  if (zone.exclusive) return rec;
  const biomeInfo = terrain.getBiomeInfo(s);
  // Only freeride lets riders choose; follow the cue unless it is a biome-optimal choice
  const opt = (biomeInfo.remaining < 65 ? biomeInfo.nextBiome : biomeInfo.biome).optimalVehicles;
  if (!opt.includes(rec)) return rec; // chasm / zone telegraphs
  if (style === 'apex') {
    // VEGA: the fastest legal choice for this surface (the player can make it too)
    const surface = (biomeInfo.remaining < 65 ? biomeInfo.nextBiome : biomeInfo.biome).surface;
    let best = rec;
    let bestTop = -1;
    for (const v of opt) {
      const top = VEHICLES[v].boostTopSpeed * (SYNERGY[surface]?.[v] ?? 1);
      if (top > bestTop) {
        bestTop = top;
        best = v;
      }
    }
    return best;
  }
  // Home vehicle when it is optimal here and nearly as fast as the best optimal choice
  if (home && home !== 'any' && opt.includes(home) && home !== rec) {
    const top = (v) => VEHICLES[v].boostTopSpeed;
    if (top(home) >= 0.95 * Math.max(...opt.map(top))) return home;
  }
  return rec;
}

function raceProgress(game, r) {
  if (game.finishS) return clamp(r.s / game.finishS, 0, 1);
  return (game.time % 120) / 120;
}

/** The only way a bot's speed goes up other than accelerating towards its pace top. */
function addSpeed(r, amount, floor = 0) {
  const before = r.speed;
  r.speed = Math.min(PHYSICS.maxSpeed, Math.max(r.speed + amount, floor));
  const gained = r.speed - before;
  r.kickTotal += gained;
}

/** Balance v2: bots fill APEX at the player's v2 rate (slower, and halved off their terrain). */
function botApexMul(game, r) {
  if (!game || game.balance !== 2) return 1;
  const biome = game.terrain.getBiomeInfo(Math.max(0, r.s)).biome;
  const suits = r.vehicle === 'wing' ? biome.id === 'chasm' : suitsTerrain(r.vehicle, biome, 2);
  return BALANCE_V2.apexFillMul * (suits ? 1 : BALANCE_V2.apexOffTerrainMul);
}

/** Record a speed / gauge gain from the player-mirrored table. */
function kick(r, key, mul = 1, game = null) {
  const k = KICKS[key];
  if (k.speed > 0) addSpeed(r, k.speed * mul);
  if (k.boost > 0) r.boost = Math.min(1, r.boost + k.boost * mul);
  if (k.apex > 0 && r.apexT <= 0) r.apex = Math.min(1, r.apex + k.apex * mul * botApexMul(game, r));
  if (game && game.botStats) game.botStats.kicks[key] = (game.botStats.kicks[key] || 0) + 1;
}

function swapBot(game, r, to) {
  const prev = r.vehicle;
  r.vehicle = to;
  r.lastSwapT = game.time;
  // Swapping into the wingsuit near a chasm launches like the player's swap does
  if (to === 'wing') addSpeed(r, KICKS.wingLaunch.speed, 46);
  // PERFECT SWAP: same rule as the player (swap onto the cue, at most every 1.2 s)
  const cueHere = recommendVehicle(game.terrain, null, Math.max(0, r.s), r.u, prev).vehicle;
  const cueAhead = recommendVehicle(game.terrain, null, Math.max(0, r.s) + 30, r.u, prev).vehicle;
  if ((to === cueHere || to === cueAhead) && game.time - r.lastPerfectT > 1.2) {
    r.lastPerfectT = game.time;
    kick(r, 'perfectSwap', 1, game);
  }
  if (Math.abs(r.s - game.s) < 160) game.emit('rivalSwap', { rival: r, name: r.name, from: prev, to });
}

/** 10 Hz decisions for one bot. */
function think(game, r, others) {
  const t = r.traits;
  const seed = game.seed | 0;
  const s = Math.max(0, r.s);
  const terrain = game.terrain;
  const zoneInfo = terrain.getZoneInfo(s);
  const zone = zoneInfo.zone;
  const progress = raceProgress(game, r);

  // ---- Vehicle choice: the HUD cue with lookahead and reaction time ----
  // Lookahead brings the swap onto the moment the HUD cue appears; a long lookahead would
  // only put the bot on the next vehicle too early (wrong surface), so it stays short.
  const look = lerp(0, 20, t.swapIQ);
  const react = lerp(1.2, 0.15, t.swapIQ);
  const zoneKey = zoneInfo.cycle * 16 + zoneInfo.zoneIndex;
  if (zoneKey !== r.zoneKey) {
    r.zoneKey = zoneKey;
    r.mistakeVeh = null;
    // Filler and midpack may pick a wrong vehicle for a freeride segment, visibly and briefly
    if (!zone.exclusive && (r.botTier === 'filler' || r.botTier === 'midpack')) {
      const p = 0.35 * (1 - t.swapIQ);
      if (rand01(seed, r.id, 211, zoneKey) < p) {
        const biome = terrain.getBiomeInfo(s).biome;
        const wrong = ['board', 'ski', 'bike'].filter((v) => !biome.optimalVehicles.includes(v));
        if (wrong.length) {
          r.mistakeVeh = wrong[hash32(seed, r.id, 212, zoneKey) % wrong.length];
          r.mistakeUntil = game.time + lerp(3.5, 1.5, t.swapIQ);
        }
      }
    }
  }
  let want = pickVehicle(terrain, s + look, r.u, r.vehicle, r.home, r.style);
  if (r.mistakeVeh && game.time < r.mistakeUntil && !zone.exclusive && want !== 'wing') want = r.mistakeVeh;
  // BRUNO: stays on the bike 3-5 s too long when the snow starts
  if (r.style === 'stubborn' && r.vehicle === 'bike' && want !== 'bike' && want !== 'wing') {
    const surface = terrain.getBiomeInfo(s).biome.surface;
    if (surface === 'snow') {
      if (r.stubbornUntil < game.time - 8) r.stubbornUntil = game.time + randRange(3, 5, seed, r.id, 301, zoneKey);
      if (game.time < r.stubbornUntil) want = 'bike';
    }
  }
  if (want !== r.want) {
    r.want = want;
    r.wantT = 0;
  } else {
    r.wantT += BRAIN_DT;
  }
  if (r.want !== r.vehicle && r.wantT >= react && game.time - r.lastSwapT >= 1.5) swapBot(game, r, r.want);

  // Telemetry (B2): open freeride time on a vehicle that neither suits the biome here nor
  // matches the HUD cue for the next `look` metres (an early swap onto the cue is not wrong)
  if (!zone.exclusive && !terrain.getChasmInfo(s).inChasm) {
    r.freeT += BRAIN_DT;
    const biome = terrain.getBiomeInfo(s).biome;
    if (!biome.optimalVehicles.includes(r.vehicle)) {
      const cueHere = recommendVehicle(terrain, null, s, r.u, r.vehicle).vehicle;
      const cueAhead = recommendVehicle(terrain, null, s + look, r.u, r.vehicle).vehicle;
      if (r.vehicle !== cueHere && r.vehicle !== cueAhead) r.wrongVehT += BRAIN_DT;
    }
  }

  // ---- Line efficiency (skill + slow biorhythm), never above 1 ----
  const period = 60 + (hash32(seed, r.id, 401) % 60);
  const wave = Math.sin((game.time * 2 * Math.PI) / period + (hash32(seed, r.id, 402) % 628) / 100);
  let lineEff = 0.9 + 0.1 * t.pace + 0.012 * wave;
  if (r.style === 'frontrun' && progress > 0.7) lineEff -= 0.015; // ZARA fades
  if (r.style === 'flyer' && r.vehicle !== 'wing') lineEff -= 0.01; // NOVA is average on the ground
  r.lineEff = clamp(lineEff, 0.8, 1);
  r.inLull = Math.abs(r.s - game.s) < 400 && !!game.course.isInLull?.(r.s);

  // ---- Nitro and APEX plan ----
  let startAt = lerp(0.85, 0.25, t.nitroIQ);
  let allowed = true;
  if (r.style === 'late' && progress < 0.66) allowed = r.boost >= 0.98; // MIKA saves it (and wastes the overflow)
  if (r.style === 'late' && progress >= 0.66) startAt = 0.1;
  if (r.style === 'frontrun' && progress < 0.5) startAt = 0.2;
  if (r.style === 'drafter' && r.draftTarget && progress < 0.85) allowed = false; // SIGGI sits in the tow
  if (!r.boosting && allowed && r.boost > startAt && r.downedT <= 0) r.boosting = true;
  if (r.apex >= 0.99 && r.apexT <= 0 && r.downedT <= 0) {
    if (r.apexHoldUntil === 0) r.apexHoldUntil = game.time + (t.nitroIQ >= 0.5 ? 0 : randRange(0, 6, seed, r.id, 501, Math.floor(game.time)));
    const hold = r.style === 'late' && progress < 0.66;
    if (!hold && game.time >= r.apexHoldUntil) {
      r.apexT = PHYSICS.apexDuration;
      r.apex = 1;
      r.boost = 1;
      r.apexHoldUntil = 0;
      kick(r, 'apexIgnite', 1, game);
    }
  }

  // ---- Slipstream: find a rider 4-24 m ahead in line (player included) ----
  r.draftTarget = null;
  if (r.downedT <= 0) {
    for (let i = 0; i < others.length; i++) {
      const o = others[i];
      if (o === r || (o.downedT || 0) > 0) continue;
      const rel = o.s - r.s;
      if (rel >= 4 && rel <= 24 && Math.abs(o.u - r.u) <= 2.8) {
        r.draftTarget = o;
        break;
      }
    }
  }

  // ---- Lines: fork lane near the player, otherwise a drifting lane; drafters tuck in ----
  const near = Math.abs(r.s - game.s) < 420;
  let laneSet = false;
  if (near) {
    const fork = game.course.getUpcomingFork(r.s);
    if (fork && fork.dist > 0 && fork.dist < 60) {
      const lanes = fork.fork.lanes;
      let pick = lanes.find((l) => l.optimal === r.vehicle);
      const takeRisk = rand01(seed, r.id, 601, Math.round(fork.fork.s)) < t.risk && r.style !== 'cautious';
      if (!pick || !takeRisk) pick = lanes[1] || lanes[0];
      if (pick) {
        r.laneTargetU = pick.u;
        laneSet = true;
      }
    }
  }
  if (!laneSet) {
    // Look for a tow ahead to sit in (aggressive riders and drafters)
    if (t.aggression > 0.5 || r.style === 'drafter') {
      let best = null;
      for (let i = 0; i < others.length; i++) {
        const o = others[i];
        if (o === r) continue;
        const rel = o.s - r.s;
        if (rel > 4 && rel < 40 && (!best || rel < best.s - r.s)) best = o;
      }
      if (best) {
        r.laneTargetU = best.u;
        laneSet = true;
      }
    }
    if (!laneSet) {
      const phase = Math.floor((game.time * 0.85 + r.id * 1.37) / 2.8);
      r.laneTargetU = (rand01(seed, r.id, 701, phase) * 2 - 1) * (TRACK.halfWidth - 2.8);
    }
  }

  // ---- Feature encounters: clean, sketchy, missed or a wipeout ----
  while (r.downedT <= 0 && r.s >= r.nextFeatureS) {
    const k = r.featureIdx++;
    r.nextFeatureS += randRange(...BOT_TUNING.featureSpacing, seed, r.id, 801, k);
    const kind = zoneKind(terrain.getZoneInfo(Math.max(0, r.s)).zone);
    const mix = FEATURE_MIX[kind];
    let roll = rand01(seed, r.id, 802, k);
    let type = mix[mix.length - 1][0];
    for (const [ft, w] of mix) {
      if (roll < w) {
        type = ft;
        break;
      }
      roll -= w;
    }
    if (type === 'pump' && r.vehicle !== 'bike') type = 'kicker';
    let consistency = t.consistency;
    let risk = t.risk;
    if (r.style === 'flyer' && kind === 'wing') {
      consistency = Math.min(1, consistency + 0.12);
      risk = 1;
    }
    if (r.style === 'frontrun' && progress > 0.7) consistency *= 0.85;
    if (r.style === 'cautious') risk = 0;
    const aLine = rand01(seed, r.id, 803, k) < risk;
    const m = MISTAKES[type] || {};
    const errMul = (1 - consistency) * (aLine ? 1.4 : 0.6);
    const pWipe = ((m.wipe || 0) + OBSTACLE_WIPE * 0.5) * errMul;
    const pSketchy = (m.sketchy || 0) * errMul;
    const pMiss = (m.miss || 0) * errMul + (aLine ? 0 : 0.1);
    const x = rand01(seed, r.id, 804, k);
    if (x < pWipe) {
      botWipeout(game, r, type);
    } else if (x < pWipe + pSketchy) {
      r.speed = Math.max(PHYSICS.minSpeed, r.speed * 0.84);
      if (game.botStats) game.botStats.sketchy++;
    } else if (x < pWipe + pSketchy + pMiss) {
      // missed it: no gain
    } else {
      // Clean. Speed gain only on the A-line (the B-line is the slower, safe option)
      const exec = (0.25 + 0.75 * t.nitroIQ) * BOT_TUNING.incomeScale;
      const kk = KICKS[type];
      if (aLine && kk.speed > 0) addSpeed(r, kk.speed);
      r.boost = Math.min(1, r.boost + kk.boost * exec * (aLine ? 1 : 0.5));
      if (r.apexT <= 0) r.apex = Math.min(1, r.apex + kk.apex * exec * (aLine ? 1 : 0.5) * botApexMul(game, r));
      if (game.botStats) game.botStats.kicks[type] = (game.botStats.kicks[type] || 0) + 1;
      // Designed tables (course redesign): a jump landing is graded like the player's, so a bot
      // pays the same flat-landing cost (x0.86) and earns the same sweet-spot bonus.
      if ((type === 'kicker' || type === 'pump') && aLine && game.course.jumps) {
        const g = rand01(seed, r.id, 805, k);
        const pFlat = LANDING_ODDS.flat * (1 - 0.6 * consistency);
        const pShort = LANDING_ODDS.short * (1 - 0.6 * consistency);
        const pSweet = LANDING_ODDS.sweet * consistency;
        if (g < pFlat) {
          r.speed = Math.max(PHYSICS.minSpeed, r.speed * LANDING.flat);
          if (game.botStats) game.botStats.flat = (game.botStats.flat || 0) + 1;
        } else if (g < pFlat + pShort) {
          r.speed = Math.max(PHYSICS.minSpeed, r.speed * LANDING.short);
        } else if (g < pFlat + pShort + pSweet) {
          kick(r, 'sweetSpot', 1, game);
        }
      }
    }
  }
}

function botWipeout(game, r, cause) {
  r.downedT = PHYSICS.wipeoutDuration;
  r.boosting = false;
  r.wipeouts++;
  if (game.botStats) game.botStats.wipeouts++;
  if (Math.abs(r.s - game.s) < 150) game.emit('rivalWipeout', { rival: r, name: r.name, cause });
}

/** Per-tick integration for one bot (cheap: no course scans). */
function integrate(game, r, dt) {
  r._prevS = r.s;
  if (r.downedT > 0) {
    // Same recovery as the player's wipeout
    r.downedT = Math.max(0, r.downedT - dt);
    r.boosting = false;
    r.speed = Math.max(14, r.speed - 28 * dt);
    r.s += r.speed * dt;
    r.h = Math.max(0, r.h - 10 * dt);
    if (r.apexT > 0) {
      r.apexT = Math.max(0, r.apexT - dt);
      r.apex = r.apexT / PHYSICS.apexDuration;
    }
    if (r.downedT <= 0) r.speed = 32;
    return;
  }
  const s = Math.max(0, r.s);
  const biomeInfo = game.terrain.getBiomeInfo(s);
  // Nitro gauge: the player's drain and passive regen
  if (r.apexT > 0) {
    r.apexT = Math.max(0, r.apexT - dt);
    r.apex = r.apexT / PHYSICS.apexDuration;
    r.boost = 1;
    r.boosting = true;
    if (r.apexT <= 0) {
      r.apex = 0;
      r.boosting = r.boost > 0.4;
    }
  } else if (r.boosting) {
    r.boost = Math.max(0, r.boost - PHYSICS.boostDrain * dt);
    if (r.boost <= 0.03) r.boosting = false;
  } else {
    r.boost = Math.min(1, r.boost + PHYSICS.boostPassiveRegen * dt);
  }
  const pace = paceTarget({
    vehicle: r.vehicle,
    surface: biomeInfo.biome.surface,
    biomeId: biomeInfo.biome.id,
    balance: game.balance,
    tier: biomeInfo.tier,
    lull: r.inLull,
    boosting: r.boosting,
    apex: r.apexT > 0,
  });
  r.paceTop = pace.top;
  const inAir = r.vehicle === 'wing';

  // Slipstream: the player's 4-24 m / 2.8 m rule, +4.5 m/s per second, slingshot after 1.15 s
  if (r.draftCd > 0) r.draftCd = Math.max(0, r.draftCd - dt);
  const d = r.draftTarget;
  if (d && r.draftCd <= 0 && d.s - r.s >= 4 && d.s - r.s <= 24 && Math.abs(d.u - r.u) <= 2.8) {
    r.draftT += dt;
    kick(r, 'draft', dt);
    if (r.draftT >= 1.15) {
      r.draftT = 0;
      r.draftCd = 3.5;
      kick(r, 'slingshot', 1, game);
    }
  } else {
    r.draftT = Math.max(0, r.draftT - dt * 1.4);
  }

  r.speed = stepSpeed(r.speed, pace, dt, inAir, pace.top * r.lineEff);
  r.s += r.speed * dt;

  // Telemetry for the tests and harness
  const zone = game.terrain.getZoneInfo(s).zone;
  const chasm = game.terrain.getChasmInfo(s);
  if (!zone.exclusive && !chasm.inChasm) {
    if ((SYNERGY[biomeInfo.biome.surface]?.[r.vehicle] ?? 1) < 0.8) {
      r.lowSynT += dt;
      if (r.lowSynT > r.maxLowSynT) r.maxLowSynT = r.lowSynT;
    } else r.lowSynT = 0;
  } else r.lowSynT = 0;

  // Finish line
  if (game.finishS && r.finishT === null && r.s >= game.finishS) {
    const over = (r.s - game.finishS) / Math.max(1, r.speed);
    r.finishT = game.time - over;
  }

  pose(game, r, dt, chasm, zone);
}

/** Cosmetic lateral and vertical motion (no effect on pace). */
function pose(game, r, dt, chasm, zone) {
  const maxU = TRACK.halfWidth - 2.2;
  const prevU = r.u;
  r.u += (r.laneTargetU - r.u) * Math.min(1, dt * 1.9);
  r.u = clamp(r.u, -maxU, maxU);
  // Course redesign (PR #7) Rift corridor: keep gliders inside the corridor
  if (chasm.inChasm && chasm.uc !== undefined && chasm.halfWidth !== undefined) {
    const lim = Math.max(0, chasm.halfWidth - 3.8);
    r.u = clamp(r.u, chasm.uc - lim, chasm.uc + lim);
  }
  r.vu = dt > 0 ? (r.u - prevU) / dt : 0;
  if (r.vehicle === 'wing') {
    const glideH =
      chasm.inChasm && chasm.depth !== undefined && chasm.uc !== undefined
        ? -chasm.depth + 7 + (r.id % 5) * 1.6
        : chasm.inChasm
          ? 6.6 + (r.id % 5) * 0.95
          : 5.5 + (r.id % 6) * 1.35 + Math.sin(game.time * 1.4 + r.id) * 1.1;
    r.h += (glideH - r.h) * Math.min(1, dt * 4);
    return;
  }
  let targetH = 0;
  const relS = r.s - game.s;
  if (relS > -30 && relS < 180) {
    const feats = game.course.features;
    for (let i = 0; i < feats.length; i++) {
      const f = feats[i];
      if (f.type === 'rail' && f.hopTo !== undefined && r.s > f.sEnd && r.s < f.hopTo && Math.abs(r.u - railU(f, 1)) < 3.2) {
        // a jib line's pop gap: hop from this segment's end onto the next one
        const k = (r.s - f.sEnd) / (f.hopTo - f.sEnd);
        targetH = railH(f, 1) * (1 - k) + f.height * k + 4 * k * (1 - k) * (f.stepDown ? 1.8 : 0.9);
        r.u = r.laneTargetU = railU(f, 1);
        break;
      }
      if (r.s >= f.s && r.s <= f.sEnd && Math.abs(r.u - (f.type === 'rail' ? railU(f, railT(f, r.s)) : f.u)) < 3.2) {
        if (f.type === 'rail') {
          // grind it: on the rail's line (a jib line then carries the bot segment to segment)
          targetH = railH(f, railT(f, r.s));
          r.u = railU(f, railT(f, r.s));
          if (f.hopTo !== undefined) r.laneTargetU = railU(f, 1);
        }
        else if (f.type === 'kicker') {
          const tt = clamp((r.s - f.s) / f.length, 0, 1);
          targetH = tt * tt * f.lipHeight;
        }
        break;
      }
    }
  }
  r.h += (targetH - r.h) * Math.min(1, dt * 8);
}

/**
 * Step every bot one tick. Humans in the list are left alone (the network drives them).
 * Brains think at 10 Hz, staggered; bodies integrate every tick.
 */
export function stepBots(game, dt) {
  const tick = game.tickCount | 0;
  const rivals = game.rivals;
  // The rider list the brains can see (bots, humans and the local player)
  const others = game._botOthers || (game._botOthers = []);
  others.length = 0;
  for (let i = 0; i < rivals.length; i++) others.push(rivals[i]);
  others.push(game._playerProxy || (game._playerProxy = { s: 0, u: 0, downedT: 0, isPlayer: true }));
  game._playerProxy.s = game.s;
  game._playerProxy.u = game.u;
  game._playerProxy.downedT = game.mode === 'wipeout' ? 1 : 0;

  for (let i = 0; i < rivals.length; i++) {
    const r = rivals[i];
    if (r.isHuman) {
      r._prevS = r.s;
      continue;
    }
    if (r.traits === undefined) continue;
    if (game.flight && game.terrain.inFlightSpan(r.s)) {
      // flight: the game flies every bot on the line (game._flightBot); no brain, no kicks
      r._prevS = r.s;
      continue;
    }
    if (tick % BRAIN_EVERY === r.id % BRAIN_EVERY) think(game, r, others);
    integrate(game, r, dt);
  }
}

// Exposed for tests (B1): the cap a bot may ride at, from its own state.
export function botPaceTop(game, r) {
  const biomeInfo = game.terrain.getBiomeInfo(Math.max(0, r.s));
  return paceTarget({
    vehicle: r.vehicle,
    surface: biomeInfo.biome.surface,
    biomeId: biomeInfo.biome.id,
    balance: game.balance,
    tier: biomeInfo.tier,
    lull: r.inLull,
    boosting: r.boosting,
    apex: r.apexT > 0,
  }).top;
}
