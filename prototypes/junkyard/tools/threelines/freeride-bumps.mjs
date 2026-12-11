// Small bumps off the guided line (coin, 10 Dec: "small bumps ... still pop me into the air"). A free rider: from the map's spawn it follows the
// main line's autopilot heading plus a slow random drift of up to +-40 degrees (a player picking their own way down, off the guide), never popping.
// Counts every take-off that is not from a kicker, feature, rail or quarter (takeoffIdAt / the event's `from`), by its air time (real s), per km.
//   JJ_MAP=peakpark node tools/threelines/freeride-bumps.mjs [--runs 20] [--secs 90]      (JJ_GROUND_HOLD=0: the hold off, for an A/B)
process.env.JJ_MAP = process.env.JJ_MAP || 'peakpark';
const { createRider } = await import('../../src/sim/rider.js');
const { createAutopilot } = await import('../../src/sim/autopilot.js');
const { SPAWN } = await import('../../src/park/zones.js');
const { SIM } = await import('../../src/config.js');
const args = process.argv.slice(2), opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const RUNS = +opt('--runs', 20), SECS = +opt('--secs', 90), DT = 1 / 120, RS = SIM.WORLD_RATE;
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const bins = [0.3, 0.6, 1.0, 1.5, Infinity], cnt = bins.map(() => 0);
let relaunch = 0, lastLand = -9, km = 0, airPlain = 0, airAll = 0, tAll = 0, feat = 0, sketchy = 0, lands = 0;
for (let run = 0; run < RUNS; run++) {
  const R = rng(1000 + run), r = createRider({ spawn: SPAWN }), ap = createAutopilot({ line: 'main', railPops: false, tricks: false });
  let drift = 0, tgt = 0, seen = 0, open = null;
  for (let t = 0; t < SECS; t += DT) {
    if (Math.floor(t / 1.5) !== Math.floor((t - DT) / 1.5)) tgt = (R() * 2 - 1) * 0.7;
    drift += (tgt - drift) * 0.01;
    const a = ap.input(r), px = r.x, pz = r.z;
    r.step(DT, { steer: Math.max(-1, Math.min(1, (a.steer || 0) + drift)) });
    km += Math.hypot(r.x - px, r.z - pz) / 1000;
    if (r.mode === 'AIR') airAll += DT;
    tAll += DT;
    for (; seen < r.events.length; seen++) {
      const e = r.events[seen];
      if (e.type === 'takeoff' && !e.from && t - lastLand < 0.1) relaunch++;
      if (e.type === 'takeoff') open = { plain: !e.from && (e.kind === 'lip' || e.kind === 'drop'), t };
      if ((e.type === 'land' || e.type === 'bail') && open) {
        const air = (t - open.t) / RS;
        lastLand = t; lands++; if (e.grade === 'SKETCHY' || e.type === 'bail') sketchy++;
        if (open.plain) { airPlain += air; for (let i = 0; i < bins.length; i++) if (air < bins[i]) { cnt[i]++; break; } } else feat++;
        open = null;
      }
    }
  }
}
console.log(`${RUNS} free rides, ${km.toFixed(1)} km, ${(100 * airAll / tAll).toFixed(0)}% of the time in the air, ${feat} feature airs, ${sketchy}/${lands} landings sketchy or bailed`);
console.log(`take-offs off plain snow within 0.1 s of a landing (re-launched by the touchdown itself): ${relaunch} of ${lands} landings`);
console.log(`plain-snow take-offs per km by air (real s): ${bins.map((b, i) => `<${b}: ${(cnt[i] / km).toFixed(1)}`).join(', ')}; total ${(cnt.reduce((a, b) => a + b, 0) / km).toFixed(1)}/km, ${airPlain.toFixed(0)} s in the air`);
