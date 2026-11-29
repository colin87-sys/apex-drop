// APEX DROP boss jumps: marker data for previewers and level tools (plans/boss-jumps/PLAN.md).
// Run: node tools/boss/markers.mjs > plans/boss-jumps/boss-jumps.json
//
// Writes the 12 race boss jumps as plain data: where each one sits on the course (s, metres
// along the run, same axis as game.s), its run-in, lip, apex, tier zones, landing end and
// landmark. Phase 1 course: 840 m biomes, a 3,360 m cycle, borders at multiples of 840.
// The apex sits on the border (the "border is in the air", section 3). Sizes come from the
// per-lap table in section 4.1; zone distances are measured from the lip.
// This is design data, not the sim: when the boss jumps are built, the planner's anchors
// (kind 'bossJump') replace it, with the same field names where possible.
import { solveTier } from './boss-table.mjs';

const BIOME_LEN = 840;
const CYCLE = BIOME_LEN * 4;
const BIOMES = ['alpine', 'canyon', 'chasm', 'sunset'];
const DESIGN_SPEED = { alpine: 49, canyon: 63, chasm: 66, sunset: 67 }; // grammar.json (PR #7)
const LAP_SPEED_BONUS = 4.5; // PHYSICS.tierSpeedBonus per cycle

// Per lap: LEGEND zone X, apex A, drop H (section 4.1), windup seconds, run-out seconds
const LAPS = [
  { legendX: 130, apex: 9, drop: 14, windup: 2.0, runout: 1.0, camera: 'light' },
  { legendX: 180, apex: 14, drop: 28, windup: 2.5, runout: 1.5, camera: 'full' },
  { legendX: 250, apex: 22, drop: 52, windup: 3.0, runout: 2.0, camera: 'full+' },
];
const FINALE = { legendX: 340, apex: 35, drop: 80, windup: 3.5, runout: 2.0, camera: 'finale' };
const ZONE_FRAC = { ROOKIE: 0.68, PRO: 0.84, LEGEND: 1.0, APEX: 1.12 };
const ZONE_HALF = 0.07; // each zone spans +-7% of LEGEND X around its centre

const ARENAS = [
  { id: 'frost-park', from: 'alpine', to: 'canyon', home: 'board' },
  { id: 'the-rim', from: 'canyon', to: 'chasm', home: 'bike' },
  { id: 'rift-out', from: 'chasm', to: 'sunset', home: 'wing' },
  { id: 'summit-stadium', from: 'sunset', to: 'alpine', home: 'ski' },
];

// [lap][arena]: name, kind, landmark, what you jump over, set piece notes
const JUMPS = [
  [
    ['FROST STEP', 'kicker', { kind: 'big-frost', pose: 'board-overhead', heightM: 45, u: -28, sFromLip: 30 }, 'past BIG FROST\'s knees'],
    ['CANYON GAP', 'gap', { kind: 'rock-fins', gapM: 22, u: 0, sFromLip: 0 }, 'a 22 m gap between two rock fins'],
    ['ICE RING', 'wing-ring', { kind: 'ice-ring', diameterM: 14, u: 0, sFromLip: 0, yAboveLip: 4 }, 'through a small ice ring, flare onto the runway'],
    ['STADIUM BOOTER', 'kicker', { kind: 'grandstands', lengthM: 160, u: 0, sFromLip: -80 }, 'over the packed grandstands'],
  ],
  [
    ['SHOULDER HIGH', 'kicker', { kind: 'big-frost', pose: 'board-overhead', heightM: 45, u: -22, sFromLip: 55 }, 'level with BIG FROST\'s head and shoulders'],
    ['FREIGHT GAP', 'gap', { kind: 'freight-train', gapM: 60, u: 0, sFromLip: 0, moving: true }, 'a wide canyon gap with a freight train underneath'],
    ['BRIDGE BOLT', 'wing-slot', { kind: 'split-ice-bridge', slotM: 12, u: 0, sFromLip: 40 }, 'through the slot of a split, raised ice bridge'],
    ['SKYHOOK', 'hung-ramp', { kind: 'cargo-helicopter', u: 0, sFromLip: -20, yAboveLip: 6, moving: true }, 'off a ramp held by a helicopter; LEGEND clears the helicopter'],
  ],
  [
    ['ARM DROP', 'kicker-onto-landmark', { kind: 'big-frost', pose: 'arm-out', heightM: 45, u: -18, sFromLip: 70 }, 'under (or onto) BIG FROST\'s outstretched arm, drop off its hand'],
    ['THE MOUTH', 'rim-launch', { kind: 'mouth-arch', heightM: 40, u: 0, sFromLip: -10 }, 'through the roaring arch, over the 112 m Rift drop, wingsuit deploys'],
    ['SUNGATE', 'wing-ring', { kind: 'sun-ring', diameterM: 40, u: 0, sFromLip: 0, yAboveLip: 10 }, 'through the giant sun ring, flare onto the runway'],
    ['THE APEX DROP', 'mega-roll-in', { kind: 'roll-in-tower', heightM: 60, u: 0, sFromLip: -120, helicopters: 2, finishArchSFromLip: 90 }, 'over the whole stadium; finish line between two helicopters'],
  ],
];

function apexX(X, A, H) {
  return X * Math.sqrt(A) / (Math.sqrt(A) + Math.sqrt(A + H));
}

const r1 = (x) => Math.round(x * 10) / 10;
const out = [];
let n = 0;
for (let lap = 0; lap < 3; lap++) {
  for (let b = 0; b < 4; b++) {
    n++;
    const arena = ARENAS[b];
    const finale = lap === 2 && b === 3;
    const size = finale ? FINALE : LAPS[lap];
    const [name, kind, landmark, over] = JUMPS[lap][b];
    const vA = DESIGN_SPEED[arena.from] + LAP_SPEED_BONUS * lap;
    const vB = DESIGN_SPEED[arena.to] + LAP_SPEED_BONUS * lap;
    const borderS = lap * CYCLE + (b + 1) * BIOME_LEN;
    const proX = size.legendX * ZONE_FRAC.PRO;
    const lipS = borderS - apexX(proX, size.apex * 0.8, size.drop * 0.7);
    const zones = {};
    for (const tier of finale ? ['ROOKIE', 'PRO', 'LEGEND', 'APEX'] : ['ROOKIE', 'PRO', 'LEGEND']) {
      const c = size.legendX * ZONE_FRAC[tier];
      const h = size.legendX * ZONE_HALF;
      zones[tier] = { s0: r1(lipS + c - h), s1: r1(lipS + c + h), dropM: r1(size.drop * ZONE_FRAC[tier]) };
    }
    const lastZone = finale ? zones.APEX : zones.LEGEND;
    const landEndS = lastZone.s1 + 30;
    const legend = solveTier(vA, size.legendX, size.apex, size.drop);
    const { sFromLip, ...lm } = landmark;
    out.push({
      n,
      id: `${arena.id}-lap${lap + 1}`,
      name,
      lap: lap + 1,
      arena: arena.id,
      border: `${arena.from}>${arena.to}`,
      homeVehicle: arena.home,
      kind,
      over,
      finale,
      camera: size.camera,
      designSpeed: vA,
      windupStartS: r1(lipS - size.windup * vA),
      lipS: r1(lipS),
      apexS: borderS,
      apexHeightM: size.apex,
      zones,
      landEndS: r1(landEndS),
      runoutEndS: r1(landEndS + size.runout * vB),
      legendAirS: r1(legend.T),
      landmark: { ...lm, s: r1(lipS + sFromLip) },
      ...(landmark.finishArchSFromLip ? { finishArchS: r1(lipS + landmark.finishArchSFromLip) } : {}),
    });
  }
}

console.log(JSON.stringify({
  _doc: 'Boss jump markers for previewers (plans/boss-jumps/PLAN.md, section 4). s is metres along the run (game.s); u is lateral metres from the track centre; heights in metres. Design data, regenerate with node tools/boss/markers.mjs.',
  course: { biomeLength: BIOME_LEN, cycleLength: CYCLE, laps: 3, biomes: BIOMES },
  jumps: out,
}, null, 1));
