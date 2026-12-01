// Momentum at the thread (the bullseye's plane) for each pilot and lap: node tools/flight/feel/tiers.mjs
import { flyFlight, PILOTS } from '../../../tests/lib/flight-pilots.mjs';
import { FLIGHT_MOM, flightSchedule } from '../../../src/sim/flight.js';
for (const lap of [0, 1, 2]) {
  const bull = flightSchedule(lap).find((p) => p.kind === 'bull');
  const row = [];
  for (const name of ['HANDS_OFF', 'RING_LINE', 'ACE', 'KISS', 'SLOPPY']) {
    let m = null, tier = null, peak = 0;
    flyFlight({ lap, pilot: (() => { const p = PILOTS[name](5); return (g, f) => { const fl = g.fl; if (fl) { peak = Math.max(peak, fl.mom || 0); if (m === null && g.s - fl.b0 >= bull.x) m = fl.mom || 0; if (fl.tier) tier = fl.tier; } return p(g, f); }; })() });
    row.push(`${name} ${(m / FLIGHT_MOM.max).toFixed(2)} (peak ${(peak / FLIGHT_MOM.max).toFixed(2)})${tier ? ' ' + tier : ''}`);
  }
  console.log(`lap ${lap}: ` + row.join(' | '));
}
