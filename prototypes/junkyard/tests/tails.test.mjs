// Tails (rider and trail look plan 4.8): the scarf's simulation, pure, in Node.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createTails, makeTailsInput } from '../src/render/tails.js';
import { TAILS } from '../src/config.js';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const H = 1 / 60;

/** A rider riding straight along -z (three.js axes) at `speed`, anchor at the back of the collar. */
function straight(tails, input, speed, seconds, x0 = 0, z0 = 0, dir = [0, -1]) {
  let x = x0, z = z0;
  for (let t = 0; t < seconds; t += H) {
    x += dir[0] * speed * H; z += dir[1] * speed * H;
    fill(input, x, 1.5, z, dir[0] * speed, 0, dir[1] * speed, dir);
    tails.update(H, input);
  }
  return [x, z];
}
function fill(input, x, y, z, vx, vy, vz, dir = [0, -1]) {
  // right of the rider = forward x up
  const rx = -dir[1], rz = dir[0];
  input.anchors[0] = x + rx * 0.04; input.anchors[1] = y; input.anchors[2] = z + rz * 0.04;
  input.anchors[3] = x - rx * 0.04; input.anchors[4] = y; input.anchors[5] = z - rz * 0.04;
  input.vel[0] = vx; input.vel[1] = vy; input.vel[2] = vz;
  const sp = input.spheres;
  // (the head just ahead of the collar and above it, the chest ahead of it: acc0 is at the back of the collar)
  sp[0] = x + dir[0] * 0.05; sp[1] = y + 0.3; sp[2] = z + dir[1] * 0.05; sp[3] = 0.17;
  sp[4] = x + dir[0] * 0.13; sp[5] = y - 0.1; sp[6] = z + dir[1] * 0.13; sp[7] = 0.23;
  input.groundP[0] = x; input.groundP[1] = y - 1.4; input.groundP[2] = z;
}
const tip = (st, n = st.n) => [st.pos[(n - 1) * 3], st.pos[(n - 1) * 3 + 1], st.pos[(n - 1) * 3 + 2]];

function maxSegErr(tails) {
  let worst = 0;
  for (const st of tails.strands) for (let i = 1; i < st.n; i++) {
    const o = i * 3, l = Math.hypot(st.pos[o] - st.pos[o - 3], st.pos[o + 1] - st.pos[o - 2], st.pos[o + 2] - st.pos[o - 1]);
    worst = Math.max(worst, Math.abs(l - st.seg) / st.seg);
  }
  return worst;
}

test('tails: the scarf is one subtle tail (9 points of 8 cm, 0.64 m; owner feedback: two tails were distracting)', () => {
  assert.equal(TAILS.STRANDS.length, 1);
  assert.equal(TAILS.STRANDS[0].n, 9);
  assert.equal(TAILS.STRANDS[0].seg, 0.08);
  assert.ok(TAILS.WIDTH_TIP <= 0.08, 'thin');
});

// the plan's original two strands: the governor test still covers a second strand (a later character may use one)
const TWO = { ...TAILS, STRANDS: [{ n: 12, seg: 0.09, splay: 24 }, { n: 9, seg: 0.09, splay: -24 }] };

test('tails: deterministic (two runs of 3,000 steps on the same anchor path are identical)', () => {
  const run = () => {
    const t = createTails(TAILS), inp = makeTailsInput();
    for (let i = 0; i < 3000; i++) {
      const a = i * H, sp = 8 + 6 * Math.sin(a * 0.7), dir = [Math.sin(a * 0.4), -Math.cos(a * 0.4)];
      fill(inp, a * 3, 1.5 + 0.4 * Math.sin(a * 3), -a * 10, dir[0] * sp, 0, dir[1] * sp, dir);
      t.update(H, inp);
    }
    return t.strands.map((s) => Array.from(s.pos));
  };
  assert.deepEqual(run(), run());
});

test('tails: no allocation (the heap grows under 16 KB over 20,000 steps after warm-up)', () => {
  const out = execFileSync(process.execPath, ['--expose-gc', fileURLToPath(new URL('./fixtures/tailsAlloc.mjs', import.meta.url))], { encoding: 'utf8' });
  const bytes = Number(out.trim());
  assert.ok(bytes < 16 * 1024, `${bytes} bytes`);
});

test('tails: every segment stays within 0.5% of 9 cm after every step', () => {
  const t = createTails(TAILS), inp = makeTailsInput();
  let worst = 0;
  for (let i = 0; i < 2000; i++) {
    const a = i * H, sp = 15, dir = [Math.sin(a * 2), -Math.cos(a * 2)];
    fill(inp, a * 5, 1.5 + Math.sin(a * 5), -a * 15, dir[0] * sp, Math.cos(a * 5) * 5, dir[1] * sp, dir);
    t.update(H, inp);
    worst = Math.max(worst, maxSegErr(t));
  }
  assert.ok(worst < 0.005, `worst ${worst}`);
});

test('tails: robust to a 4 rev/s spin, a 40 m teleport, dt 0 and dt 0.1 (no NaN, no point past its length)', () => {
  const t = createTails(TAILS), inp = makeTailsInput();
  const check = () => {
    t.strands.forEach((st, s) => {
      const a = [inp.anchors[s * 3], inp.anchors[s * 3 + 1], inp.anchors[s * 3 + 2]];
      for (let i = 0; i < st.n; i++) {
        const o = i * 3;
        assert.ok(Number.isFinite(st.pos[o]) && Number.isFinite(st.pos[o + 1]) && Number.isFinite(st.pos[o + 2]), 'NaN');
        const d = Math.hypot(st.pos[o] - a[0], st.pos[o + 1] - a[1], st.pos[o + 2] - a[2]);
        assert.ok(d <= st.len + 1e-3, `point ${i} of strand ${s} at ${d.toFixed(3)} m > ${st.len} m`);
      }
    });
  };
  straight(t, inp, 12, 1);
  // the anchor spinning at 4 rev/s on a 0.15 m radius while the rider flies on
  for (let i = 0; i < 120; i++) {
    const a = i * H * 4 * 2 * Math.PI, z = -12 - i * H * 12;
    const ax = Math.cos(a) * 0.15, az = z + Math.sin(a) * 0.15;
    inp.anchors.set([ax + 0.04, 2, az, ax - 0.04, 2, az]);
    inp.vel.set([0, 0, -12]);
    t.update(H, inp);
    check();
  }
  // a 40 m teleport
  fill(inp, 40, 1.5, 0, 0, 0, -12); t.update(H, inp); check();
  // dt 0 holds, dt 0.1 steps at most MAX_STEPS
  const before = Array.from(t.strands[0].pos);
  fill(inp, 40, 1.5, -0.5, 0, 0, -12); assert.equal(t.update(0, inp), 0); assert.deepEqual(Array.from(t.strands[0].pos), before);
  assert.ok(t.update(0.1, inp) <= TAILS.MAX_STEPS); check();
});

test('tails: low key at 20 m/s straight (mean elevation 8 to 30 degrees, streaming behind the rider)', () => {
  const t = createTails(TAILS), inp = makeTailsInput();
  straight(t, inp, 20, 3);
  const st = t.strands[0], a = [inp.anchors[0], inp.anchors[1], inp.anchors[2]];
  let el = 0;
  for (let i = 1; i < st.n; i++) {
    const o = i * 3, dx = st.pos[o] - a[0], dy = st.pos[o + 1] - a[1], dz = st.pos[o + 2] - a[2];
    el += Math.atan2(dy, Math.hypot(dx, dz)) * 180 / Math.PI;
  }
  el /= st.n - 1;
  assert.ok(el >= 8 && el <= 30, `mean elevation ${el.toFixed(1)} degrees`);
  // behind the rider (+z: the rider rides along -z), and not far off to the side
  const A = tip(st);
  assert.ok(A[2] - a[2] > 0.4, 'behind');
  assert.ok(Math.abs(A[0] - a[0]) < 0.25, `${(A[0] - a[0]).toFixed(2)} m to the side`);
});

test('tails: settles (after a 90 degree heading change the tip is within 10 cm of its steady place in under 0.7 s)', () => {
  // two scarves in lockstep (the same flutter phase): one turns, the other has ridden that way all along
  const t = createTails(TAILS), inp = makeTailsInput();
  const ref = createTails(TAILS), rin = makeTailsInput();
  let x = 0, z = 0, rx = 0;
  for (let tt = 0; tt < 2; tt += H) {
    z -= 15 * H; fill(inp, x, 1.5, z, 0, 0, -15); t.update(H, inp);
    rx += 15 * H; fill(rin, rx, 1.5, 0, 15, 0, 0, [1, 0]); ref.update(H, rin);
  }
  let settled = null;
  for (let tt = 0; tt < 1.5; tt += H) {
    x += 15 * H; fill(inp, x, 1.5, z, 15, 0, 0, [1, 0]); t.update(H, inp);
    rx += 15 * H; fill(rin, rx, 1.5, 0, 15, 0, 0, [1, 0]); ref.update(H, rin);
    const a = tip(t.strands[0]), b = tip(ref.strands[0]);
    const d = Math.hypot(a[0] - inp.anchors[0] - (b[0] - rin.anchors[0]), a[1] - inp.anchors[1] - (b[1] - rin.anchors[1]), a[2] - inp.anchors[2] - (b[2] - rin.anchors[2]));
    if (d < 0.1) { if (settled === null) settled = tt; } else settled = null;
  }
  assert.ok(settled !== null && settled < 0.7, `settled at ${settled}`);
});

test('tails: alive when the rider stands still (the ambient breeze lifts the tips off the vertical)', () => {
  const t = createTails(TAILS), inp = makeTailsInput();
  straight(t, inp, 0, 4);
  const A = tip(t.strands[0]);
  const off = Math.hypot(A[0] - inp.anchors[0], A[2] - inp.anchors[2]);
  assert.ok(off > 0.15, `tip ${off.toFixed(2)} m off the vertical`);
});

test('tails: the governor levels (2 hides strand B; 3 keeps one strand of 8 points at 30 Hz)', () => {
  const t = createTails(TWO), inp = makeTailsInput();
  straight(t, inp, 12, 0.5);
  assert.ok(t.active(0) && t.active(1));
  t.setLevel(2);
  assert.ok(t.active(0) && !t.active(1));
  t.setLevel(3);
  assert.equal(t.count(0), 8);
  fill(inp, 0, 1.5, -7, 0, 0, -12);
  assert.equal(t.update(1 / 30, inp), 1);
  const st = t.strands[0];
  for (let i = 8; i < st.n; i++) assert.equal(st.pos[i * 3], st.pos[7 * 3]);
  t.setLevel(0);
  assert.equal(t.count(0), 12);
});
