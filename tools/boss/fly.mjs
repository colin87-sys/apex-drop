// APEX DROP boss jumps: fly every built jump in the real sim and print what each tier gets.
// Run: node tools/boss/fly.mjs [--jumps 1,5,9] [--kick '{"1":{"fwd":0.65,"apex":2.6}}'] [--seed 1337]
//
// For each jump and each ground vehicle it rides straight into the kicker at 0.97, 1.04 and 1.12
// times that vehicle's own cruise (ROOKIE, PRO, LEGEND with a perfect pop), the same way
// tests/boss.test.mjs does, and prints: the tier it landed in, the landing x (m past the lip),
// the apex (m above the approach line), the air time, the float gravity as a fraction of
// GRAVITY (1.00 or FLOAT_MIN means the clamp bit) and the launch angle above the horizon.
//
// --kick tries BOSS_KICK entries without editing src/sim/boss.js (the table is patched in memory
// for this run only). Use it to size a jump's steep kick before committing the entry.
// This reads the sim only; it changes nothing in the game.

import { ApexGame } from '../../src/sim/game.js';
import * as B from '../../src/sim/boss.js';
import { GRAVITY } from '../../src/sim/constants.js';

const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : def;
};
const seed = Number(arg('seed', 1337));
const jumps = String(arg('jumps', '1,2,4,5,6,8,9,10,12')).split(',').map(Number);
Object.assign(B.BOSS_KICK, JSON.parse(arg('kick', '{}')));

function fly(vehicle, n, ratio, pop) {
  const g = new ApexGame({ seed, vehicle, boss: true, massDrop: false, packSize: 5 });
  let b = null;
  for (let lap = 0; lap < 3 && !b; lap++) b = g.terrain.planner.plan(lap).bossJumps.find((x) => x.n === n);
  if (!b) return null;
  g.s = b.lipS - 70;
  g.u = 0;
  g.h = 0;
  g.mode = 'ground';
  let air = null;
  let T = 0;
  let cruise = 0;
  let vAir = 0;
  for (let i = 0; i < 60 * 30 && !g.lastBoss; i++) {
    if (g.mode === 'ground' && g.bossGauge) {
      cruise = g.bossGauge.cruise;
      g.speed = cruise * ratio;
    }
    if (pop && g.bossGauge && g.bossGauge.toLip < 9) g.popBufferT = 0.3;
    g.step(1 / 60, {});
    g.consumeEvents();
    if (g.bossAir && g.mode === 'air') {
      if (!air) vAir = g.speed;
      air = g.bossAir;
      T += 1 / 60;
    }
  }
  return { b, last: g.lastBoss, air, T, cruise, vAir };
}

console.log('tier landed, x = landing (m past the lip), a = apex (m above the approach line), T = air time (s), k = float gravity / GRAVITY, angle = launch above the horizon');
for (const n of jumps) {
  let head = false;
  for (const vehicle of ['board', 'ski', 'bike']) {
    const cells = [];
    let cruise = 0;
    for (const [label, ratio, pop] of [['ROOKIE', 0.97, false], ['PRO', 1.04, false], ['LEGEND', 1.12, true]]) {
      const r = fly(vehicle, n, ratio, pop);
      if (!r || !r.last) {
        cells.push(`${label}: no result`);
        continue;
      }
      if (!head) {
        const z = r.b.zones;
        console.log(`\n#${n} ${r.b.name}  lip ${r.b.lipH.toFixed(1)} m, run-in ${(r.b.rampS - r.b.windupS).toFixed(0)} m, zones ${r.b.tierNames.map((t) => `${t} ${z[t].x0.toFixed(0)}-${z[t].x1.toFixed(0)}`).join(', ')}, landing ends ${r.b.landEndX.toFixed(0)}${r.b.gap ? `, gap ${r.b.gap.x0}-${r.b.gap.x1.toFixed(0)} (${r.b.gap.depth} m deep)` : ''}, kick ${JSON.stringify(B.bossKick(n))}`);
        head = true;
      }
      cruise = r.cruise;
      const a = r.air;
      const ang = a ? ((Math.atan2(Math.sqrt(2 * a.g * a.apex), r.vAir) + Math.atan(r.b.approachGrade)) * 180) / Math.PI : 0;
      const got = r.last.fell ? 'FELL' : r.last.tier || 'none';
      const flag = got === label ? '' : ' <-- wrong zone';
      cells.push(`${label}: ${got}${r.last.perched ? '+perch' : ''} x${r.last.x.toFixed(0)} a${a ? a.apex.toFixed(0) : '?'} T${r.T.toFixed(1)} k${a ? (a.g / GRAVITY).toFixed(2) : '?'} ${ang.toFixed(0)}deg${flag}`);
    }
    console.log(`  ${vehicle.padEnd(5)} cruise ${cruise.toFixed(0)} m/s | ${cells.join(' | ')}`);
  }
}
