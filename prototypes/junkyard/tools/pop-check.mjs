// Runs tests/popReliable.test.mjs with the known failures counted as real ones: the pass mark of the plan "make duck
// and pop never miss". Prints one line per row. `node tools/pop-check.mjs`
import { spawnSync } from 'node:child_process';
const r = spawnSync(process.execPath, ['--test', 'tests/popReliable.test.mjs'], { env: { ...process.env, POP_ALL: '1' }, encoding: 'utf8' });
for (const l of r.stdout.split('\n')) if (/^(not )?ok /.test(l)) console.log(l.replace(/ # TODO.*/, ''));
console.log(r.stdout.split('\n').filter((l) => /^# (pass|fail)/.test(l)).join('  '));
process.exit(r.status);
