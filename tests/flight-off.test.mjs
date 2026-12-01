// T1 (plans/flight-paths/PLAN.md): with the flight flag off the game is exactly what it was.
// The hashes in tests/golden/flight-off.json were recorded on the untouched base (step F0.0).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { courseHash, goldenCases, simHash } from './lib/golden.mjs';

const golden = JSON.parse(fs.readFileSync(new URL('./golden/flight-off.json', import.meta.url), 'utf8'));
const { course, sim } = goldenCases();

async function warmFlight() {
  // Build a flight course first in this process, so shared caches cannot leak into flag-off runs
  try {
    const { MountainTerrain } = await import('../src/sim/terrain.js');
    const t = new MountainTerrain(1337, { boss: true, flight: true });
    for (let lap = 0; lap < 3; lap++) t.planner.plan(lap);
    for (let s = 0; s < 9000; s += 7) t.groundY(s, 3);
  } catch {
    // before F0.1 the flag does not exist
  }
}

for (const flight of [undefined, false]) {
  test(`flight-off course snapshots match the golden hashes (flight ${flight})`, async () => {
    await warmFlight();
    for (const c of course) {
      const opts = flight === undefined ? {} : { flight };
      assert.equal(courseHash(c.seed, c.boss, opts), golden.course[`${c.seed}-boss${+c.boss}`], `course ${c.seed} boss ${c.boss}`);
    }
  });
  test(`flight-off sim state after 120 s matches the golden hashes (flight ${flight})`, async () => {
    await warmFlight();
    for (const c of sim) {
      const opts = flight === undefined ? {} : { flight };
      assert.equal(simHash(c.seed, c.bots, c.boss, opts), golden.sim[`${c.seed}-bots${c.bots}-boss${+c.boss}`], `sim bots ${c.bots} boss ${c.boss}`);
    }
  });
}
