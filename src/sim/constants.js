// APEX DROP — Core Simulation Constants, Vehicle Specs, Biomes & Tuning

export const TICK = 1 / 60;
export const GRAVITY = 31.0; // m/s² — crisp arcade gravity (juicy hangtime, grounded inside runouts)

export const TRACK = {
  halfWidth: 16.5, // full playable width = 33m (roomy 3-lane strategic forks)
  laneX: [-8.6, 0, 8.6], // Left / Center / Right feature lane anchors
  wallStart: 13.8, // gentle dished walls start here to naturally bank riders back in
  wallSteepness: 0.14,
  forkSpacing: 132, // meters between 3-feature tactical forks
  firstForkS: 105, // first 3-feature fork hits ~3s into the run for instant excitement!
  biomeLength: 1120, // meters per biome: one set of 3-4 of the long, slow features (plans/course-pacing Phase B)
};

export const VEHICLES = {
  board: {
    id: 'board',
    name: 'SNOWBOARD',
    short: 'BOARD',
    key: '1',
    color: '#00d4ff',
    accent: '#ff6b2b',
    icon: 'board',
    baseTopSpeed: 44,
    boostTopSpeed: 65,
    accel: 17,
    carveSpeed: 23,
    carveResponse: 12,
    ollieVy: 11.6,
    kickerMul: 1.12, // biggest freestyle pop off park kickers!
    spinRate: 510,
    flipRate: 460,
    railBonus: 1.5, // +50% rail grind & switch-up dominance
    grabBonus: 1.45, // +45% stylish grab mastery
    slalomBonus: 1.0,
    smashNatural: false,
    isAerial: false,
    uberName: 'SUPERMAN BOARD-SPIN',
    tagline: 'Freestyle Park, Rails & Big-Air King',
  },
  ski: {
    id: 'ski',
    name: 'TWIN-TIP SKIS',
    short: 'SKI',
    key: '2',
    color: '#ffe12b',
    accent: '#ff3b5c',
    icon: 'ski',
    baseTopSpeed: 54, // noticeably faster downhill velocity than Snowboard!
    boostTopSpeed: 78,
    accel: 24,
    carveSpeed: 30, // razor-sharp edge-to-edge Super-G carving
    carveResponse: 18,
    ollieVy: 11.4,
    kickerMul: 1.04,
    spinRate: 630,
    flipRate: 570,
    railBonus: 1.05,
    grabBonus: 1.12,
    slalomBonus: 1.45, // +45% points & speed surge through yellow-beam slalom gates!
    smashNatural: false,
    isAerial: false,
    uberName: 'HELI-CORK 1440',
    tagline: 'Super-G Speed & Razor Slalom Carve',
  },
  bike: {
    id: 'bike',
    name: 'DOWNHILL MTB',
    short: 'BIKE',
    key: '3',
    color: '#ff6d24',
    accent: '#ffd000',
    icon: 'bike',
    baseTopSpeed: 52,
    boostTopSpeed: 76,
    accel: 24,
    carveSpeed: 23,
    carveResponse: 14,
    ollieVy: 10.6,
    kickerMul: 1.0,
    spinRate: 450,
    flipRate: 470,
    railBonus: 0.85,
    grabBonus: 1.2,
    slalomBonus: 1.1,
    smashNatural: true, // plows straight through Smash Gauntlet crates without needing Boost!
    isAerial: false,
    uberName: 'SEAT-GRAB BACKFLIP',
    tagline: 'Dirt Rocket & Crate Basher',
  },
  wing: {
    id: 'wing',
    name: 'ROCKET WINGSUIT',
    short: 'WING',
    key: '4',
    color: '#10e88a',
    accent: '#00f0ff',
    icon: 'wing',
    baseTopSpeed: 60,
    boostTopSpeed: 84,
    accel: 26,
    carveSpeed: 29,
    carveResponse: 11,
    ollieVy: 13.5, // rocket-flare lift off ground or lip!
    kickerMul: 1.12,
    spinRate: 520,
    flipRate: 420,
    railBonus: 0.5,
    grabBonus: 1.0,
    slalomBonus: 1.0,
    smashNatural: false,
    isAerial: true,
    uberName: 'JET BARREL-ROLL',
    tagline: 'Sky-Chasm Flight & Dive-to-Flare',
  },
};

export const VEHICLE_ORDER = ['board', 'ski', 'bike', 'wing'];

export const BIOMES = [
  {
    id: 'alpine',
    name: 'BLUEBIRD SNOWPARK',
    subtitle: 'SUNLIT ALPINE FREESTYLE',
    surface: 'snow',
    optimalVehicles: ['board', 'ski'],
    primaryOptimal: 'board',
    skyTop: '#0d63d8',
    skyMid: '#58b4ff',
    skyHorizon: '#dff3ff',
    fogColor: '#cce9ff',
    sunColor: '#fff6d8',
    groundBase: '#f3f8ff',
    groundAccent: '#dceeff',
    wallColor: '#c9def5',
    ambientColor: '#98c3f5',
  },
  {
    id: 'canyon',
    name: 'RED ROCK CANYON',
    subtitle: 'DOWNHILL DIRT RIDGE',
    surface: 'dirt',
    optimalVehicles: ['bike'],
    primaryOptimal: 'bike',
    skyTop: '#1968bf',
    skyMid: '#7cb5e8',
    skyHorizon: '#ffe0b3',
    fogColor: '#f5cfa3',
    sunColor: '#ffdf9e',
    groundBase: '#d46a34',
    groundAccent: '#b34b20',
    wallColor: '#9e3e1b',
    ambientColor: '#ffb885',
  },
  {
    id: 'chasm',
    name: 'GLACIER SKY-CHASM',
    subtitle: 'HIGH-ALTITUDE WINGSUIT DROP',
    surface: 'ice',
    optimalVehicles: ['wing'],
    primaryOptimal: 'wing',
    skyTop: '#083a94',
    skyMid: '#2f94eb',
    skyHorizon: '#ccf6ff',
    fogColor: '#b3e6ff',
    sunColor: '#ffffff',
    groundBase: '#daf2ff',
    groundAccent: '#9fd4f5',
    wallColor: '#6da5d1',
    ambientColor: '#88ccff',
  },
  {
    id: 'sunset',
    name: 'SUNSET SUMMIT STADIUM',
    subtitle: 'GOLDEN HOUR SUPER-G',
    surface: 'snow',
    optimalVehicles: ['ski', 'board'],
    primaryOptimal: 'ski',
    skyTop: '#1c2559',
    skyMid: '#d9534f',
    skyHorizon: '#ffc875',
    fogColor: '#f5a57a',
    sunColor: '#ffba66',
    groundBase: '#ffece0',
    groundAccent: '#f5c7ad',
    wallColor: '#b36b70',
    ambientColor: '#ff9d76',
  },
];

// Structured Riders Republic-style Sport Zones alternating Exclusive Sport Legs with Open Freeride!
// Positions are local to each 4480m (4 * 1120m) mountain loop (~10-15s per exclusive section!).
export const ZONES = [
  {
    id: 'freeride_drop',
    name: 'OPEN FREERIDE DROP',
    subtitle: 'ANY RIDE — FIND YOUR FLOW',
    startS: 0,
    endS: 293,
    exclusive: null,
    color: '#00d4ff',
  },
  {
    id: 'board_park',
    name: 'SNOWBOARD FREESTYLE PARK',
    subtitle: 'RAILS • BUTTER PADS • BIG AIR — BOARD +50%',
    startS: 293,
    endS: 1120,
    exclusive: 'board',
    color: '#00d4ff',
  },
  {
    id: 'bike_downhill',
    name: 'MTB RED ROCK DOWNHILL',
    subtitle: 'SMASH LANES • PUMP WHOOPS • TURBO PADS — BIKE +25%',
    startS: 1120,
    endS: 1893,
    exclusive: 'bike',
    color: '#ff6d24',
  },
  {
    id: 'freeride_canyon',
    name: 'CANYON OPEN FREERIDE',
    subtitle: 'OPEN RIDGE — CHOOSE YOUR LINE',
    startS: 1893,
    endS: 2240,
    exclusive: null,
    color: '#ffd43b',
  },
  {
    id: 'wing_corridor',
    name: 'WINGSUIT SKY CORRIDOR',
    subtitle: 'THERMALS • SKY NEEDLES • TARGETS • RINGS',
    startS: 2240,
    endS: 3360,
    exclusive: 'wing',
    color: '#10e88a',
  },
  {
    id: 'freeride_sunset',
    name: 'SUNSET OPEN FREERIDE',
    subtitle: 'GOLDEN HOUR — ANY RIDE FLOWS',
    startS: 3360,
    endS: 3707,
    exclusive: null,
    color: '#ff8a5b',
  },
  {
    id: 'ski_slalom',
    name: 'SKI SUPER-G SLALOM',
    subtitle: 'GIANT SLALOM • TURBO PADS — SKI +45%',
    startS: 3707,
    endS: 4480,
    exclusive: 'ski',
    color: '#ffe12b',
  },
];

// Surface synergy multipliers: clearly rewards the right tool without bricking freeride fun
export const SYNERGY = {
  snow: { board: 1.08, ski: 1.18, bike: 0.78, wing: 0.94 },
  dirt: { board: 0.74, ski: 0.74, bike: 1.24, wing: 0.96 },
  ice: { board: 0.98, ski: 1.22, bike: 0.80, wing: 1.26 },
};

export const FEATURE_TYPES = {
  rail: {
    id: 'rail',
    label: 'FLOW RAIL',
    short: 'RAIL',
    tag: 'SAFE LINK + BOOST',
    color: '#00e5ff',
    optimal: 'board',
  },
  kicker: {
    id: 'kicker',
    label: 'MEGA KICKER',
    short: 'BIG AIR',
    tag: 'HUGE TRICKS + APEX',
    color: '#ffb800',
    optimal: 'ski',
  },
  rings: {
    id: 'rings',
    label: 'SKY RINGS',
    short: 'WING RINGS',
    tag: 'GLIDE +3× MULT',
    color: '#10e88a',
    optimal: 'wing',
  },
  smash: {
    id: 'smash',
    label: 'SMASH LANE',
    short: 'SMASH',
    tag: 'NITRO + SHIELD',
    color: '#ff5533',
    optimal: 'bike',
  },
  pipe: {
    id: 'pipe',
    label: 'STAR WALL',
    short: 'STAR PIPE',
    tag: 'STARS + FLOW',
    color: '#ff3b8d',
    optimal: 'board',
  },
};

// Race format for Mass Drop with bots v2 (plans/bots-and-progression/PLAN.md section 8).
// A cycle is one pass through all four biomes (4 x 1120 m); the race ends after `cycles` of them.
// The one place to change the race's lap count.
export const RACE = {
  cycles: 3, // 3 x 4,480 m = 13,440 m, about 3:20 at racing pace
  finalStretchFrac: 0.2, // "FINAL STRETCH" from 80% of the distance
  runoutT: 6, // seconds of run-out after you cross the line while the field finishes
  zeroShieldWipeoutT: 2.6, // a wipeout with no shields left costs about 2 s more instead of ending the race
};

export const PHYSICS = {
  fallGravityMul: 1.15, // slightly heavier descent than ascent for committed, readable landings
  lullCruiseMul: 1.12, // open "tuck" runs before a big set let speed build up
  minSpeed: 22,
  cruiseBase: 36,
  tierSpeedBonus: 4.5, // extra cruise speed per full 4-biome loop
  maxSpeed: 90,
  boostAccel: 34,
  boostDrain: 0.28, // per second
  boostPassiveRegen: 0.035,
  apexDuration: 9.5, // seconds of APEX OVERDRIVE
  apexSpeedBoost: 14,
  apexScoreMul: 2.0,
  popBuffer: 0.22, // forgiving jump input buffer
  coyoteTime: 0.14,
  perfectLipWindow: 0.35, // s: a jump press this close to a kicker lip is held and paid as a PERFECT POP at the lip
  comboWindow: 4.2, // seconds to link next feature/trick
  maxMultiplier: 30,
  maxShields: 3,
  shardsForShield: 3, // smashing 3 repair shards restores a lost shield!
  wipeoutDuration: 0.85,
  invulnAfterWipeout: 2.0,
  nearMissDist: 3.4,
  proximityMinH: 0.8,
  proximityMaxH: 5.5,
  wingGravity: 6.8, // smooth aerodynamic glide gravity
  wingPitchSpeed: 8.5,
  wingLiftFromSpeed: 0.11,
  wingDiveSpeedBonus: 18,
  // Manual / Butter / Wheelie combo-bridging tuning
  manualPitchThreshold: -0.35,
  manualCarveMul: 0.72,
  boardManualCarveMul: 0.88,
  bikeDirtManualCarveMul: 0.85,
  manualDrag: 3.5,
  // Vehicle signature mechanics
  carveFlowSteerThreshold: 0.65,
  carveFlowWindow: 1.4,
  smashChainWindow: 3.5,
  // Live Calls pacing
  firstLiveCallS: 140,
  liveCallIntervalS: 180,
  liveCallDurationS: 260,
};

export const MANUAL_LABELS = {
  board: 'NOSE BUTTER',
  ski: 'TAIL PRESS',
  bike: 'WHEELIE',
};

export const LIVE_CALLS = {
  SPIN_540: { id: 'SPIN_540', title: 'LAND A 540°+ SPIN', target: 1, rewardPts: 3500 },
  PERFECT_SWAP: { id: 'PERFECT_SWAP', title: 'NAIL A PERFECT SWAP [Q]', target: 1, rewardPts: 3500 },
  SMASH_3: { id: 'SMASH_3', title: 'SMASH 3 CRATES', target: 3, rewardPts: 3500 },
  RINGS_2: { id: 'RINGS_2', title: 'THREAD 2 SKY RINGS', target: 2, rewardPts: 3500 },
  MANUAL_2S: { id: 'MANUAL_2S', title: 'BUTTER / WHEELIE 1.5s', target: 1.5, rewardPts: 3500 },
  OVERTAKE_2: { id: 'OVERTAKE_2', title: 'OVERTAKE 2 RIVALS', target: 2, rewardPts: 3500 },
};

export const RIVAL_ROSTER = [
  { id: 1, name: 'KAI', vehicle: 'board', color: '#00d4ff' },
  { id: 2, name: 'ZARA', vehicle: 'ski', color: '#ffe12b' },
  { id: 3, name: 'REX', vehicle: 'bike', color: '#ff6d24' },
  { id: 4, name: 'NOVA', vehicle: 'wing', color: '#10e88a' },
];

/**
 * Interactive rails, phase 1 (plans/course-pacing/JIB-PLAN.md 3.2a, 3.3; behind ?jib=2).
 * The pop zone is the last popZoneT seconds of a segment at the current speed (never under
 * popZoneMinM metres, never more than the segment's second half). A pop in its last perfectT
 * seconds is PERFECT, earlier in it GOOD, and up to lateT after the end (on the auto hop) GOOD.
 * A tap outside the zone (and not within popHoldT of it) hops off the rail; so does a
 * full side drag (|steer| >= bailSteer for bailHoldT). After a hop-off no rail catches the rider
 * for bailMagnetOffT and the line just left never does.
 */
export const JIB = {
  popZoneT: 0.3,
  popZoneMinM: 12,
  perfectT: 0.15,
  lateT: 0.08,
  popHoldT: 0.1, // s: a tap this close before the zone waits and fires at its start (GOOD); earlier taps hop off
  speedPerfect: 3, // m/s per PERFECT pop
  speedGood: 1.5, // m/s per GOOD pop
  lineSpeed: 4, // m/s for a PERFECT LINE
  lineSpeedCap: 13, // m/s: the most one line can add (pops + line bonus); held as top speed to the line's end
  bailMagnetOffT: 0.6,
  bailSteer: 0.6, // owner: hopping off shouldn't need a hard drag (was 0.85)
  bailHoldT: 0.1,
  upPitch: 0.4, // drag up this far (about 22 px of thumb) to pop / hop off, like a tap
  upRearm: 0.2,
  bailSideV: 7, // m/s sideways on a side hop-off
  bailSideVyMul: 0.6, // x ollieVy on a side hop-off
  bailTapV: 5, // m/s sideways on a tap hop-off (so the rider lands beside the rail, not through it)
  bailVuT: 0.3, // s the hop-off's sideways speed is held against the air steering
};

export const SCORING = {
  per180: 250,
  perFlip: 650,
  grabPerSec: 600,
  grabBase: 280,
  tweakMul: 1.5,
  railPerMeter: 18, // plans/course-pacing 6.5: rails are about 4x longer, a median grind pays ~1.3x what it did
  switchUp: 400,
  switchUpMax: 3, // paid switch-ups per rail (the longer rails have 4x the window)
  // jib=2 (plans/course-pacing/JIB-PLAN.md 3.3): pop grades at a segment end and the line bonus
  railPopPerfect: 450, // x railBonus
  railPopGood: 200, // x railBonus
  lineClean: 400, // x segments: every pop GOOD or better
  linePerfect: 800, // x segments: every pop PERFECT
  perfectPop: 550,
  perfectSwap: 1500,
  ringPass: 850,
  smashCrate: 450,
  starCollect: 500,
  shardCollect: 100,
  nearMiss: 400,
  proximityPerSec: 450,
  stompBonus: 700,
  uberTrick: 4500,
  manualStart: 150,
  manualPerSec: 180,
  butterPop: 250,
  carveSlingshot: 600,
  wingFlare: 750,
  bikePump: 300,
  railSpinOut: 350,
  liveCallReward: 3500,
  rivalOvertake: 1000,
  rivalTakedown: 2200,
  slalomGate: 500,
  freshMul: 1.35,
  staleMul: 0.55,
  cleanMul: 1.25,
  sketchyMul: 0.5,
};

// ---------------------------------------------------------------------------
// v2 HANDLING (behind the `handling=2` toggle). See plans/vehicle-handling/PLAN.md.
// Ground steering is an edge -> heading carve model instead of a lateral-velocity servo.
// ---------------------------------------------------------------------------
export const HANDLING_V2 = {
  // engage/release: edge roll rates (1/s). k: how hard heading chases the edge (1/s).
  // grip: lateral grip in m/s² (caps yaw rate at grip / speed). psiMax: max travel angle (rad).
  board: { engage: 4, release: 30, k: 10, grip: 200, psiMax: 0.62 },
  ski: { engage: 7, release: 20, k: 40, grip: 260, psiMax: 0.48 },
  bike: { engage: 7, release: 30, k: 18, grip: 260, psiMax: 0.55, psiMaxSlow: 0.8, slowSpeed: 35, fastSpeed: 55 },
};

// Off-surface vehicles feel lazy, not just slower: multipliers on k / engage / grip.
export const HANDLING_SURFACE = {
  snow: {
    board: { kMul: 1, engageMul: 1, gripMul: 1 },
    ski: { kMul: 1, engageMul: 1, gripMul: 1 },
    bike: { kMul: 0.5, engageMul: 0.5, gripMul: 0.6 },
  },
  dirt: {
    board: { kMul: 0.7, engageMul: 0.7, gripMul: 0.75 },
    ski: { kMul: 0.6, engageMul: 0.6, gripMul: 0.7 },
    bike: { kMul: 1, engageMul: 1, gripMul: 1 },
  },
  ice: {
    board: { kMul: 0.8, engageMul: 1, gripMul: 0.9 },
    ski: { kMul: 1, engageMul: 1, gripMul: 1 },
    bike: { kMul: 0.5, engageMul: 0.5, gripMul: 0.55 },
  },
};

export const TUNING_V2 = {
  // Slope nudges cruise target & accel by up to ±10%
  gradeMean: -0.26,
  gradeK: 0.6,
  gradeMax: 0.1,
  // Ski TUCK
  tuckHold: 0.15,
  tuckCruiseMul: 1.1,
  tuckAccelMul: 1.3,
  tuckPsiMul: 0.6,
  tuckKMul: 0.5,
  tuckGripMul: 0.55,
  carveFlowComboAdd: 0.8,
  // Board butter pivot
  butterPivotRate: 300, // deg/s at full stick
  butterPivotCarveMul: 0.4,
  butterHalfPts: 200,
  // MTB timed pump
  pumpPerfectSpeed: 9,
  pumpPlainSpeed: 3,
  pumpEarly: 0.12,
  pumpLate: 0.1,
  pumpStompMaxH: 3.0,
  // Lateral push impulse decay (1/s)
  impulseDecay: 5,
};

// v2 WINGSUIT: attitude-driven glide with real speed <-> height trade, stall and bank-to-turn.
export const WING_V2 = {
  attitudeRate: 3.0, // how fast the body pitches toward the stick (1/s, full range = 2 units)
  gammaTrim: -0.035, // flight-path angle at neutral stick (rad) — gentle descent
  gammaUp: 0.32, // extra climb angle at full up
  gammaDown: 0.36, // extra dive angle at full down
  gammaResponse: 4.0, // flight path follows attitude (1/s) — this is the "mass" feel
  energyG: 26, // speed lost per unit sin(climb angle) (m/s²) — the energy trade
  drag: 0.25, // drag above the cruise/boost ceiling (1/s)
  dragLo: 1.0, // weak glide restore below the ceiling (1/s) — sustained climbs end in a stall
  speedStab: 0.12, // nose drops when slow (rad at 0 speed) so hands-off flight recovers speed
  thrust: 14, // rocket thrust while boosting (m/s²)
  boostLift: 0.06, // rockets also lift the nose a little (rad)
  stallSpeed: 36,
  stallSoft: 8, // m/s above stall speed where up-authority starts to fade (buffet)
  stallDrop: 0.3, // flight path is forced at least this steep (rad, down) while stalled
  stallRecover: 10, // m/s above stall speed before the stall clears
  bankRate: 6, // bank follows stick (1/s)
  turnSink: 0.03, // rad of extra sink at full bank
  lateralSpeed: 29, // m/s at full bank at reference speed
  lateralRef: 60,
  lateralResponse: 5,
  launchLiftGamma: 0.12, // thermal / launch assist floor on the flight path (rad)
  vyMin: -26,
  vyMax: 20,
};

// ---------------------------------------------------------------------------
// BALANCE v2 (behind the `balance=2` toggle). See plans/vehicle-balance/PLAN.md.
// Applies to the player and the bots alike (one speed formula, src/sim/pace.js).
// ---------------------------------------------------------------------------
export const BALANCE_V2 = {
  // Terrain synergy per biome instead of per surface, so the park belongs to the board and the Super-G to the ski
  synergy: {
    alpine: { board: 1.2, ski: 1.0, bike: 0.78, wing: 0.94 },
    canyon: { board: 0.74, ski: 0.74, bike: 1.24, wing: 0.96 },
    chasm: { board: 0.98, ski: 1.1, bike: 0.8, wing: 1.26 },
    sunset: { board: 1.0, ski: 1.18, bike: 0.78, wing: 0.94 },
  },
  // Board: closer to the ski on open snow (it was 25% slower cruising and 17% slower on Nitro)
  // Board: freestyle king again (on the same jump the ski used to spin further: 720 vs 540)
  vehicles: {
    board: { baseTopSpeed: 48, boostTopSpeed: 72, spinRate: 630, flipRate: 540 },
    ski: { spinRate: 520, flipRate: 470 },
  },
  // Nitro adds a fixed delta on top of your terrain speed (it used to ignore terrain, so the wrong vehicle on Nitro
  // was as fast as the right one)
  boostOverTerrain: true,
  // APEX: one meter, filled about 2-3 times in a strong 2-minute race (it used to fill every ~4 s)
  apexFillMul: 0.1,
  apexOffTerrainMul: 0.5, // fill rate when you're not on a vehicle that suits the biome
  // APEX perk: while it burns, the signature moves of the vehicle you're on pay x3 (instead of x2) and each one
  // extends the burn a little. The perk follows your current vehicle, so swapping mid-APEX is fine.
  signature: {
    board: ['rail', 'trick', 'butter', 'star'],
    ski: ['gate', 'carve', 'pop'],
    bike: ['smash', 'pump', 'wheelie'],
    wing: ['ring', 'sky', 'flare', 'prox'],
  },
  perkScoreMul: 1.5, // on top of APEX x2 -> x3
  perkExtendT: 0.6, // s of APEX added per signature move
  perkExtendMax: 5, // s at most per APEX
};
