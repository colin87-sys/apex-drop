// Two-thumb bot test (tests/twoThumbs.mjs): every move in the cheat sheet, many trials each with human jitter, on the
// main line's small, medium and big kickers. Prints a table and writes JSON.
//   node tools/two-thumbs.mjs [--trials 100] [--profile typical|sloppy] [--only id,id] [--out file.json] [--workers 4]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { cpus } from 'node:os';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, l) => (x.startsWith('--') ? [...a, [x.slice(2), l[i + 1] && !l[i + 1].startsWith('--') ? l[i + 1] : true]] : a), []));

const hash = (s) => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

async function runJob({ id, kicker, trials, profile }) {
  const { rideAir, mulberry32, PROFILES, summary, tap, kickerAir } = await import('../tests/twoThumbs.mjs');
  const { MOVES, KICKERS, POP } = await import('../tests/twoThumbMoves.mjs');
  const m = MOVES.find((x) => x.id === id), from = KICKERS[kicker], prof = PROFILES[profile];
  const air = kickerAir(from);
  const res = { id, kicker, from, air, n: 0, ok: 0, popped: { n: 0, ok: 0 }, plain: { n: 0, ok: 0 }, overlap: { n: 0, ok: 0 }, got: {} };
  for (let i = 0; i < trials; i++) {
    const rnd = mulberry32(hash(`${id}/${kicker}/${profile}/${i}`));
    const popped = i % 2 === 1; // half the trials the player also taps to pop at the lip
    const actions = [...(popped ? [POP()] : []), ...m.script(air)];
    const overlap = rnd() < prof.overlap;
    const o = rideAir({ from, actions, rnd, prof, overlap });
    const ok = !!m.ok(o);
    res.n++; res.ok += ok;
    const b = popped ? res.popped : res.plain; b.n++; b.ok += ok;
    if (overlap) { res.overlap.n++; res.overlap.ok += ok; }
    if (!ok) { const s = summary(o); res.got[s] = (res.got[s] || 0) + 1; }
  }
  return res;
}

if (!isMainThread) {
  parentPort.on('message', async (job) => { parentPort.postMessage(await runJob(job)); });
} else {
  const trials = +(args.trials || 100), profile = args.profile || 'typical';
  const { MOVES } = await import('../tests/twoThumbMoves.mjs');
  const only = args.only ? String(args.only).split(',') : null;
  const jobs = [];
  for (const m of MOVES) if (!only || only.includes(m.id)) for (const k of m.on) jobs.push({ id: m.id, kicker: k, trials, profile });
  const W = Math.min(+(args.workers || cpus().length), jobs.length);
  const out = [];
  await new Promise((done) => {
    let next = 0, live = 0;
    for (let w = 0; w < W; w++) {
      const wk = new Worker(new URL(import.meta.url));
      const feed = () => { if (next < jobs.length) { wk.postMessage(jobs[next++]); live++; } else { wk.terminate(); if (!live && out.length === jobs.length) done(); } };
      wk.on('message', (r) => { out.push(r); live--; process.stderr.write('.'); feed(); if (out.length === jobs.length) done(); });
      wk.on('error', (e) => { console.error(e); process.exit(1); });
      feed();
    }
  });
  process.stderr.write('\n');
  const order = new Map(jobs.map((j, i) => [`${j.id}/${j.kicker}`, i]));
  out.sort((a, b) => order.get(`${a.id}/${a.kicker}`) - order.get(`${b.id}/${b.kicker}`));
  const pct = (a, n) => (n ? `${Math.round((100 * a) / n)}%` : '-');
  for (const r of out) {
    const fails = Object.entries(r.got).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k} x${v}`).join('; ');
    console.log(`${r.id.padEnd(14)} ${r.kicker.padEnd(6)} ${r.air.toFixed(2)}s  ${pct(r.ok, r.n).padStart(4)}  (no pop ${pct(r.plain.ok, r.plain.n)}, popped ${pct(r.popped.ok, r.popped.n)}, thumb overlap ${pct(r.overlap.ok, r.overlap.n)})  ${fails}`);
  }
  if (args.out) writeFileSync(args.out, JSON.stringify({ profile, trials, results: out }, null, 1));
}
