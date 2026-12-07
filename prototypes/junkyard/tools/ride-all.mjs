// Ride every feature of the park at three arrival speeds, on its line and 1.5 m either side, and (kickers and
// rails) with a pop in the gold zone and a pop a beat early. Uses tests/rideall.mjs; spreads the features over
// worker threads.
//
//   node tools/ride-all.mjs [--out <folder>] [--only id,id] [--workers 4] [--nominal] [--ride feel1]
//   (--ride: a ride profile from src/config.js; the autopilot is not a player, so the assist hold-off never arms in these rides)
//
// Writes ride-all.json (every case) and ride-all.md (problems grouped by cause, then one line per feature) to --out.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');

/** Ride the cases (all of them, or `only` these feature ids, or with `nominal` only each feature's line-speed ride on
 *  its approach's centre) on worker threads. */
export async function rideAll({ only = null, nominal = false, ride = null, workers = Math.max(1, Math.min(8, os.cpus().length)) } = {}) {
  const { cases } = await import('../tests/rideall.mjs');
  let all = cases();
  if (only) all = all.filter((c) => only.includes(c.id));
  // (a bonk target's rides all pop: its nominal ride is the line-speed one with the gold pop)
  if (nominal) {
    const popsOnly = new Set(all.filter((c) => c.speed === 'slow' && c.pop === 'gold').map((c) => c.id));
    all = all.filter((c) => c.speed === 'line' && c.off === 0 && c.pop === (popsOnly.has(c.id) ? 'gold' : 'none'));
  }
  // one feature's cases stay on one worker (its start is found once)
  const ids = [...new Set(all.map((c) => c.id))];
  const parts = Array.from({ length: Math.min(workers, ids.length) }, () => []);
  ids.forEach((id, i) => parts[i % parts.length].push(...all.filter((c) => c.id === id)));
  const res = await Promise.all(parts.map((part) => new Promise((resolve, reject) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { part, ride } });
    w.on('message', resolve);
    w.on('error', reject);
  })));
  const order = new Map(all.map((c, i) => [`${c.id}|${c.speed}|${c.off}|${c.pop}`, i]));
  return res.flat().sort((a, b) => order.get(`${a.id}|${a.speed}|${a.off}|${a.pop}`) - order.get(`${b.id}|${b.speed}|${b.off}|${b.pop}`));
}

if (!isMainThread) {
  if (workerData.ride) (await import('../src/config.js')).setRideProfile(workerData.ride);
  const { runCase } = await import('../tests/rideall.mjs');
  parentPort.postMessage(workerData.part.map((c) => runCase(c)));
} else if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (n, d = null) => { const i = process.argv.indexOf(`--${n}`); return i >= 0 ? process.argv[i + 1] : d; };
  const out = path.resolve(arg('out', path.join(root, 'shots', 'ride-all')));
  fs.mkdirSync(out, { recursive: true });
  const t0 = Date.now();
  const rows = await rideAll({ only: arg('only') ? arg('only').split(',') : null, nominal: process.argv.includes('--nominal'), ride: arg('ride'), workers: +arg('workers', 0) || undefined });
  fs.writeFileSync(path.join(out, 'ride-all.json'), JSON.stringify(rows, null, 0));
  const { report } = await import('./ride-report.mjs');
  fs.writeFileSync(path.join(out, 'ride-all.md'), report(rows));
  const bad = rows.filter((r) => r.problems.length);
  console.log(`${rows.length} rides, ${bad.length} with a problem, ${((Date.now() - t0) / 1000).toFixed(0)} s -> ${out}`);
}
