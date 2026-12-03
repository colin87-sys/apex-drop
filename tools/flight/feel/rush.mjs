// Rush along a flight for a pilot: node tools/flight/feel/rush.mjs [lap] [pilot]
import { ApexGame } from '../../../src/sim/game.js';
import { TICK } from '../../../src/sim/constants.js';
import { PILOTS, DEFAULT_FLAGS } from '../../../tests/lib/flight-pilots.mjs';
const lap = Number(process.argv[2] ?? 0), name = process.argv[3] ?? 'HANDS_OFF';
const g = new ApexGame({ seed: 1337, flight: true, massDrop: true, packSize: 6, ...DEFAULT_FLAGS });
const rift = g.terrain.flightAt(g.terrain.layout.biomeStart(lap, 2) + 10);
g.s = rift.s0 - 60; g.speed = 50;
const pilot = PILOTS[name](7);
for (let f = 0; f < 60 / TICK; f++) {
  g.shields = 3; g.step(TICK, pilot(g, f)); g.consumeEvents();
  if (!g.fl) { if (g.s > rift.s0 + 10) break; continue; }
  if (f % 30 === 0) console.log((g.s - rift.s0).toFixed(0), g.fl.phase, 'rush', g.fl.rush.toFixed(3), 'stage', g.fl.rushStage.toFixed(2), 'mom', (g.fl.mom || 0).toFixed(3), 'real', (g.fl.real || 0).toFixed(0));
}
