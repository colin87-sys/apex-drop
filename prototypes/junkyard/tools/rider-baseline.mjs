// Writes tests/fixtures/jank-baseline.json: every J1 to J25 number of the rider jank report, from the code as it is
// now. J34 (tests/flowOff.test.mjs) holds a run with the flow layer off (?flowlayer=0) to these numbers: "flag off is
// today". Rewrite it only when a change to the old body is meant (say so in the PR).
//   node tools/rider-baseline.mjs
// With --trick it writes tests/fixtures/jank-baseline-flow.json instead: the same numbers with the flow layer ON, from the code before
// the trick layer (FABLE-TRICK-JUMP-LANDING-ANIMATION-PLAN J51: with ?tricklayer=0 every J1 to J25 number equals it).
//   node tools/rider-baseline.mjs --trick
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fullReport, groundReport, baselineOf } from '../tests/jank.mjs';
import * as CONFIG from '../src/config.js';

// the conditions of the tests that read the files (tests/flowOff.test.mjs J34, tests/trickOff.test.mjs J51): the old clip
// animator (POSEANIM off), and the flow layer off (J34) or the trick layer off (J51)
CONFIG.POSEANIM.ON = false;
if (process.argv.includes('--trick')) CONFIG.TRICKLAYER.ON = false; else CONFIG.FLOWLAYER.ON = false;

const file = path.resolve(path.dirname(fileURLToPath(import.meta.url)), `../tests/fixtures/${process.argv.includes('--trick') ? 'jank-baseline-flow' : 'jank-baseline'}.json`);
const base = baselineOf(fullReport(), groundReport());
fs.writeFileSync(file, JSON.stringify(base, null, 1) + '\n');
console.log(`${Object.keys(base).length} numbers -> ${file}`);
