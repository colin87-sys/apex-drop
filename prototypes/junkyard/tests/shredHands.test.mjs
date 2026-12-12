// ?air=shred, the hand layer: Shredders' Bloody Dracula poses lock both hands onto the tail (8104_Bloodydracula2,
// LeftHandLockPosition / RightHandLockPosition, strength 1). The sim must carry those locks to the render (blend mode 4).
import test from 'node:test';
import assert from 'node:assert/strict';
import { SHRED_AIR, simTime } from '../src/config.js';
import { setShredLib } from '../src/sim/shred/index.js';
import lib from '../src/sim/shred/airLibData.js';
import { createTricks } from '../src/sim/tricks.js';

test('Bloody Dracula: both hands lock onto the tail', () => {
  setShredLib(lib);
  const was = { on: SHRED_AIR.ON, as: SHRED_AIR.ASSIST };
  SHRED_AIR.ON = true; SHRED_AIR.ASSIST = true;
  try {
    const Treal = 2.4, r = { time: 0, airTime: 0, switch: false }, tr = createTricks(r, () => {});
    const T = simTime(Treal); tr.takeoff(null); tr.setAir(T);
    let f = 0, g = 0, two = 0, best = null, before = 1;
    while (r.airTime < T) {
      const t = r.airTime * Treal / T;
      if (!f && t > 0.05) { f = 1; tr.flick('up-left', T - r.airTime, {}); }
      if (!g && t > 0.25) { g = 1; tr.grabLatch({ stick: 'up' }, {}); }
      if (!two && t > 0.5) { two = 1; tr.grabTwo(); }
      tr.step(1 / 120, { hold: false, left: T - r.airTime }); r.time += 1 / 120; r.airTime += 1 / 120;
      const p = tr.view().shred.pose;
      if (t < 0.4) before = Math.min(before, Math.max(p.lockLW, p.lockRW));
      if (t > 1.2 && t < 1.8 && (!best || p.lockLW + p.lockRW > best.lockLW + best.lockRW)) best = { ...p };
    }
    assert.ok(before < 0.05, `no lock before the grab (${before})`);
    assert.ok(best.lockLW > 0.95 && best.lockRW > 0.95, `both hands locked (${best.lockLW}, ${best.lockRW})`);
    // the tail is +Z in our board frame; the hands either side of the centre line
    assert.ok(best.lockL[2] > 0.5 && best.lockR[2] > 0.5, `on the tail (${best.lockL[2]}, ${best.lockR[2]})`);
    assert.ok(best.lockL[0] < best.lockR[0], 'left hand left of the right');
  } finally { SHRED_AIR.ON = was.on; SHRED_AIR.ASSIST = was.as; }
});
