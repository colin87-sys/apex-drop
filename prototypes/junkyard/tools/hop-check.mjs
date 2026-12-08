// Duck and hop drop-rate check (coin, 8 Dec: "occasionally I don't pop up"). Drives the real gesture recogniser
// (src/input/gestures.js) and the control mapping (src/input/control.js) with a few thousand modelled thumb strokes on
// the snow, and counts how many intended hops never pop and how many intended ducks never crouch, plus the false
// triggers of plain steering and of the held brake (swipe up and keep).
//
//   node tools/hop-check.mjs [--n 400] [--seed 7] [--json out.json]
//
// The strokes are modelled, not recorded: minimum-jerk speed profile, a bowed path, a thumb that misses straight up
// or down by a few degrees (normal, sd 14, the right thumb leaning a little toward the palm), 1 px jitter, sampled at
// 60 or 120 Hz. Contexts: a fresh touch, and a thumb already down and steering (with a pause before the stroke, or
// straight out of the steering motion). Each stroke is played with the finger lifting at the end or kept down.
// Places: plain snow, and a kicker's run-in (the crouch zone).
import { createRecognizer } from '../src/input/gestures.js';
import { createControl } from '../src/input/control.js';

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i >= 0 ? process.argv[i + 1] : d; };
const N = +arg('n', 400), SEED = +arg('seed', 7);
const W = 844, H = 390; // an iPhone held landscape, CSS px

function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
let R = rng(SEED);
const U = (a, b) => a + (b - a) * R();
const G = () => { let u = 0, v = 0; while (!u) u = R(); while (!v) v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const mj = (p) => p * p * p * (10 - 15 * p + 6 * p * p); // minimum jerk

/** Build a trace [[kind, t, x, y]] for one trial. */
function trial(kind, ctx, end, hz) {
  const dt = 1000 / hz, tr = [];
  const x0 = U(560, 740), y0 = kind === 'duck' ? U(170, 260) : U(220, 320);
  let t = 0, x = x0, y = y0;
  tr.push(['d', 0, x, y]);
  let vx = 0;
  if (ctx !== 'fresh') {
    // steering: a sideways sway of amplitude A over period P for 500 to 1200 ms
    const A = U(15, 45), P = U(500, 1100), T = U(500, 1200), ph = U(0, Math.PI * 2);
    for (t = dt; t <= T; t += dt) { x = x0 + A * (Math.sin(ph + (2 * Math.PI * t) / P) - Math.sin(ph)); y = y0 + G() * 1.2; tr.push(['m', t, x, y]); }
    vx = (A * 2 * Math.PI / P) * Math.cos(ph + (2 * Math.PI * T) / P); // px/ms at the end of the sway
    if (ctx === 'steer-pause') { const p = U(60, 180); for (let s = dt; s <= p; s += dt) { t += dt; tr.push(['m', t, x + G() * 0.6, y + G() * 0.6]); } vx = 0; }
  } else { const p = U(0, 60); for (let s = dt; s <= p; s += dt) { t += dt; tr.push(['m', t, x, y]); } }
  const t1 = t;
  let len, ms, slow = false;
  if (kind === 'hop' || kind === 'duck') { len = U(28, 80); ms = U(60, 180); }
  if (kind === 'brake') { len = U(45, 90); ms = U(260, 500); slow = true; }
  const off = (G() * 14 + 4) * Math.PI / 180; // degrees off straight (toward the palm: left for the right thumb going up)
  const sgn = kind === 'duck' ? 1 : -1; // screen y: up is negative
  const ux = (kind === 'duck' ? 1 : -1) * Math.sin(off), uy = sgn * Math.cos(off);
  const bow = G() * 0.12 * len;
  const xs = x, ys = y;
  for (let s = dt; s < ms + dt - 1e-6; s += dt) {
    const p = Math.min(1, s / ms), m = mj(p), b = bow * Math.sin(Math.PI * p);
    t = t1 + Math.min(s, ms);
    x = xs + ux * len * m - uy * b + vx * Math.min(s, ms) * (1 - p) + G() * 0.6;
    y = ys + uy * len * m + ux * b + G() * 0.6;
    tr.push(['m', t, x, y]);
  }
  const keep = end === 'keep' ? (kind === 'hop' ? U(250, 600) : U(300, 700)) : (kind === 'duck' ? U(300, 700) : U(0, 40));
  for (let s = dt; s <= keep; s += dt) { t += dt; tr.push(['m', t, x + G() * 0.5, y + G() * 0.5]); }
  t += dt; tr.push(['u', t, x, y]);
  return { tr, t1, len, ms, off: off * 180 / Math.PI, slow };
}

/** Steering only, 3 s: sways of 15 to 60 px with a little vertical wobble and drift. */
function steerOnly(hz) {
  const dt = 1000 / hz, tr = [];
  const x0 = U(560, 740), y0 = U(200, 320), A = U(15, 60), P = U(350, 1100), drift = G() * 10, wob = U(2, 10);
  tr.push(['d', 0, x0, y0]);
  for (let t = dt; t <= 3000; t += dt) tr.push(['m', t, x0 + A * Math.sin((2 * Math.PI * t) / P), y0 + wob * Math.sin((2 * Math.PI * t) / (P * 0.7)) + drift * t / 3000 + G()]);
  tr.push(['u', 3000 + dt, x0, y0]);
  return { tr, t1: 0 };
}

function play(tr, place) {
  const kick = place === 'kicker';
  const rec = createRecognizer({ inAir: () => false, mode: () => 'RIDE', screen: () => ({ w: W, h: H }), crouchZone: () => kick });
  const source = {
    drain: () => rec.drain(), steer: () => rec.steer, holding: () => rec.holding, press: () => rec.press, pressDir: () => rec.pressDir,
    grab: () => rec.grab, grabDir: () => rec.grabDir, grabPlace: () => rec.grabPlace, screen: () => ({ w: W, h: H }), throwOn: () => true,
  };
  const ctl = createControl(source);
  const r = { mode: 'RIDE', time: 0, kickerRun: kick, wallRide: null, wallAhead: false, setZone: false, meter: 0 };
  const log = { pop: [], duck: [], brake: [], release: [], slash: [] };
  let i = 0, wasUp = false, wasDown = false;
  const tEnd = tr[tr.length - 1][1] + 100;
  for (let t = 0; t <= tEnd; t += 1000 / 120) {
    while (i < tr.length && tr[i][1] <= t) {
      const [k, ts, x, y] = tr[i++];
      if (k === 'd') rec.down(1, x, y, ts); else if (k === 'm') rec.move(1, x, y, ts); else rec.up(1, x, y, ts);
    }
    rec.tick(t);
    r.time = t / 1000;
    const o = ctl.input(r);
    if (o.pop) log.pop.push(t);
    if (o.slash) log.slash.push(t);
    if (o.release) log.release.push([t, o.release]);
    const down = o.pressDir === 'down' || o.pressKick, up = o.pressDir === 'up';
    if (down && !wasDown) log.duck.push(t);
    if (up && !wasUp && !kick) log.brake.push(t);
    wasDown = down; wasUp = up;
  }
  return log;
}

const res = {};
const add = (key, ok, why) => { const e = res[key] || (res[key] = { n: 0, ok: 0, why: {} }); e.n++; if (ok) e.ok++; else e.why[why] = (e.why[why] || 0) + 1; };
for (const place of ['snow', 'kicker']) {
  for (const kind of ['hop', 'duck', 'brake']) {
    if (kind === 'brake' && place === 'kicker') continue;
    for (const ctx of ['fresh', 'steer-pause', 'steer-flow']) {
      for (const end of ['lift', 'keep']) {
        if (kind === 'brake' && end === 'lift') continue;
        for (let n = 0; n < N; n++) {
          const hz = R() < 0.5 ? 60 : 120;
          const { tr, t1, ms } = trial(kind, ctx, end, hz);
          const L = play(tr, place);
          const key = `${place} ${kind} ${ctx} ${end}`;
          const within = (arr, a, b) => arr.some((x) => x >= a && x <= b);
          if (kind === 'hop') {
            const ok = within(L.pop, t1, t1 + ms + 120);
            add(key, ok, ok ? '' : L.slash.length ? 'slash' : L.brake.length ? 'brake' : L.duck.length ? 'duck' : 'nothing');
          } else if (kind === 'duck') {
            const ok = within(L.duck, t1, t1 + ms + 150) && L.release.some(([, d]) => d === 'down');
            add(key, ok, ok ? '' : L.slash.length ? 'slash' : L.brake.length ? 'brake' : L.pop.length ? 'pop' : 'nothing');
          } else {
            const ok = L.brake.length > 0 && !within(L.pop, t1, t1 + ms + 700);
            add(key, ok, ok ? '' : L.pop.length ? 'pop' : 'nothing');
          }
        }
      }
    }
  }
  // false triggers: steering alone
  for (let n = 0; n < N * 2; n++) {
    const L = play(steerOnly(R() < 0.5 ? 60 : 120).tr, place);
    const bad = L.pop.length ? 'pop' : L.duck.length ? 'duck' : L.brake.length ? 'brake' : L.slash.length ? 'slash' : '';
    add(`${place} steer-only (no action wanted)`, !bad, bad);
  }
}

const pct = (a, b) => `${((100 * a) / b).toFixed(1)}%`;
const rows = Object.entries(res).map(([k, e]) => `| ${k} | ${e.n} | ${pct(e.ok, e.n)} | ${Object.entries(e.why).sort((a, b) => b[1] - a[1]).map(([w, c]) => `${w} ${c}`).join(', ')} |`);
console.log('| case | trials | works | failures by what happened instead |\n|---|---|---|---|\n' + rows.join('\n'));
const tot = (f) => { let n = 0, ok = 0; for (const [k, e] of Object.entries(res)) if (f(k)) { n += e.n; ok += e.ok; } return `${pct(ok, n)} of ${n}`; };
console.log(`\nhops that pop: ${tot((k) => k.includes(' hop '))}\nducks that crouch and release: ${tot((k) => k.includes(' duck '))}\nheld brakes that brake without a pop: ${tot((k) => k.includes(' brake '))}\nsteering with no false action: ${tot((k) => k.includes('steer-only'))}`);
if (arg('json')) (await import('node:fs')).writeFileSync(arg('json'), JSON.stringify(res, null, 1));
