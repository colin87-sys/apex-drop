// Writes tests/fixtures/jank-baseline.json: every J1 to J25 number of the rider jank report, from the code as it is
// now. J34 (tests/flowOff.test.mjs) holds a run with the flow layer off (?flowlayer=0) to these numbers: "flag off is
// today". Rewrite it only when a change to the old body is meant (say so in the PR).
//   node tools/rider-baseline.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fullReport, groundReport, baselineOf } from '../tests/jank.mjs';

const file = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../tests/fixtures/jank-baseline.json');
const base = baselineOf(fullReport(), groundReport());
fs.writeFileSync(file, JSON.stringify(base, null, 1) + '\n');
console.log(`${Object.keys(base).length} numbers -> ${file}`);
