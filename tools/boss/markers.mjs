// APEX DROP boss jumps: marker data for previewers and level tools, read from the built course.
// Run: node tools/boss/markers.mjs > plans/boss-jumps/boss-jumps.json
//
// Plans laps 0 to 2 with boss jumps on (MountainTerrain(seed, { boss: true })) and writes every
// built jump as plain data: where it sits on the course (s, metres along the run, the same axis
// as game.s), its run-in, lip, LEGEND apex, tier zones, landing end, landmark, steep kick and
// perch. Sizes come from src/sim/boss.js, so this file never drifts from the game. The wingsuit
// jumps (3, 7, 11) are not built and are not listed. src/preview/levelPreview.js bundles the
// output; run tests/preview.test.mjs after regenerating it.
import { MountainTerrain } from '../../src/sim/terrain.js';
import { BIOME_DESIGN } from '../../src/sim/grammar.js';
import { BOSS_REWARDS, bossKick, solveBossLaunch } from '../../src/sim/boss.js';

const seed = Number(process.argv[process.argv.indexOf('--seed') + 1]) || 1337;
const r1 = (x) => Math.round(x * 10) / 10;

/** Arena per ground biome index (alpine, canyon, -, sunset). */
const ARENAS = [
  { id: 'frost-park', from: 'alpine', to: 'canyon', home: 'board' },
  { id: 'the-rim', from: 'canyon', to: 'chasm', home: 'bike' },
  null,
  { id: 'summit-stadium', from: 'sunset', to: 'alpine', home: 'ski' },
];
/** One line on what each jump takes you over (plans/boss-jumps/PLAN.md section 4). */
const OVER = {
  1: 'over the chairlift line; BIG FROST far ahead',
  2: 'across the canyon gap between rock fins',
  4: 'out of the torii tunnel, past the pagoda; LEGEND lands on the giant torii',
  5: 'over the frozen lake as the shark breaches',
  6: 'across the canyon over a freight train on a trestle',
  8: 'off the back of the main stage, over the crowd',
  9: "over BIG FROST, who holds his board out over the landing",
  10: 'across the canyon between the masts of a galleon firing a broadside',
  12: 'over the crater as the volcano erupts',
};

const t = new MountainTerrain(seed, { boss: true });
const jumps = [];
for (let lap = 0; lap < 3; lap++) {
  for (const b of t.planner.plan(lap).bossJumps) {
    const bi = t.getBiomeInfo(b.lipS);
    const arena = ARENAS[bi.b ?? ARENAS.findIndex((a) => a && a.from === bi.biome.id)] || null;
    const design = BIOME_DESIGN[bi.biome.id]?.designSpeed ?? 0;
    const kick = bossKick(b.n);
    const L = b.zones.LEGEND;
    const y0 = t.groundY(b.lipS, 0) + b.lipH;
    const H = y0 + t.baseYSlope(b.lipS) * L.x - t.groundY(b.lipS + L.x, 0);
    const sol = solveBossLaunch(design * 1.13 * kick.fwd, L.x, L.apex, H);
    const zones = {};
    for (const tier of b.tierNames) {
      const z = b.zones[tier];
      const rw = BOSS_REWARDS[tier];
      zones[tier] = { s0: r1(z.s0), s1: r1(z.s1), dropM: r1(z.drop), apexM: r1(z.apex), reward: { points: rw.points, boost: rw.boost } };
    }
    jumps.push({
      n: b.n,
      id: `${arena ? arena.id : bi.biome.id}-lap${lap + 1}`,
      name: b.name,
      lap: lap + 1,
      arena: arena?.id ?? null,
      border: arena ? `${arena.from}>${arena.to}` : null,
      homeVehicle: arena?.home ?? null,
      kind: b.gap ? 'gap' : 'kicker',
      over: OVER[b.n] || '',
      finale: !!b.finale,
      designSpeed: design,
      windupStartS: r1(b.windupS),
      rampS: r1(b.rampS),
      lipS: r1(b.lipS),
      lipHeightM: r1(b.lipH),
      apexS: r1(b.lipS + sol.v * (sol.vy / sol.g)),
      apexHeightM: r1(L.apex),
      zones,
      landEndS: r1(b.lipS + b.landEndX),
      runoutEndS: r1(b.exitS),
      legendAirS: r1(sol.T),
      ...(b.gap ? { gap: { s0: r1(b.lipS + b.gap.x0), s1: r1(b.lipS + b.gap.x1), depthM: b.gap.depth, fail: b.gap.fail } } : {}),
      landmark: { kind: b.landmark },
      kick: { fwd: kick.fwd, apex: kick.apex },
      perch: kick.perch ? { ...kick.perch } : null,
    });
  }
}

console.log(JSON.stringify({
  _doc: `Boss jump markers for previewers, read from the built course (MountainTerrain seed ${seed}, boss on, laps 1 to 3). s is metres along the run (game.s); heights in metres. apexHeightM is the LEGEND apex above the lip line; each zone carries its tier apex, its drop below the lip and its reward (boost is a fraction of cruise speed, fading over 3 s). kick is the steep kick (air speed = fwd x lip speed, apexes x apex); perch is the landmark LEGEND lands on, if any. legendAirS is the LEGEND float at the biome's design speed. Regenerate with node tools/boss/markers.mjs.`,
  course: { seed, laps: 3, lapLengths: [0, 1, 2].map((l) => r1(t.layout.lapLen(l))) },
  jumps,
}, null, 1));
