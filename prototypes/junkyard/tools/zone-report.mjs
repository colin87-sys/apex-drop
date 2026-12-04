// Zone report (junkyard-proto/v2-zones/FABLE-ZONE-THEMES-PLAN.md, stage Z0): the plan's audit table 1.1 from the
// layout and the scatter, each zone against its identity card (src/park/layout/identity.js), and the cosine between
// zones that touch. Pure: no browser.
//
//   node tools/zone-report.mjs            (the table)
//   node tools/zone-report.mjs --json     (the signatures as JSON)
import { zoneSignatures, touchingZones, cosineOf, SKIN_CLASSES } from '../tests/zonestats.mjs';
import { ZONE_RATCHET_STAGE } from '../src/park/layout/identity.js';

const sig = zoneSignatures();
if (process.argv.includes('--json')) {
  console.log(JSON.stringify(Object.values(sig).map(({ zone, card, verbs, ...s }) => ({ ...s, verbs: [...verbs] })), null, 1));
  process.exit(0);
}
const pct = (v) => `${Math.round(v * 100)}%`;
const band = (b) => `${pct(b[0])}-${pct(b[1])}`;
console.log(`Zone report (ratchet row ${ZONE_RATCHET_STAGE})\n`);
console.log('| Zone | Theme | ha | Kickers S/M/L/XL | Rails | Boxes | Quarters, banks | Natural / built / steel | Mix target n/b/s | Park-skin kickers | Trees | Trees/ha | Rocks | Empty | Verbs |');
console.log('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const s of Object.values(sig)) {
  const k = s.kickers, c = s.card;
  console.log(`| ${s.name} | ${c ? c.theme : '(no card)'} | ${s.ha.toFixed(2)} | ${k.S}/${k.M}/${k.L}/${k.XL} | ${s.rails} | ${s.boxes} | ${s.quarters}, ${s.banks} | `
    + `${SKIN_CLASSES.map((x) => pct(s.share[x])).join(' / ')} | ${c ? SKIN_CLASSES.map((x) => band(c.mix[x])).join(' / ') : '-'} | ${s.parkKickers} | ${s.trees} | `
    + `${s.treesPerHa.toFixed(1)} | ${s.rocks}${s.bands ? ` (${s.bands} bands)` : ''} | ${pct(s.empty)} | ${[...s.verbs].sort().join(' ')} |`);
}
console.log('\nTouching zones, cosine of the signatures (skin-class and family shares):');
for (const [a, b] of touchingZones()) console.log(`  ${a} ~ ${b}: ${cosineOf(sig[a].vector, sig[b].vector).toFixed(2)}`);
