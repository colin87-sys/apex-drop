// Transfer report (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN.md 4.1, stage N0): on each line's no-input ride (seed 0),
// every air of 0.5 s or more that lands on a rail, a roof or into a wall ride, and the rail exits that run into a
// kicker within 1.5 s. Rules: tests/transfer.mjs. Pure: no browser.
//
//   node tools/transfer-report.mjs           the table and each transfer
//   node tools/transfer-report.mjs --json    the rows as JSON
import { allTransferStats } from '../tests/transfer.mjs';

const rows = allTransferStats();
if (process.argv.includes('--json')) { console.log(JSON.stringify(rows, null, 1)); process.exit(0); }
console.log('| Line | Onto a rail | Onto a roof | Into a wall | Rail to rail by a pop | In the Garden | Rail exit into a kicker within 1.5 s |');
console.log('|---|---|---|---|---|---|---|');
for (const s of rows) console.log(`| ${s.line} | ${s.rail} | ${s.roof} | ${s.wall} | ${s.railToRail} | ${s.garden} | ${s.exits.length} |`);
console.log('\n(rail, roof and wall count the mountain only; the Garden column counts every kind there)');
for (const s of rows) {
  console.log(`\n${s.line}:`);
  for (const t of s.transfers) console.log(`  ${t.fromKind}(${t.from || '-'}) -> ${t.toKind}(${t.to}) air ${t.air.toFixed(2)} s, pz ${t.z0.toFixed(0)} to ${t.z.toFixed(0)}, ${(t.v * 3.6).toFixed(0)} km/h [${t.zone}]`);
  for (const e of s.exits) console.log(`  exit ${e.rail} -> ${e.kicker} (${e.gap.toFixed(1)} s)`);
  if (!s.transfers.length && !s.exits.length) console.log('  none');
}
