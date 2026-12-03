import { PILOTS, flyFlight } from '../../../tests/lib/flight-pilots.mjs';
import { TICK } from '../../../src/sim/constants.js';
const P = { HANDS_OFF: PILOTS.HANDS_OFF, RING_LINE: PILOTS.RING_LINE, ACE: PILOTS.ACE, KISS: PILOTS.KISS, LOW_LINE: PILOTS.LOW_LINE,
  DIVE_ALL: () => (g) => (g.fl && g.fl.phase === 'wing' ? { pitch: -1 } : {}),
  PORPOISE: () => (g) => (g.fl && g.fl.phase === 'wing' ? { pitch: Math.sin(g.fl.t * 2 * Math.PI / 1.5) > 0 ? 1 : -1 } : {}) };
for (const lap of [0, 1, 2]) {
  for (const [name, mk] of Object.entries(P)) {
    const samples = [];
    const pilot = mk();
    const wrap = (g, f) => { const i = pilot(g, f); if (g.fl && g.fl.phase === 'wing') samples.push({ t: g.fl.t, x: g.s - g.fl.b0, mom: g.fl.mom || 0, real: g.fl.real, sp: g.speed, hit: g.fl.hitT, bull: g.fl.F.sThread + 20, flow: g.fl.flow.flow }); return i; };
    const r = flyFlight({ lap, pilot: wrap });
    const lf = r.g.lastFlight || {};
    const atBull = samples.find((q) => q.x >= q.bull) || samples[samples.length - 1];
    const peak = Math.max(...samples.map((q) => q.mom)), minM = Math.min(...samples.map((q) => q.mom));
    const avg = samples.reduce((a, q) => a + q.mom, 0) / samples.length;
    const maxReal = Math.max(...samples.map((q) => q.real || 0));
    console.log(`lap ${lap} ${name.padEnd(10)} t ${samples[samples.length-1].t.toFixed(1)}s mom@bull ${atBull.mom.toFixed(3)} end ${(lf.mom ?? 0).toFixed(3)} peak ${peak.toFixed(3)} min ${minM.toFixed(3)} avg ${avg.toFixed(3)} maxReal ${maxReal.toFixed(0)} flow ${(lf.flow ?? 0).toFixed(2)} landing ${lf.landing} veh ${lf.landVeh}`);
  }
}
