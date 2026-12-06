// Run by tests/tails.test.mjs in its own process (node --expose-gc): the heap growth of 20,000 scarf steps after
// warm-up. Inside the test runner the runner's own work shows up in the heap, so the measure runs here.
import { createTails, makeTailsInput } from '../../src/render/tails.js';
import { TAILS } from '../../src/config.js';

const t = createTails(TAILS), inp = makeTailsInput(), H = 1 / 60;
const A = inp.anchors, P = inp.spheres;
P[3] = 0.17; P[7] = 0.23; inp.vel[2] = -12;
const go = (n) => {
  for (let i = 0; i < n; i++) {
    const a = i * H, x = Math.sin(a), z = -a * 12;
    A[0] = x + 0.04; A[1] = 1.5; A[2] = z; A[3] = x - 0.04; A[4] = 1.5; A[5] = z;
    P[0] = x; P[1] = 1.8; P[2] = z + 0.1; P[4] = x; P[5] = 1.4; P[6] = z + 0.15;
    inp.groundP[0] = x; inp.groundP[1] = 0.1; inp.groundP[2] = z;
    t.update(H, inp);
  }
};
const grow = () => { global.gc(); const h0 = process.memoryUsage().heapUsed; go(20000); return process.memoryUsage().heapUsed - h0; };
go(5000); grow(); grow(); grow(); // warm the JIT: its tiers (and their code, in the heap) settle over about 60,000 steps
console.log(Math.min(grow(), grow()));
