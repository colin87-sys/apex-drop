// APEX DROP — Deterministic 60Hz Arcade Physics & Multi-Vehicle Simulation

import {
  BALANCE_V2,
  BIOMES,
  FEATURE_TYPES,
  GRAVITY,
  HANDLING_SURFACE,
  HANDLING_V2,
  LIVE_CALLS,
  MANUAL_LABELS,
  PHYSICS,
  RACE,
  RIVAL_ROSTER,
  SCORING,
  SYNERGY,
  TICK,
  TRACK,
  TUNING_V2,
  VEHICLE_ORDER,
  VEHICLES,
  WING_V2,
} from './constants.js';
import { MountainTerrain } from './terrain.js';
import { paceTarget, stepSpeed, vehicleSpeedSpec } from './pace.js';
import { apexFillScale, apexPerk, apexPerkMul, SIGNATURE_HUD } from './balance.js';
import { recommendVehicle } from './recommend.js';
import { createBotField, stepBots } from './bots/brain.js';
import { CourseGenerator } from './course.js';
import { formatTrickV2, FreshTracker, getManualLabel, GRIND_NAMES, isFrameGrab, pickGrab, scoreAirTrick } from './tricks.js';
import { solveLaunchVy } from './air.js';
import { CANYON, FLIGHT_LAND, FLIGHT_MOM, FLIGHT_DESIGN, FLIGHT_SIM, FLIGHT_PAY, FLIGHT_BRIDGE, FLIGHT_HIT, FLIGHT_SPIRE, FLIGHT_STREAM, FLIGHT_RACE, FLIGHT_CLOSE, FLIGHT_BANK, FLIGHT_GRIND, FLIGHT_LINE, FLIGHT_BALLOON, FLIGHT_WINDOW, FLIGHT_OVERHANG, FLIGHT_CAVE, FLIGHT_FEVER, flightCave, balloonU, streamDu, windowFunnel, hitFactor, FLOW, flightCorridor, flightFor, flightLine, flightPace, flightSchedule, flightSec, stepFlow, stepOffset, stepRush, FLIGHT_LANDING, landingTier, tierLine, tierTouch, FLIGHT_DRIFT, flightDrift } from './flight.js';
import { BIOME_DESIGN, LANDING_GRADES, gradeLanding } from './grammar.js';
import { railU, railH, railT } from './rails.js';
import { BOSS_BANDS, BOSS_BOOST_T, BOSS_REWARDS, bossKick, bossPerch, bossPerchDeck, bossPerchFloat, pickTier, solveBossLaunch, tierAtX } from './boss.js';
import {
  AIR_V2,
  airGravity,
  createAirTrick,
  derivedAngles,
  FLOAT_SOURCES,
  gradeLanding as gradeTrickLanding,
  startAirTrick,
  stepAirTrick,
  trickSummary,
} from './airTrick.js';


function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function formatRaceTime(t) {
  if (!Number.isFinite(t)) return '--:--.-';
  const m = Math.floor(t / 60);
  const sec = t - m * 60;
  return `${m}:${sec < 10 ? '0' : ''}${sec.toFixed(1)}`;
}

function wrapAngleDeg(a) {
  let r = ((a + 180) % 360 + 360) % 360 - 180;
  return r;
}

// Rift thermal: how long the raised flight line lasts (a smooth swell up and back down)
const RIFT_LIFT_T = 2.2;

export class ApexGame {
  constructor(opts = {}) {
    this.seed = opts.seed || 1337;
    this.startVehicle = opts.vehicle && VEHICLES[opts.vehicle] ? opts.vehicle : 'board';
    this.massDrop = Boolean(opts.massDrop);
    this.packSize = Math.max(5, Math.min(64, Math.floor(opts.packSize || 32)));
    // 1 = original handling, 2 = per-vehicle handling v2 (plans/vehicle-handling/PLAN.md)
    this.handling = opts.handling === 2 ? 2 : 1;
    // The Rift is flown on its flight line (rings, arch, thermal) with either handling; false lets the
    // free v2 wingsuit model fly it instead (the v2 flight-physics tests use that)
    this.riftLineFlight = opts.riftLineFlight !== false;
    // 1 = original bots, 2 = bot brain v2 + finish line (plans/bots-and-progression/PLAN.md)
    this.bots = opts.bots === 2 ? 2 : 1;
    // 1 = original free air rotation, 2 = air tricks v2 (plans/air-tricks/PLAN.md)
    this.air = opts.air === 2 ? 2 : 1;
    // 1 = original balance, 2 = vehicle balance v2 (plans/vehicle-balance/PLAN.md)
    this.balance = opts.balance === 2 ? 2 : 1;
    this.botRivals = Array.isArray(opts.rivals) ? opts.rivals : null;
    this.botSkill = Number.isFinite(opts.botSkill) ? opts.botSkill : 1;
    this.raceOpt = opts.race || null; // 'finish' | 'endless' | null (default per bots version)
    // Boss jumps at every ground biome's end (plans/boss-jumps, behind ?boss=1)
    // The flight biome (plans/flight-paths, behind ?flight=1) replaces the Rift; flight implies boss
    this.flight = !!opts.flight;
    this.bossJumps = !!opts.boss || this.flight;
    this.terrain = new MountainTerrain(this.seed, { boss: this.bossJumps, flight: this.flight });
    this.course = new CourseGenerator(this.terrain, this.seed);
    this.fresh = new FreshTracker(4);

    this.reset(this.startVehicle, this.seed);
  }

  reset(vehicleId = this.startVehicle, seed = this.seed, opts = {}) {
    this.seed = seed;
    this.startVehicle = VEHICLES[vehicleId] ? vehicleId : 'board';
    if (opts && opts.massDrop !== undefined) {
      this.massDrop = Boolean(opts.massDrop);
    }
    if (opts && opts.packSize !== undefined) {
      this.packSize = Math.max(5, Math.min(64, Math.floor(opts.packSize)));
    }
    if (opts && opts.handling !== undefined) {
      this.handling = opts.handling === 2 ? 2 : 1;
    }
    if (opts && opts.bots !== undefined) this.bots = opts.bots === 2 ? 2 : 1;
    if (opts && opts.air !== undefined) this.air = opts.air === 2 ? 2 : 1;
    if (opts && opts.balance !== undefined) this.balance = opts.balance === 2 ? 2 : 1;
    this.airTrick = createAirTrick();
    this.airFloat = false;
    this.perfectChain = 0;
    this.lastLandingGrade = '';
    this.airSource = '';
    this.chuteFrom = ''; // v2: ground vehicle to hand back when a game-deployed wingsuit touches down
    this.airLog = []; // input debug: the last few airs and why each did or didn't become a trick
    if (opts && opts.rivals !== undefined) this.botRivals = Array.isArray(opts.rivals) ? opts.rivals : null;
    if (opts && opts.botSkill !== undefined && Number.isFinite(opts.botSkill)) this.botSkill = opts.botSkill;
    if (opts && opts.race !== undefined) this.raceOpt = opts.race;
    if (opts && opts.flight !== undefined) this.flight = !!opts.flight;
    if (opts && opts.boss !== undefined) this.bossJumps = !!opts.boss;
    if (this.flight) this.bossJumps = true;
    this.terrain = new MountainTerrain(this.seed, { boss: this.bossJumps, flight: this.flight });
    this.course = new CourseGenerator(this.terrain, this.seed);
    this.fresh.reset();

    this.time = 0;
    this.tickCount = 0;
    this.over = false;

    // Race format: a finish line after RACE.cycles biome cycles (bots v2 default), or endless
    this.raceMode = (this.raceOpt || (this.bots === 2 ? 'finish' : 'endless')) === 'finish' ? 'finish' : 'endless';
    this.finishS = this.raceMode === 'finish' ? this.terrain.layout.lapStart(RACE.cycles) : 0;
    this.finished = false;
    this.finishT = null;
    this.runoutT = 0;
    this.raceResult = null;
    this.finalStretch = false;
    this.timePenaltyWipeouts = 0;

    // Rider kinematic state in track coordinates (s, u, h above deck)
    this.s = 0;
    this.u = 0;
    this.h = 0; // height above local ground (or reference deck over chasm)
    this.speed = 32; // forward m/s along slope
    this.vu = 0; // lateral velocity m/s
    this.vy = 0; // vertical velocity m/s (relative to refGrade while airborne)
    this.refGrade = -0.26; // grade line the current air was launched from (world-space air)
    this._predictAirBound = (h, vy, airT, floated) => this._predictAirTerrain(h, vy, airT, floated);
    this.airJump = null; // designed jump record the current air launched from (landing grades)
    this.lastLandingGrade = null;
    // Boss jumps: the float of the current air ({ boss, tier, g, x0 }), the windup gauge, the
    // LEGEND speed bonus and the last result (for the HUD and tests)
    this.bossAir = null;
    this.bossGauge = null;
    this.flightGauge = null; // the landing gauge, from the pull-out to the bullseye (FEEL 6.2)
    this.bossBoostT = 0;
    this.bossBoostCruise = 0;
    this.lastBoss = null;
    this._scrapeCd = 0;

    // Ground / Air / Rail / Pipe / Wipeout mode
    this.mode = 'ground'; // 'ground' | 'air' | 'rail' | 'pipe' | 'wipeout'
    this.vehicle = this.startVehicle;
    this.prevBiomeId = this.terrain.getBiomeInfo(0).biome.id;

    // Feature tracking
    this.activeRail = null;
    this.railGrindDist = 0;
    this.railSwitchCount = 0;
    this.railGrindName = '50-50 GRIND';
    this.activePipe = null;
    this.onKicker = null; // currently riding up a kicker/thermal ramp

    // Input buffers & timers
    this.popBufferT = 0;
    this.coyoteT = 0;
    this.crouchCharge = 0; // 0..1 while holding jump/crouch on ground
    this.invulnT = 1.0; // brief spawn grace
    this.wipeoutT = 0;
    this.pendingSwap = null; // a swap asked for while down applies the moment you get up
    this.swapFlashT = 0;
    this.swapWindowT = 0; // remaining time for PERFECT SWAP bonus
    this.swapTargetVehicle = null;
    this.lastAirSwapT = 0;

    // Trick & rotation state (degrees)
    this.airT = 0;
    this.spinDeg = 0; // visual & accumulated yaw in air
    this.flipDeg = 0; // visual & accumulated pitch in air
    this.accumSpinDeg = 0;
    this.accumFlipDeg = 0;
    this.flipCount = 0;
    this.grabbing = false;
    this.grabObj = null;
    this.grabT = 0;
    this.grabCount = 0;
    this.uberInAir = false;
    this.uberT = 0;
    this.uberRepairedThisApex = false;
    this.perfectPopAir = false;
    this.stomping = false;
    this.stompChain = 0;
    this.fakieT = 0; // smooth switch/fakie landing auto-revert timer
    this.fakieYaw = 0; // radians of residual switch yaw decaying smoothly to 0
    this.wingLaunchAssistT = 0; // thermal lift window after swapping/launching into wingsuit
    this.riftLiftT = 0; // Rift thermal: time left on the raised glide line
    this.riftLiftTo = 0;
    this.riftHoldT = 0; // 0..1: how far the flight line has let go while the rider holds pitch
    this.riftSwoopT = 0; // Rift swoop: a dive pulled out into a climb
    this.riftSwoopPow = 0;
    this.riftFreefall = false; // off the Rift Exit on board/ski/bike, wingsuit not deployed yet
    this.riftFreefallT = 0;
    this.fl = null; // flight biome state from the lip to touchdown (plans/flight-paths), else null

    // v2 handling state (only advanced when this.handling === 2)
    this.edge = 0; // -1..1 edge / lean angle
    this.heading = 0; // rad, travel angle off the fall line
    this.vuImpulse = 0; // m/s lateral push from bumps/shoves, decays
    this.tucking = false;
    this.tuckT = 0;
    this.butterYaw = 0; // deg, board butter pivot
    this._butterHalves = 0;
    this._windUpEdge = 0;
    this.windUpActive = false;
    this._airSpinStarted = false;
    this.whipPeak = 0;
    this._downFlickT = -10;
    this._pumpWindowT = 0;
    this.wingBank = 0;
    this.wingRoll = 0;
    if (this.lineStack === undefined) this.lineStack = 0; // the shard line's speed stack (FLIGHT_LINE): 1 in the game, off in the tuned pilots' tests
    if (this.wingFeel === undefined) this.wingFeel = 0; // flight steering: 0 the classic slide, 1 banked (FLIGHT_BANK, a prototype; kept across runs)
    this.wingGamma = 0;
    this.wingStalling = false;
    this._wingVyOut = 0;

    // Meters & Economy
    this.boost = 0.65; // 0..1 Nitro Boost gauge
    this.boosting = false;
    this.apex = 0; // 0..1 SSX-style APEX Overdrive meter
    this.apexActiveT = 0; // >0 when APEX OVERDRIVE is blazing!
    this.shields = PHYSICS.maxShields;
    this.repairShards = 0;

    // Scoring & Combos
    this.score = 0;
    this.comboPts = 0;
    this.comboMult = 1;
    this.comboClock = 0;
    this.comboTricks = [];
    this.bestCombo = 0;
    this.bestTrickPts = 0;
    this.bestTrickName = 'NONE';
    this.tricksLanded = 0;
    this.perfectSwaps = 0;
    this.cratesSmashed = 0;
    this.ringsPassed = 0;
    this.proximityT = 0;
    this.proximityActive = false;
    this.proximityHeat = 1;

    // Combo-bridging Manual / Butter / Wheelie state
    this.manualing = false;
    this.manualT = 0;
    this.manualLabel = '';
    this._manualPtAccum = 0;

    // Vehicle Signature Mechanics state
    this.carveFlow = 0;
    this._lastCarveDir = 0;
    this._lastCarveT = -10;
    this.smashChain = 0;
    this.smashChainT = 0;
    this.diveEnergy = 0;
    this.wingPitch = 0;
    this.wingFlareBurstT = 0;
    this.airFromRail = false;
    this.prevZoneId = this.terrain.getZoneInfo(0).zone.id;
    this.currentZoneScore = 0;

    // Live Calls (Mid-run Micro-Challenges)
    this.liveCall = null;
    this._liveCallClearT = 0;
    this._nextLiveCallS = PHYSICS.firstLiveCallS;
    this._liveCallSeq = 0;
    this.liveCallsCompleted = 0;

    // Rival Pack Simulation (Solo 4-Rival or Riders Republic-style Mass Drop 32/64)
    this.rivals = [];
    this.rivalsOvertaken = 0;
    this.rivalsTakedown = 0;
    this.totalRiders = this.massDrop ? this.packSize : RIVAL_ROSTER.length + 1;
    this.racePos = this.totalRiders;
    this.bestRacePos = this.totalRiders;
    this._prevRacePos = this.totalRiders;
    this.bumpCooldownT = 0;
    this.slipstreamT = 0;
    this.slipstreamActive = false;
    this.slipstreamCooldownT = 0;
    this._initRivals();
    this._updateRacePosition();

    // Slalom Gates tracking
    this.slalomStreak = 0;
    this.slalomGatesPassed = 0;

    // Visual helpers exposed cleanly to renderer/camera/HUD
    this.steerSmooth = 0;
    this.carveIntensity = 0;
    this.isOptimalVehicle = true;
    this.recommendedVehicle = this.terrain.getBiomeInfo(0).biome.primaryOptimal;
    this.recommendedReason = '';
    this.events = [];

    // Seed initial course ahead
    this.course.update(0);
    this._updateRecommendation();
  }

  getZoneInfo() {
    return this.terrain.getZoneInfo(this.s);
  }

  emit(type, data = {}) {
    this.events.push({ type, time: this.time, ...data });
  }

  consumeEvents() {
    if (this.events.length === 0) return [];
    const out = this.events;
    this.events = [];
    return out;
  }

  getVehicleSpec() {
    return this.balance === 2 ? vehicleSpeedSpec(this.vehicle, 2) : VEHICLES[this.vehicle];
  }

  getBiomeInfo() {
    return this.terrain.getBiomeInfo(this.s);
  }

  /** Computes the smartest recommended vehicle right now for HUD cue & [Q] Smart Swap */
  _updateRecommendation() {
    const recInfo = recommendVehicle(this.terrain, this.course, this.s, this.u, this.vehicle, {
      mode: this.mode,
      h: this.h,
    });
    const rec = recInfo.vehicle;
    const reason = recInfo.reason;

    // Open a PERFECT SWAP window whenever the recommendation shifts to a new vehicle!
    if (rec !== this.recommendedVehicle && rec !== this.vehicle) {
      this.swapWindowT = 2.6;
      this.swapTargetVehicle = rec;
    }

    this.recommendedVehicle = rec;
    this.recommendedReason = reason;

    // Determine whether current vehicle is optimal for current terrain/zone
    this.isOptimalVehicle = recInfo.optimal;
  }

  /** Swap vehicle immediately; awards PERFECT SWAP if matching active transition cue! */
  swapVehicle(targetId) {
    if (this.over) return false;
    // flight: no swapping between the lip and touchdown (the deploy is the flight's own swap)
    if (this.fl) return false;
    if (this.mode === 'wipeout') {
      // can't swap mid-crash, but don't eat the tap: queue it for the get-up
      this.pendingSwap = VEHICLES[targetId] && targetId !== this.vehicle ? targetId : null;
      return false;
    }
    if (!VEHICLES[targetId] || targetId === this.vehicle) return false;
    if (targetId !== 'wing') this.chuteFrom = ''; // the player chose their gear

    const prev = this.vehicle;
    // Rift freefall: tricks thrown before the suit opens score as landed, and opening it near
    // the top of the arc is an APEX DEPLOY
    const freefallDeploy = targetId === 'wing' && this.riftFreefall && this.mode === 'air';
    if (freefallDeploy) {
      if (this.air === 2) {
        this._payAirV2OnDeploy();
        this.chuteFrom = prev; // your own gear back when the suit touches down
      } else if (this.accumSpinDeg >= 140 || this.flipCount !== 0 || this.grabObj) this._awardAirTrick('clean');
      this.accumSpinDeg = 0;
      this.accumFlipDeg = 0;
      this.flipCount = 0;
      this.grabbing = false;
      this.grabObj = null;
      this.grabT = 0;
    }
    this.vehicle = targetId;
    this.swapFlashT = 0.45;

    // Update vehicle-specific states cleanly on swap
    if (targetId === 'wing' || (this.handling === 2 && targetId === 'ski')) {
      this._clearManual();
    } else if (this.manualing) {
      this.manualLabel = getManualLabel(targetId);
    }
    if (prev === 'ski' && this.tucking) {
      this.tucking = false;
      this.tuckT = 0;
      this.emit('tuckEnd', { speed: this.speed });
    }
    if (targetId === 'wing') {
      this.wingBank = 0;
      this.wingGamma = Math.asin(clamp(this.vy / Math.max(20, this.speed), -0.9, 0.9));
    }
    if (prev === 'ski') {
      this.carveFlow = 0;
      this._lastCarveDir = 0;
    }
    if (prev === 'wing') {
      this.diveEnergy = 0;
      this.wingPitch = 0;
    }
    if (targetId === 'wing') {
      this.wingPitch = 0;
      this.airTrick.phase = 'none';
    } else if (this.air === 2 && this.mode === 'air' && prev !== 'wing') {
      // Swapping between ground vehicles mid-air: an uncommitted air takes the new vehicle's rules,
      // a committed trick finishes with the rules it started with
      if (this.airTrick.phase === 'window' || this.airTrick.phase === 'straight') this.airTrick.vehicle = targetId;
    }

    // Switching into Wingsuit mid-air, off a ramp, or approaching a chasm launches smoothly upward!
    // (Over the Rift the suit opens where you are, with no kick: deploy height is your call)
    const riftDeploy = targetId === 'wing' && this.mode === 'air' && this.terrain.getChasmInfo(this.s).inChasm;
    if (riftDeploy) {
      if (freefallDeploy) {
        const apex = Math.abs(this.vy) < 5 && !this._autoDeploying;
        if (apex) {
          this._addComboPoints(500, 'APEX DEPLOY!', 1, 'sky');
          this._addBoost(0.15);
        }
        this.emit('wingDeploy', { apex, auto: !!this._autoDeploying });
      }
      this.vy = clamp(this.vy, -22, 12);
      this.wingLaunchAssistT = 0;
      this.riftFreefall = false;
      this.spinDeg = 0;
      this.flipDeg = 0;
    } else if (targetId === 'wing') {
      const chasm = this.terrain.getChasmInfo(this.s);
      const nearChasm = chasm.inChasm || (chasm.upcomingDist !== null && chasm.upcomingDist < 48);
      if (this.mode === 'air' || nearChasm || this.h > 0.35) {
        this.mode = 'air';
        this.h = Math.max(this.h, nearChasm ? 4.5 : 1.5);
        this.vy = Math.max(this.vy, nearChasm ? 10.5 : 5.5);
        this.wingPitch = 0.22;
        this.wingLaunchAssistT = 0.65;
        this.speed = Math.min(PHYSICS.maxSpeed, Math.max(this.speed + 6, 46));
        this.spinDeg = 0;
        this.flipDeg = 0;
      }
    }
    // Switching OUT of Wingsuit mid-air while diving lets you land cleanly on snow/dirt!
    if (prev === 'wing' && targetId !== 'wing' && this.mode === 'air') {
      this.spinDeg = 0;
      this.flipDeg = 0;
      this.wingLaunchAssistT = 0;
      if (this.air === 2) {
        startAirTrick(this.airTrick, { vehicle: targetId, h: this.h, vy: this.vy, floated: false, straight: true });
        this.airFloat = false;
      }
    }

    // Check PERFECT SWAP timing!
    const isPerfect =
      targetId === this.recommendedVehicle ||
      (this.swapWindowT > 0 && targetId === this.swapTargetVehicle);

    if (isPerfect && this.time - this.lastAirSwapT > 1.2) {
      this.lastAirSwapT = this.time;
      this.swapWindowT = 0;
      this.perfectSwaps++;
      this._addComboPoints(SCORING.perfectSwap, 'PERFECT SWAP!', 1);
      this._addBoost(0.2);
      this._addApex(0.12);
      this.speed = Math.min(PHYSICS.maxSpeed, this.speed + 5.5);
      this._progressLiveCall('PERFECT_SWAP', 1);
      this.emit('perfectSwap', { from: prev, to: targetId, reason: this.recommendedReason });
    } else {
      this.emit('vehicleSwap', { from: prev, to: targetId });
    }

    this._updateRecommendation();
    return true;
  }

  smartSwap() {
    // Context-aware 1-button optimal swap!
    const biomeInfo = this.terrain.getBiomeInfo(this.s);
    const chasm = this.terrain.getChasmInfo(this.s);

    // If gliding in wingsuit close to solid ground outside a chasm, drop cleanly into biome ground gear!
    if (this.vehicle === 'wing' && !chasm.inChasm && this.h < 5.5 && this.recommendedVehicle === 'wing') {
      const groundRec = biomeInfo.biome.surface === 'dirt' ? 'bike' : 'board';
      return this.swapVehicle(groundRec);
    }

    if (this.recommendedVehicle && this.recommendedVehicle !== this.vehicle) {
      return this.swapVehicle(this.recommendedVehicle);
    }

    // If already on recommended vehicle and airborne high, flare wingsuit for fun!
    if (this.mode === 'air' && this.h > 4.0 && this.vehicle !== 'wing') {
      return this.swapVehicle('wing');
    }

    // Otherwise cycle smoothly to the next vehicle
    const idx = VEHICLE_ORDER.indexOf(this.vehicle);
    return this.swapVehicle(VEHICLE_ORDER[(idx + 1) % VEHICLE_ORDER.length]);
  }

  triggerApexOverdrive() {
    if (this.over || this.mode === 'wipeout') return false;

    // If APEX Overdrive is already active and player is in mid-air -> unleash ÜBER TRICK!
    if (this.apexActiveT > 0 && this.mode === 'air' && !this.uberInAir) {
      this._triggerUberTrick();
      return true;
    }

    // Otherwise ignite APEX OVERDRIVE if meter is full (>= 0.99)!
    if (this.apex >= 0.99 && this.apexActiveT <= 0) {
      this.apex = 1.0;
      this.apexActiveT = PHYSICS.apexDuration;
      this.apexPerkExtT = 0;
      this.uberRepairedThisApex = false;
      this.boost = 1.0;
      this.speed = Math.min(PHYSICS.maxSpeed, this.speed + PHYSICS.apexSpeedBoost);
      this.emit('apexIgnite', { vehicle: this.vehicle });
      if (this.mode === 'air') {
        this._triggerUberTrick();
      }
      return true;
    }
    return false;
  }

  _triggerUberTrick() {
    this.uberInAir = true;
    this.uberT = 0.85;
    this.vy = Math.max(this.vy, 5.5); // dramatic heroic hangtime boost during ÜBER pose!
    const veh = this.getVehicleSpec();
    this.emit('uberTrigger', { name: veh.uberName, vehicle: this.vehicle });
  }

  /** Main 60Hz simulation tick */
  step(dt = TICK, input = {}) {
    if (this.over) return;

    this.time += dt;
    this.tickCount++;
    if (this.invulnT > 0) this.invulnT = Math.max(0, this.invulnT - dt);
    if (this.swapFlashT > 0) this.swapFlashT = Math.max(0, this.swapFlashT - dt);
    if (this.swapWindowT > 0) this.swapWindowT = Math.max(0, this.swapWindowT - dt);
    if (this.popBufferT > 0) this.popBufferT = Math.max(0, this.popBufferT - dt);
    if (this.coyoteT > 0) this.coyoteT = Math.max(0, this.coyoteT - dt);
    if (this.uberT > 0) this.uberT = Math.max(0, this.uberT - dt);
    if (this.wingLaunchAssistT > 0) this.wingLaunchAssistT = Math.max(0, this.wingLaunchAssistT - dt);
    if (this.wingFlareBurstT > 0) this.wingFlareBurstT = Math.max(0, this.wingFlareBurstT - dt);
    if (this.fakieT > 0) {
      this.fakieT = Math.max(0, this.fakieT - dt);
      // Smoothly revert backwards/switch landing back to forward over ~0.55s
      const p = this.fakieT / 0.55;
      this.fakieYaw = Math.sign(this.fakieYaw || 1) * Math.PI * (p * p);
      if (this.fakieT <= 0) this.fakieYaw = 0;
    }
    if (this.smashChainT > 0) {
      this.smashChainT = Math.max(0, this.smashChainT - dt);
      if (this.smashChainT <= 0) this.smashChain = 0;
    }

    // Handle discrete actions from input
    const v2 = this.handling === 2;
    // A screen tap is its own intent. v1: a tap is a jump (legacy behaviour).
    // v2: a tap pops on the ground / wall, is a switch-up on a rail, and does nothing in the air.
    let jumpPressed = !!input.jumpPressed;
    if (input.tapPressed && (!v2 || this.mode === 'ground' || this.mode === 'pipe')) jumpPressed = true;
    if (jumpPressed && !(this.air === 2 && this.mode === 'air')) this.popBufferT = PHYSICS.popBuffer;
    // flight: a dedicated deploy (second-finger tap, screen tap, jump button, Space); never a stick drag
    this._deployTap = !!input.deployPressed; // taps, the jump button, Space: never a drag (controls.js)
    if (v2 && input.downFlick) this._downFlickT = this.time;
    if (this._pumpWindowT > 0) this._pumpWindowT = Math.max(0, this._pumpWindowT - dt);
    if (input.swapVehicle) this.swapVehicle(input.swapVehicle);
    else if (input.smartSwap) this.smartSwap();
    else if (input.cycleVehicle) {
      const next = VEHICLE_ORDER[(VEHICLE_ORDER.indexOf(this.vehicle) + 1) % VEHICLE_ORDER.length];
      this.swapVehicle(next);
    }
    if (input.apexPressed) this.triggerApexOverdrive();

    // Update APEX Overdrive active timer
    if (this.apexActiveT > 0) {
      this.apexActiveT -= dt;
      this.apex = Math.min(1, Math.max(0, this.apexActiveT / PHYSICS.apexDuration));
      if (this.apexActiveT <= 0) {
        this.apexActiveT = 0;
        this.apex = 0;
        this.emit('apexEnd');
      }
    }

    // flight: a wipeout from before the run-in kicker is over by the kicker (no fail state rides
    // into the flight span; you are back up on your own gear for the launch)
    if (this.mode === 'wipeout' && this.flight && this.terrain.inFlightSpan(this.s + this.speed * dt)) {
      this.wipeoutT = 0;
      this.mode = 'ground';
      this.speed = Math.max(this.speed, 32);
      this.heading = 0;
      this.edge = 0;
      this.vuImpulse = 0;
      this.spinDeg = 0;
      this.flipDeg = 0;
      this.invulnT = PHYSICS.invulnAfterWipeout;
      this.pendingSwap = null;
    }
    // Handle Wipeout recovery
    if (this.mode === 'wipeout') {
      this.wipeoutT -= dt;
      this.speed = Math.max(14, this.speed - 28 * dt);
      const prevWipeS = this.s;
      this.s += this.speed * dt;
      this.vu *= Math.exp(-8 * dt);
      this.u = clamp(this.u + this.vu * dt, -TRACK.halfWidth + 2, TRACK.halfWidth - 2);
      this.h = 0;
      if (this.wipeoutT <= 0) {
        this.mode = 'ground';
        this.speed = 32;
        this.heading = 0;
        this.edge = 0;
        this.vuImpulse = 0;
        this.spinDeg = 0;
        this.flipDeg = 0;
        this.invulnT = PHYSICS.invulnAfterWipeout;
        if (this.pendingSwap) {
          const target = this.pendingSwap;
          this.pendingSwap = null;
          this.swapVehicle(target);
        }
      }
      // Bots v2 keep racing while you are down (v1 froze the pack)
      if (this.bots === 2) {
        this._stepRivals(dt, prevWipeS);
        this._stepRace(dt);
      }
      this.course.update(this.s);
      this._updateRecommendation();
      return;
    }

    const steer = clamp(input.steer || 0, -1, 1);
    const pitch = clamp(input.pitch || 0, -1, 1); // +1 = Backflip / Flare Up, -1 = Frontflip / Stomp / Dive
    // v2: no Nitro in the air except on the wingsuit (2nd finger held in the air = grab only)
    const boostAllowedHere = !v2 || this.mode !== 'air' || this.vehicle === 'wing';
    // flight: the boost button is ignored (and not drained) from the lip to the end of the pull-out
    const flightNoBoost = this.fl && this.s < this.fl.slipS;
    const wantBoost = !flightNoBoost && !!(input.boost && boostAllowedHere && (this.boost > 0.03 || this.apexActiveT > 0));
    const holdingGrab = !!(input.grab || (this.mode === 'air' && input.jumpHeld && this.airT > 0.14));

    this.steerSmooth += (steer - this.steerSmooth) * Math.min(1, dt * 14);
    this.boosting = wantBoost;

    // Boost fuel update
    if (this.apexActiveT > 0) {
      this.boost = 1.0;
    } else if (this.boosting) {
      this.boost = Math.max(0, this.boost - PHYSICS.boostDrain * dt);
    } else if (!this.fl) {
      // (flight: no passive refill; the flight's pickups and touchdown pay instead, PLAN 5)
      this.boost = Math.min(1, this.boost + PHYSICS.boostPassiveRegen * dt);
    }

    // Biome & Sport Zone transition tracking
    const biomeInfo = this.terrain.getBiomeInfo(this.s);
    const biome = biomeInfo.biome;
    if (biome.id !== this.prevBiomeId) {
      this.prevBiomeId = biome.id;
      this.emit('biomeChange', {
        biomeId: biome.id,
        name: biome.name,
        subtitle: biome.subtitle,
        optimal: biome.primaryOptimal,
        tier: biomeInfo.tier,
      });
    }
    const zoneInfo = this.terrain.getZoneInfo(this.s);
    const zone = zoneInfo.zone;
    if (zone.id !== this.prevZoneId) {
      this.prevZoneId = zone.id;
      this.currentZoneScore = 0;
      this.emit('zoneChange', {
        zoneId: zone.id,
        name: zone.name,
        subtitle: zone.subtitle,
        exclusive: zone.exclusive,
        color: zone.color,
      });
    }

    const veh = this.getVehicleSpec();
    this.inLull = (this.mode === 'ground' || this.vehicle === 'wing') && !!this.course.isInLull?.(this.s);
    // v2: slope nudges cruise & accel (±10%); ski TUCK raises cruise & accel
    let v2CruiseMul = 1.0;
    let v2AccelMul = 1.0;
    if (v2) {
      const grade = this.terrain.grade ? this.terrain.grade(this.s) : this.terrain.baseYSlope(this.s);
      const gradeMean = this.terrain.grade && Number.isFinite(this.terrain.gradeMean) ? this.terrain.gradeMean : TUNING_V2.gradeMean;
      const gradeMul = 1 + clamp(-(grade - gradeMean) * TUNING_V2.gradeK, -TUNING_V2.gradeMax, TUNING_V2.gradeMax);
      v2CruiseMul *= gradeMul;
      v2AccelMul *= gradeMul;
      if (this.tucking && this.mode === 'ground') {
        v2CruiseMul *= TUNING_V2.tuckCruiseMul;
        v2AccelMul *= TUNING_V2.tuckAccelMul;
      }
    }
    // One speed formula for the player and the bots (src/sim/pace.js)
    const pace = paceTarget({
      vehicle: this.vehicle,
      surface: biome.surface,
      biomeId: biome.id,
      balance: this.balance,
      tier: biomeInfo.tier,
      lull: this.inLull,
      boosting: this.boosting,
      apex: this.apexActiveT > 0,
      flareAdd: this.vehicle === 'wing' && this.wingFlareBurstT > 0 ? 16 : 0,
      cruiseMul: v2CruiseMul,
      accelMul: v2AccelMul,
    });
    this.paceTop = pace.top;
    const targetTop = pace.top;
    this._updateBossGauge(biome.surface, biomeInfo.tier);
    let top = pace.top;
    if (this.bossBoostT > 0) {
      // LEGEND bonus: the top speed sits above cruise and fades back to it (PLAN 10.1)
      this.bossBoostT = Math.max(0, this.bossBoostT - dt);
      const k = BOSS_REWARDS.LEGEND.boost * (this.bossBoostT / BOSS_BOOST_T);
      top = Math.max(top, this.bossBoostCruise * (1 + k));
    }

    // Update forward speed (with gentle drag risk/reward when holding a Manual/Butter/Wheelie!)
    // v2 wingsuit flight manages its own speed (energy trade) inside _stepAir.
    this.wingTargetTop = targetTop;
    if (this.fl) {
      this._flightSpeed(dt); // flight: the authored pace, the same for everyone
    } else if (v2 && this.vehicle === 'wing' && this.mode === 'air' && !(this.riftLineFlight && this.terrain.riftLine(this.s))) {
      // handled in _stepWingV2
    } else if (this.manualing && this.mode === 'ground' && !this.boosting && this.apexActiveT <= 0) {
      const manualDrag = this.vehicle === 'bike' && biome.surface === 'dirt' ? 1.8 : PHYSICS.manualDrag;
      this.speed = Math.max(PHYSICS.minSpeed, this.speed - manualDrag * dt);
      this.speed = clamp(this.speed, PHYSICS.minSpeed, PHYSICS.maxSpeed);
    } else if (this.vehicle === 'wing' && this.mode === 'air' && this.terrain.riftLine(this.s)) {
      // Rift flight runs its own energy model (_stepAir): dive to gain speed, climb to spend it,
      // drag settling toward this pace
      this.riftCruise = pace.top;
    } else if (this.bossAir && this.mode === 'air') {
      // Boss float: forward speed is held through the flight, so the solved arc lands on its zone
    } else {
      this.speed = stepSpeed(this.speed, pace, dt, this.mode === 'air', top);
    }

    // Advance forward along mountain (v2 ground: turning across the slope costs forward pace)
    const prevS = this.s;
    const ds = v2 && this.mode === 'ground' ? this.speed * Math.cos(this.heading) * dt : this.speed * dt;
    this.s += ds;

    // flight: crossing the lip on anything, in any state, starts the flight
    if (this.flight && !this.fl) this._flightCheckStart();
    // Dispatch by movement state
    if (this.fl) {
      this._stepFlight(dt, ds, steer, pitch, holdingGrab, input, veh);
    } else if (this.mode === 'rail') {
      this._stepRail(dt, ds, steer, input);
    } else if (this.mode === 'pipe') {
      this._stepPipe(dt, ds, steer, input);
    } else if (this.mode === 'ground') {
      this._stepGround(dt, ds, steer, pitch, input, veh, biome);
    } else if (this.mode === 'air') {
      this._stepAir(dt, ds, steer, pitch, holdingGrab, input, veh);
    }

    // Check pickups, rings, smash crates, slalom gates, obstacles & near-misses
    this._checkWorldInteractions(prevS, dt);

    // Simulate Rival Pack & Live Calls
    this._stepRivals(dt, prevS);
    this._stepLiveCalls(dt, biome);
    this._stepRace(dt);

    // Update combo clock (FROZEN while manualing, airborne, grinding, or pipe wallriding!)
    if (this.comboPts > 0) {
      if (this.mode === 'ground' && !this.manualing) {
        // Holding Boost slows combo decay to reward aggressive flow!
        const decayRate = this.boosting ? 0.45 : 1.0;
        this.comboClock -= dt * decayRate;
        if (this.comboClock <= 0) {
          this._bankCombo();
        }
      } else if (this.manualing) {
        if (this.comboClock <= 0) this.comboClock = PHYSICS.comboWindow;
      } else {
        this.comboClock = Math.max(this.comboClock, 1.4);
      }
    }

    // Stream upcoming mountain features and update optimal vehicle hint
    this.course.update(this.s);
    this._updateRecommendation();
  }

  _clearManual() {
    this.manualing = false;
    this.manualT = 0;
    this.manualLabel = '';
    this._manualPtAccum = 0;
    // v2 board butter pivot: settle to the nearest 180 (backwards = smooth switch revert)
    if (this.butterYaw !== 0) {
      const halves = Math.round(this.butterYaw / 180);
      if (Math.abs(halves) % 2 === 1) {
        this.fakieT = 0.55;
        this.fakieYaw = (halves > 0 ? 1 : -1) * Math.PI;
      }
      this.butterYaw = 0;
    }
    this._butterHalves = 0;
  }

  /** v2 edge -> heading carve model (pure, deterministic). steerIn in [-1, 1]. */
  _stepCarveV2(dt, steerIn, biome) {
    const vehKey = HANDLING_V2[this.vehicle] ? this.vehicle : 'board';
    const H = HANDLING_V2[vehKey];
    const surf = (HANDLING_SURFACE[biome?.surface] || HANDLING_SURFACE.snow)[vehKey] || { kMul: 1, engageMul: 1, gripMul: 1 };

    let psiMax = H.psiMax;
    if (H.psiMaxSlow) {
      const t = clamp((H.fastSpeed - this.speed) / (H.fastSpeed - H.slowSpeed), 0, 1);
      psiMax = H.psiMax + (H.psiMaxSlow - H.psiMax) * t; // MTB bars: tighter turns when slow
    }
    let k = H.k * surf.kMul;
    let grip = H.grip * surf.gripMul;
    const engage = H.engage * surf.engageMul;
    if (this.tucking) {
      psiMax *= TUNING_V2.tuckPsiMul;
      k *= TUNING_V2.tuckKMul;
      grip *= TUNING_V2.tuckGripMul;
    }

    const x = clamp(steerIn, -1, 1);
    const releasing = Math.abs(x) < Math.abs(this.edge) && Math.sign(x) !== -Math.sign(this.edge);
    const rate = releasing ? H.release : engage;
    this.edge += clamp(x - this.edge, -rate * dt, rate * dt);

    const target = this.edge * psiMax;
    const yawMax = grip / Math.max(this.speed, 20);
    const want = (target - this.heading) * (1 - Math.exp(-k * dt));
    this.heading += clamp(want, -yawMax * dt, yawMax * dt);

    this.vuImpulse *= Math.exp(-TUNING_V2.impulseDecay * dt);
    this.vu = this.speed * Math.sin(this.heading) + this.vuImpulse;
    this.u += this.vu * dt;

    // Natural alpine bowl wall: berm redirects the heading back toward the fall line
    const lim = TRACK.halfWidth - 1.2;
    if (Math.abs(this.u) > lim) {
      this.u = Math.sign(this.u) * lim;
      if (Math.sign(this.heading) === Math.sign(this.u)) this.heading *= 0.5;
      this.vuImpulse = 0;
      this.vu = this.speed * Math.sin(this.heading);
    }
    this.carveIntensity = Math.min(1, Math.abs(this.edge));
  }

  /** v2: start ground riding from the current lateral velocity (after landing, rails, wipeouts). */
  _syncHeadingFromVu() {
    const sp = Math.max(1, this.speed);
    this.heading = clamp(Math.atan2(this.vu, sp), -0.8, 0.8);
    this.edge = 0;
    this.vuImpulse = 0;
  }

  /** Apply a sideways push (bumps, shoves). v2 ground riding stores it as a decaying impulse. */
  _pushLateral(dv) {
    if (this.handling === 2 && this.mode === 'ground') this.vuImpulse += dv;
    else this.vu += dv;
  }

  _stepGround(dt, ds, steer, pitch, input, veh, biome) {
    this.coyoteT = PHYSICS.coyoteTime;
    this.proximityActive = false;

    const v2 = this.handling === 2;

    // v2 Skis: thumb DOWN = TUCK (speed up, wider turns) instead of a tail-press manual
    const wantTuck = v2 && this.vehicle === 'ski' && pitch < PHYSICS.manualPitchThreshold;
    if (wantTuck) {
      this.tuckT += dt;
      if (!this.tucking && this.tuckT >= TUNING_V2.tuckHold) {
        this.tucking = true;
        this.emit('tuckStart', { speed: this.speed });
      }
      if (this.tucking) this._progressLiveCall('MANUAL_2S', dt);
    } else {
      this.tuckT = 0;
      if (this.tucking) {
        this.tucking = false;
        this.emit('tuckEnd', { speed: this.speed });
      }
    }

    // v2 MTB: a down-flick right after touchdown still upgrades the landing to a PERFECT PUMP
    if (v2 && this.vehicle === 'bike' && this._pumpWindowT > 0 && this._downFlickT === this.time) {
      this._pumpWindowT = 0;
      const extra = TUNING_V2.pumpPerfectSpeed - TUNING_V2.pumpPlainSpeed;
      this.speed = Math.min(PHYSICS.maxSpeed, this.speed + extra);
      const pts = Math.round(SCORING.bikePump * 0.5);
      this._addComboPoints(pts, 'PERFECT PUMP!', 1, 'pump');
      this._addBoost(0.04);
      this.emit('perfectPump', { speed: this.speed, bonus: pts, late: true });
    }

    // Combo-bridging Manual / Butter / Wheelie when holding Down/S on ground!
    const wantManual =
      pitch < PHYSICS.manualPitchThreshold && this.vehicle !== 'wing' && !(v2 && this.vehicle === 'ski');
    if (wantManual) {
      const label = getManualLabel(this.vehicle);
      if (!this.manualing) {
        this.manualing = true;
        this.manualT = 0;
        this.manualLabel = label;
        this._manualPtAccum = 0;
        const hadCombo = this.comboPts > 0;
        if (hadCombo) {
          this._addComboPoints(SCORING.manualStart, label, 0, this.vehicle === 'bike' ? 'wheelie' : 'butter');
        }
        this.emit('manualStart', { label, vehicle: this.vehicle, linked: hadCombo });
      }
      this.manualT += dt;
      this.manualLabel = label;
      let apexMul = this.apexActiveT > 0 ? PHYSICS.apexScoreMul : 1.0;
      if (this.balance === 2) apexMul *= apexPerkMul(this, this.vehicle === 'bike' ? 'wheelie' : 'butter');
      this._manualPtAccum += SCORING.manualPerSec * apexMul * dt;
      const wholePts = Math.floor(this._manualPtAccum);
      if (wholePts > 0) {
        this._manualPtAccum -= wholePts;
        this.comboPts += wholePts;
        if (this.comboClock <= 0) this.comboClock = PHYSICS.comboWindow;
      }
      this._progressLiveCall('MANUAL_2S', dt);
    } else if (this.manualing) {
      this._clearManual();
    }

    // Responsive arcade carving (slightly wider radius while manualing; Snowboard has best butter stability!)
    let manualCarveMul = 1.0;
    if (this.manualing) {
      if (this.vehicle === 'board') manualCarveMul = PHYSICS.boardManualCarveMul;
      else if (this.vehicle === 'bike' && biome?.surface === 'dirt') manualCarveMul = PHYSICS.bikeDirtManualCarveMul;
      else manualCarveMul = PHYSICS.manualCarveMul;
    }
    if (v2) {
      // Board butter pivot: while buttering, sideways stick spins the board on the snow
      let carveInput = steer * manualCarveMul;
      if (this.manualing && this.vehicle === 'board') {
        carveInput = steer * TUNING_V2.butterPivotCarveMul;
        if (Math.abs(steer) > 0.2) {
          this.butterYaw += steer * TUNING_V2.butterPivotRate * dt;
          const halves = Math.floor(Math.abs(this.butterYaw) / 180 + 1e-6);
          if (halves > this._butterHalves) {
            this._butterHalves = halves;
            const deg = halves * 180;
            this._addComboPoints(TUNING_V2.butterHalfPts, `BUTTER ${deg}`, 0, 'butter');
            this.emit('butterSpin', { deg });
          }
        }
      }
      this._stepCarveV2(dt, carveInput, biome);
    } else {
      const targetVu = steer * veh.carveSpeed * manualCarveMul;
      this.vu += (targetVu - this.vu) * Math.min(1, dt * veh.carveResponse * manualCarveMul);
      this.u += this.vu * dt;

      // Natural alpine bowl wall push-back
      if (Math.abs(this.u) > TRACK.halfWidth - 1.2) {
        this.u = Math.sign(this.u) * (TRACK.halfWidth - 1.2);
        this.vu *= -0.2;
      }
      this.carveIntensity = Math.min(1, Math.abs(this.vu) / veh.carveSpeed);
    }

    // Hard carving gently charges Boost & APEX!
    if (this.carveIntensity > 0.65) {
      this._addBoost(0.03 * dt);
      this._addApex(0.015 * dt);
    }

    // Twin-Tip Skis signature: Slalom Carve Slingshot!
    if (this.vehicle === 'ski' && !this.tucking) {
      if (Math.abs(steer) > PHYSICS.carveFlowSteerThreshold) {
        const dir = Math.sign(steer);
        if (this._lastCarveDir === 0) {
          this._lastCarveDir = dir;
          this._lastCarveT = this.time;
        } else if (dir !== this._lastCarveDir) {
          if (this.time - this._lastCarveT <= PHYSICS.carveFlowWindow) {
            this.carveFlow++;
            this._lastCarveDir = dir;
            this._lastCarveT = this.time;
            // v2: carve rhythm keeps the ski combo alive (skis have no manual in v2)
            if (v2) {
              if (this.comboPts > 0) {
                this.comboClock = Math.min(PHYSICS.comboWindow, this.comboClock + TUNING_V2.carveFlowComboAdd);
              }
              this.emit('carveFlowTick', { flow: this.carveFlow });
            }
            if (this.carveFlow >= 3) {
              this.carveFlow = 0;
              this._addComboPoints(SCORING.carveSlingshot, 'CARVE SLINGSHOT!', 1, 'carve');
              this.speed = Math.min(PHYSICS.maxSpeed, this.speed + 6);
              this._addBoost(0.15);
              this._addApex(0.08);
              this.emit('carveSlingshot', { speed: this.speed });
            }
          } else {
            this.carveFlow = 0;
            this._lastCarveDir = dir;
            this._lastCarveT = this.time;
          }
        } else {
          this._lastCarveT = this.time;
        }
      } else if (this.time - this._lastCarveT > PHYSICS.carveFlowWindow) {
        this.carveFlow = 0;
        this._lastCarveDir = 0;
      }
    }

    // Crouch / charge jump while holding Space/Jump on ground
    if (input.jumpHeld) {
      this.crouchCharge = Math.min(1, this.crouchCharge + dt * 2.4);
    } else {
      this.crouchCharge = Math.max(0, this.crouchCharge - dt * 5);
    }

    // Check if riding up a Kicker, Thermal Ramp, Rail, Pipe, or Chasm Launcher!
    this.onKicker = null;
    this.h = 0;

    // 1. Check Chasm Launchers first
    let onChasmRamp = false;
    for (const cl of this.course.chasmLaunchers) {
      const onLine = cl.halfWidth === undefined || Math.abs(this.u - cl.u) <= cl.halfWidth;
      if (onLine && this.s >= cl.s && this.s <= cl.sLip + 3) {
        onChasmRamp = !cl.launched;
        const t = clamp((this.s - cl.s) / (cl.sLip - cl.s), 0, 1);
        this.h = t * t * (cl.lipH || 3.4);
        if (cl.flight && this.s >= cl.sLip - 1.5 && !this.fl) {
          // flight: the full-width kicker; everyone leaves on one arc (no speed check)
          const isPerfect = this.popBufferT > 0;
          if (isPerfect && this.vehicle !== 'wing') {
            this._addComboPoints(SCORING.perfectPop, 'PERFECT POP!', 1, 'pop');
            this.emit('perfectPop', { feature: 'flight' });
          }
          this._startFlight(this.terrain.flightAt(this.s), isPerfect);
          return;
        }
        if (this.s >= cl.sLip - 1.5 && !cl.launched) {
          cl.launched = true;
          const isPerfect = this.popBufferT > 0;
          const vy = 19.5 + (isPerfect ? 4.5 : 0);
          // The Exit: riders leave the cliff on their own gear and deploy the wingsuit when they
          // choose (tap jump or swap): at the apex, after a flip, or late to drop straight onto
          // a low ring. If they never do, it opens itself as they fall through the flight line.
          // A jump at the lip is a perfect pop for a bigger trick before the deploy.
          if (isPerfect && this.vehicle !== 'wing') {
            this._addComboPoints(SCORING.perfectPop, 'PERFECT POP!', 1, 'pop');
            this.emit('perfectPop', { feature: 'chasm' });
          }
          this._launchAir(vy, isPerfect, 'CHASM LAUNCH');
          if (this.vehicle === 'wing') {
            this.wingPitch = 0.25;
            this.wingLaunchAssistT = 0.75;
          } else {
            this.riftFreefall = true;
            this.riftFreefallT = 0;
            this.emit('riftFreefall', {});
          }
          return;
        }
      }
    }

    // 2. Check entering any 3-Feature Fork lane!
    for (const feat of this.course.features) {
      if (this.s < feat.s - 2 || this.s > feat.sEnd + 2) continue;

      if (feat.type === 'kicker' || feat.type === 'rings') {
        if (Math.abs(this.u - feat.u) <= feat.width * 0.72 && this.s <= feat.s + feat.length + 2.5) {
          const t = clamp((this.s - feat.s) / feat.length, 0, 1);
          this.h = t * t * feat.lipHeight;
          this.onKicker = feat;
          // Gentle centering pull so grazing the edge of a ramp still rides cleanly up the deck
          this.u += (feat.u - this.u) * Math.min(1, dt * 4.5);

          // Launch AT the lip (the rider rides the whole ramp face and leaves from its edge) — OR earlier with a
          // PERFECT POP if the player taps Jump on the upper half of the ramp. The check window runs 2.5 m past the
          // lip, so even at top speed (under 1.2 m a tick) the launch is never skipped.
          // A boss tower kicker always launches from its lip (an early pop would fly you out
          // through the rest of the ramp): a pop on its upper half is held for the lip instead
          if (feat.boss && t >= 0.45 && this.popBufferT > 0) this.bossPopHeld = true;
          const earlyPerfectPop = !feat.boss && t >= 0.45 && this.popBufferT > 0;
          if ((t >= 1 || earlyPerfectPop) && !feat.triggered) {
            feat.triggered = true;
            const isPerfect = this.popBufferT > 0 || this.crouchCharge > 0.35 || (feat.boss && this.bossPopHeld);
            this.bossPopHeld = false;
            // leave from where the rider is on the ramp (the lip, or the ramp face for an early pop): no jump up
            this.h = t * t * feat.lipHeight;
            if (feat.boss && this.vehicle !== 'wing') {
              this._launchBoss(feat.boss, isPerfect);
              return;
            }
            const vy = feat.jump
              ? this._solveKickerVy(feat.jump, veh, isPerfect)
              : feat.launchVy * veh.kickerMul * (isPerfect ? 1.2 : 1.0);
            this._launchAir(vy, isPerfect, feat.type === 'rings' ? 'THERMAL LAUNCH' : 'MEGA KICKER', false, feat.jump || null);
            this.launchRampSlope = (2 * t * feat.lipHeight) / feat.length;
            if (isPerfect) {
              this._addComboPoints(SCORING.perfectPop, 'PERFECT POP!', 1, 'pop');
              this._addBoost(0.14);
              this.emit('perfectPop', { feature: feat.type });
            } else {
              this.emit('kickerLaunch', { feature: feat.type });
            }
            return;
          }
        }
      } else if (feat.type === 'rail') {
        const railU = this._railUAt(feat, this.s);
        if (this.s >= feat.s - 1.5 && this.s <= feat.sEnd - 3 && Math.abs(this.u - railU) <= feat.width * 0.65) {
          this._enterRail(feat);
          return;
        }
      } else if (feat.type === 'pipe') {
        if (this.s >= feat.s && this.s <= feat.sEnd - 3 && Math.abs(this.u - feat.u) <= feat.width * 0.6) {
          this._enterPipe(feat);
          return;
        }
      }
    }

    // 2b. Check Bonus Rollers / Mini-Kickers between forks!
    for (const mk of this.course.miniKickers || []) {
      const len = mk.length || 9;
      const width = mk.width || 5.0;
      const lipH = mk.lipHeight || 1.9;
      const launchVy = mk.launchVy || 13.8;
      if (this.s >= mk.s - 1.5 && this.s <= mk.s + len + 2 && Math.abs(this.u - mk.u) <= width * 0.7) {
        const t = clamp((this.s - mk.s) / len, 0, 1);
        this.h = Math.max(this.h, t * t * lipH);
        this.onKicker = mk;
        const earlyPop = t >= 0.45 && this.popBufferT > 0;
        // launch at the lip (or earlier with a pop), from the ramp height the rider is at
        if ((t >= 1 || earlyPop) && !mk.triggered) {
          mk.triggered = true;
          const isPerfect = this.popBufferT > 0 || this.crouchCharge > 0.35;
          const vy = launchVy * veh.kickerMul * (isPerfect ? 1.18 : 1.0);
          this.h = Math.max(this.h, t * t * lipH);
          this._launchAir(vy, isPerfect, 'BONUS ROLLER');
          this.launchRampSlope = (2 * t * lipH) / len;
          if (isPerfect) {
            this._addComboPoints(Math.round(SCORING.perfectPop * 0.6), 'BONUS POP!', 1, 'pop');
            this._addBoost(0.1);
          }
          this.emit('miniKickerLaunch', { kicker: mk, perfect: isPerfect });
          return;
        }
      }
    }

    // 3. Riding off the Rift rim into the corridor without the launcher
    if (this.terrain.isVoid(this.s, this.u)) {
      this._launchAir(this.vehicle === 'wing' ? 12 : 4, false, 'CLIFF DROP');
      return;
    }

    // 3b. Terrain launch: over a knuckle or crest the ground falls away faster than gravity can
    // hold the rider down (v² · curvature < -g), so they leave the ground with no pop at all
    if (!this.onKicker && this.speed * this.speed * this.terrain.curvature(this.s) < -GRAVITY * 1.3) {
      // Only riders on a table's own line get its landing graded; the line beside it rolls over
      // the same knuckle as a plain step-down drop, and a bowl lip is a free launch
      const jAt = this.course.jumpAt?.(this.s) || null;
      const onTable = jAt && Math.abs(this.u - jAt.u) < 5.5 ? jAt : null;
      const bowl = (this.course.bowls || []).some((b) => this.s >= b.lipS - 2 && this.s <= b.landS + 2);
      this._launchAir(0, false, bowl ? 'BOWL' : 'KNUCKLE', false, onTable);
      if (bowl) {
        this._addComboPoints(300, 'BOWL LAUNCH!', 1, 'pop');
        this.emit('bowlLaunch', { s: this.s });
      }
      this.emit('terrainLaunch', { s: this.s });
      return;
    }

    // 4. Standard Ollie / Jump — or Wingsuit Rocket-Flare (W or Jump), or BUTTER POP out of a Manual!
    if (this.vehicle === 'wing' && (pitch > 0.35 || this.popBufferT > 0) && !this.onKicker) {
      this.crouchCharge = 0;
      this.wingPitch = Math.max(0.35, pitch);
      this._launchAir(veh.ollieVy, false, 'ROCKET FLARE');
      this.emit('pop', { vy: veh.ollieVy, wingFlareLaunch: true });
      return;
    }

    // v2: no ollie on a chasm launcher's ramp, or it hops you over the launcher into the chasm with a tiny air
    // (a jump right at its lip is a perfect pop: a bigger launch)
    if (this.popBufferT > 0 && !this.onKicker && !(this.air === 2 && onChasmRamp)) {
      const wasManualing = this.manualing;
      const chargeBonus = this.crouchCharge * 3.4;
      const vy = veh.ollieVy + chargeBonus + (wasManualing ? 1.2 : 0);
      this.crouchCharge = 0;
      this._launchAir(vy, false, wasManualing ? 'BUTTER POP' : 'OLLIE');
      if (wasManualing) {
        this._addComboPoints(SCORING.butterPop, 'BUTTER POP!', 1, 'butter');
        this.emit('butterPop', { vy, vehicle: this.vehicle });
      }
      this.emit('pop', { vy });
    }
  }

  _railUAt(feat, s) {
    return railU(feat, railT(feat, s));
  }

  _railHAt(feat, s) {
    return railH(feat, railT(feat, s));
  }

  _enterRail(feat) {
    this._clearManual();
    this.mode = 'rail';
    this.activeRail = feat;
    this.heading = 0;
    this.edge = 0;
    this.vuImpulse = 0;
    this.railGrindDist = 0;
    this.railSwitchCount = 0;
    const names = GRIND_NAMES[this.vehicle] || GRIND_NAMES.board;
    this.railGrindName = names[Math.floor(this.s) % names.length];
    this.h = this._railHAt(feat, this.s);
    this.vy = 0;
    this.spinDeg = 0;
    this.flipDeg = 0;
    this.grabbing = false;
    this.comboClock = PHYSICS.comboWindow;
    this.speed = Math.max(this.speed, 38);
    this._addComboPoints(250, this.railGrindName, 1, 'rail');
    this.emit('railStart', { name: this.railGrindName, feature: feat });
  }

  _stepRail(dt, ds, steer, input) {
    const feat = this.activeRail;
    if (!feat) {
      this.mode = 'ground';
      return;
    }

    const veh = this.getVehicleSpec();
    const railU = this._railUAt(feat, this.s);
    this.u += (railU - this.u) * Math.min(1, dt * 20);
    this.vu = 0;
    this.h = this._railHAt(feat, this.s);
    this.railGrindDist += ds;

    // Grinding feeds Boost, APEX & continuous style points!
    this._addBoost(0.24 * dt);
    this._addApex(0.085 * dt);
    this.comboPts += Math.round(ds * SCORING.railPerMeter * veh.railBonus * (this.balance === 2 ? apexPerkMul(this, 'rail') : 1));
    this.comboClock = PHYSICS.comboWindow;
    this.speed = Math.min(PHYSICS.maxSpeed, this.speed + 8 * dt);

    // Tap Grab/Trick while grinding -> GRIND SWITCH-UP! (v2: a pop this tick takes priority)
    if (input.grabPressed && !(this.handling === 2 && this.popBufferT > 0)) {
      this.railSwitchCount++;
      const names = GRIND_NAMES[this.vehicle] || GRIND_NAMES.board;
      this.railGrindName = names[this.railSwitchCount % names.length];
      this._addComboPoints(SCORING.switchUp * veh.railBonus, `SWITCH ${this.railGrindName}`, 1, 'rail');
      this._addBoost(0.08);
      this.emit('railSwitch', { name: this.railGrindName, count: this.railSwitchCount });
    }

    // Pop off rail early with Jump -> crisp bonus air!
    if (this.popBufferT > 0) {
      const nearEnd = this.s > feat.sEnd - 5;
      this.activeRail = null;
      this._launchAir(veh.ollieVy * (nearEnd ? 1.35 : 1.15), nearEnd, 'RAIL POP', true);
      this.emit('railEnd', { popped: true });
      return;
    }

    // Exit smoothly at end of rail with a stylish little lift
    if (this.s >= feat.sEnd) {
      this.activeRail = null;
      this._launchAir(7.8, false, 'RAIL EXIT', true);
      this.emit('railEnd', { popped: false });
    }
  }

  _enterPipe(feat) {
    this._clearManual();
    this.mode = 'pipe';
    this.activePipe = feat;
    this.heading = 0;
    this.edge = 0;
    this.vuImpulse = 0;
    this.vy = 0;
    this.spinDeg = 0;
    this.flipDeg = 0;
    this.comboClock = PHYSICS.comboWindow;
    this._addComboPoints(350, 'STAR WALLRIDE', 1, 'star');
    this.emit('pipeStart', { feature: feat });
  }

  _stepPipe(dt, ds, steer, input) {
    const feat = this.activePipe;
    if (!feat) {
      this.mode = 'ground';
      return;
    }
    const t = clamp((this.s - feat.s) / feat.length, 0, 1);
    const arc = Math.sin(t * Math.PI);
    const targetU = feat.u + feat.wallSide * arc * 1.4;
    this.u += (targetU - this.u) * Math.min(1, dt * 12);
    this.h = 0.6 + arc * 3.1;
    this.comboPts += Math.round(ds * 42);
    this.comboClock = PHYSICS.comboWindow;
    this._addApex(0.08 * dt);
    this._addBoost(0.12 * dt);

    if (this.popBufferT > 0) {
      this.activePipe = null;
      this._launchAir(15.5, true, 'WALL BOOST');
      return;
    }

    if (this.s >= feat.sEnd) {
      this.activePipe = null;
      this._launchAir(8.5, false, 'WALL EXIT');
    }
  }

  /**
   * Touchdown time over the real deck: the same world-space step as _stepAir (gravity, the take-off grade line,
   * the planned profile falling away or rising under the rider), so v2 tricks are sized to the air the jump gives.
   */
  // =====================================================================================
  // The flight biome (plans/flight-paths/PLAN.md sections 3 to 5). One authored line from the
  // lip to touchdown, the same for every rider and vehicle: the player owns sideways position
  // in the 60 m lane and height in a band around the line (stick position is height).
  // =====================================================================================

  _flightCheckStart() {
    const r = this.terrain.flightAt(this.s);
    if (r && this.s >= r.s0 && this.s < r.s1 - 5) this._startFlight(r, false);
  }

  _startFlight(r, perfectPop) {
    if (!r) return;
    const F = flightFor(r.flight.lap);
    const b0 = r.biomeS0;
    const local = this.s - b0;
    const line = flightLine(local, r.flight.lap, this._flLine || (this._flLine = { h: 0, slope: 0 }));
    const sec = flightSec(local, r.flight.lap);
    const wasAir = this.mode === 'air';
    const from = this.vehicle === 'wing' ? (this.chuteFrom || 'board') : this.vehicle;
    if (this.mode === 'rail' || this.mode === 'pipe') this.activeRail = null;
    this.fl = {
      r, F, b0, lap: r.flight.lap, lipS: r.s0, touchS: r.s1, from,
      nextHome: BIOME_DESIGN[this.terrain.getBiomeInfo(b0 + F.biomeLen + 20).biome.id]?.home || null, // the BEST LINE landing lane
      apexS: r.s0 + FLIGHT_DESIGN.floatPace * FLIGHT_DESIGN.floatRise,
      winA: r.s0 + FLIGHT_DESIGN.floatPace * (FLIGHT_DESIGN.floatRise + FLIGHT_DESIGN.deployWindow[0]),
      winB: r.s0 + FLIGHT_DESIGN.floatPace * (FLIGHT_DESIGN.floatRise + FLIGHT_DESIGN.deployWindow[1]),
      autoS: r.s0 + F.autoD,
      slipS: b0 + F.sSlip, pullS: b0 + F.sPull, joinS: b0 + F.sJoin, outS: b0 + F.sOut,
      // the landing (FEEL 6.2): the meter, the zone latched at the bullseye's plane, its touchdown
      landM: 0, tier: null, bullS: b0 + (flightSchedule(r.flight.lap).find((p) => p.kind === 'bull')?.x ?? F.sOut), landS: r.s1,
      phase: this.vehicle === 'wing' ? 'wing' : 'float',
      off: (this.h - line.h) / sec,
      lo: (this.h - line.h) / sec,
      offV: 0,
      prompt: false,
      t: 0,
      skimT: 0,
      // pickups (PLAN 8.4) and flow (PLAN 5)
      pk: flightSchedule(r.flight.lap),
      pkNext: 0,
      got: new Uint8Array(flightSchedule(r.flight.lap).length), // 1 collected, 2 missed / passed
      flow: { flow: 0, chain: 0, idle: 0, level: 0 },
      rings: 0, ringsGot: 0, shards: 0, prevOff: 0,
    };
    if (!wasAir) {
      this._launchAir(line.slope * this.speed, perfectPop, 'CHASM LAUNCH');
    } else {
      // already airborne: carry the vertical speed into the spring so nothing steps
      this.fl.offV = clamp((this.vy - line.slope * this.speed) / sec, -80, 80);
    }
    this.mode = 'air';
    this.riftFreefall = false;
    this.bossAir = null;
    this.stomping = false;
    if (this.vehicle === 'wing') this.chuteFrom = from;
    this.emit('flightStart', { vehicle: this.vehicle, perfect: !!perfectPop });
  }

  /** A scrape (wall or ground): momentum down, can go under the pace; boost and flow lost. */
  /** A speed kick through the surge (FLIGHT_STREAM): `k` on top, in over a beat, fading out. */
  _flKick(fl, k) {
    if (!(k > 0)) return;
    if (fl.kickT > 0 && (fl.kickK || 0) >= k) return;
    fl.kickT = 0.4;
    fl.kickK = k;
  }

  _flightScrape(fl) {
    fl.scrapes = (fl.scrapes || 0) + 1;
    fl.lineRun = 0; // (knocked off the line: its stack is gone)
    if (fl.cc && fl.cc.n > 0) {
      this.emit('closeCallLost', { n: fl.cc.n });
      fl.cc.n = 0;
    }
    this.boost = Math.max(0, this.boost - FLIGHT_PAY.scrapeBoost);
    stepFlow(fl.flow, 'scrape');
    fl.mom = Math.max(FLIGHT_MOM.min, (fl.mom || 0) - FLIGHT_MOM.scrape);
    fl.landM = (fl.landM || 0) - FLIGHT_LANDING.scrape;
  }

  /** A momentum pay: speed over the pace (capped) and the landing meter (FEEL 6.2: uncapped, no decay). */
  _flMomPay(fl, x) {
    fl.mom = Math.min(FLIGHT_MOM.max, (fl.mom || 0) + x);
    fl.landM = (fl.landM || 0) + x;
  }

  /** A hit (into an obstacle): momentum gone, the suit stalls and tumbles; carried through. */
  _flightHit(fl, kind) {
    fl.lineRun = 0;
    if (fl.hitT != null && fl.hitT < FLIGHT_HIT.grace) {
      this._flightScrape(fl); // (one mistake must not snowball)
      this.emit('flightScrape', { side: 0, kind });
      return;
    }
    fl.hits = (fl.hits || 0) + 1;
    if (fl.cc && fl.cc.n > 0) {
      this.emit('closeCallLost', { n: fl.cc.n });
      fl.cc.n = 0;
    }
    fl.hitT = 0;
    fl.mom = Math.min(0, fl.mom || 0);
    fl.landM = (fl.landM || 0) - FLIGHT_LANDING.hit;
    this.boost = Math.max(0, this.boost - FLIGHT_HIT.boost);
    stepFlow(fl.flow, 'scrape');
    this.emit('flightHit', { kind });
  }

  /**
   * Lap 3's rock (VARIETY.md section 4): the OVERHANG, a shelf over half the lane high over the line
   * (diving under it pays momentum each second; climbing into its lip is a hit, into its underside a
   * scrape; the line and the open half pass clean), and the
   * cave's roof (its mouth is a hit, its roof scrapes).
   */
  _flightRock(fl, local, ds, lineN, dt) {
    const prev = local - ds;
    const cor = flightCorridor(local, fl.lap, this._flCor3 || (this._flCor3 = { uc: 0, w: 0 }));
    // the cave's roof
    const cave = flightCave(fl.lap);
    if (cave && local >= cave.x0 && local <= cave.x1) {
      const roof = FLIGHT_CAVE.roof - 0.5;
      if (fl.off > roof) {
        if (prev < cave.x0) {
          this._flightHit(fl, 'cave');
          this.emit('flightMiss', { kind: 'cave' });
        } else if (fl.scrapeCd <= 0) {
          fl.scrapeCd = 0.4;
          this._flightScrape(fl);
          this.emit('flightScrape', { side: 0, roof: true });
        }
        fl.off = roof;
        fl.offV = Math.min(0, fl.offV);
      }
    }
    // the overhang
    const p = fl.oh === undefined ? (fl.oh = fl.pk.find((q) => q.kind === 'overhang') || null) : fl.oh;
    if (!p || local < p.x || local > p.x + p.len) { fl.ohState = null; return; }
    const O = FLIGHT_OVERHANG;
    const edge = O.edge - CANYON.wallClear; // (the suit's edge at the lip)
    const inSide = p.side * (this.u - cor.uc) > edge;
    // (its underside rides O.over above the line: only a climb reaches it; over its top is clear)
    const into = fl.off > O.over - 0.5 && fl.off < O.over + O.thick;
    const low = fl.off <= O.low;
    if (prev < p.x) {
      // its front: the lip is rock
      if (inSide && into) {
        this._flightHit(fl, 'overhang');
        this.emit('flightMiss', { kind: 'overhang' });
        fl.off = O.over - 0.5;
        fl.offV = Math.min(0, fl.offV);
      }
      fl.ohState = inSide && low ? 'under' : 'open';
      if (fl.ohState === 'under') this.emit('streamEnter', { shelf: true });
      fl.ohT = 0;
      fl.ohPaid = 0;
      return;
    }
    if (inSide && into) {
      // climbing into its underside
      fl.off = O.over - 0.5;
      fl.offV = Math.min(0, fl.offV);
      if (fl.scrapeCd <= 0) {
        fl.scrapeCd = 0.4;
        this._flightScrape(fl);
        this.emit('flightScrape', { side: p.side, shelf: true });
      }
    }
    const was = fl.ohState;
    fl.ohState = inSide && low ? 'under' : 'open';
    if (fl.ohState === 'under' && was !== 'under') this.emit('streamEnter', { shelf: true });
    if (fl.ohState === 'under') {
      fl.ohT += dt;
      const n = Math.floor(fl.ohT / O.every);
      if (n > fl.ohPaid) {
        fl.ohPaid = n;
        this._flMomPay(fl, O.mom);
        this._addComboPoints(O.pts, n > 1 ? `UNDER THE SHELF x${n}` : 'UNDER THE SHELF', 0, 'sky');
        this._addBoost(O.boost);
        this._closeCall(fl, 'UNDER THE SHELF');
        this.emit('overhangPulse', { n });
      }
    }
  }

  /**
   * The drifts (FLIGHT_DRIFT): snow ridges on the floor under the deep skim. The suit (its half
   * height `clear`) flying into one is a ground scrape, every 0.4 s while it grinds, and it rides
   * up over the crest.
   */
  _flightDrift(fl, local, lineN) {
    const cor = flightCorridor(local, fl.lap, this._flCorD || (this._flCorD = { uc: 0, w: 0 }));
    const dr = flightDrift(local, fl.lap, this.u - cor.uc);
    // (skimming over a crest within 2 m: a fly-by, once per drift)
    if ((fl.driftH || 0) > 0.8 && dr < fl.driftH && !fl.driftFly) { // (just past its crest)
      const over = lineN + fl.off - fl.driftH - FLIGHT_DRIFT.clear;
      if (over >= 0 && over < 2) this.emit('flyby', { kind: 'drift', k: 1 - over / 2 });
      fl.driftFly = true;
    }
    if (dr <= 0) fl.driftFly = false;
    fl.driftH = dr;
    if (dr <= 0) return;
    const floor = dr + FLIGHT_DRIFT.clear - lineN;
    if (fl.off >= floor) return;
    fl.off = floor;
    if (fl.offV < 0) fl.offV = 0;
    if (fl.scrapeCd <= 0) {
      fl.scrapeCd = 0.4;
      fl.scrapes = (fl.scrapes || 0) + 1;
      this._flightScrape(fl);
      this.emit('flightScrape', { side: 0, ground: true, s: this.s });
    }
  }

  /** SWOOP fever (lap 3): a perfect swoop is low at its bottom marker and through its ring. */
  _flightSwoop(fl, p, took) {
    const sw = (fl.sw ||= { cyc: -1, low: false, run: 0 });
    if (p.cyc !== sw.cyc) return;
    sw.cyc = -1;
    if (took && sw.low) {
      sw.run++;
      this.emit('perfectSwoop', { run: sw.run });
      this._addComboPoints(150 * sw.run, sw.run > 1 ? `PERFECT SWOOP x${sw.run}` : 'PERFECT SWOOP', 0, 'sky');
      if (sw.run >= FLIGHT_FEVER.run && !(fl.fever > 0)) {
        fl.fever = FLIGHT_FEVER.t;
        this._flMomPay(fl, FLIGHT_FEVER.mom);
        this._addComboPoints(FLIGHT_FEVER.pts, 'FEVER!', 1, 'sky');
        this._addBoost(FLIGHT_FEVER.boost);
        this.emit('feverStart', { t: fl.fever });
      }
    } else sw.run = 0;
  }

  /** The close-call chain: one more (a kiss, a fly-under, an arch, a second of skim). */
  _closeCall(fl, what) {
    const c = (fl.cc ||= { n: 0, t: 0 });
    c.n++;
    c.t = 0;
    this.emit('closeCall', { n: c.n, what });
  }

  /** Bank the close-call chain after FLIGHT_CLOSE.bank s with nothing new. */
  _stepCloseCalls(fl, dt) {
    const c = fl.cc;
    if (!c || c.n <= 0) return;
    c.t += dt;
    if (c.t >= FLIGHT_CLOSE.bank) {
      const pts = FLIGHT_CLOSE.pts * c.n * c.n;
      this._addComboPoints(pts, `CLOSE CALLS x${c.n}`, 1, 'sky');
      this.emit('closeCallBank', { n: c.n, pts });
      fl.ccBanked = (fl.ccBanked || 0) + c.n;
      c.n = 0;
    }
  }

  /** RACE: the nearest bot in the flight drops in ahead of you on the low line. */
  _flightRaceStart(fl) {
    let best = null;
    for (const r of this.rivals || []) {
      if (r.isHuman || !r.fl) continue;
      if (!best || Math.abs(r.s - this.s) < Math.abs(best.s - this.s)) best = r;
    }
    fl.race = { r: best, draftT: 0, passed: false };
    if (!best) return;
    best.s = this.s + FLIGHT_RACE.lead;
    best.fl.lastS = best.s;
    best.fl.race = true;
    best.fl.slot = FLIGHT_RACE.slot;
    best.fl.u = 0;
    best.u = this.u + 2;
    // (never dropped in on a spire's line: beside it, on the centre's side)
    const local = best.s - fl.b0;
    const sq = fl.pk.find((q) => q.kind === 'spire' && q.x - local > -2 && q.x - local < this.speed * 1.6);
    if (sq && Math.abs(best.u - sq.u) < sq.r + CANYON.wallClear + 2.5) best.u = sq.u - sq.sd * (sq.r + CANYON.wallClear + 2.5);
    best.speed = this.speed * FLIGHT_RACE.pace;
    this.emit('raceStart', { id: best.id, name: best.name });
  }

  /** RACE: draft behind the rival (momentum), pass it (OVERTAKE). */
  _stepFlightRace(fl, dt) {
    const R = fl.race;
    if (!R || !R.r || R.passed) return;
    const r = R.r;
    if (!r.fl) return;
    const ds = r.s - this.s;
    const du = Math.abs(r.u - this.u);
    const dh = Math.abs(r.h - this.h);
    if (ds >= FLIGHT_RACE.draft[0] && ds <= FLIGHT_RACE.draft[1] && du <= FLIGHT_RACE.du && dh <= FLIGHT_RACE.dh) {
      if (R.draftT === 0) this.emit('draft', { id: r.id });
      R.draftT += dt;
      fl.drafting = true;
      this._flMomPay(fl, FLIGHT_RACE.draftMom * dt);
    } else {
      fl.drafting = false;
    }
    if (ds < 0) {
      R.passed = true;
      fl.drafting = false;
      r.fl.race = false;
      const pay = FLIGHT_RACE.overtake;
      this._flMomPay(fl, pay.mom);
      this._addComboPoints(pay.pts, `OVERTAKE ${r.name || ''}`.trim(), 1, 'sky');
      this._addBoost(pay.boost);
      this.emit('overtake', { id: r.id, flight: true });
    }
  }

  /** Forward speed in the flight: eases to the authored pace (x5% boost in the slipstream). */
  _flightSpeed(dt) {
    const fl = this.fl;
    // the shared speed clamps (PHYSICS.maxSpeed) must never pull a flight rider below the pace:
    // undo any pull-down since last tick before easing on
    if (fl.speed !== undefined && this.speed < fl.speed) this.speed = fl.speed;
    if (fl.phase === 'landed') {
      // down in your zone on your own gear: easing to the landing pace until the flight span ends
      this.speed += (FLIGHT_LANDING.landPace - this.speed) * Math.min(1, dt * 1.2);
      fl.speed = this.speed;
      fl.real = this.speed;
      return;
    }
    // the stream's surge: straight onto your speed going in, fading over seconds once you leave
    const S = FLIGHT_STREAM;
    const k0 = fl.streamK || 0;
    // (a half ring's kick rides the same surge: in over a beat, fading the same way)
    if (fl.kickT > 0) fl.kickT -= dt;
    // (and low under lap 3's shelf is a speed tunnel: the same surge, flight feel plan step 4)
    const up = fl.inStream ? S.surge : fl.ohState === 'under' ? S.shelf : fl.kickT > 0 ? (fl.kickK || S.archKick) : 0;
    fl.streamK = up > k0 ? k0 + (up - k0) * Math.min(1, dt * S.surgeIn) : Math.max(up, k0 - (S.surge / S.surgeOut) * dt);
    if (fl.streamK > k0) { this.speed *= (1 + fl.streamK) / (1 + k0); if (fl.realE !== undefined) fl.realE *= (1 + fl.streamK) / (1 + k0); }
    // (the line's stack is the race down the canyon: it lets go in the slipstream, before the zones)
    fl.lineK = this.lineStack ? Math.min(FLIGHT_LINE.max, (fl.lineRun || 0) * FLIGHT_LINE.per) : 0;
    let target = flightPace(this.s - fl.b0, fl.lap) * (1 + (fl.mom || 0)) * (1 + fl.streamK) * (1 + fl.lineK) * hitFactor(fl.hitT);
    if (this.boosting && this.s >= fl.slipS) target *= 1.05;
    const rate = this.s < fl.autoS ? FLIGHT_SIM.floatRate : FLIGHT_SIM.wingRate;
    const g = this.terrain.baseYSlope(this.s) + (this._flLine ? this._flLine.slope : 0);
    const sec = Math.sqrt(1 + g * g);
    if (this.s < fl.pullS || this.s >= fl.slipS) this.speed += (target - this.speed) * Math.min(1, dt * rate);
    else {
      // (through the pull-out, eased in real speed, not forward pace: as the path flattens the
      // pace rises to hold the real speed, and easing the pace would sag it)
      // (the eased real speed is kept from tick to tick: re-reading it from the pace each tick
      // would drop it whenever the slope flattens under you)
      const real = fl.realE ?? this.speed * sec;
      fl.realE = real + (target * sec - real) * Math.min(1, dt * rate);
      this.speed = fl.realE / sec;
    }
    // real speed along the path never passes the cap
    const maxDs = FLIGHT_SIM.maxReal / sec;
    if (this.speed > maxDs) { this.speed = maxDs; if (fl.realE !== undefined) fl.realE = FLIGHT_SIM.maxReal; }
    fl.speed = this.speed;
    fl.real = this.speed * Math.sqrt(1 + g * g); // real speed along the path (the HUD shows this)
  }

  _stepFlight(dt, ds, steer, pitch, holdingGrab, input, veh) {
    const fl = this.fl;
    fl.t += dt;
    if (this.s >= fl.touchS) {
      this._endFlight();
      return;
    }
    const local = this.s - fl.b0;
    this._updateFlightGauge(fl);
    // the zone: latched once, as the rider crosses the bullseye's plane (FEEL 6.2)
    if (fl.tier == null && this.s >= fl.bullS) {
      fl.tier = landingTier(fl.landM);
      fl.landS = fl.b0 + tierTouch(fl.lap, fl.tier);
      this.emit('flightTier', { tier: fl.tier, landM: fl.landM });
    }
    if (fl.phase === 'landed') {
      this._stepFlightLanded(fl, dt, steer);
      return;
    }
    if (fl.phase === 'wing' && fl.tier && fl.tier !== 'LEGEND' && this.s >= fl.landS) {
      this._flightLand(fl);
      this._stepFlightLanded(fl, dt, steer);
      return;
    }
    const line = tierLine(local, fl.lap, fl.tier, this._flLine);
    const sec = flightSec(local, fl.lap);
    const lineN = line.h / sec;

    if (fl.phase === 'float') {
      // The float: your own gear in the air, tricks as on any jump; stomp is off until the deploy
      const hKeep = this.h;
      this._stepAir(dt, ds, steer, pitch, holdingGrab, { ...input, stompPressed: false }, veh);
      this.h = hKeep;
      if (this.fl !== fl) return;
      this.mode = 'air';
      this.u = clamp(this.u, -FLIGHT_SIM.hardStop, FLIGHT_SIM.hardStop); // the lane holds in the float too
      fl.prompt = this.s >= fl.winA;
      const tooEarly = this.airT < 0.1;
      if (this._deployTap && !tooEarly) {
        this._flightDeploy(false);
      } else if (this.s >= fl.autoS) {
        // auto: up to 0.4 s later while a trick is still finishing
        const at = this.airTrick;
        const finishing = this.air === 2 && (at.phase === 'rotating' || at.phase === 'finishing');
        if (!finishing || this.s >= fl.autoS + 0.4 * this.speed) this._flightDeploy(true);
      }
    } else {
      // Wing: sideways steering, unchanged response, inside the canyon's walls (they bend and
      // pinch: you steer to follow them). Touching a wall scrapes: a bounce, boost and the chain lost.
      const wing = VEHICLES.wing;
      const soft = fl.hitT != null && fl.hitT < FLIGHT_HIT.tumble ? FLIGHT_HIT.soft : 1; // the tumble after a hit
      if (this.wingFeel === 1) {
        // BANKED (prototype, FLIGHT_BANK): the stick rolls the suit and the roll makes the turn.
        // It builds in, carries through, and the faster you fly the wider and heavier it gets.
        const B = FLIGHT_BANK;
        const real = Math.max(30, fl.real || this.speed);
        const k = Math.sqrt(B.refSpeed / real); // (1 at 100 m/s, 0.82 at 150)
        this.wingRoll = (this.wingRoll || 0) + (steer * soft - (this.wingRoll || 0)) * Math.min(1, dt * B.rollResp);
        const vMax = wing.carveSpeed * clamp(k, B.kMin, B.kMax);
        this.vu += (this.wingRoll * vMax - this.vu) * Math.min(1, dt * B.latResp * clamp(k, B.kMin, B.kMax));
      } else {
        this.wingRoll = 0;
        this.vu += (steer * soft * wing.carveSpeed - this.vu) * Math.min(1, dt * wing.carveResponse);
      }
      const cor = flightCorridor(local, fl.lap, this._flCor || (this._flCor = { uc: 0, w: 0 }));
      const lim = cor.w - CANYON.wallClear;
      this.u += this.vu * dt;
      const du = this.u - cor.uc;
      fl.scrapeCd = Math.max(0, (fl.scrapeCd || 0) - dt);
      fl.wallD = lim - Math.abs(du); // metres between the suit's edge and the nearer wall
      // (lap 3: crossing the cave's mouth outside its walls is flying into its rock: a hit)
      const cave = fl.lap >= 2 ? flightCave(fl.lap) : null;
      const mouth = cave && local - ds < cave.x0 && local >= cave.x0;
      if (Math.abs(du) > lim) {
        this.u = cor.uc + Math.sign(du) * lim;
        if (Math.sign(this.vu) === Math.sign(du)) this.vu *= -0.25;
        if (mouth && fl.phase === 'wing') {
          this._flightHit(fl, 'cave');
          this.emit('flightMiss', { kind: 'cave' });
        } else if (fl.phase === 'wing' && fl.scrapeCd > 0) {
          // GRIND: still on the wall, it keeps costing you
          fl.mom = Math.max(FLIGHT_MOM.min, (fl.mom || 0) - FLIGHT_GRIND.mom * dt);
          this.boost = Math.max(0, this.boost - FLIGHT_GRIND.boost * dt);
          fl.scrapeCd = 0.4;
          fl.grindT = (fl.grindT || 0) + dt;
          if (fl.grindT >= FLIGHT_GRIND.every) { fl.grindT = 0; this.emit('flightGrind', { side: Math.sign(du) }); }
        } else if (fl.phase === 'wing' && fl.scrapeCd <= 0) {
          fl.scrapeCd = 0.4;
          fl.scrapes = (fl.scrapes || 0) + 1;
          this._flightScrape(fl);
          this.emit('flightScrape', { side: Math.sign(du), w: cor.w });
        }
        fl.wallD = 0;
      }
      this.wingPitch += (pitch - this.wingPitch) * Math.min(1, dt * PHYSICS.wingPitchSpeed);
      // (banked: the suit shows the roll you put in, ahead of the turn)
      this.wingBank = this.wingFeel === 1 ? this.wingRoll : this.vu / Math.max(1, wing.carveSpeed);
      // (a hit throws the suit about: a wobble that dies out)
      if (fl.hitT != null && fl.hitT < FLIGHT_HIT.wobble) this.wingBank += Math.sin(fl.hitT * 32) * 0.9 * (1 - fl.hitT / FLIGHT_HIT.wobble);
      // the barrel roll grab still works (cosmetic)
      if (holdingGrab && (input.grabExplicit ?? true)) {
        if (!this.grabbing) {
          this.grabbing = true;
          this.grabObj = pickGrab('wing', steer, this.grabCount++);
          this.grabT = 0;
        }
        this.grabT += dt;
        this.spinDeg += 540 * dt;
      } else {
        this.grabbing = false;
        this.spinDeg *= Math.exp(-8 * dt);
      }
    }

    // Height: the flight line plus an offset square to the surface. In the float the offset
    // settles to 0 (the stick is for tricks); after the deploy pitch sets its target.
    const upMax = local >= fl.outS - fl.b0 ? FLIGHT_DESIGN.upBand * clamp(lineN / FLIGHT_DESIGN.slipN[1], 0, 1) : FLIGHT_DESIGN.upBand;
    // (the first half second catches whatever vertical speed the rider crossed the lip with)
    const heavy = this.wingFeel === 1 && fl.phase === 'wing' ? (this._flHeavy ||= { sink: 0, climbW: 1, climbV: 1 }) : null;
    if (heavy) {
      heavy.sink = Math.abs(this.wingRoll || 0) * FLIGHT_BANK.turnSink;
      heavy.climbW = FLIGHT_BANK.climbW;
      heavy.climbV = FLIGHT_BANK.climbV;
      // (a hard bank bleeds a little speed: turning is not free)
      fl.mom = Math.max(FLIGHT_MOM.min, (fl.mom || 0) - Math.abs(this.wingRoll || 0) * FLIGHT_BANK.turnBleed * dt);
    }
    stepOffset(fl, fl.phase === 'wing' ? pitch : 0, dt, lineN, upMax, fl.t < 0.5 ? 80 : FLIGHT_SIM.offsetVMax, fl.lo, heavy);
    fl.lo = Math.max(fl.lo, fl.off); // the entry floor only ever rises
    if (fl.phase === 'wing' && fl.lap >= 2) this._flightRock(fl, local, ds, lineN, dt);
    if (fl.phase === 'wing') this._flightDrift(fl, local, lineN);
    this.h = line.h + fl.off * sec;
    this.vy = line.slope * this.speed + fl.offV * sec;
    // Momentum (speed over the authored pace): dropping toward the surface gains it, climbing
    // spends a little less than the drop gave, skimming holds and adds. So porpoising (dive,
    // pull up, dive) builds speed; hanging high bleeds it back to the pace.
    if (fl.phase === 'wing') {
      const M = FLIGHT_MOM;
      let m = fl.mom || 0;
      // (only scrapes and hits take it under zero: climbing and decay stop at the pace, and a
      // debt under the pace climbs back on its own)
      const m0 = m;
      if (fl.offV < 0) m += M.dive * -fl.offV * dt;
      else if (m > 0) m = Math.max(0, m - M.climb * fl.offV * dt);
      if (lineN + fl.off <= FLIGHT_SIM.skimN) m += M.skim * dt;
      // the landing meter takes the dive, the climb's cost and the skim, but no decay
      if (fl.tier == null) fl.landM = (fl.landM || 0) + (m - m0);
      m = m > 0 ? Math.max(0, m - M.decay * dt) : Math.min(0, m + M.recover * dt);
      fl.mom = Math.max(M.min, Math.min(M.max, m));
      if (fl.hitT != null) fl.hitT += dt;
    }
    stepRush(fl, this.s, dt); // FEEL 4.2 A: the one number the speed effects read

    // Pickups and flow (from the deploy)
    if (fl.phase === 'wing') {
      fl.inStream = false;
      this._flightPickups(fl, local, ds, line, lineN, dt);
      this._stepFlightRace(fl, dt);
      this._stepCloseCalls(fl, dt);
    }
    // The flare: the last second before touchdown, a tap (or pulling up hard) flares the suit
    if (fl.phase === 'wing') {
      const tTouch = (fl.landS - this.s) / Math.max(1, this.speed);
      fl.flarePrompt = tTouch <= FLIGHT_LAND.promptT;
      if (fl.flarePrompt && fl.flared == null && (this._deployTap || pitch > 0.6)) {
        fl.flared = tTouch;
        this.emit('flightFlare', { t: tTouch });
      }
    }
    fl.prevOff = fl.off;

    // Skimming: within 4 m of the surface, square to it, or a canyon wall within 3.5 m of the suit
    const dn = lineN + fl.off;
    const wallSkim = fl.phase === 'wing' && fl.wallD !== undefined && fl.wallD > 0 && fl.wallD <= CANYON.skim && this._flCor && this._flCor.w < CANYON.open - 4;
    if (wallSkim) fl.wallT = (fl.wallT || 0) + dt;
    if ((fl.phase === 'wing' && dn <= FLIGHT_SIM.skimN && local > fl.joinS - fl.b0 - 40) || wallSkim) {
      fl.skimT += dt;
      stepFlow(fl.flow, 'skim', dt);
      this._addBoost(FLIGHT_PAY.skimBoostPerSec * dt * (dn <= FLIGHT_DRIFT.deep ? FLIGHT_DRIFT.deepMul : 1)); // (the deep skim fills the boost faster)
      this.proximityActive = true;
      this.proximityT += dt;
      this.proximityHeat = Math.min(4, 1 + Math.floor(this.proximityT / 1.2));
      this.comboPts += Math.round(SCORING.proximityPerSec * this.proximityHeat * dt);
      this.comboClock = PHYSICS.comboWindow;
      // (each whole second of skim is one more close call)
      fl.skimRun = (fl.skimRun || 0) + dt;
      if (Math.floor(fl.skimRun) !== Math.floor(fl.skimRun - dt)) this._closeCall(fl, wallSkim ? 'WALL SKIM' : 'SKIM');
      else if (fl.cc) fl.cc.t = 0; // (skimming is not clean air: the chain does not bank yet)
      if (Math.floor(this.proximityT * 2) !== Math.floor((this.proximityT - dt) * 2)) this.emit('proximity', { h: wallSkim ? fl.wallD : dn, heat: this.proximityHeat, wall: wallSkim, flight: true });
    } else {
      fl.skimRun = 0;
      this.proximityActive = false;
      this.proximityT = Math.max(0, this.proximityT - dt * 2);
      this.proximityHeat = Math.max(1, 1 + Math.floor(this.proximityT / 1.2));
    }
  }

  /** Open the suit (tap or auto). Tricks pay if clean and drop silently if not (never a bail). */
  _flightDeploy(auto) {
    const fl = this.fl;
    const clean = !auto && this.s >= fl.winA && this.s <= fl.winB;
    const at = this.airTrick;
    if (this.air === 2) {
      if (at.phase !== 'none') {
        const g = gradeTrickLanding(at, { grabbing: this.grabbing });
        if (g.grade === 'bail' && this.apexActiveT <= 0) at.phase = 'none';
        else this._payAirV2OnDeploy();
      }
    } else if (this.accumSpinDeg >= 140 || this.flipCount !== 0 || this.grabObj) {
      const flipErr = Math.abs(wrapAngleDeg(this.flipDeg));
      if (flipErr <= PHYSICS.cleanLandingDeg || this.apexActiveT > 0) this._awardAirTrick('clean');
    }
    this.accumSpinDeg = 0;
    this.accumFlipDeg = 0;
    this.flipCount = 0;
    this.grabbing = false;
    this.grabObj = null;
    this.grabT = 0;
    at.phase = 'none';
    at.axis = '';
    at.angle = 0;
    const prev = this.vehicle;
    this.vehicle = 'wing';
    this.chuteFrom = fl.from;
    this.swapFlashT = 0.45;
    this._clearManual();
    this.wingPitch = 0;
    this.wingBank = 0;
    this.spinDeg = 0;
    this.flipDeg = 0;
    this.wingLaunchAssistT = 0;
    this.diveEnergy = 0;
    fl.phase = 'wing';
    fl.prompt = false;
    fl.deployS = this.s;
    if (clean) {
      this._addComboPoints(500, 'CLEAN DEPLOY!', 1, 'sky');
      this._addBoost(0.15);
    }
    this.emit('vehicleSwap', { from: prev, to: 'wing', flight: true });
    this.emit('wingDeploy', { apex: clean, clean, auto: !!auto, flight: true });
  }

  /**
   * Touchdown in the zone (FEEL 6.2): automatic and smooth, on your own gear. The zone pays on the
   * boss scale; LEGEND also needs a PERFECT flare (without it a LEGEND line pays as PRO); no flare at
   * all is a hard landing in any zone.
   */
  _flightLand(fl) {
    if (fl.landed) return;
    fl.landed = true;
    // (touching down banks whatever close calls are still running)
    if (fl.cc && fl.cc.n > 0) { fl.cc.t = FLIGHT_CLOSE.bank; this._stepCloseCalls(fl, 0); }
    const back = fl.from || 'board';
    const P = FLIGHT_LAND.perfect;
    const grade = fl.phase !== 'wing' ? 'none' : fl.flared == null ? 'hard' : fl.flared >= P[0] && fl.flared <= P[1] ? 'perfect' : 'good';
    const aimed = fl.tier || landingTier(fl.landM);
    const tier = aimed === 'LEGEND' && grade !== 'perfect' ? 'PRO' : aimed;
    if (grade === 'perfect') {
      this.speed *= FLIGHT_LAND.perfectSpeed;
      this._addBoost(FLIGHT_LAND.perfectBoost);
    } else if (grade === 'hard') {
      this.speed *= FLIGHT_LAND.hardSpeed;
    }
    const pts = FLIGHT_LANDING.pay[tier] || 0;
    if (pts > 0) this._addComboPoints(pts, `${tier} LANDING${grade === 'perfect' ? ' · PERFECT' : ''}`, 1, 'sky');
    else if (grade === 'perfect') this._addComboPoints(800, 'PERFECT LANDING', 1, 'sky');
    else if (grade === 'good') this._addComboPoints(300, 'CLEAN LANDING', 0, 'sky');
    if (tier === 'LEGEND') {
      // the boss LEGEND boost: 25% over cruise, fading over 3 s, carried into the next biome
      this.bossBoostCruise = FLIGHT_LANDING.landPace;
      this.bossBoostT = BOSS_BOOST_T;
      this.speed = Math.max(this.speed, FLIGHT_LANDING.landPace * (1 + FLIGHT_LANDING.legendBoost));
    }
    // touchdown: boost by flow (a lazy flight leaves you about half full, a good one fills it)
    if (fl.flow.flow > 0) this._addBoost(FLOW.touchdownBoost * fl.flow.flow);
    fl.landing = { grade, tier, aimed, points: pts, s: this.s };
    fl.phase = 'landed';
    fl.flarePrompt = false;
    this.vehicle = back;
    this.chuteFrom = '';
    this.h = 0;
    this.vy = 0;
    this.wingPitch = 0;
    this.wingBank = 0;
    this.spinDeg = 0;
    this.flipDeg = 0;
    this.grabbing = false;
    this.proximityActive = false;
    this.swapFlashT = 0.45;
    this.emit('vehicleSwap', { from: 'wing', to: back, flight: true });
    this.emit('flightLand', { tier, aimed, grade, points: pts, landM: fl.landM });
  }

  /** On the ground in the zone until the flight span ends: no pickups, never ground mode (FEEL 6.2). */
  _stepFlightLanded(fl, dt, steer) {
    this.mode = 'air';
    this.h = 0;
    this.vy = 0;
    const veh = VEHICLES[this.vehicle] || VEHICLES.board;
    this.vu += (steer * (veh.carveSpeed || 20) * 0.6 - this.vu) * Math.min(1, dt * 4);
    this.u = clamp(this.u + this.vu * dt, -FLIGHT_SIM.hardStop, FLIGHT_SIM.hardStop);
    this.steerSmooth += (steer - this.steerSmooth) * Math.min(1, dt * 8);
  }

  /** The end of the flight span: back on the ground (the landing itself happened in the zone). */
  _endFlight() {
    const fl = this.fl;
    const wasLanded = !!fl.landed;
    if (!wasLanded) this._flightLand(fl);
    this.fl = null;
    this.flightGauge = null;
    const back = fl.from || 'board';
    const grade = fl.landing.grade;
    this.lastFlight = { flow: fl.flow.flow, rings: fl.rings, ringsGot: fl.ringsGot, shards: fl.shards, skimT: fl.skimT, landing: grade, tier: fl.landing.tier, aimed: fl.landing.aimed, landM: fl.landM, landVeh: null, mom: fl.mom || 0, landSpeed: this.speed };
    this.vehicle = back;
    this.chuteFrom = '';
    this.mode = 'ground';
    this.h = 0;
    this.vy = 0;
    this.spinDeg = 0;
    this.flipDeg = 0;
    this.wingPitch = 0;
    this.wingBank = 0;
    this.grabbing = false;
    this.proximityActive = false;
    this.riftFreefall = false;
    this.airTrick.phase = 'none';
    if (this.handling === 2) this._syncHeadingFromVu();
    if (wasLanded) this.swapFlashT = 0;
    this.emit('landClean', { stomped: false, wing: true, flight: true });
    this.emit('flightTouchdown', { s: this.s, ...this.lastFlight });
  }

  /**
   * Flight pickups: rings (and the flare gate and bullseye) are drawn square to the path and taken
   * when you cross the ring's plane within radius + 0.5 m of its centre in that plane; shards within
   * 3 m. No magnet. A ring flown past is a miss (flow -0.03, chain reset).
   */
  _flightPickups(fl, local, ds, line, lineN, dt) {
    const P = fl.pk;
    const got = fl.got;
    const prevLocal = local - ds;
    let any = false;
    // world slope of the path here: the ring planes tilt with it
    const gw = this.terrain.baseYSlope(this.s) + line.slope;
    const sinT = -gw / Math.sqrt(1 + gw * gw);
    // SWOOP fever (lap 3): low within the window round each swoop's bottom marker
    if (fl.bottoms === undefined) fl.bottoms = P.filter((p) => p.bottom);
    if (fl.bottoms.length) {
      const sw = (fl.sw ||= { cyc: -1, low: false, run: 0 });
      const span = FLIGHT_FEVER.window * this.speed;
      for (const b of fl.bottoms) {
        if (Math.abs(local - b.x) > span) continue;
        if (sw.cyc !== b.cyc) { sw.cyc = b.cyc; sw.low = false; }
        if (lineN + fl.off <= FLIGHT_FEVER.lowN) sw.low = true;
      }
    }
    if (fl.fever > 0) fl.fever = Math.max(0, fl.fever - dt);
    for (let i = fl.pkNext; i < P.length; i++) {
      const p = P[i];
      if (p.x > local + 6) break;
      if (got[i]) {
        if (i === fl.pkNext) fl.pkNext++;
        continue;
      }
      if (p.kind === 'overhang') { got[i] = local > p.x + p.len ? 1 : 0; continue; } // (_flightRock flies it)
      if (p.kind === 'land') {
        // landing lanes: crossing the gates' plane through one picks your landing vehicle
        const c1 = local - p.x - (fl.off - p.off) * sinT;
        const c0 = prevLocal - p.x - (fl.prevOff - p.off) * sinT;
        if (c0 < 0 && c1 >= 0) {
          got[i] = 2;
          if (!fl.landVeh && Math.hypot(this.u - p.u, fl.off - p.off) <= p.r + 0.5) {
            got[i] = 1;
            any = true;
            fl.landVeh = p.veh;
            const best = p.veh === fl.nextHome;
            const pay = best ? FLIGHT_LAND.best : FLIGHT_LAND.gate;
            this._addComboPoints(pay.pts, best ? `BEST LINE: ${p.veh.toUpperCase()}` : `${p.veh.toUpperCase()} LANE`, 1, 'sky');
            this._addBoost(pay.boost);
            this._addApex(pay.apex);
            this.emit('ringPass', { flight: true, i, kind: 'land', veh: p.veh, best, chain: fl.flow.chain, flow: fl.flow.flow });
          }
        } else if (c1 > 8) {
          got[i] = 2;
        }
        continue;
      }
      if (p.kind === 'race') {
        if (local >= p.x) { got[i] = 1; this._flightRaceStart(fl); }
        continue;
      }
      if (p.kind === 'stream') {
        // STREAM: momentum every half second inside (it follows the canyon's centre)
        if (local > p.x + p.len) { got[i] = fl.streamT > 0 ? 1 : 2; fl.streamT = 0; fl.streamPaid = 0; continue; }
        if (local < p.x) continue;
        const uc = flightCorridor(local, fl.lap, this._flCor2 || (this._flCor2 = { uc: 0, w: 0 })).uc;
        if (Math.hypot(this.u - uc - streamDu(p, local), fl.off - p.off) <= p.r) {
          if (!(fl.streamT > 0)) this.emit('streamEnter', { i });
          fl.streamT = (fl.streamT || 0) + dt;
          fl.inStream = true;
          // (it carries you: a pull to its line, so staying in is easier than leaving)
          const lineU = uc + streamDu(p, local);
          this.vu += (lineU - this.u) * FLIGHT_STREAM.pull * dt;
          fl.offV = (fl.offV || 0) + (p.off - fl.off) * FLIGHT_STREAM.pull * dt;
          const n = Math.floor(fl.streamT / FLIGHT_STREAM.every);
          if (n > (fl.streamPaid || 0)) {
            fl.streamPaid = n;
            this._flMomPay(fl, FLIGHT_STREAM.mom);
            this._addComboPoints(FLIGHT_STREAM.pts, n > 1 ? `IN THE STREAM x${n}` : 'IN THE STREAM', 0, 'sky');
            this._addBoost(FLIGHT_STREAM.boost);
            this.emit('streamPulse', { i, n });
          }
        }
        continue;
      }
      if (p.kind === 'spire') {
        // KISS: past the spire with the suit within FLIGHT_SPIRE.kiss m of it, not touching
        if (prevLocal - p.x < 0 && local - p.x >= 0) {
          const gap = Math.abs(this.u - p.u) - p.r - CANYON.wallClear; // (suit edge to rock)
          if (gap >= 0 && gap < 7) this.emit('flyby', { kind: 'spire', k: 1 - gap / 7 });
          if (gap < 0) {
            got[i] = 2;
            fl.kissRun = 0;
            this._flightHit(fl, 'spire');
            // (solid: it knocks you off its side, away from the rock, never through it)
            const side = Math.sign(this.u - p.u) || -(p.sd || 1);
            this.u = p.u + side * (p.r + CANYON.wallClear + 0.2);
            this.vu = side * FLIGHT_HIT.shove;
            this.emit('flightKnock', { side, kind: 'spire' });
            this.emit('flightMiss', { i, kind: 'spire' });
          } else if (gap <= FLIGHT_SPIRE.kiss) {
            got[i] = 1;
            any = true;
            fl.kissRun = (fl.kissRun || 0) + 1;
            const k = 1 + FLIGHT_SPIRE.step * (fl.kissRun - 1);
            stepFlow(fl.flow, 'ring');
            this._flMomPay(fl, FLIGHT_SPIRE.mom * k);
            this._addComboPoints(Math.round(FLIGHT_SPIRE.pts * k), fl.kissRun > 1 ? `KISS x${fl.kissRun}` : 'KISS!', 1, 'sky');
            this._addBoost(FLIGHT_SPIRE.boost * k);
            this._addApex(FLIGHT_SPIRE.apex);
            this._closeCall(fl, 'KISS');
            if (this.lineStack) this._flKick(fl, FLIGHT_LINE.kick.spire);
            this.emit('ringPass', { flight: true, i, kind: 'spire', gap, run: fl.kissRun, chain: fl.flow.chain, flow: fl.flow.flow });
          } else {
            got[i] = 2;
            fl.kissRun = 0;
          }
        }
        continue;
      }
      if (p.kind === 'shard') {
        const dx = (local - p.x) * Math.sqrt(1 + gw * gw);
        const d = Math.hypot(dx, this.u - p.u, fl.off - p.off);
        if (d <= 3) {
          got[i] = 1;
          any = true;
          fl.shards++;
          if (fl.tier == null) fl.landM = (fl.landM || 0) + FLIGHT_LANDING.shard; // (the trail an ace follows)
          stepFlow(fl.flow, 'shard');
          // (flight feel plan 5: the shards are the racing line, each one in a row stacks speed)
          fl.lineRun = (fl.lineRun || 0) + 1;
          const pay = FLIGHT_PAY.shard;
          this._addComboPoints(pay.pts, 'SHARD', 0, 'sky');
          this._addBoost(pay.boost);
          this._addApex(pay.apex);
          this.emit('shardCollect', { flight: true, i, kind: 'shard' });
        } else if (local - p.x > 3) {
          got[i] = 2;
          if (fl.lineRun >= FLIGHT_LINE.min) this.emit('lineLost', { run: fl.lineRun });
          fl.lineRun = 0; // (off the line: the stack is gone)
        }
      } else if (p.kind === 'balloon') {
        // POP: a balloon bunch swaying on the race clock; fly through it (optional: passing it costs nothing)
        const c1 = local - p.x, c0 = prevLocal - p.x;
        if (c0 < 0 && c1 >= 0) {
          const d = Math.hypot(this.u - balloonU(p, this.time), fl.off - p.off);
          if (d <= p.r + 0.5) {
            got[i] = 1;
            any = true;
            fl.ringsGot++;
            stepFlow(fl.flow, 'ring');
            this._flMomPay(fl, FLIGHT_MOM.ring);
            const pay = FLIGHT_PAY.ring;
            fl.popRun = (fl.popRun || 0) + 1;
            this._addComboPoints(pay.pts, fl.popRun > 1 ? `POP x${fl.popRun}` : 'POP!', 0, 'sky');
            this._addBoost(pay.boost);
            this._addApex(pay.apex);
            // the kick (FEEL 5.2): rush punches wide for a moment on top of the momentum
            fl.rushKick = FLIGHT_BALLOON.kick;
            fl.rushKickT = FLIGHT_BALLOON.kickT;
            this.emit('ringPass', { flight: true, i, kind: 'balloon', run: fl.popRun, chain: fl.flow.chain, flow: fl.flow.flow });
          } else {
            got[i] = 2;
            fl.popRun = 0;
          }
        }
      } else if (p.kind === 'bridge') {
        // FLY UNDER: below its pennants; over its hand ropes: nothing; between: into the deck
        const c1 = local - p.x, c0 = prevLocal - p.x;
        if (c0 < 0 && c1 >= 0) {
          const B = FLIGHT_BRIDGE;
          const under = fl.off < p.off - B.hang - 0.5; // (the suit's half height under the pennants)
          const over = fl.off > p.off + (B.top - B.under) + 0.5;
          if (under) {
            got[i] = 1;
            any = true;
            stepFlow(fl.flow, 'ring');
            this._flMomPay(fl, FLIGHT_MOM.bridge);
            const pay = FLIGHT_PAY.bridge;
            this._addComboPoints(pay.pts, 'FLY UNDER!', 1, 'sky');
            this._addBoost(pay.boost);
            this._addApex(pay.apex);
            this._closeCall(fl, 'FLY UNDER');
            if (this.lineStack) this._flKick(fl, FLIGHT_LINE.kick.bridge);
            this.emit('ringPass', { flight: true, i, kind: 'bridge', chain: fl.flow.chain, flow: fl.flow.flow });
          } else if (over) {
            got[i] = 2;
          } else {
            got[i] = 2;
            this._flightHit(fl, 'bridge');
            this.emit('flightMiss', { i, kind: 'bridge' });
          }
        }
      } else {
        // signed distance past the ring's plane (the plane is square to the path)
        const c1 = local - p.x - (fl.off - p.off) * sinT;
        const c0 = prevLocal - p.x - (fl.prevOff - p.off) * sinT;
        if (c0 < 0 && c1 >= 0) {
          const d = Math.hypot(this.u - p.u, fl.off - p.off);
          // the rock window: the suit must clear the rock round the hole
          if (p.hole) {
            const W = FLIGHT_WINDOW;
            if (((this.u - p.u) / (W.hw - CANYON.wallClear)) ** 2 + ((fl.off - p.off) / (W.hh - 0.5)) ** 2 > 1) this._flightHit(fl, 'window');
          }
          fl.rings++;
          if (d <= p.r + 0.5) {
            got[i] = 1;
            any = true;
            fl.ringsGot++;
            stepFlow(fl.flow, 'ring');
            if (fl.fever > 0) stepFlow(fl.flow, 'ring'); // (FEVER: rings count double for flow)
            this._flMomPay(fl, (p.kind === 'arch' ? FLIGHT_MOM.arch : FLIGHT_MOM.ring));
            if (p.cyc !== undefined && fl.bottoms.length) this._flightSwoop(fl, p, true);
            const pay = FLIGHT_PAY[p.kind] || FLIGHT_PAY.ring;
            const label = p.kind === 'bull' ? 'THREADED!' : p.kind === 'gate' ? 'FLARE GATE!' : p.kind === 'arch' ? 'SPEED RING!' : fl.flow.chain > 1 ? `RING x${fl.flow.chain}` : 'RING';
            this._addComboPoints(pay.pts, label, p.kind === 'ring' ? 0 : 1, 'sky');
            this._addBoost(pay.boost);
            this._addApex(pay.apex);
            if (p.kind === 'arch') { this._closeCall(fl, 'ARCH'); this._flKick(fl, FLIGHT_STREAM.archKick); }
            else if (this.lineStack) this._flKick(fl, FLIGHT_LINE.kick[p.kind] || 0);
            if (p.kind === 'bull' && fl.race && fl.race.r && fl.race.r.s < this.s) {
              const pay = FLIGHT_RACE.first;
              this._addComboPoints(pay.pts, 'FIRST THROUGH!', 1, 'sky');
              this._addBoost(pay.boost);
              this.emit('raceFirst', {});
            }
            this.emit('ringPass', { flight: true, i, kind: p.kind, chain: fl.flow.chain, flow: fl.flow.flow });
          } else {
            got[i] = 2;
            stepFlow(fl.flow, 'miss');
            if (p.cyc !== undefined && fl.bottoms.length) this._flightSwoop(fl, p, false);
            // an arch is stone: the ring of blocks (about a quarter of its radius thick) is a hit
            if (p.kind === 'arch' && d <= p.r * 1.32) this._flightHit(fl, 'arch');
            this.emit('flightMiss', { i, kind: p.kind });
          }
        } else if (c1 > 8) {
          got[i] = 2; // (flew past without crossing cleanly: no penalty)
        }
      }
    }
    if (!any) stepFlow(fl.flow, 'tick', dt);
    // flow levels: a short sting through the combo text
    const lvl = Math.min(4, Math.floor(fl.flow.flow * 4 + 1e-9));
    if (lvl > fl.flow.level) {
      fl.flow.level = lvl;
      this._addComboPoints(100 * lvl, lvl === 4 ? 'FLOW MAX!' : `FLOW ${lvl}`, 0, 'sky');
      this.emit('flowLevel', { level: lvl });
    } else if (lvl < fl.flow.level) {
      fl.flow.level = lvl;
    }
  }

  _predictAirTerrain(h, vy, airT, floated) {
    // flight: the air ends when the suit opens itself
    if (this.fl && this.fl.phase === 'float') return Math.max(0.2, (this.fl.autoS - this.s) / Math.max(10, this.speed));
    const ds = this.speed * TICK;
    let s = this.s;
    let y = h;
    let v = vy;
    let at = airT;
    let d0 = this.terrain.deckY(s, this.u);
    for (let i = 1; i <= 600; i++) {
      v -= airGravity(v, at, floated) * TICK;
      s += ds;
      const d1 = this.terrain.deckY(s, this.u);
      y += v * TICK + ds * this.refGrade - (d1 - d0);
      d0 = d1;
      at += TICK;
      if (y <= 0) return i * TICK;
    }
    return 600 * TICK;
  }

  _launchAir(vy, perfectPop = false, source = 'AIR', fromRail = false, jump = null) {
    this._clearManual();
    this.mode = 'air';
    this.vy = vy;
    // World-space air: vy stays relative to the take-off grade; the terrain then falls away or
    // rises under the rider (step-downs, landings, knuckles) instead of the air following it.
    this.refGrade = this.terrain.baseYSlope(this.s);
    this.airJump = jump;
    this.bossAir = null;
    this.popBufferT = 0;
    this.bossPopHeld = false;
    this.coyoteT = 0;
    this.airT = 0;
    this.spinDeg = 0;
    this.flipDeg = 0;
    this.accumSpinDeg = 0;
    this.accumFlipDeg = 0;
    this.flipCount = 0;
    this.grabbing = false;
    this.grabObj = null;
    this.grabT = 0;
    this.grabCount = 0;
    this.uberInAir = false;
    this.perfectPopAir = perfectPop;
    this.airFromRail = fromRail;
    this.stomping = false;
    // v2: board pre-wind — a hard carve at takeoff can wind up a faster spin the same way
    this._windUpEdge =
      this.handling === 2 && this.vehicle === 'board' && Math.abs(this.edge) >= TUNING_V2.windUpEdge
        ? Math.sign(this.edge)
        : 0;
    this.windUpActive = false;
    this._airSpinStarted = false;
    this.whipPeak = 0;
    if (this.vehicle === 'wing') {
      this.wingGamma = Math.asin(clamp(vy / Math.max(20, this.speed), -0.9, 0.9));
      this._wingVyOut = vy;
    }
    this.comboClock = Math.max(this.comboClock, PHYSICS.comboWindow);
    this.launchRampSlope = 0; // set by ramp launches, for the nose-up lip carry in the renderer
    if (this.air === 2) {
      this.airSource = source;
      this.airFloat = FLOAT_SOURCES.has(source);
      startAirTrick(this.airTrick, {
        vehicle: this.vehicle,
        h: this.h,
        vy,
        floated: this.airFloat,
        straight: this.vehicle === 'wing',
        predict: this._predictAirBound,
      });
    }
    this.emit('airStart', { vy, perfectPop, source });
  }

  /** Highest the wingsuit flies in the Rift at s (relative to the deck): below the rim, and under the ice arch. */
  _riftCeiling(s, line) {
    // never below the line itself (at the Out the line climbs back over the rim)
    let c = Math.max(Math.min(-8, line.h + 26), line.h + 8);
    const rift = this.terrain.riftAt(s);
    const a = rift && rift.arch;
    if (a) {
      const under = a.bottom - 8; // room for the chase camera under the arch too
      const smooth = (x) => x * x * (3 - 2 * x);
      let k = 0;
      if (s >= a.s0 - 90 && s < a.s0 - 20) k = smooth((s - (a.s0 - 90)) / 70);
      else if (s >= a.s0 - 20 && s <= a.s1) k = 1;
      else if (s > a.s1 && s < a.s1 + 40) k = 1 - smooth((s - a.s1) / 40);
      c = Math.min(c, c + (under - c) * k);
    }
    return Math.max(c, line.h + 3);
  }

  _stepAir(dt, ds, steer, pitch, holdingGrab, input, veh) {
    this.airT += dt;
    const chasm = this.terrain.getChasmInfo(this.s);
    // Deck height under the rider before this step's lateral move (world-space air)
    const deckPrev = this.terrain.deckY(this.s - ds, this.u);
    if (this._scrapeCd > 0) this._scrapeCd = Math.max(0, this._scrapeCd - dt);

    // 1. WINGSUIT FLIGHT PHYSICS — joyful soaring glide + Dive-to-Flare Slingshot + Proximity Heat!
    if (this.vehicle === 'wing' && this.handling === 2 && !(chasm.inChasm && this.riftLineFlight)) {
      // (the Rift keeps its flight-line model with either handling: see the branch below)
      this._stepWingFlightV2(dt, steer, pitch, chasm);
    } else if (this.vehicle === 'wing') {
      const targetVu = steer * veh.carveSpeed;
      this.vu += (targetVu - this.vu) * Math.min(1, dt * veh.carveResponse);
      // In the Rift the whole canyon is flyable, rim to rim; elsewhere the track width
      const wingHW = chasm.inChasm ? this.terrain.halfWidthAt(this.s) : TRACK.halfWidth;
      this.u = clamp(this.u + this.vu * dt, -wingHW + 1.2, wingHW - 1.2);

      // Responsive Riders Republic / Steep aerodynamic pitch flight!
      this.wingPitch += (pitch - this.wingPitch) * Math.min(1, dt * PHYSICS.wingPitchSpeed);
      const launchLift = this.wingLaunchAssistT > 0 ? 4.2 : 0;
      let neutralVy = this.boosting ? 2.4 + launchLift * 0.5 : -1.4 + launchLift;
      // In the Rift, neutral pitch flies the canyon's flight line: a smooth path that hugs the
      // floor at a pace the suit can follow (no yanking over ridges or down drops). Pitch moves
      // you off it; let go and you ease back onto it. A thermal raises the line for a moment.
      const line = chasm.inChasm ? this.terrain.riftLine(this.s) : null;
      if (line) {
        if (this.riftLiftT > 0) this.riftLiftT = Math.max(0, this.riftLiftT - dt);
        // Smooth sin² bump: the raised line swells and settles, never steps
        const lp = this.riftLiftT > 0 ? Math.sin(Math.PI * (1 - this.riftLiftT / RIFT_LIFT_T)) : 0;
        const lift = this.riftLiftTo * lp * lp;
        // Hold pitch and the line lets go (you fly); release and it eases you back onto it
        const holding = Math.abs(pitch) > 0.12;
        this.riftHoldT = holding ? Math.min(1, this.riftHoldT + dt * 5) : Math.max(0, this.riftHoldT - dt * 1.1);
        const pull = 1.8 * (1 - this.riftHoldT) + (lift > 0.5 ? 1.2 : 0);
        neutralVy = clamp(line.slope * this.speed + (line.h + lift - this.h) * pull, -24, lift > 0.5 ? 36 : 26);
      }
      let targetVy = neutralVy;
      if (line) {
        // Rift flight has real dive and climb. Dive: up to 32 m/s steeper than the line, and the
        // drop turns into speed. Climb: as much as your speed buys, and it spends that speed.
        // Pull out of a dive and the stored speed swoops you up (a smooth swell, not a snap).
        const p = this.wingPitch;
        const climbAuth = clamp((this.speed - 38) / 32, 0.12, 1.25);
        if (p < -0.02) targetVy = neutralVy + p * 32;
        else if (p > 0.02) targetVy = neutralVy + p * 20 * climbAuth;
        if (this.riftSwoopT > 0) {
          this.riftSwoopT = Math.max(0, this.riftSwoopT - dt);
          const k = Math.sin(Math.PI * (1 - this.riftSwoopT / 1.1));
          targetVy += k * k * (10 + this.riftSwoopPow * 12);
        }
        // Energy: vertical speed relative to the line trades with forward speed; drag settles
        // you back toward the Rift's cruise speed
        const rel = this.vy - line.slope * this.speed;
        // (the line descends the whole way, so the glide carries a little more than ground pace,
        // and a committed dive may run past the usual top speed)
        const cruise = (this.riftCruise || 76) + 6;
        this.speed += (-(GRAVITY * 1.2 * rel) / Math.max(30, this.speed) - (this.speed - cruise) * 0.3) * dt;
        this.speed = clamp(this.speed, PHYSICS.minSpeed + 12, PHYSICS.maxSpeed + 12);
      } else if (this.wingPitch > 0.02) {
        targetVy = neutralVy + this.wingPitch * (11.5 - neutralVy);
        this.speed = Math.max(PHYSICS.minSpeed + 6, this.speed - 10 * this.wingPitch * dt);
      } else if (this.wingPitch < -0.02) {
        targetVy = neutralVy + Math.abs(this.wingPitch) * (-16.0 - neutralVy);
        this.speed = Math.min(PHYSICS.maxSpeed, this.speed + 28 * Math.abs(this.wingPitch) * dt);
      }
      const vyLerp = line ? 4.2 : this.wingLaunchAssistT > 0 && pitch >= -0.1 ? 2.6 : 6.5;
      this.vy += (targetVy - this.vy) * Math.min(1, dt * vyLerp);
      this.vy = line ? clamp(this.vy, -42, this.riftLiftT > 0 ? 38 : 32) : clamp(this.vy, -18, 16);
      if (line) {
        // Soft ceiling: climbing tops out well below the rim (a high deploy dives in), so the
        // flight stays between the walls with the rings (not skimming the rim over solid ground).
        // Ahead of the ice arch the ceiling eases down under it, so you're guided beneath it.
        const over = this.h - this._riftCeiling(this.s, line);
        if (over > 0) this.vy = Math.min(this.vy, Math.max(-20, -over * 6));
      }
    }

    if (this.vehicle === 'wing') {
      const line = chasm.inChasm && (this.handling !== 2 || this.riftLineFlight) ? this.terrain.riftLine(this.s) : null;
      if (pitch < -0.22) {
        this.diveEnergy = Math.min(1, this.diveEnergy + dt * 1.75);
      } else if (pitch > 0.2 && this.diveEnergy >= 0.28) {
        // EXPLOSIVE DIVE-TO-FLARE SLINGSHOT!
        const power = this.diveEnergy;
        this.diveEnergy = 0;
        this.wingFlareBurstT = 1.15;
        if (line) {
          // In the Rift the swoop swells in over ~1 s (no vertical snap); the dive's speed pays for it
          this.riftSwoopT = 1.1;
          this.riftSwoopPow = power;
          this.speed = Math.min(PHYSICS.maxSpeed + 12, this.speed + 6);
        } else if (this.handling === 2) {
          // v2: the dive already banked the speed; the flare converts it into a big pull-up
          this.vy = clamp(Math.max(this.vy, 11 + power * 6), WING_V2.vyMin, WING_V2.vyMax);
          this.speed = Math.min(PHYSICS.maxSpeed, this.speed + 8);
          this.wingGamma = Math.asin(clamp(this.vy / Math.max(20, this.speed), -0.9, 0.9));
          this._wingVyOut = this.vy;
        } else {
          this.vy = clamp(Math.max(this.vy, 13.5 + power * 5.5), -18, 17.5);
          this.speed = Math.min(PHYSICS.maxSpeed, this.speed + 18);
        }
        this._addComboPoints(SCORING.wingFlare, 'SKY FLARE SLINGSHOT!', 1, 'flare');
        this._addBoost(0.25);
        this._addApex(0.14);
        this.emit('wingFlare', { power, speed: this.speed, vy: this.vy });
      } else {
        this.diveEnergy = Math.max(0, this.diveEnergy - dt * 0.2);
      }

      // Wing barrel roll on Grab! Only a deliberate grab: boosting (second finger) or holding jump while
      // steering the suit must not throw the flyer into a roll
      if (holdingGrab && (input.grabExplicit ?? true)) {
        if (!this.grabbing) {
          this.grabbing = true;
          this.grabObj = pickGrab('wing', steer, this.grabCount++);
          this.grabT = 0;
        }
        this.grabT += dt;
        this.spinDeg += 540 * dt;
        this.accumSpinDeg += 540 * dt;
      } else {
        this.grabbing = false;
        this.spinDeg *= Math.exp(-8 * dt);
      }

      // Wingsuit flight stays deck-relative (it glides the terrain). Inside the Rift the flight
      // line above steers it; the floor, walls and arch only matter if you touch them.
      this.h += this.vy * dt;
      const vd = this.terrain.voidDepth(this.s, this.u);
      const rift = chasm.inChasm && vd > 2 ? this.terrain.riftAt(this.s) : null;
      if (rift) this._riftContact(rift, vd, dt);
      // Clearance to the nearest surface below (floor in the Rift, the deck elsewhere)
      const clearance = this.h + vd;

      // PROXIMITY SKIMMING BONUS with escalating Proximity Heat (1× -> 4×)!
      const wallGap = rift ? this.terrain.riftWidthAt(this.s, this.h + rift.depth) - Math.abs(this.u - rift.uc) : 99;
      const nearWall = rift && this.h < -3 && wallGap < 3.2;
      if ((clearance >= PHYSICS.proximityMinH && clearance <= PHYSICS.proximityMaxH) || nearWall) {
        this.proximityActive = true;
        this.proximityT += dt;
        this.proximityHeat = Math.min(4, 1 + Math.floor(this.proximityT / 1.2));
        this.comboPts += Math.round(SCORING.proximityPerSec * this.proximityHeat * dt * (this.balance === 2 ? apexPerkMul(this, 'prox') : 1));
        this.comboClock = PHYSICS.comboWindow;
        this._addBoost(0.18 * dt);
        this._addApex(0.11 * dt);
        if (Math.floor(this.proximityT * 2) !== Math.floor((this.proximityT - dt) * 2)) {
          this.emit('proximity', { h: clearance, heat: this.proximityHeat, wall: !!nearWall });
        }
      } else {
        this.proximityActive = false;
        this.proximityT = Math.max(0, this.proximityT - dt * 2);
        this.proximityHeat = Math.max(1, 1 + Math.floor(this.proximityT / 1.2));
      }

      // Smooth wingsuit touchdown if descending onto solid snow/dirt (the rim counts)
      if (vd <= 2 && this.h <= -vd) {
        this.h = 0;
        this.vy = 0;
        this._finishLanding(true);
      }
      return;
    }

    // 2. GROUND-VEHICLE BIG AIR TRICK PHYSICS (Board / Ski / MTB Bike)
    this.proximityActive = false;

    // Off the Rift Exit: tap jump to open the suit whenever you like. It opens itself as you
    // fall through the flight line (or after 2.6 s), so nobody rides down into the canyon.
    if (this.riftFreefall) {
      this.riftFreefallT += dt;
      const line = this.terrain.riftLine(this.s);
      const want = this.popBufferT > 0 && this.airT > 0.12;
      const auto = this.riftFreefallT > 2.6 || (line && this.vy < 0 && this.h < line.h + 2);
      if (want || auto) {
        this.popBufferT = 0;
        this._autoDeploying = !want;
        this.swapVehicle('wing');
        this._autoDeploying = false;
        return;
      }
    }

    // Gentle mid-air lateral steering so player can line up landings & rails!
    const at = this.airTrick;
    const v2Rotating = this.air === 2 && (at.phase === 'rotating' || at.phase === 'finishing');
    // handling v2: sideways air speed scales with forward speed, so the line still bends at Nitro speed
    const v2 = this.handling === 2;
    const airLateral = v2 ? 13.5 * clamp(this.speed / 48, 1, 1.6) : 13.5;
    // air tricks v2: sideways control drops while the trick is turning, full again once it is spotted
    const airTargetVu = steer * airLateral * (v2Rotating ? AIR_V2.airLateralWhileRotating : 1);
    this.vu += (airTargetVu - this.vu) * Math.min(1, dt * 6.5);
    const airHW = chasm.inChasm ? this.terrain.halfWidthAt(this.s) : TRACK.halfWidth;
    this.u = clamp(this.u + this.vu * dt, -airHW + 1.2, airHW - 1.2);

    // v2 MTB: a down-swipe close to the ground is a PUMP into the landing, not a slam
    let stompPressed = !!input.stompPressed;
    if (v2 && stompPressed && this.vehicle === 'bike' && this.h <= TUNING_V2.pumpStompMaxH && this.vy < 0) {
      stompPressed = false;
      this._downFlickT = this.time;
    }

    // STOMP SLAM: Tap Down/S while descending & relatively upright -> slams down with shockwave & speed burst!
    if (this.air === 2) {
      // v2: stomp only once the trick is spotted (or in a straight air); it never rewrites the rotation
      // (a down-swipe inside the commit window is a frontflip, not a stomp)
      const canStomp = at.phase === 'spotted' || at.phase === 'straight' || at.phase === 'none';
      if (stompPressed && canStomp && this.airT > 0.25 && this.vy < 4 && !this.stomping) {
        this.stomping = true;
        this.vy = -34;
        this.emit('stompStart');
      }
    } else if (stompPressed && this.airT > 0.25 && this.vy < 4 && !this.stomping) {
      const flipErr = Math.abs(wrapAngleDeg(this.flipDeg));
      if (flipErr < 65) {
        this.stomping = true;
        this.vy = -34;
        this.flipDeg = 0;
        this.spinDeg = Math.round(this.spinDeg / 180) * 180;
        this.emit('stompStart');
      }
    }

    // Snappy arcade gravity: juicy rise, committed fall + gentle progressive downforce on long airs
    if (this.bossAir && !this.stomping) {
      // Boss float: one constant, lighter gravity solved at the lip (no fall multiplier, no
      // extra downforce), so the arc peaks at the tier's apex and comes down on its zone
      this.vy -= this.bossAir.g * dt;
    } else if (this.air === 2) {
      // v2: apex float on trick launches (kickers, thermal ramps): hang time without extra height
      this.vy -= airGravity(this.vy, this.airT, this.airFloat && !this.stomping) * dt;
    } else {
      const fallMul = this.vy < 0 ? PHYSICS.fallGravityMul : 1.0;
      const extraDown = this.airT > 1.15 ? (this.airT - 1.15) * 16 : 0;
      this.vy -= (GRAVITY * fallMul + extraDown) * dt;
    }
    // World-space air (air.js): the rider moves along the take-off grade line while the deck
    // under them follows the planned profile. On a uniform slope the two cancel exactly.
    const deckNow = this.terrain.deckY(this.s, this.u);
    this.h += this.vy * dt + ds * this.refGrade - (deckNow - deckPrev);
    if (this.bossAir && this.bossAir.tier === 'LEGEND') this._bossPerch(this.bossAir, dt);

    // Mid-air Spins (Left / Right) & Flips (Up / Down)
    const apexRotMul = this.apexActiveT > 0 ? 1.22 : 1.0;
    const railSpinMul = this.vehicle === 'board' && this.airFromRail ? 1.18 : 1.0;
    let rotating = false;
    // handling v2: ignore rotation for the first ticks of an air so a held carve/press can't leak into a spin/flip
    const rotLocked = v2 && this.airT < TICK * 2.5;
    if (this.air === 2) {
      const evs = stepAirTrick(at, { steer, pitch, prewind: !!input.prewind, recentred: !!input.recentred, stickHeld: !!input.stickHeld }, {
        dt,
        tick: this.tickCount,
        airT: this.airT,
        h: this.h,
        vy: this.vy,
        vehRates: { spinRate: veh.spinRate, flipRate: veh.flipRate },
        rateMul: apexRotMul * railSpinMul,
        stomping: this.stomping,
      });
      for (const ev of evs) {
        if (ev.type === 'commit') this.emit('trickCommit', { axis: ev.axis, dir: ev.dir, cap: at.capUnits, unit: at.unit });
        else if (ev.type === 'unit') this.emit('trickUnit', { units: ev.units, unit: at.unit, axis: at.axis, offAxis: at.offAxis });
        else if (ev.type === 'upgrade') this.emit('trickUpgrade', { offAxis: ev.offAxis });
        else if (ev.type === 'max') this.emit('trickMax', {});
        else if (ev.type === 'spotted') this.emit('trickSpotted', {});
      }
      const ang = derivedAngles(at);
      this.spinDeg = ang.spinDeg;
      this.flipDeg = ang.flipDeg;
    } else if (!this.stomping && !rotLocked) {
      if (Math.abs(steer) > 0.15) {
        let windUpMul = 1.0;
        if (v2 && !this._airSpinStarted) {
          this._airSpinStarted = true;
          if (this._windUpEdge !== 0 && Math.sign(steer) === this._windUpEdge && this.airT <= TUNING_V2.windUpWindow) {
            this.windUpActive = true;
            this.emit('windUp', { dir: this._windUpEdge });
          }
        }
        if (this.windUpActive) windUpMul = TUNING_V2.windUpSpinMul;
        const dSpin = -steer * veh.spinRate * apexRotMul * railSpinMul * windUpMul * dt;
        this.spinDeg += dSpin;
        this.accumSpinDeg += Math.abs(dSpin);
        rotating = true;
      }
      // v2 MTB: a pull-down while dropping onto the landing is the pump gesture (the thumb's flick also
      // pulls the stick down), so it must not start a front flip that turns the pump into a sketchy landing
      const pumpPrep = v2 && this.vehicle === 'bike' && this.vy < 0 && this.h <= TUNING_V2.pumpStompMaxH && pitch < 0;
      if (Math.abs(pitch) > 0.15 && !pumpPrep) {
        const dFlip = pitch * veh.flipRate * apexRotMul * dt;
        this.flipDeg += dFlip;
        this.accumFlipDeg += dFlip;
        this.flipCount = Math.trunc(this.accumFlipDeg / 315);
        rotating = true;
      }
    }

    if (v2 && this.vehicle === 'bike') {
      this.whipPeak = Math.max(this.whipPeak, Math.abs(wrapAngleDeg(this.spinDeg)));
    }

    // Style Grab holding
    // a bike mid spin/flip only takes rider-only grabs: whip/tailwhip/tabletop swing the frame edge-on and hide a wheel
    const rotatingNow = this.air === 2 ? at.phase === 'rotating' || at.phase === 'finishing' : rotating;
    if (holdingGrab && !this.stomping) {
      if (!this.grabbing) {
        this.grabbing = true;
        this.grabObj = pickGrab(this.vehicle, steer, this.grabCount++, { rotating: rotatingNow });
        this.grabT = 0;
        this.emit('grabStart', { name: this.grabObj.name });
      } else if (rotatingNow && isFrameGrab(this.vehicle, this.grabObj?.id)) {
        // the rotation started while a frame grab was held: swap to a rider-only grab
        this.grabObj = pickGrab(this.vehicle, steer, this.grabCount++, { rotating: true });
        this.emit('grabStart', { name: this.grabObj.name });
      }
      this.grabT += dt;
    } else if (this.grabbing) {
      this.grabbing = false;
    }

    // Forgiving Riders Republic-style auto-leveling when player releases rotation or nears touchdown
    if (this.air !== 2 && !rotating && this.vy < 3 && this.h < 8.5) {
      const targetSpin = Math.round(this.spinDeg / 180) * 180;
      const dsErr = targetSpin - this.spinDeg;
      this.spinDeg += clamp(dsErr, -PHYSICS.autoLevelRate * dt, PHYSICS.autoLevelRate * dt);

      const targetFlip = Math.round(this.flipDeg / 360) * 360;
      const dfErr = targetFlip - this.flipDeg;
      this.flipDeg += clamp(dfErr, -PHYSICS.autoLevelRate * dt, PHYSICS.autoLevelRate * dt);
    }

    // Catch low-air approaches into Kicker / Thermal Ramps so vehicles never clip through ramp geometry!
    for (const feat of this.course.features) {
      if ((feat.type !== 'kicker' && feat.type !== 'rings') || feat.triggered) continue;
      if (this.s >= feat.s && this.s <= feat.s + feat.length + 2 && Math.abs(this.u - feat.u) <= feat.width * 0.7) {
        const t = clamp((this.s - feat.s) / feat.length, 0, 1);
        const rampH = t * t * feat.lipHeight;
        if (this.h <= rampH + 0.85) {
          this.h = rampH;
          if (t >= 0.72) {
            feat.triggered = true;
            if (feat.boss && this.vehicle !== 'wing') {
              this._launchBoss(feat.boss, false);
              return;
            }
            const vy = feat.jump ? this._solveKickerVy(feat.jump, veh, false) : feat.launchVy * veh.kickerMul;
            this.vy = Math.max(this.vy, vy);
            this.refGrade = this.terrain.baseYSlope(this.s);
            this.airJump = feat.jump || null;
            if (this.air === 2) {
              this.airFloat = true;
              if (at.phase === 'window' || at.phase === 'straight' || at.phase === 'none') {
                // An ollie into a kicker: keep the "stick was centred" state, so a thumb already pushing
                // after the ollie still commits off the kicker (otherwise it had to come back to centre first)
                const keepNeutral = at.neutralSeen;
                this._logAir('caught by kicker');
                startAirTrick(at, { vehicle: this.vehicle, h: this.h, vy: this.vy, floated: true, predict: this._predictAirBound });
                at.neutralSeen = keepNeutral;
                this.airSource = 'KICKER (mid-air)';
                this.airT = 0;
              }
            }
            this.emit('kickerLaunch', { feature: feat.type });
            return;
          } else {
            this.vy = Math.max(this.vy, 6.5);
          }
        }
      }
    }

    // Mid-air magnetic Rail Transfer & Landing! (Generous Snowboard magnetism makes rail-to-rail transfers feel electric!)
    if (this.vy < 3.5 && this.h <= 4.6) {
      const isBoard = this.vehicle === 'board';
      const snapWidth = isBoard ? 4.8 : 3.8;
      const pullWidth = isBoard ? 6.6 : 5.0;
      for (const feat of this.course.features) {
        if (feat.type !== 'rail' || feat === this.activeRail) continue;
        if (this.s >= feat.s - 10 && this.s <= feat.sEnd - 2) {
          const railU = this._railUAt(feat, Math.max(feat.s, this.s));
          const du = railU - this.u;
          // Gentle magnetic homing pull as you approach or drop toward a transfer rail
          if (Math.abs(du) < pullWidth && this.vy < 2.0) {
            this.u += du * Math.min(1, dt * (isBoard ? 7.5 : 5.0));
          }
          if (
            this.vy < 2.2 &&
            this.s >= feat.s - 2.0 &&
            Math.abs(this.u - railU) < snapWidth &&
            this.h <= this._railHAt(feat, this.s) + 1.9 &&
            this.h >= this._railHAt(feat, this.s) - 1.3
          ) {
            this._awardAirTrick('clean');
            this._logAir('rail');
            this._enterRail(feat);
            return;
          }
        }
      }
    }

    // Dropping into the Rift corridor on a board, skis or bike: the wingsuit deploys and the
    // rider flies the corridor (no shield cost: the Rift is meant to be flown, not a trap)
    const vdAir = this.terrain.voidDepth(this.s, this.u);
    if (vdAir > 2 && this.h < -6) {
      this.swapVehicle('wing');
      this.vehicle = 'wing';
      this.mode = 'air';
      this.vy = Math.max(this.vy, -4);
      this.wingPitch = 0.2;
      this.wingLaunchAssistT = 0.6;
      this.emit('autoChute', { s: this.s });
      return;
    }

    // Touchdown on solid ground!
    if (this.h <= -vdAir) {
      this.h = -vdAir;
      this.vy = 0;
      const bossAir = this.bossAir;
      this.bossAir = null;
      if (bossAir && bossAir.boss.gap) {
        const gx = this.s - bossAir.boss.lipS;
        if (gx > bossAir.boss.gap.x0 - 1 && gx < bossAir.boss.gap.x1 + 1) {
          this._bossFail(bossAir);
          return;
        }
      }
      const grade = this._gradeLanding();
      this._finishLanding(false);
      this.h = 0;
      if (grade && this.mode === 'ground') this._applyLandingGrade(grade);
      if (bossAir) this._landBoss(bossAir, this.mode === 'ground');
    }
  }

  /** Own-vehicle cruise for this biome without Nitro or a lull: what the boss bands are measured against. */
  _bossCruise(surface, tier) {
    return paceTarget({ vehicle: this.vehicle, surface, tier, lull: false, boosting: false, apex: false }).cruise;
  }

  /**
   * The landing gauge (FEEL 6.2): from the pull-out to the bullseye, the boss speed bars read the
   * landing meter against the three zones' bands; it shows the latched zone for a moment after.
   */
  _updateFlightGauge(fl) {
    const on = fl.phase === 'wing' && this.s >= fl.pullS && (fl.tier == null || this.s < fl.bullS + 60);
    if (!on) {
      this.flightGauge = null;
      return;
    }
    const L = FLIGHT_LANDING;
    const ratio = Math.max(0, Math.min(1, (fl.landM || 0) / L.full));
    const tier = fl.tier || landingTier(fl.landM);
    this.flightGauge = {
      n: `flight${fl.lap}:${fl.b0}`, name: 'LANDING ZONE', ratio, min: 0, max: 1, flight: true,
      bands: [{ tier: 'ROOKIE', at: 0 }, { tier: 'PRO', at: L.bands.PRO }, { tier: 'LEGEND', at: L.bands.LEGEND }],
      tier, needsPop: false, latched: !!fl.tier,
    };
  }

  /** Windup gauge: where your speed sits against the tier bands (null away from a boss windup). */
  _updateBossGauge(surface, tier) {
    const b = this.bossJumps && this.mode === 'ground' && this.vehicle !== 'wing' ? this.course.bossAt?.(this.s) : null;
    if (!b || this.s > b.lipS) {
      this.bossGauge = null;
      return;
    }
    const cruise = this._bossCruise(surface, tier);
    const ratio = this.speed / cruise;
    const bands = b.tierNames.map((t) => ({ tier: t, at: BOSS_BANDS[t] }));
    const tierNow = pickTier(ratio, true, b.n);
    if (!this.bossGauge || this.bossGauge.n !== b.n) {
      // Race order among the built boss jumps (the Rift's wingsuit jumps 3, 7, 11 come later;
      // total becomes 12 when they exist)
      const order = Math.floor((b.n - 1) / 4) * 3 + [1, 2, 0, 3][(b.n - 1) % 4];
      this.emit('bossWindup', { n: b.n, name: b.name, finale: b.finale, order, total: 9, toLip: b.lipS - this.s, speed: this.speed });
    }
    this.bossGauge = { n: b.n, name: b.name, ratio, cruise, bands, tier: tierNow, needsPop: tierNow === 'LEGEND' || tierNow === 'APEX', toLip: b.lipS - this.s };
  }

  /**
   * Boss launch (PLAN 4.4): one kicker; your speed against your own cruise, plus the pop, picks the
   * tier, and the float is solved to peak at that tier's apex and land on its zone. Too slow for
   * ROOKIE and you are solved short, onto the knuckle.
   */
  _launchBoss(b, isPerfect) {
    const info = this.terrain.getBiomeInfo(this.s);
    const cruise = this._bossCruise(info.biome.surface, info.tier);
    const ratio = this.speed / cruise;
    const tier = pickTier(ratio, isPerfect, b.n);
    const z = tier ? b.zones[tier] : b.short;
    const lipSpeed = this.speed;
    const v = Math.max(8, this.speed * (tier || !b.gap ? bossKick(b.n).fwd : 1));
    const t = this.terrain;
    const u = this.u;
    const y0 = t.deckY(this.s, u) + this.h;
    const g0 = t.baseYSlope(this.s);
    const X = b.lipS + z.x - this.s;
    // Drop measured on the real ground, against the approach line through the launch point
    const H = y0 + g0 * X - t.groundY(b.lipS + z.x, u);
    let sol = solveBossLaunch(v, X, z.apex, H);
    if (!tier && b.gap) {
      // Too slow for the gap: a plain pop off the lip, and down you go
      sol = { vy: Math.sqrt(2 * GRAVITY * z.apex), g: GRAVITY, apex: z.apex, T: 0, v };
    }
    this._launchAir(sol.vy, isPerfect, 'BOSS JUMP', false, null);
    // Steep kick: forward speed traded for height in the air, given back on landing. Arc-first:
    // the solve may change the air speed so every vehicle flies the designed arc (AUDIT 3.3)
    this.speed = sol.v;
    this.bossAir = { boss: b, tier, g: sol.g, ratio, perfect: isPerfect, cruise, T: sol.T || 2, apex: sol.apex, lipSpeed };
    this.emit('bossLaunch', { n: b.n, name: b.name, tier, ratio, perfect: isPerfect, apex: sol.apex, airT: sol.T });
  }

  /**
   * Into the gap: a wipeout, and you come back up on the far rim (about 3 s lost with the
   * wipeout slide), never the race (PLAN 8.4).
   */
  _bossFail(air) {
    const b = air.boss;
    this.airJump = null;
    this.lastBoss = { n: b.n, tier: null, aimed: air.tier, x: this.s - b.lipS, points: 0, clean: false, fell: true };
    this.emit('bossLanding', { n: b.n, name: b.name, tier: null, aimed: air.tier, points: 0, boost: false, clean: false, fell: true, failText: b.gap.fail });
    this.s = b.lipS + b.gap.x1 + 4;
    this.h = 0;
    this.vy = 0;
    this.speed = Math.min(this.speed, 30);
    this._triggerWipeout(`${b.gap.fail || 'INTO THE CANYON'}!`);
  }

  /**
   * Perch (boss.js bossPerch): a LEGEND flight comes down onto the landmark's deck, rides across
   * it and leaves its far edge onto the end of the landing. Caught only when falling and within
   * `catch` metres above the deck top. The catch is swept: a fast rider falls more than a metre a
   * tick late in the arc, so one who was above the deck last tick, or is below it by no more than
   * this tick's fall, is caught too. A flat deck is left level with a pop; a deck with `endH`
   * is left along its slope (plus the pop), so the hop to the landing is short.
   */
  _bossPerch(air, dt = TICK) {
    const b = air.boss;
    const t = this.terrain;
    if (air.perchDeck === undefined) {
      air.perchDeck = bossPerchDeck(b, t);
      air.perch = bossPerch(b.n);
    }
    const d = air.perchDeck;
    if (!d || air.perchDone) return;
    const p = air.perch;
    const x = this.s - b.lipS;
    const topAt = (xx) => d.y0 + ((d.y1 - d.y0) * Math.max(0, Math.min(1, (xx - d.x0) / (d.x1 - d.x0))));
    if (!air.perched) {
      const dy = t.deckY(this.s, this.u) + this.h - topAt(x);
      const prevDy = air.prevDy;
      air.prevDy = dy;
      if (x < d.x0 || x > d.x1 || this.vy > 0 || this.stomping) return;
      // a safety check: after the arc-first solve every LEGEND flight crosses the near edge at
      // the deck height, so this only refuses a rider who is well above it or already below it
      const fall = Math.abs(this.vy + this.refGrade * this.speed) * dt;
      const crossed = prevDy !== undefined && prevDy >= 0;
      if (dy > p.catch || (dy < -2 - fall && !crossed)) return;
      air.perched = true;
      this.vy = 0;
      this._addComboPoints(p.points, p.label, 1);
      this.emit('bossPerch', { n: b.n, name: b.name, points: p.points, label: p.label });
    }
    if (x < d.x1) {
      // riding the deck: held on its top
      this.h = topAt(x) - t.deckY(this.s, this.u);
      this.vy = 0;
      return;
    }
    // off the far edge at full gravity (a float would carry you far past the landing)
    air.perchDone = true;
    if (p.float) {
      // float on down to the LEGEND zone (bossPerchFloat)
      const sol = bossPerchFloat(b, t, x, topAt(d.x1), this.speed, this.refGrade);
      this.vy = sol.vy;
      this.speed = sol.v;
      air.g = sol.g;
      this.emit('bossPerchOff', { n: b.n });
      return;
    }
    if (p.endH === undefined) {
      this.vy = p.pop;
    } else {
      // along the deck: vy is relative to the take-off line, so take its grade back out
      const k = (d.y1 - d.y0) / (d.x1 - d.x0);
      this.vy = (k - this.refGrade) * this.speed + p.pop;
    }
    air.g = GRAVITY;
    this.emit('bossPerchOff', { n: b.n });
  }

  /** Boss touchdown: the zone you land in is the tier you earn (PLAN 10.1). */
  _landBoss(air, clean) {
    const b = air.boss;
    const x = this.s - b.lipS;
    if (air.lipSpeed) this.speed = Math.max(this.speed, air.lipSpeed * (clean ? 1 : 0.6));
    // a perched LEGEND flight pays LEGEND wherever the hop comes down
    const tier = clean ? (air.perched ? 'LEGEND' : tierAtX(b, x)) : null;
    const fx = tier ? BOSS_REWARDS[tier] : null;
    if (fx && fx.points) this._addComboPoints(fx.points, `${b.name} ${fx.label}`, 1);
    if (fx && fx.boost) {
      this.bossBoostCruise = air.cruise;
      this.bossBoostT = BOSS_BOOST_T;
      const perchBoost = air.perched && clean ? air.perch.boost : 0;
      this.speed = Math.min(PHYSICS.maxSpeed, Math.max(this.speed, air.cruise * (1 + fx.boost + perchBoost)));
    }
    this.lastBoss = { n: b.n, tier, aimed: air.tier, x, points: fx ? fx.points : 0, clean, perched: !!air.perched };
    this.emit('bossLanding', { n: b.n, name: b.name, tier, aimed: air.tier, points: fx ? fx.points : 0, boost: !!(fx && fx.boost), clean, perched: !!air.perched });
  }

  /** Speed-solved kicker launch (PLAN 6.4): the lip gives the vy that lands on the designed
   *  touchdown at this speed, clamped to the jump's speed band, with each vehicle's flavour. */
  _solveKickerVy(jump, veh, isPerfect) {
    // Below the band (an off-biome vehicle, say a board in the dirt canyon) the kicker still
    // carries you to the landing, with a floatier, higher arc, down to half the band floor
    const v = clamp(this.speed, jump.band[0] * 0.5, jump.band[1]);
    const u = this.u;
    const t = this.terrain;
    const y0 = t.deckY(this.s, u) + this.h;
    let vy = solveLaunchVy((s) => t.groundY(s, u), this.s, y0, t.baseYSlope(this.s), v, jump.targetS);
    if (jump.vyRange) vy = Math.min(vy, jump.vyRange[1] * 2.0);
    // Board and wing pop a touch deeper, bike and ski a touch flatter: same sweet zone
    vy *= 1 + (veh.kickerMul - 1) * 0.2;
    if (isPerfect) vy *= 1.02;
    return vy;
  }

  /** Grade a touchdown against the jump the rider launched from (null when not a designed jump). */
  _gradeLanding() {
    const j = this.airJump;
    this.airJump = null;
    if (!j || this.s < j.lipS || this.s > j.exitS + 40) return null;
    return gradeLanding(j, this.s);
  }

  _applyLandingGrade(grade) {
    const fx = LANDING_GRADES[grade];
    this.lastLandingGrade = grade;
    if (!fx) return;
    if (fx.speedMul !== 1) this.speed = clamp(this.speed * fx.speedMul, PHYSICS.minSpeed, PHYSICS.maxSpeed);
    if (fx.speedAdd) this.speed = Math.min(PHYSICS.maxSpeed, this.speed + fx.speedAdd);
    if (fx.points) this._addComboPoints(fx.points, fx.label, fx.mult || 0);
    if (fx.boost) this._addBoost(fx.boost);
    this.emit('landingGrade', { grade, label: fx.label });
  }

  /** Wingsuit contact with the Rift floor and walls: a scrape costs speed, never a crash. */
  _riftContact(rift, vd, dt) {
    let scraped = false;
    if (this.h < -vd + 0.8) {
      this.h = -vd + 0.8;
      this.vy = Math.max(this.vy, 3.5);
      scraped = true;
    }
    if (this.h < -1.5) {
      // Sloped walls: past the canyon's width at this height, ease back toward the middle
      const lim = this.terrain.riftWidthAt(this.s, this.h + rift.depth) - 1.1;
      const du = this.u - rift.uc;
      if (Math.abs(du) > lim) {
        this.u = rift.uc + Math.sign(du) * Math.max(0, lim);
        this.vu = -Math.sign(du) * Math.min(Math.abs(this.vu), 2);
        scraped = true;
      }
    }
    // Ice arch: a natural bridge from its underside up to the rim. Thread it underneath.
    const a = rift.arch;
    if (a && this.s >= a.s0 && this.s <= a.s1) {
      if (this.h > a.bottom - 1.2 && this.h < 0.5) {
        this.h = a.bottom - 1.2;
        this.vy = Math.min(this.vy, -2);
        scraped = true;
        for (const ar of this.course.arches) if (Math.abs(ar.s0 - a.s0) < 1) ar.hit = true;
      }
      if (this.s >= a.s1 - 1.5) {
        for (const ar of this.course.arches) {
          if (ar.passed || Math.abs(ar.s0 - a.s0) > 1) continue;
          ar.passed = true;
          if (!ar.hit && this.h < a.bottom) {
            this._addComboPoints(SCORING.ringPass * 2, 'THREADED THE ARCH!', 1, 'sky');
            this._addBoost(0.3);
            this._addApex(0.2);
            this.emit('archThread', { arch: ar });
          }
        }
      }
    }
    if (scraped) {
      this.speed = Math.max(PHYSICS.minSpeed + 6, this.speed - 22 * dt);
      if (this._scrapeCd <= 0) {
        this._scrapeCd = 0.6;
        this.emit('riftScrape', { s: this.s });
      }
    }
  }

  /**
   * v2 wingsuit flight: the stick sets body attitude (with inertia), the flight path follows it,
   * and speed trades against climb (dive = speed, pull-up = height, too slow = stall).
   */
  _stepWingFlightV2(dt, steer, pitch, chasm) {
    const W = WING_V2;
    const V = Math.max(20, this.speed);

    // Reconcile external vertical kicks (thermals, rings, launches, rescues) into the flight path
    if (Math.abs(this.vy - this._wingVyOut) > 0.5) {
      this.wingGamma = Math.asin(clamp(this.vy / V, -0.9, 0.9));
    }

    // Bank first, then turn: sideways speed follows the bank, not the raw stick
    this.wingBank += clamp(steer - this.wingBank, -W.bankRate * dt, W.bankRate * dt);
    const latScale = clamp(V / W.lateralRef, 0.75, 1.25);
    const targetVu = this.wingBank * W.lateralSpeed * latScale;
    this.vu += (targetVu - this.vu) * Math.min(1, dt * W.lateralResponse);
    this.u = clamp(this.u + this.vu * dt, -TRACK.halfWidth + 1.2, TRACK.halfWidth - 1.2);

    // Stall: pull too long and the suit runs out of speed. Below stallSpeed the nose drops hard
    // and the stick's up-authority is gone until speed recovers (hysteresis = a clear, readable stall).
    if (!this.wingStalling && V < W.stallSpeed) {
      this.wingStalling = true;
      this.emit('wingStall', { speed: V });
    } else if (this.wingStalling && V > W.stallSpeed + W.stallRecover) {
      this.wingStalling = false;
    }
    // Pre-stall buffet: up-authority fades as speed approaches the stall
    const buffet = this.wingStalling ? 1 : clamp((W.stallSpeed + W.stallSoft - V) / W.stallSoft, 0, 1);

    // Body attitude chases the stick at a limited rate (the suit has mass)
    const stickPitch = pitch > 0 ? pitch * (1 - buffet * 0.5) : pitch;
    this.wingPitch += clamp(stickPitch - this.wingPitch, -W.attitudeRate * dt, W.attitudeRate * dt);

    let gammaTarget =
      W.gammaTrim +
      (this.wingPitch >= 0 ? this.wingPitch * W.gammaUp : this.wingPitch * W.gammaDown) -
      Math.abs(this.wingBank) * W.turnSink -
      clamp((this.wingTargetTop - V) / Math.max(1, this.wingTargetTop), 0, 1) * W.speedStab;
    if (this.boosting && this.wingPitch >= -0.1) gammaTarget += W.boostLift;
    if (this.wingStalling) gammaTarget = Math.min(gammaTarget, -W.stallDrop);
    if (this.wingLaunchAssistT > 0) gammaTarget = Math.max(gammaTarget, W.launchLiftGamma);
    this.wingGamma += (gammaTarget - this.wingGamma) * (1 - Math.exp(-W.gammaResponse * dt));

    // Energy trade around the trim glide: climbing costs speed, diving banks it. Above the
    // cruise/boost ceiling drag bites hard; below it only a weak glide restore (or the rocket)
    // brings speed back, so a sustained unpowered climb ends in a stall.
    const topSpeed = this.wingTargetTop || V;
    // (launch / thermal assist lift is free: it comes from the kick, not from the suit's speed)
    const energyGamma = this.wingLaunchAssistT > 0 ? Math.min(this.wingGamma, W.gammaTrim) : this.wingGamma;
    let accel = -W.energyG * (Math.sin(energyGamma) - Math.sin(W.gammaTrim));
    if (V > topSpeed) accel -= W.drag * (V - topSpeed);
    else if (this.boosting || this.apexActiveT > 0) accel += W.thrust;
    else accel += W.dragLo * (topSpeed - V) * clamp(1 - Math.max(0, this.wingPitch) / 0.35, 0, 1);
    this.speed = clamp(this.speed + accel * dt, PHYSICS.minSpeed, PHYSICS.maxSpeed);

    this.vy = clamp(this.speed * Math.sin(this.wingGamma), W.vyMin, W.vyMax);
    this._wingVyOut = this.vy;
  }

  _finishLanding(isWingsuit) {
    this.riftFreefall = false;
    if (isWingsuit) {
      this.mode = 'ground';
      if (this.grabT > 0.1 || this.uberInAir) {
        this._awardAirTrick('clean');
      }
      this.spinDeg = 0;
      this.flipDeg = 0;
      this.wingPitch = 0;
      this.wingBank = 0;
      if (this.handling === 2) this._syncHeadingFromVu();
      this.emit('landClean', { stomped: false, wing: true });
      // v2: the game put you in the wingsuit (chasm deploy or auto-chute), so touchdown hands your gear back
      if (this.air === 2 && this.chuteFrom) {
        const back = this.chuteFrom;
        this.chuteFrom = '';
        this.swapVehicle(back);
      }
      return;
    }

    if (this.air === 2) {
      this._finishLandingV2();
      return;
    }
    const v2 = this.handling === 2;

    const flipErr = Math.abs(wrapAngleDeg(this.flipDeg));
    // ALL ground vehicles (Board, Ski, AND MTB Bike) can land forward (0°) OR switch/fakie (180°)!
    const rawSpinMod = ((this.spinDeg % 180) + 180) % 180;
    const spinErr = Math.min(rawSpinMod, 180 - rawSpinMod);
    const wrappedSpin = wrapAngleDeg(this.spinDeg);
    const landedSwitch = Math.abs(wrappedSpin) > 110 && this.accumSpinDeg >= 120;

    // Only a genuinely upside-down FLIP can cause a crash; yaw/air-steering NEVER wipes you out!
    if (flipErr > PHYSICS.sketchyLandingDeg && this.airT > 0.35 && this.apexActiveT <= 0) {
      this._triggerWipeout('BAD LANDING!');
      return;
    }

    const isClean = (flipErr <= PHYSICS.cleanLandingDeg && spinErr <= 54) || this.apexActiveT > 0;
    const quality = isClean ? 'clean' : 'sketchy';
    this.mode = 'ground';
    this.spinDeg = 0;
    this.flipDeg = 0;
    if (v2) this._syncHeadingFromVu();

    // v2 MTB WHIP: swing the bike sideways in the air and bring it back straight before touchdown
    if (
      v2 &&
      isClean &&
      this.vehicle === 'bike' &&
      this.whipPeak >= TUNING_V2.whipMin &&
      this.whipPeak <= TUNING_V2.whipMax &&
      Math.abs(wrappedSpin) < TUNING_V2.whipLandMax
    ) {
      const pts = Math.round(TUNING_V2.whipPts * (VEHICLES.bike.grabBonus || 1));
      this._addComboPoints(pts, 'MOTO WHIP!', 1, 'pump');
      this.emit('bikeWhip', { peak: this.whipPeak, points: pts });
    }
    this.whipPeak = 0;

    // Smooth visual auto-revert when landing backwards (switch / fakie) so momentum never breaks!
    if (landedSwitch) {
      this.fakieT = 0.55;
      this.fakieYaw = (wrappedSpin >= 0 ? 1 : -1) * Math.PI;
    }

    this._awardAirTrick(quality);

    let bikePerfectPump = false;
    if (quality === 'clean') {
      if (this.stomping) {
        this.stompChain = Math.min(4, this.stompChain + 1);
        this.speed = Math.min(PHYSICS.maxSpeed, this.speed + 10);
        this._addBoost(0.18);
        this.emit('stomp', { chain: this.stompChain });
      } else if (this.vehicle === 'bike') {
        this.stompChain = 0;
        if (v2) {
          // Timed PUMP: flick down just before (or right as) the wheels touch
          if (this.time - this._downFlickT <= TUNING_V2.pumpEarly + 1e-9) {
            bikePerfectPump = true;
            this.speed = Math.min(PHYSICS.maxSpeed, this.speed + TUNING_V2.pumpPerfectSpeed);
          } else {
            this.speed = Math.min(PHYSICS.maxSpeed, this.speed + TUNING_V2.pumpPlainSpeed);
            this._pumpWindowT = TUNING_V2.pumpLate;
          }
        } else {
          this.speed = Math.min(PHYSICS.maxSpeed, this.speed + 7);
        }
      } else {
        this.stompChain = 0;
        this.speed = Math.min(PHYSICS.maxSpeed, this.speed + 3.5);
      }

      // MTB Downhill Pump Boost on any clean landing!
      if (this.vehicle === 'bike') {
        if (this.stomping) {
          this.speed = Math.min(PHYSICS.maxSpeed, this.speed + 7);
        }
        if (bikePerfectPump) {
          const pts = Math.round(SCORING.bikePump * 1.5);
          this._addComboPoints(pts, 'PERFECT PUMP!', 1, 'pump');
          this._addBoost(0.14);
          this.emit('perfectPump', { speed: this.speed, bonus: pts });
        } else {
          this._addComboPoints(SCORING.bikePump, 'PUMP BOOST!', 0, 'pump');
          this._addBoost(0.10);
        }
        this.emit('bikePump', { speed: this.speed, bonus: SCORING.bikePump, perfect: bikePerfectPump });
      }
      this.emit('landClean', { stomped: this.stomping });
    } else {
      this.stompChain = 0;
      this.speed = Math.max(PHYSICS.minSpeed, this.speed * 0.84);
      this.emit('landSketchy');
    }

    this.stomping = false;
    this.grabbing = false;
    this.uberInAir = false;
  }

  /** Input debug: remember how this air went (shown by ?inputdebug=1). */
  _logAir(result) {
    if (this.air !== 2) return;
    const at = this.airTrick;
    this.airLog.unshift({
      source: this.airSource || 'AIR',
      vehicle: at.vehicle,
      air: this.airT,
      predicted: at.predictedAir,
      windowEnd: at.windowEnd,
      axis: at.axis,
      dir: at.dir,
      offAxis: at.offAxis,
      units: at.unit ? Math.floor((at.angle + 0.001) / at.unit) : 0,
      unit: at.unit,
      commitT: at.commitT,
      neutralAtT: at.neutralAtT,
      pushReject: at.pushReject,
      pushRejectT: at.pushRejectT,
      latePushT: at.latePushT,
      prewind: at.prewind,
      straight: at.phase === 'straight' && at.commitT < 0 && at.pushRejectT < 0 && at.latePushT < 0 && at.neutralAtT < 0,
      result,
    });
    if (this.airLog.length > 8) this.airLog.length = 8;
  }

  /** v2 touchdown: grade the orientation (PLAN.md section 7), then pay or punish. */
  /**
   * v2: the rider comes down through deck height over a chasm on a ground vehicle. A finished (or straight) air
   * is graded and paid like a landing, then the wingsuit deploys and flies on with no wipeout. A rotation still
   * mid-unit is a bail: the rider keeps falling into the auto-chute wipeout as before. Returns true when caught.
   */
  /**
   * v2: judge and pay the air as the wingsuit opens over the Rift (the deploy is the "landing").
   * A trick still mid-rotation never wipes you out here: the suit catches you, it just doesn't pay.
   */
  _payAirV2OnDeploy() {
    const at = this.airTrick;
    if (at.phase === 'none') return; // already judged this air
    const g = gradeTrickLanding(at, { grabbing: this.grabbing });
    let grade = g.grade;
    if (this.apexActiveT > 0 && (grade === 'bail' || grade === 'sketchy')) grade = 'clean';
    if (grade === 'bail') {
      this._logAir('bail (deploy)');
      this.perfectChain = 0;
      this.lastLandingGrade = 'bail';
      this.emit('landGrade', { grade: 'bail', err: g.err });
      at.phase = 'none';
      return;
    }
    const rotated = at.axis !== '' && at.angle >= 90;
    let extraMul = 1;
    if (grade === 'perfect') {
      if (rotated) this.perfectChain = Math.min(Math.round(AIR_V2.perfectChainMax / AIR_V2.perfectChainStep), this.perfectChain + 1);
      extraMul = AIR_V2.perfectMul * (1 + Math.max(0, this.perfectChain - 1) * AIR_V2.perfectChainStep);
    } else if (grade !== 'clean') {
      this.perfectChain = 0;
    }
    this.lastLandingGrade = grade;
    this._logAir(`${grade} -> wingsuit`);
    const quality = grade === 'sketchy' ? 'sketchy' : 'clean';
    if (rotated || this.grabT > 0.1) this._awardAirTrick(quality, { extraMul, perfect: grade === 'perfect', switchLanding: false });
    this.emit('landGrade', { grade, err: g.err, chain: this.perfectChain, chasm: true });
    if (grade === 'perfect' && rotated) this._addBoost(0.12);
    this.spinDeg = 0;
    this.flipDeg = 0;
    this.grabbing = false;
    at.phase = 'none';
    // this air is paid: clear it so the wingsuit touchdown can't pay the same trick or grab again
    at.axis = '';
    at.angle = 0;
    this.accumSpinDeg = 0;
    this.accumFlipDeg = 0;
    this.flipCount = 0;
    this.grabObj = null;
    this.grabT = 0;
    this.grabCount = 0;
    this.uberInAir = false;
    this.emit('chasmDeploy', { grade });
  }

  _finishLandingV2() {
    const at = this.airTrick;
    const g = gradeTrickLanding(at, { grabbing: this.grabbing });
    let grade = g.grade;
    if (this.apexActiveT > 0 && (grade === 'bail' || grade === 'sketchy')) grade = 'clean'; // APEX forgives, as today
    if (grade === 'bail' && this.airT > 0.35) {
      this._logAir('bail');
      this.perfectChain = 0;
      this.lastLandingGrade = 'bail';
      this.emit('landGrade', { grade: 'bail', err: g.err });
      at.phase = 'none';
      this._triggerWipeout('BAD LANDING!');
      return;
    }
    if (grade === 'bail') grade = 'sketchy';

    this.mode = 'ground';
    this.spinDeg = 0;
    this.flipDeg = 0;
    if (this.handling === 2) this._syncHeadingFromVu(); // ride on from the landing line, not the pre-takeoff turn
    if (g.switchLanding) {
      this.fakieT = 0.55;
      this.fakieYaw = (at.dir >= 0 ? -1 : 1) * Math.PI;
    }

    const rotated = at.axis !== '' && at.angle >= 90;
    let extraMul = 1;
    if (grade === 'perfect') {
      // Chain perfect landings (only rotation tricks extend the chain)
      if (rotated) this.perfectChain = Math.min(Math.round(AIR_V2.perfectChainMax / AIR_V2.perfectChainStep), this.perfectChain + 1);
      extraMul = AIR_V2.perfectMul * (1 + Math.max(0, this.perfectChain - 1) * AIR_V2.perfectChainStep);
    } else if (grade !== 'clean') {
      this.perfectChain = 0;
    }
    this.lastLandingGrade = grade;
    this._logAir(grade);
    const quality = grade === 'sketchy' ? 'sketchy' : 'clean';
    this._awardAirTrick(quality, { extraMul, perfect: grade === 'perfect', switchLanding: g.switchLanding });

    if (quality === 'clean') {
      if (this.stomping) {
        this.stompChain = Math.min(4, this.stompChain + 1);
        this.speed = Math.min(PHYSICS.maxSpeed, this.speed + 10);
        this._addBoost(0.18);
        this.emit('stomp', { chain: this.stompChain });
      } else if (this.vehicle === 'bike') {
        this.stompChain = 0;
        this.speed = Math.min(PHYSICS.maxSpeed, this.speed + 7);
      } else {
        this.stompChain = 0;
        this.speed = Math.min(PHYSICS.maxSpeed, this.speed + 3.5);
      }
      if (this.vehicle === 'bike') {
        if (this.stomping) this.speed = Math.min(PHYSICS.maxSpeed, this.speed + 7);
        this._addComboPoints(SCORING.bikePump, 'PUMP BOOST!', 0, 'pump');
        this._addBoost(0.1);
        this.emit('bikePump', { speed: this.speed, bonus: SCORING.bikePump });
      }
      if (grade === 'perfect' && rotated) {
        this._addBoost(0.12);
        this.speed = Math.min(PHYSICS.maxSpeed, this.speed + 2);
      }
      this.emit('landClean', { stomped: this.stomping, perfect: grade === 'perfect' && rotated });
    } else {
      this.stompChain = 0;
      this.speed = Math.max(PHYSICS.minSpeed, this.speed * 0.88);
      this.emit('landSketchy');
    }
    this.emit('landGrade', { grade: rotated ? grade : grade === 'sketchy' ? 'sketchy' : 'clean', err: g.err, chain: this.perfectChain });

    at.phase = 'none';
    this.stomping = false;
    this.grabbing = false;
    this.uberInAir = false;
  }

  _awardAirTrick(quality, v2 = null) {
    if (this.air === 2 && this.vehicle !== 'wing' && this.airTrick.axis) {
      // v2: points and names come from completed units, never accumulated degrees
      const sum = trickSummary(this.airTrick);
      this.accumSpinDeg = sum.spinDeg;
      this.flipCount = sum.flips;
      this.v2TrickName = formatTrickV2(sum, this.airTrick.vehicle);
      // an off-axis spin that never goes upside down (bike cork 360, flat 360) has no flip to score: style bonus
      this.v2StyleMul = sum.offAxis && !sum.flips && sum.spinDeg >= 360 ? AIR_V2.offAxisStyleMul : 1;
    } else {
      this.v2TrickName = '';
      this.v2StyleMul = 1;
    }
    const tweaked = this.grabT >= 0.45;
    const sig = `${this.vehicle}_${Math.round(this.accumSpinDeg / 180)}_${this.flipCount}_${this.grabObj?.id || ''}`;
    const { freshness, mul: freshMul } = this.fresh.evaluate(
      this.accumSpinDeg >= 140 || this.flipCount !== 0 || this.grabObj ? sig : ''
    );

    const isRailSpinOut = this.vehicle === 'board' && this.airFromRail && this.accumSpinDeg >= 140;
    const res = scoreAirTrick({
      vehicleId: this.vehicle,
      spinDeg: this.accumSpinDeg,
      flipCount: this.flipCount,
      grabName: this.grabObj?.name || '',
      grabDuration: this.grabT,
      tweaked,
      uberDone: this.uberInAir,
      perfectPop: this.perfectPopAir,
      stomped: this.stomping,
      railSpinOut: isRailSpinOut,
      landingQuality: quality,
      freshMul,
      nameOverride: this.v2TrickName || '',
      extraMul: (v2?.extraMul || 1) * (this.v2StyleMul || 1),
      perfect: !!v2?.perfect,
    });

    this.airFromRail = false;
    if (res.points <= 0) return;

    this.tricksLanded++;
    const multAdd =
      (Math.abs(this.flipCount) >= 1 ? 1 : 0) +
      (this.accumSpinDeg >= 300 ? 1 : 0) +
      (this.grabObj ? 1 : 0) +
      (isRailSpinOut ? 1 : 0) +
      (v2?.perfect ? 1 : 0) +
      (this.uberInAir ? 3 : 0);

    this._addComboPoints(res.points, res.title, Math.max(1, multAdd), 'trick');

    // Check Live Call progress for 540°+ Spin
    const landedSpinDeg = Math.round(Math.abs(this.accumSpinDeg) / 180) * 180;
    if (landedSpinDeg >= 540) {
      this._progressLiveCall('SPIN_540', 1);
    }

    if (isRailSpinOut) {
      this.emit('railSpinOut', { spinDeg: landedSpinDeg, bonus: SCORING.railSpinOut });
    }

    // Feed Boost & APEX meters proportionally!
    this._addBoost(clamp(res.points / 5500, 0.06, 0.38));
    if (this.apexActiveT <= 0) {
      this._addApex(clamp(res.points / 4200, 0.06, 0.34));
    }

    // Landing an ÜBER Trick during APEX Overdrive repairs +1 lost Flow Shield!
    if (this.uberInAir && !this.uberRepairedThisApex && this.shields < PHYSICS.maxShields) {
      this.uberRepairedThisApex = true;
      this.shields++;
      this.emit('shieldRepair', { shields: this.shields, source: 'ÜBER TRICK!' });
    }

    if (res.points > this.bestTrickPts) {
      this.bestTrickPts = res.points;
      this.bestTrickName = res.title;
    }

    this.emit('trickLanded', {
      title: res.title,
      points: res.points,
      freshness,
      quality,
      uber: this.uberInAir,
      comboPts: this.comboPts,
      comboMult: this.comboMult,
    });
  }

  _checkWorldInteractions(prevS, dt) {
    const canSmash =
      this.getVehicleSpec().smashNatural || this.boosting || this.apexActiveT > 0;

    // 1. Check 3-Feature Rings, Smash Crates, and Pipe Stars!
    for (const feat of this.course.features) {
      if (feat.sEnd < this.s - 10 || feat.s > this.s + 25) continue;

      if (feat.type === 'rings' && feat.rings) {
        for (const ring of feat.rings) {
          if (ring.collected) continue;
          if (prevS <= ring.s + 3 && this.s >= ring.s - 3) {
            const du = this.u - ring.u;
            const dh = this.h - ring.h;
            if (Math.hypot(du, dh) <= ring.radius + 1.8) {
              ring.collected = true;
              this.ringsPassed++;
              this._addComboPoints(SCORING.ringPass, 'SKY RING!', 1, 'ring');
              this._addBoost(0.22);
              this._addApex(0.16);
              this.speed = Math.min(PHYSICS.maxSpeed, this.speed + 6);
              this.vy = Math.max(this.vy, 6.5); // gentle lift through each ring!
              this._progressLiveCall('RINGS_2', 1);
              this.emit('ringPass', { ring });
            }
          }
        }
      }

      if (feat.type === 'smash' && feat.crates) {
        for (const crate of feat.crates) {
          if (crate.smashed) continue;
          if (Math.abs(this.s - crate.s) < 2.6 && Math.abs(this.u - crate.u) < 2.4 && this.h < 2.2) {
            if (canSmash) {
              crate.smashed = true;
              this.cratesSmashed++;
              let pts = SCORING.smashCrate;
              let label = crate.isRepairShard ? 'REPAIR SMASH!' : 'CRATE SMASH!';
              let speedGain = 3.5;
              if (this.vehicle === 'bike') {
                this.smashChain = Math.min(4, this.smashChain + 1);
                this.smashChainT = PHYSICS.smashChainWindow;
                pts = SCORING.smashCrate * this.smashChain;
                speedGain = 4.0;
                if (this.smashChain >= 2) {
                  label = `SMASH RAMPAGE ${this.smashChain}×!`;
                }
              }
              this._addComboPoints(pts, label, 1, 'smash');
              this._addBoost(0.22);
              this._addApex(0.11);
              this.speed = Math.min(PHYSICS.maxSpeed, this.speed + speedGain);
              if (crate.isRepairShard) {
                this._collectRepairShard();
              }
              this._progressLiveCall('SMASH_3', 1);
              this.emit('crateSmash', { crate, repair: crate.isRepairShard, smashChain: this.smashChain });
            } else if (this.invulnT <= 0) {
              crate.smashed = true;
              this._triggerWipeout('SMASHED BARRIER! USE BIKE [3] OR BOOST');
              return;
            }
          }
        }
      }

      if (feat.type === 'pipe' && feat.stars) {
        for (const star of feat.stars) {
          if (star.collected) continue;
          if (Math.abs(this.s - star.s) < 3.4 && Math.abs(this.u - star.u) < 3.5 && Math.abs(this.h - star.h) < 3.4) {
            star.collected = true;
            this._addComboPoints(SCORING.starCollect, 'MULTIPLIER STAR ★', 1, 'star');
            this._addBoost(0.14);
            this._addApex(0.12);
            this.emit('starCollect', { star });
          }
        }
      }
    }

    // 2. Check Glacier Sky-Chasm Aerial Rings!
    for (const cl of this.course.chasmLaunchers) {
      for (const ring of cl.rings) {
        if (ring.collected) continue;
        // Ring magnet (like the rail transfer magnet): heading roughly at a ring in the last
        // ~0.5 s before it, the suit is eased onto its centre, so a close line counts
        const ahead = ring.s - this.s;
        if (this.vehicle === 'wing' && this.mode === 'air' && ahead > 3.5 && ahead < 42) {
          const du0 = ring.u - this.u;
          const dh0 = ring.h - this.h;
          const dist = Math.hypot(du0, dh0);
          if (dist < ring.radius + 8) {
            // weight ramps in smoothly with closeness (no snap), acting on velocity, not position
            const wa = Math.min(1, (42 - ahead) / 20);
            const wd = 1 - dist / (ring.radius + 8);
            const w = wa * wa * wd;
            this.vy += dh0 * 9 * w * dt;
            this.vu += du0 * 9 * w * dt;
          }
        }
        if (prevS <= ring.s + 3.5 && this.s >= ring.s - 3.5) {
          const du = this.u - ring.u;
          const dh = this.h - ring.h;
          if (Math.hypot(du, dh) <= ring.radius + 2.2) {
            ring.collected = true;
            this.ringsPassed++;
            this._addComboPoints(SCORING.ringPass * 1.25, 'CHASM SKY RING!', 2, 'ring');
            this._addBoost(0.28);
            this._addApex(0.18);
            // no upward kick: a ring keeps you on your line so the next one is still in reach.
            // A small nudge only: in the Rift, speed is what you earn diving
            this.speed = Math.min(PHYSICS.maxSpeed + 12, this.speed + 2.5);
            this._progressLiveCall('RINGS_2', 1);
            this.emit('ringPass', { ring, chasm: true });
          }
        }
      }
    }

    // 3. Check Flow Shards
    for (const p of this.course.pickups) {
      if (p.collected) continue;
      if (Math.abs(this.s - p.s) < 2.8 && Math.abs(this.u - p.u) < 2.5 && this.h < 3.2) {
        p.collected = true;
        this.score += SCORING.shardCollect;
        if (this.comboPts > 0) this.comboClock = Math.min(PHYSICS.comboWindow, this.comboClock + 0.35);
        this._addBoost(0.05);
        this._addApex(0.025);
        this.emit('shardCollect', { pickup: p });
      }
    }

    // 3b. Check Slalom Gates!
    for (const gate of this.course.slalomGates || []) {
      if (gate.passed || gate.missed) continue;
      if (prevS <= gate.s + 2.5 && this.s >= gate.s - 2.5) {
        const halfW = (gate.width || 6.0) * 0.55;
        if (Math.abs(this.u - gate.u) <= halfW && this.h < (gate.height || 6.0)) {
          gate.passed = true;
          this.slalomStreak++;
          this.slalomGatesPassed++;
          const veh = this.getVehicleSpec();
          const slalomPts = Math.round(SCORING.slalomGate * (veh.slalomBonus || 1.0));
          const isSki = this.vehicle === 'ski';
          if (isSki) {
            this.speed = Math.min(PHYSICS.maxSpeed, this.speed + 7.5);
            this.carveFlow = Math.min(3, this.carveFlow + 1);
            this.carveFlowT = PHYSICS.carveFlowWindow;
          }
          const label = isSki
            ? this.slalomStreak >= 3
              ? `SUPER-G ${this.slalomStreak}×!`
              : 'SKI SLALOM +45%!'
            : this.slalomStreak >= 3
              ? `SLALOM ${this.slalomStreak}×!`
              : 'SLALOM GATE!';
          this._addComboPoints(slalomPts, label, 1, 'gate');
          this._addBoost(isSki ? 0.22 : 0.15);
          this._addApex(isSki ? 0.08 : 0.06);
          this.emit('slalomGate', { gate, streak: this.slalomStreak, ski: isSki });
        }
      } else if (this.s > gate.s + 4) {
        gate.missed = true;
        this.slalomStreak = 0;
      }
    }

    // 3c. Check Glowing Ground Pads (Snowboard Butter Pads & MTB/Ski Turbo Speed Pads!)
    for (const pad of this.course.pads || []) {
      if (this.s < pad.s || this.s > pad.s + pad.length) continue;
      if (Math.abs(this.u - pad.u) > pad.width * 0.55 || this.h > 1.8) continue;
      if (pad.kind === 'turbo' && !pad.triggered) {
        pad.triggered = true;
        this.speed = Math.min(PHYSICS.maxSpeed, this.speed + 14);
        this._addBoost(0.22);
        this._addApex(0.08);
        this._addComboPoints(550, 'TURBO PAD!', 1);
        this.emit('turboPad', { pad });
      } else if (pad.kind === 'butter') {
        if (this.manualing && !pad.butterAwarded) {
          pad.butterAwarded = true;
          pad.triggered = true;
          const isBoard = this.vehicle === 'board';
          const pts = isBoard ? 900 : 650;
          this._addComboPoints(pts, isBoard ? 'BUTTER PAD ×2!' : 'MANUAL PAD!', 2, isBoard ? 'butter' : 'wheelie');
          this._addBoost(0.24);
          this._addApex(0.1);
          this.emit('butterPad', { pad, manual: true });
        } else if (!pad.triggered) {
          pad.triggered = true;
          this.comboClock = Math.max(this.comboClock, PHYSICS.comboWindow * 0.85);
          this._addBoost(0.1);
          this._addComboPoints(250, 'FLOW PAD!', 0);
          this.emit('butterPad', { pad, manual: false });
        }
      }
    }

    // 3d. Check Wingsuit Sky Events (Thermal Updrafts, Twin-Spire Sky Needles & Sky-Target Orbs!)
    for (const se of this.course.skyEvents || []) {
      if (se.triggered) continue;
      if (prevS <= se.s + 3.5 && this.s >= se.s - 3.5) {
        const du = Math.abs(this.u - se.u);
        const dh = Math.abs(this.h - se.h);
        // Rift events are placed from the floor: compare floor clearance, not deck height
        // Rift thermals sit on the flight line: anywhere within a band of it catches the lift
        const seLine = se.rift ? this.terrain.riftLine(se.s) : null;
        const thermalOk = seLine
          ? Math.abs(this.h - seLine.h) <= 12
          : this.h >= -6 && this.h <= 28;
        if (se.kind === 'thermal' && du <= se.radius && thermalOk) {
          se.triggered = true;
          if (se.rift) {
            // Rift thermal: lifts the flight line 16 m for ~1.4 s (a high target sits up there), then
            // the suit eases back down onto the line
            this.riftLiftT = RIFT_LIFT_T;
            this.riftLiftTo = se.lift || 16;
          } else {
            this.vy = Math.max(this.vy, 14.0);
            this.wingLaunchAssistT = Math.max(this.wingLaunchAssistT, 0.55);
          }
          this.speed = se.rift ? Math.min(PHYSICS.maxSpeed + 12, this.speed + 3) : Math.min(PHYSICS.maxSpeed, this.speed + 8);
          this._addComboPoints(650, 'THERMAL LIFT!', 1, 'sky');
          this._addBoost(0.28);
          this._addApex(0.1);
          this.emit('thermalLift', { event: se });
        } else if (se.kind === 'needle' && du <= se.gapWidth * 0.5 && dh <= 6.2) {
          se.triggered = true;
          this.proximityHeat = Math.min(4, Math.max(2, this.proximityHeat + 1));
          this.speed = se.rift ? Math.min(PHYSICS.maxSpeed + 12, this.speed + 3) : Math.min(PHYSICS.maxSpeed, this.speed + 10);
          this._addComboPoints(1100, 'THREAD THE NEEDLE!', 2, 'sky');
          this._addBoost(0.25);
          this._addApex(0.14);
          this.emit('needleThread', { event: se });
        } else if (se.kind === 'target' && du <= se.radius && dh <= se.radius) {
          se.triggered = true;
          this.speed = se.rift ? Math.min(PHYSICS.maxSpeed + 12, this.speed + 3) : Math.min(PHYSICS.maxSpeed, this.speed + 8);
          this._addComboPoints(750, 'SKY TARGET POP!', 1, 'sky');
          this._addBoost(0.2);
          this._addApex(0.1);
          this.emit('skyTargetPop', { event: se });
        }
      }
    }

    // 4. Check Obstacles & Near-Misses
    for (const o of this.course.obstacles) {
      if (o.smashed) continue;
      const ds = Math.abs(this.s - o.s);
      if (ds > 3.5) continue;
      const du = Math.abs(this.u - o.u);
      const hitH = o.height;

      if (ds < 1.8 && du < o.radius + 0.55 && this.h < hitH - 0.3) {
        if (this.apexActiveT > 0 || (o.destructible && canSmash)) {
          o.smashed = true;
          this.cratesSmashed++;
          let pts = SCORING.smashCrate;
          let label = 'APEX SMASH!';
          if (this.vehicle === 'bike') {
            this.smashChain = Math.min(4, this.smashChain + 1);
            this.smashChainT = PHYSICS.smashChainWindow;
            pts = SCORING.smashCrate * this.smashChain;
            this.speed = Math.min(PHYSICS.maxSpeed, this.speed + 4.0);
            if (this.smashChain >= 2) label = `SMASH RAMPAGE ${this.smashChain}×!`;
          }
          this._addComboPoints(pts, label, 1, 'smash');
          this._addBoost(0.16);
          this._progressLiveCall('SMASH_3', 1);
          this.emit('crateSmash', { obstacle: o, smashChain: this.smashChain });
        } else if (this.invulnT <= 0) {
          o.smashed = true;
          this._triggerWipeout('OBSTACLE COLLISION!');
          return;
        }
      } else if (!o.nearMissed && ds < 2.2 && du < o.radius + PHYSICS.nearMissDist && this.h < hitH + 1.2) {
        o.nearMissed = true;
        this._addComboPoints(SCORING.nearMiss, 'CLOSE CALL!', 1);
        this._addBoost(0.14);
        this._addApex(0.09);
        this.emit('nearMiss', { obstacle: o });
      }
    }
  }

  _initRivals() {
    if (this.bots === 2) {
      this.rivals = createBotField(this, { rivals: this.botRivals, skillScale: this.botSkill });
      this.botStats = { kicks: {}, wipeouts: 0, sketchy: 0 };
      return;
    }
    if (!this.massDrop) {
      const startOffsets = [38, 68, 102, 138];
      const startLanes = [-7.2, 6.2, -3.5, 8.2];
      this.rivals = RIVAL_ROSTER.map((spec, idx) => ({
        id: spec.id,
        name: spec.name,
        vehicle: spec.vehicle,
        baseVehicle: spec.vehicle,
        color: spec.color,
        s: startOffsets[idx],
        u: startLanes[idx],
        h: 0,
        vu: 0,
        speed: 34 + idx * 2.2,
        laneTargetU: startLanes[idx],
        tier: idx / Math.max(1, RIVAL_ROSTER.length - 1),
        overtaken: false,
        downedT: 0,
      }));
      return;
    }

    // Riders Republic-style MASS DROP starting pack (31 or 63 bots = 32 or 64 total riders!)
    const botCount = Math.max(4, this.packSize - 1);
    const callsigns = [
      'KAI', 'NOVA', 'BLITZ', 'VEX', 'ASH', 'ROK', 'JET', 'ZED',
      'NYX', 'ACE', 'FLUX', 'SOL', 'RUSH', 'KIRA', 'MAV', 'ECHO',
      'TORQ', 'ZANE', 'LYRA', 'DRIFT', 'APEX', 'PULSE', 'VIBE', 'STRIX',
    ];
    const palette = [
      '#38f57b', '#ff2e93', '#00d4ff', '#ffc400', '#ff6b2b', '#b967ff',
      '#10e88a', '#ff4d6d', '#38bdf8', '#facc15', '#fb923c', '#e879f9',
    ];
    const vehPool = ['board', 'ski', 'bike', 'board', 'ski'];
    const maxU = TRACK.halfWidth - 2.4;

    this.rivals = [];
    for (let idx = 0; idx < botCount; idx++) {
      // Normalized skill tier: 0 = tailender near start gate, 1 = elite frontrunner
      const tier = idx / Math.max(1, botCount - 1);
      // Stagger pack densely in the opening 220m for instant chaos, with elite podium leaders up to +520m ahead!
      const curve = Math.pow(tier, 1.48);
      const jitter = (((idx * 73 + this.seed * 17) % 100) / 100 - 0.5) * 10.0;
      const startS = -4 + curve * 520 + jitter;
      // Golden-ratio lateral distribution so bots fan across the full mountain width cleanly
      const frac = ((idx * 0.61803398875 + (this.seed % 19) * 0.05) % 1 + 1) % 1;
      let startU = (frac * 2 - 1) * maxU;
      // Keep immediate spawn lane around player (s in [-4, 14], |u| < 2.2) clear on frame 0
      if (Math.abs(startS) < 12 && Math.abs(startU) < 2.4) {
        startU = startU >= 0 ? 3.2 : -3.2;
      }

      const baseVeh = vehPool[(idx + this.seed) % vehPool.length];
      const zoneInfo = this.terrain.getZoneInfo(Math.max(0, startS));
      const startVeh = zoneInfo.zone && zoneInfo.zone.exclusive ? zoneInfo.zone.exclusive : baseVeh;
      const vSpec = VEHICLES[startVeh] || VEHICLES.board;

      this.rivals.push({
        id: idx,
        name: `${callsigns[idx % callsigns.length]}-${String(idx + 1).padStart(2, '0')}`,
        vehicle: startVeh,
        baseVehicle: baseVeh,
        color: palette[idx % palette.length],
        s: startS,
        u: startU,
        h: startVeh === 'wing' ? 6.2 + (idx % 5) * 1.1 : 0,
        vu: 0,
        speed: vSpec.baseTopSpeed * (0.86 + tier * 0.36),
        laneTargetU: startU,
        tier,
        boosting: false,
        overtaken: startS < 0,
        downedT: 0,
      });
    }
  }

  _updateRacePosition() {
    if (this.finished) {
      this.racePos = this.finishPlace;
      return;
    }
    let ahead = 0;
    for (let i = 0; i < this.rivals.length; i++) {
      if (this.rivals[i].s > this.s) ahead++;
    }
    this.racePos = 1 + ahead;
    if (this.racePos < this.bestRacePos) {
      this.bestRacePos = this.racePos;
    }
  }

  _stepRivals(dt, prevS) {
    if (this.bumpCooldownT > 0) {
      this.bumpCooldownT = Math.max(0, this.bumpCooldownT - dt);
    }

    const isMass = this.massDrop;
    const maxU = TRACK.halfWidth - 2.2;

    const v2 = this.bots === 2;
    if (v2) stepBots(this, dt);

    for (let i = 0; i < this.rivals.length; i++) {
      const r = this.rivals[i];
      let prevRivalS = r.s;

      if (v2) {
        // Bot brain v2 already moved every bot this tick (src/sim/bots/brain.js)
        prevRivalS = r._prevS ?? r.s;
      } else {
      const chasm = this.terrain.getChasmInfo(r.s);

      if (r.isHuman) {
        // Remote human rider: s, u, h, speed, vehicle are driven smoothly by MultiplayerClient!
      } else if (r.downedT > 0) {
        r.downedT = Math.max(0, r.downedT - dt);
        r.boosting = false;
        r.speed = Math.max(12, r.speed - 25 * dt);
        r.s += r.speed * dt;
        r.h = Math.max(0, r.h - 10 * dt);
      } else {
        const biomeInfo = this.terrain.getBiomeInfo(Math.max(0, r.s));
        const zoneInfo = this.terrain.getZoneInfo(Math.max(0, r.s));
        const zone = zoneInfo.zone;
        const relS = r.s - this.s;

        // Zone-aware multi-sport vehicle switching FIRST so pacing uses the bot's actual vehicle spec!
        if (chasm.inChasm || (chasm.upcomingDist !== null && chasm.upcomingDist < 22)) {
          r.vehicle = 'wing';
          // Bots fly the Rift corridor: a lane inside the walls, a few metres over the floor
          const glideH = chasm.inChasm ? -chasm.depth + 7 + (r.id % 5) * 1.6 : 6.6 + (r.id % 5) * 0.95;
          r.h += (glideH - r.h) * Math.min(1, dt * 5);
        } else if (isMass && zone && zone.exclusive === 'wing') {
          r.vehicle = 'wing';
          const skyH = 5.5 + (r.id % 6) * 1.35 + Math.sin(this.time * 1.4 + r.id) * 1.1;
          r.h += (skyH - r.h) * Math.min(1, dt * 4);
        } else {
          if (isMass && zone && zone.exclusive) {
            r.vehicle = zone.exclusive;
          } else {
            r.vehicle = r.baseVehicle || (RIVAL_ROSTER[i] ? RIVAL_ROSTER[i].vehicle : 'board');
          }

          // Only check nearby course features for bots within visual range (huge CPU win for 64 bots!)
          let targetH = 0;
          if (relS > -30 && relS < 180) {
            for (let fIdx = 0; fIdx < this.course.features.length; fIdx++) {
              const feat = this.course.features[fIdx];
              const fu = feat.type === 'rail' ? this._railUAt(feat, r.s) : feat.u;
              if (r.s >= feat.s && r.s <= feat.sEnd && Math.abs(r.u - fu) < 3.2) {
                if (feat.type === 'rail') targetH = this._railHAt(feat, r.s);
                else if (feat.type === 'kicker') {
                  const t = clamp((r.s - feat.s) / feat.length, 0, 1);
                  targetH = t * t * feat.lipHeight;
                }
                break;
              }
            }
          }
          r.h += (targetH - r.h) * Math.min(1, dt * 8);
        }

        // Competitive Pacing Model
        let targetSpeed;
        if (isMass) {
          const vSpec = VEHICLES[r.vehicle] || VEHICLES.board;
          // Backmarkers: 0.88..1.0x base | Midfield: 1.0..1.16x | Top-8 Elites: 1.16..1.32x base!
          const tierMul = 0.88 + r.tier * 0.44;
          const wave = Math.sin(this.time * 0.65 + r.id * 1.3) * 2.6;
          targetSpeed = vSpec.baseTopSpeed * tierMul + (biomeInfo.tier - 1) * 3.0 + wave;

          // Periodic Nitro Surge bursts for midfield & elite contenders (makes podium battles real!)
          const burstCycle = (this.time + r.id * 1.93) % (r.tier > 0.72 ? 6.8 : 9.4);
          const isSurging = r.tier > 0.35 && burstCycle < (r.tier > 0.72 ? 2.8 : 1.8);
          r.boosting = isSurging;
          if (isSurging) {
            targetSpeed += r.tier > 0.72 ? 12.5 : 7.5;
          }
          targetSpeed = Math.min(targetSpeed, vSpec.boostTopSpeed * (0.94 + r.tier * 0.08));

          // Competitive elastic pressure:
          // - Leaders >420m ahead ease slightly (0.94x) so skilled runs can hunt them down
          // - Elite contenders close behind you (-70m..0m) draft & fight to re-pass if you slip up!
          if (relS > 420) {
            targetSpeed *= 0.94;
          } else if (r.tier >= 0.72 && relS < 0 && relS > -75) {
            const draftFloor = this.speed * (isSurging ? 1.05 : 0.99);
            targetSpeed = Math.max(targetSpeed, Math.min(vSpec.boostTopSpeed * 1.02, draftFloor));
          }
        } else {
          // Classic 4-rival rubber-band pacing
          r.boosting = false;
          targetSpeed = 35 + i * 2.1 + (biomeInfo.tier - 1) * 3;
          if (relS > 95) targetSpeed *= 0.85;
          else if (relS < -12) targetSpeed = Math.max(targetSpeed, this.speed * 0.82);
        }

        r.speed += (targetSpeed - r.speed) * Math.min(1, dt * (isMass ? 3.2 : 2.4));
        r.s += r.speed * dt;

        // Smooth carving across mountain width
        const prevU = r.u;
        if (isMass) {
          const phase = Math.floor((this.time * 0.85 + r.id * 1.37) / 2.8);
          const hash = Math.sin(phase * 12.9898 + r.id * 78.233 + this.seed) * 43758.5453;
          const norm = (hash - Math.floor(hash)) * 2 - 1;
          r.laneTargetU = norm * (maxU - 0.6);
          r.u += (r.laneTargetU - r.u) * Math.min(1, dt * 1.9);
        } else {
          const phase = Math.floor((this.time + i * 1.7) / 3.2);
          const targetLaneIdx = (phase + i + this.seed) % 3;
          r.laneTargetU = TRACK.laneX[Math.abs(targetLaneIdx)];
          r.u += (r.laneTargetU - r.u) * Math.min(1, dt * 2.6);
        }
        r.u = clamp(r.u, -maxU, maxU);
        if (chasm.inChasm && chasm.uc !== undefined) {
          const hw = this.terrain.riftWidthAt(r.s, 7) - 3.8; // stay off the walls at glide height
          r.u = clamp(r.u, chasm.uc - hw, chasm.uc + hw);
        }
        r.vu = dt > 0 ? (r.u - prevU) / dt : 0;
      }

      // Solo mode respawns rivals 95–150m ahead once >45m behind; Mass Drop keeps true race standings!
      if (!isMass && r.s < this.s - 45) {
        const ahead = 95 + ((r.id * 37 + Math.floor(Math.abs(this.s))) % 56);
        r.s = this.s + ahead;
        r.u = TRACK.laneX[(r.id + Math.floor(this.time)) % 3];
        r.laneTargetU = r.u;
        r.h = 0;
        r.speed = Math.max(34, this.speed * 0.86);
        r.overtaken = false;
        r.downedT = 0;
        if (this.flight) this._flightBot(r, 0, r.s); // placed mid-flight: on the line at once
        continue;
      }
      }

      // flight: every bot flies the same line at the same pace (PLAN 8.4); no bumps in the flight
      const rFlight = this.flight && !r.isHuman && this._flightBot(r, dt, prevRivalS);
      if (rFlight || this.fl) {
        // no takedowns or shoulder bumps while anyone near is flying
      } else
      // Check Collision / TAKEDOWN first!
      if (
        r.downedT <= 0 &&
        Math.abs(this.s - r.s) < 2.4 &&
        Math.abs(this.u - r.u) < 1.9 &&
        Math.abs(this.h - r.h) < 2.2
      ) {
        const pushDir = this.u >= r.u ? 1 : -1;
        if (this.boosting || this.apexActiveT > 0 || this.vehicle === 'bike') {
          r.downedT = 2.5;
          r.overtaken = true;
          this.rivalsTakedown++;
          this._addComboPoints(SCORING.rivalTakedown, `TAKEDOWN ${r.name}!`, 2);
          this._addApex(0.2);
          this._addBoost(0.2);
          this._progressLiveCall('OVERTAKE_2', 1);
          this.emit('rivalTakedown', {
            rival: r,
            name: r.name,
            massDrop: isMass,
            isHuman: Boolean(r.isHuman),
            dir: -pushDir,
          });
        } else if (!isMass || this.bumpCooldownT <= 0) {
          // Gentle competitive shoulder-bump — never a cheap wipeout or midfield yeet!
          this._pushLateral(pushDir * (isMass ? 4.5 : 10));
          r.u = clamp(r.u - pushDir * 1.4, -maxU, maxU);
          if (isMass) this.bumpCooldownT = 0.45;
          this.emit('rivalBump', { rival: r, name: r.name, dir: pushDir, massDrop: isMass });
        }
      }

      // Check clean OVERTAKE! (re-arm if rival surges back ahead in Mass Drop)
      if (isMass && r.overtaken && r.s > this.s + 6) {
        r.overtaken = false;
      }
      if (
        !r.overtaken &&
        r.downedT <= 0 &&
        prevS < prevRivalS &&
        this.s >= r.s &&
        Math.abs(this.u - r.u) < (isMass ? 18 : 12)
      ) {
        r.overtaken = true;
        this.rivalsOvertaken++;
        const pts = isMass ? Math.round(SCORING.rivalOvertake * 0.45) : SCORING.rivalOvertake;
        this._addComboPoints(pts, `OVERTAKE ${r.name}!`, isMass ? 0 : 1);
        this._addBoost(isMass ? 0.05 : 0.12);
        this._progressLiveCall('OVERTAKE_2', 1);
        this.emit('rivalOvertake', {
          rival: r,
          name: r.name,
          massDrop: isMass,
          racePos: this.racePos,
          totalRiders: this.totalRiders,
        });
      }
    }

    // Live Slipstream / Drafting: tucking 4–24m behind any rival builds free Nitro & fires SLIPSTREAM SLINGSHOT!
    if (this.slipstreamCooldownT > 0) {
      this.slipstreamCooldownT = Math.max(0, this.slipstreamCooldownT - dt);
    }
    let draftingTarget = null;
    if (!this.fl && (this.mode === 'ground' || this.vehicle === 'wing')) {
      for (let i = 0; i < this.rivals.length; i++) {
        const r = this.rivals[i];
        if (r.downedT > 0) continue;
        const relS = r.s - this.s;
        if (relS >= 4 && relS <= 24 && Math.abs(r.u - this.u) <= 2.8 && Math.abs((r.h || 0) - this.h) <= 3.5) {
          draftingTarget = r;
          break;
        }
      }
    }
    if (draftingTarget && this.slipstreamCooldownT <= 0) {
      this.slipstreamActive = true;
      this.slipstreamT += dt;
      this._addBoost(0.08 * dt);
      this.speed = Math.min(PHYSICS.maxSpeed, this.speed + 4.5 * dt);
      if (this.slipstreamT >= 1.15) {
        this.slipstreamT = 0;
        this.slipstreamActive = false;
        this.slipstreamCooldownT = 3.5;
        this.speed = Math.min(PHYSICS.maxSpeed, this.speed + 11.0);
        this._addBoost(0.18);
        this._addApex(0.08);
        this._addComboPoints(650, 'SLIPSTREAM SLINGSHOT!', 1);
        this.emit('slipstreamBurst', { name: draftingTarget.name, isHuman: Boolean(draftingTarget.isHuman) });
      }
    } else {
      this.slipstreamActive = false;
      this.slipstreamT = Math.max(0, this.slipstreamT - dt * 1.4);
    }

    // Update live race standings after all bots move
    const oldPos = this.racePos;
    this._updateRacePosition();
    if (isMass && this.racePos < oldPos) {
      if (this.racePos === 1 && oldPos > 1) {
        this.emit('raceMilestone', { pos: 1, total: this.totalRiders, label: '1ST PLACE! LEADER!' });
      } else if (this.racePos <= 3 && oldPos > 3) {
        this.emit('raceMilestone', { pos: this.racePos, total: this.totalRiders, label: 'PODIUM · TOP 3!' });
      } else if (this.racePos <= 10 && oldPos > 10) {
        this.emit('raceMilestone', { pos: this.racePos, total: this.totalRiders, label: 'TOP 10 PACK!' });
      }
    }
  }

  /**
   * flight: move a bot over the flight span (run-in kicker to touchdown). Ground gear up the kicker
   * and through the float, the wingsuit from the auto-deploy point, the authored pace for everyone.
   * Returns true while the bot is in the span (lip - 30 to touchdown).
   */
  _flightBot(r, dt, prevS) {
    const rift = this.terrain.flightAt(r.s);
    if (!rift || r.s < rift.s0 - 30 || r.s > rift.s1) {
      if (r.fl) {
        r.fl = null;
        r.vehicle = r.baseVehicle && r.baseVehicle !== 'wing' ? r.baseVehicle : 'board';
        r.h = 0;
      }
      return false;
    }
    const lap = rift.flight.lap;
    const F = flightFor(lap);
    const b0 = rift.biomeS0;
    if (!r.fl || Math.abs(prevS - r.fl.lastS) > 20) {
      // slot: sideways within 22 m, height -2 to +4 m off the line (a bot placed mid-flight starts on it)
      r.fl = { u: clamp(r.u, -20, 20), slot: -2 + ((r.id * 7) % 13) * 0.5, off: 0, offV: 0, lastS: prevS };
      if (prevS >= rift.s0) {
        r.fl.off = r.fl.slot;
        r.fl.t = 0;
      }
      r.downedT = 0;
    }
    const f = r.fl;
    const gear = r.baseVehicle && r.baseVehicle !== 'wing' ? r.baseVehicle : 'board';
    // pace: same for player and bots; s re-advanced from where this tick began
    const local0 = prevS - b0;
    const pace = flightPace(local0, lap);
    const rate = prevS < rift.s0 + F.autoD ? FLIGHT_SIM.floatRate : FLIGHT_SIM.wingRate;
    // (the RACE rival flies just under the pace until you pass it)
    if (prevS >= rift.s0) r.speed += (pace * (r.fl.race ? FLIGHT_RACE.pace : 1) - r.speed) * Math.min(1, dt * rate);
    r.boosting = false;
    r.s = prevS + r.speed * dt;
    const local = r.s - b0;
    // sideways: ease to the slot with a slow weave
    const prevU = r.u;
    // (in the canyon: the slot shrinks with the walls, around its centre, so bots fly the bends)
    const bc = flightCorridor(local, lap, this._botCor || (this._botCor = { uc: 0, w: 0 }));
    // (and through the rock window, every rival funnels into the hole)
    const fw = windowFunnel(lap, local);
    const lim = Math.max(0, bc.w - CANYON.wallClear - 1) * (1 - fw) + (FLIGHT_WINDOW.hw - CANYON.wallClear - 1.2) * fw;
    let tu = bc.uc + clamp((f.u + Math.sin(this.time * 0.45 + r.id * 1.7) * 3) * (bc.w / CANYON.open), -lim, lim);
    // (lap 3: rivals keep to the open half beside the overhang, easing over before it)
    const oh = lap >= 2 ? (this._botOh === undefined ? (this._botOh = flightSchedule(lap).find((q) => q.kind === 'overhang') || null) : this._botOh) : null;
    if (oh && local > oh.x - 120 && local < oh.x + oh.len + 5) {
      const k = clamp((local - (oh.x - 120)) / 80, 0, 1);
      const most = FLIGHT_OVERHANG.edge - CANYON.wallClear - 1;
      if (oh.side * (tu - bc.uc) > most) tu = bc.uc + oh.side * (most + (oh.side * (tu - bc.uc) - most) * (1 - k));
    }
    // (and round the spires, staggered either side of the centre: on the centre's side, wide of
    // each, easing over from 1.6 s out)
    const spires = (this._botSp ||= [])[lap] || (this._botSp[lap] = flightSchedule(lap).filter((q) => q.kind === 'spire'));
    const sq = spires.find((q) => q.x - local > -2 && q.x - local < Math.max(30, r.speed || 60) * 2.0);
    if (sq) {
      const pass = sq.u - sq.sd * (sq.r + CANYON.wallClear + 2.5);
      if (sq.sd * (tu - pass) > 0) tu = pass + (tu - pass) * clamp((sq.x - local) / Math.max(30, r.speed || 60) - 1.1, 0, 1);
    }
    r.u += (tu - r.u) * Math.min(1, dt * 4);
    r.u = clamp(r.u, bc.uc - lim - 1, bc.uc + lim + 1);
    r.vu = dt > 0 ? (r.u - prevU) / dt : 0;
    if (r.s < rift.s0) {
      // the run-in kicker on ground gear
      r.vehicle = gear;
      f.lastS = r.s;
      const t = clamp((r.s - (rift.s0 - 30)) / 30, 0, 1);
      r.h = t * t * 6;
      return true;
    }
    // (bots take a landing zone from their skill, so the pack spreads over the three, FEEL 6.2)
    if (!f.tier) f.tier = (r.tier ?? 0.5) >= 0.75 ? 'LEGEND' : (r.tier ?? 0.5) >= 0.4 ? 'PRO' : 'ROOKIE';
    const line = tierLine(local, lap, local >= F.sThread ? f.tier : null, this._botLine || (this._botLine = { h: 0, slope: 0 }));
    const sec = flightSec(local, lap);
    if (local >= tierTouch(lap, f.tier)) {
      // down in its zone on its own gear until the span ends
      r.vehicle = gear;
      r.h = 0;
      f.lastS = r.s;
      return true;
    }
    if (f.t === undefined) {
      // carry the kicker height into the spring
      f.t = 0;
      f.off = (r.h - line.h) / sec;
    }
    f.t += dt;
    f.lastS = r.s;
    r.vehicle = r.s >= rift.s0 + F.autoD ? 'wing' : gear;
    const outS = b0 + F.sOut;
    const k = r.s < outS ? 1 : clamp((rift.s1 - r.s) / Math.max(1, rift.s1 - outS), 0, 1);
    let target = f.slot * k * (1 - fw) + Math.max(-1.5, Math.min(1.5, f.slot)) * fw;
    // (and under the cave's roof)
    const cv = lap >= 2 ? flightCave(lap) : null;
    if (cv && local > cv.x0 - 100 && local < cv.x1) target = Math.min(target, FLIGHT_CAVE.roof - 1.5);
    // critically damped, like the rider's offset spring
    const w = FLIGHT_SIM.springRate;
    const e = Math.exp(-w * dt);
    const x = f.off - target;
    const v = f.offV;
    f.off = target + (x + (v + w * x) * dt) * e;
    f.offV = (v - w * (v + w * x) * dt) * e;
    r.h = Math.max(0, line.h + f.off * sec);
    return true;
  }

  _stepLiveCalls(dt, biome) {
    if (this.liveCall) {
      if (this.liveCall.completed) {
        this._liveCallClearT -= dt;
        if (this._liveCallClearT <= 0) {
          this.liveCall = null;
        }
      } else if (this.s >= this.liveCall.expiresS) {
        this.emit('liveCallExpired', { id: this.liveCall.id, title: this.liveCall.title });
        this.liveCall = null;
        this._nextLiveCallS = Math.max(this._nextLiveCallS, this.s + 80);
      }
      return;
    }

    if (this.s >= this._nextLiveCallS) {
      let pool;
      if (biome.id === 'canyon') {
        pool = ['SMASH_3', 'MANUAL_2S', 'OVERTAKE_2', 'PERFECT_SWAP'];
      } else if (biome.id === 'chasm') {
        pool = ['RINGS_2', 'PERFECT_SWAP', 'OVERTAKE_2'];
      } else {
        pool = ['SPIN_540', 'MANUAL_2S', 'OVERTAKE_2', 'PERFECT_SWAP', 'SMASH_3', 'RINGS_2'];
      }
      const key = pool[this._liveCallSeq++ % pool.length];
      const def = LIVE_CALLS[key];
      this.liveCall = {
        id: def.id,
        title: def.title,
        target: def.target,
        progress: 0,
        rewardPts: def.rewardPts,
        completed: false,
        expiresS: this.s + PHYSICS.liveCallDurationS,
      };
      this._nextLiveCallS = this.s + PHYSICS.liveCallIntervalS;
      this.emit('liveCallStart', { ...this.liveCall });
    }
  }

  _progressLiveCall(id, delta = 1) {
    if (!this.liveCall || this.liveCall.completed || this.liveCall.id !== id) return;
    this.liveCall.progress = Math.min(this.liveCall.target, this.liveCall.progress + delta);
    if (this.liveCall.progress >= this.liveCall.target) {
      this.liveCall.completed = true;
      this._liveCallClearT = 1.5;
      this.liveCallsCompleted++;
      this._addComboPoints(this.liveCall.rewardPts, `CALL: ${this.liveCall.title}`, 2);
      this._addApex(0.28);
      this._collectRepairShard();
      this.emit('liveCallComplete', {
        id: this.liveCall.id,
        title: this.liveCall.title,
        rewardPts: this.liveCall.rewardPts,
      });
    }
  }

  _collectRepairShard() {
    this.repairShards++;
    if (this.repairShards >= PHYSICS.shardsForShield) {
      this.repairShards = 0;
      if (this.shields < PHYSICS.maxShields) {
        this.shields++;
        this.emit('shieldRepair', { shields: this.shields, source: 'SHARD REPAIR!' });
      } else {
        this._addComboPoints(1500, 'MAX SHIELD BONUS!', 2);
      }
    }
  }

  _addComboPoints(pts, label, multDelta = 0, sig = null) {
    let apexMul = this.apexActiveT > 0 ? PHYSICS.apexScoreMul : 1.0;
    if (sig && this.balance === 2) apexMul *= apexPerk(this, sig);
    const gained = Math.round(pts * apexMul);
    this.comboPts += gained;
    this.currentZoneScore = (this.currentZoneScore || 0) + gained;
    if (multDelta > 0) {
      this.comboMult = Math.min(PHYSICS.maxMultiplier, this.comboMult + multDelta);
    }
    this.comboClock = PHYSICS.comboWindow;
    if (label) {
      this.comboTricks.push(label);
      if (this.comboTricks.length > 5) this.comboTricks.shift();
    }
  }

  _bankCombo() {
    if (this.comboPts <= 0) return;
    const banked = Math.round(this.comboPts * this.comboMult);
    this.score += banked;
    this.currentZoneScore = (this.currentZoneScore || 0) + Math.max(0, banked - this.comboPts);
    if (banked > this.bestCombo) this.bestCombo = banked;
    this.emit('comboBank', { total: banked, base: this.comboPts, mult: this.comboMult });
    this.comboPts = 0;
    this.comboMult = 1;
    this.comboClock = 0;
    this.comboTricks = [];
  }

  awardRevengeBonus(nemesisName = 'RIVAL') {
    this._addComboPoints(2500, `REVENGE vs ${nemesisName}!`, 1);
    this._addBoost(0.22);
    this._addApex(0.14);
    this.emit('nemesisRevenge', { name: nemesisName, points: 2500 });
  }

  /** Fair incoming PvP shove or APEX shockwave from another human player (never wipes out or steals shields!) */
  applyNetworkShove(fromName = 'RIVAL', dir = 1, kind = 'shove') {
    if (this.over || this.mode === 'wipeout') return;
    const push = dir >= 0 ? 1 : -1;
    const isWave = kind === 'apexWave';
    this._pushLateral(push * (isWave ? 14 : 11));
    this.speed = Math.max(PHYSICS.minSpeed + 6, this.speed - (isWave ? 9 : 12));
    this.emit('networkShoved', { fromName, dir: push, kind });
  }

  _addBoost(amount) {
    this.boost = Math.min(1, this.boost + amount);
  }

  _addApex(amount) {
    if (this.apexActiveT > 0) return;
    if (this.balance === 2) amount *= apexFillScale(this);
    const prevFull = this.apex >= 0.99;
    this.apex = Math.min(1, this.apex + amount);
    if (!prevFull && this.apex >= 0.99) {
      this.emit('apexReady');
    }
  }

  _triggerWipeout(reason = 'WIPEOUT!') {
    // flight: no fail states from the run-in kicker to touchdown
    if (this.fl || (this.flight && this.terrain.inFlightSpan(this.s))) return;
    const dropped = this.comboPts * this.comboMult;
    this._clearManual();
    this.comboPts = 0;
    this.comboMult = 1;
    this.comboClock = 0;
    this.comboTricks = [];
    this.activeRail = null;
    this.activePipe = null;
    this.grabbing = false;
    this.stomping = false;
    this.uberInAir = false;
    this.airFromRail = false;
    this.carveFlow = 0;
    this.smashChain = 0;
    this.diveEnergy = 0;
    this.wingPitch = 0;
    if (this.raceMode === 'finish') {
      // Race rule (choice C2): shields absorb hits as before, but with none left a wipeout
      // costs time instead of ending the race.
      const hadShield = this.shields > 0;
      this.shields = Math.max(0, this.shields - 1);
      if (!hadShield) this.timePenaltyWipeouts++;
      this.emit('wipeout', { reason, dropped, shieldsLeft: this.shields, timePenalty: !hadShield });
      this.mode = 'wipeout';
      this.wipeoutT = hadShield ? PHYSICS.wipeoutDuration : RACE.zeroShieldWipeoutT;
      this.invulnT = PHYSICS.invulnAfterWipeout;
      return;
    }

    this.shields = Math.max(0, this.shields - 1);

    this.emit('wipeout', { reason, dropped, shieldsLeft: this.shields });

    if (this.shields <= 0) {
      this.over = true;
      this.mode = 'wipeout';
      this.emit('gameOver', this.getSummary());
      return;
    }

    this.mode = 'wipeout';
    this.wipeoutT = PHYSICS.wipeoutDuration;
    this.invulnT = PHYSICS.invulnAfterWipeout;
  }

  /** Finish line, final stretch and run-out (raceMode 'finish' only). */
  _stepRace(dt) {
    if (this.raceMode !== 'finish' || this.over) return;
    if (!this.finalStretch && this.s >= this.finishS * (1 - RACE.finalStretchFrac)) {
      this.finalStretch = true;
      this.emit('finalStretch', { remaining: Math.round(this.finishS - this.s) });
    }
    if (!this.finished && this.s >= this.finishS) {
      const over = (this.s - this.finishS) / Math.max(1, this.speed);
      this.finishT = this.time - over;
      this.finished = true;
      this.runoutT = RACE.runoutT;
      this.invulnT = Math.max(this.invulnT, RACE.runoutT + 1);
      let ahead = 0;
      for (const r of this.rivals) {
        if (r.finishT !== null && r.finishT !== undefined && r.finishT < this.finishT) ahead++;
        else if (r.isHuman && r.s > this.s) ahead++;
      }
      this.finishPlace = ahead + 1;
      this.racePos = this.finishPlace;
      this.emit('raceFinish', { place: this.finishPlace, time: this.finishT, total: this.totalRiders });
    }
    if (this.finished) {
      this.racePos = this.finishPlace;
      this.runoutT -= dt;
      if (this.runoutT <= 0) {
        this.raceResult = this._buildRaceResult();
        this.over = true;
        this.emit('gameOver', this.getSummary());
      }
    }
  }

  /** Final standings, gaps, rivals and Drop Points (plans/bots-and-progression 8.2). */
  _buildRaceResult() {
    const riders = [{ name: 'YOU', isPlayer: true, finishT: this.finishT, s: this.s, speed: this.speed }];
    for (const r of this.rivals) {
      riders.push({
        name: r.name,
        isHuman: Boolean(r.isHuman),
        rivalId: r.rivalId || null,
        rivalTag: r.rivalTag || null,
        rivalLine: r.rivalLine || null,
        botTier: r.botTier || null,
        finishT: r.finishT ?? null,
        s: r.s,
        speed: r.speed,
        vehicle: r.vehicle,
      });
    }
    for (const x of riders) {
      x.finished = x.finishT !== null && x.finishT !== undefined;
      // Riders still on course are placed by distance, with a projected time
      x.time = x.finished ? x.finishT : this.time + (this.finishS - x.s) / Math.max(20, x.speed || 20);
    }
    riders.sort((a, b) => a.time - b.time);
    riders.forEach((x, i) => (x.pos = i + 1));
    const me = riders.find((x) => x.isPlayer);
    const place = me.pos;
    const ahead = riders[place - 2] || null;
    const behind = riders[place] || null;
    const gapAhead = ahead ? me.time - ahead.time : null;
    const gapBehind = behind ? behind.time - me.time : null;
    let marginLabel;
    if (place === 1) {
      marginLabel = gapBehind !== null && gapBehind < 0.5 ? 'PHOTO FINISH' : gapBehind !== null && gapBehind > 5 ? 'DOMINANT' : 'CLEAN WIN';
    } else {
      marginLabel = gapAhead !== null && gapAhead < 0.5 ? 'PHOTO FINISH' : `+${(me.time - riders[0].time).toFixed(1)} s`;
    }
    const n = riders.length;
    const placementPts =
      place === 1 ? 100 : place === 2 ? 85 : place === 3 ? 75 : place <= 10 ? Math.round(60 - ((place - 4) * 30) / 6) : Math.max(1, Math.round(25 - ((place - 11) * 24) / Math.max(1, n - 11)));
    const score = this.score + Math.round(this.comboPts * this.comboMult);
    const stylePts = Math.min(60, Math.round(score / 1500));
    const rivals = riders
      .filter((x) => x.rivalId)
      .map((x) => ({
        name: x.name,
        tag: x.rivalTag,
        line: x.rivalLine,
        pos: x.pos,
        beat: place < x.pos,
        gap: Math.round((x.time - me.time) * 10) / 10,
      }));
    const lostTo = rivals.filter((r) => !r.beat).sort((a, b) => a.pos - b.pos);
    let nextGoal;
    if (lostTo.length) nextGoal = `NEXT: beat ${lostTo[lostTo.length - 1].name}. ${lostTo[lostTo.length - 1].line}`;
    else if (place > 1) nextGoal = `NEXT: take the win. ${riders[0].name} was ${(me.time - riders[0].time).toFixed(1)} s ahead`;
    else if (gapBehind !== null && gapBehind <= 5) nextGoal = 'NEXT: win by more than 5 s';
    else nextGoal = `NEXT: beat your time of ${formatRaceTime(me.time)}`;
    return {
      place,
      total: n,
      time: me.time,
      gapAhead,
      gapBehind,
      aheadName: ahead ? ahead.name : null,
      behindName: behind ? behind.name : null,
      marginLabel,
      placementPts,
      stylePts,
      dropPoints: placementPts + stylePts,
      timePenaltyWipeouts: this.timePenaltyWipeouts,
      standings: riders.slice(0, 10).map((x) => ({ pos: x.pos, name: x.name, isPlayer: !!x.isPlayer, rivalId: x.rivalId || null, time: x.time, finished: x.finished })),
      rivals,
      nextGoal,
    };
  }

  getSummary() {
    const finalScore = this.score + Math.round(this.comboPts * this.comboMult);
    const medal =
      finalScore >= 120000
        ? 'APEX LEGEND'
        : finalScore >= 60000
          ? 'GOLD'
          : finalScore >= 25000
            ? 'SILVER'
            : 'BRONZE';
    return {
      score: finalScore,
      distance: Math.round(this.s),
      bestCombo: this.bestCombo,
      bestTrickPts: this.bestTrickPts,
      bestTrickName: this.bestTrickName,
      tricksLanded: this.tricksLanded,
      perfectSwaps: this.perfectSwaps,
      cratesSmashed: this.cratesSmashed,
      ringsPassed: this.ringsPassed,
      rivalsOvertaken: this.rivalsOvertaken,
      rivalsTakedown: this.rivalsTakedown,
      liveCallsCompleted: this.liveCallsCompleted,
      slalomGatesPassed: this.slalomGatesPassed,
      massDrop: this.massDrop,
      racePos: this.racePos,
      bestRacePos: this.bestRacePos,
      totalRiders: this.totalRiders,
      medal,
      raceMode: this.raceMode,
      race: this.raceResult,
    };
  }

  /** Clean passive signature telemetry for the HUD */
  getVehiclePassiveHud() {
    const base = this._vehiclePassiveHudV1();
    if (this.balance !== 2 || base.active) return base;
    // v2: when idle, the card says which moves are this vehicle's and whether they fill APEX at full rate here
    const full = apexFillScale(this) >= BALANCE_V2.apexFillMul;
    return {
      ...base,
      label: SIGNATURE_HUD[this.vehicle] || base.label,
      value: this.apexActiveT > 0 ? 'APEX 3×' : full ? 'APEX FILL' : 'APEX ½',
      progress: full ? 1 : 0.5,
    };
  }

  _vehiclePassiveHudV1() {
    if (this.vehicle === 'board') {
      return {
        label: this.manualing ? 'NOSE BUTTER' : 'RAIL & GRAB +35%',
        value: this.manualing ? 'LINKING!' : 'FREESTYLE',
        progress: this.manualing ? 1 : (this.mode === 'rail' ? 1 : 0.35),
        color: '#00d4ff',
        active: this.manualing || this.mode === 'rail',
      };
    }
    if (this.vehicle === 'ski') {
      if (this.tucking) {
        return { label: 'TUCK', value: 'SPEED!', progress: 1, color: '#ffe12b', active: true };
      }
      return {
        label: 'CARVE FLOW',
        value: `${this.carveFlow}/3`,
        progress: this.carveFlow / 3,
        color: '#ffe12b',
        active: this.carveFlow > 0,
      };
    }
    if (this.vehicle === 'bike') {
      return {
        label: this.smashChain > 0 ? 'SMASH RAMPAGE' : 'DIRT PUMP',
        value: this.smashChain > 0 ? `×${this.smashChain}` : (this.manualing ? 'WHEELIE!' : 'READY'),
        progress: this.smashChain > 0 ? Math.min(1, this.smashChain / 4) : (this.manualing ? 1 : 0.4),
        color: '#ff6d24',
        active: this.smashChain > 0 || this.manualing,
      };
    }
    return {
      label: this.proximityActive ? `PROX HEAT ×${this.proximityHeat}` : 'DIVE FLARE',
      value: this.proximityActive ? 'SKIMMING!' : `${Math.round(this.diveEnergy * 100)}%`,
      progress: this.proximityActive ? this.proximityHeat / 4 : this.diveEnergy,
      color: '#10e88a',
      active: this.proximityActive || this.diveEnergy > 0.1,
    };
  }
}
