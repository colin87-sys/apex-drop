// debug: trace the K>R / R>R approaches into one rail (railreach's feeders), every try: outcome, style and the events from A on
//   node tools/threelines/pairtrace.mjs <line> <railId> [--from go1234] [--tries N] [--rails2] [--full]
process.env.JJ_MAP = 'threelines';
const args = process.argv.slice(2), opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
if (args.includes('--rails2')) (await import('../../src/config.js')).setRails2(true);
process.argv[1] = 'pairtrace';
const RR = await import('./railreach.mjs');
const C = await import('./connect.mjs');
const line = args[0], id = args[1], from = opt('--from', null), tries = +opt('--tries', 10);
const N = C.nodes(line), Bn = N.find((n) => n.id.endsWith(id));
let s = 12345; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
for (const pr of RR.feeders(Bn, N)) {
  if (from && !pr.A.id.endsWith(from)) continue;
  console.log(`== ${pr.A.id} ${pr.A.rec.name} > ${Bn.id} gap ${pr.gap} lat ${pr.lat}${pr.rev ? ' rev' : ''}`);
  for (let i = 0; i < tries; i++) {
    const tr = []; const o = C.tryPair(pr, 12 * 1.225, R, tr);
    const ev = tr.filter((l) => l.startsWith('  ')).map((l) => l.trim().replace(/^[\d.]+ /, '')).filter((l) => !/^(edge|graze-end|pop-armed)/.test(l));
    console.log(o.outcome.padEnd(7), o.style.padEnd(8), ev.join(', ').slice(0, 400));
    if (args.includes('--full') && o.outcome !== 'OK') { const k = tr.findIndex((l) => /takeoff/.test(l)); console.log(tr.slice(Math.max(0, k - 12), k + 50).join('\n')); }
  }
}
