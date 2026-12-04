// The track map (plan, "Tracks"): a 2048 x 1024 render target over the park at 11 cm per pixel. While the board
// is on the snow it stamps a 26 cm line into the map, deeper on the edge it carves with. The snow material reads
// it (SHARED.uTrack) and the map is never cleared, so every line stays for the whole session.
//
// Map axes: u runs down the hill (pz from TRACK.PZ0), v across it (px from TRACK.PX0). Stamping draws quads in
// (pz, px) with an orthographic camera, blended with MAX so a crossing never erases an older line.
import * as THREE from 'three';
import { SHARED } from './shaderLib.js';
import { GARDEN } from '../park/layout.js';

export const TRACK = {
  W: 2048, H: 1024, CELL: 0.11,
  PZ0: -13 + GARDEN.DZ, PX0: -56.32, // over the Scrap Garden until the scrolling window of step 5
  WIDTH: 0.26, // the stamped line
  STEP: 0.12, // a new segment every 12 cm of travel
  MAX_SEGMENTS: 4096, // stamped per frame at most (a fast-forward queues many)
};
TRACK.PZ1 = TRACK.PZ0 + TRACK.W * TRACK.CELL;
TRACK.PX1 = TRACK.PX0 + TRACK.H * TRACK.CELL;

/** Track-map uv of a park point (also the snow shader's mapping). */
export const trackUv = (px, pz) => [(pz - TRACK.PZ0) / (TRACK.PZ1 - TRACK.PZ0), (px - TRACK.PX0) / (TRACK.PX1 - TRACK.PX0)];

export function createTracks(renderer) {
  const target = new THREE.WebGLRenderTarget(TRACK.W, TRACK.H, {
    depthBuffer: false, stencilBuffer: false, generateMipmaps: false,
    minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, type: THREE.UnsignedByteType,
  });
  target.texture.name = 'TrackMap';
  const cam = new THREE.OrthographicCamera(TRACK.PZ0, TRACK.PZ1, TRACK.PX1, TRACK.PX0, -1, 1);
  const scene = new THREE.Scene();
  const N = TRACK.MAX_SEGMENTS;
  const pos = new Float32Array(N * 6 * 3), val = new Float32Array(N * 6 * 2);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aVal', new THREE.BufferAttribute(val, 2).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: /* glsl */ `
      attribute vec2 aVal; // x = depth on this side, y = across (-1..1)
      varying vec2 vVal;
      void main() { vVal = aVal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vVal;
      void main() {
        float edge = 1.0 - smoothstep(0.55, 1.0, abs(vVal.y));
        gl_FragColor = vec4(vVal.x * edge, 0.0, 0.0, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  scene.add(mesh);

  // clear once to "no track"
  const prev = renderer.getRenderTarget();
  const cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha();
  renderer.setRenderTarget(target);
  renderer.setClearColor(0x000000, 0);
  renderer.clear(true, false, false);
  renderer.setRenderTarget(prev);
  renderer.setClearColor(cc, ca);
  SHARED.uTrack.value = target.texture;
  SHARED.uTrackOn.value = 1;

  const queue = []; // [pz0, px0, pz1, px1, depthLeft, depthRight]
  let last = null; // last stamped point of the current line
  let stamped = 0;

  return {
    target,
    get stamped() { return stamped; },
    /** Compile the stamping shader ahead of the first stamp (perf plan stage 3.1: no link in the middle of a ride). */
    warm() {
      // compiled as it is drawn: into the map (a render target's linear output), not the screen
      const prevT = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      const done = renderer.compileAsync(scene, cam); // (the programs are made now; the promise waits for the link)
      renderer.setRenderTarget(prevT);
      return done;
    },
    /** Feed the board position each simulation step; onSnow false lifts the board (air, rails, boxes). */
    feed(px, pz, heading, lean, onSnow) {
      if (!onSnow) { last = null; return; }
      // (perf plan stage 2) the map covers the Scrap Garden only: outside it by more than 1 m nothing is stamped,
      // so no pass and no upload runs there
      if (pz < TRACK.PZ0 - 1 || pz > TRACK.PZ1 + 1 || px < TRACK.PX0 - 1 || px > TRACK.PX1 + 1) { last = null; return; }
      if (!last) { last = { px, pz }; return; }
      const d = Math.hypot(px - last.px, pz - last.pz);
      if (d < TRACK.STEP) return;
      if (d > 3) { last = { px, pz }; return; } // a jump in position (respawn): start a new line
      // carving cuts deeper on the edge in use: lean > 0 is a right turn, the right (toe/heel) edge bites
      const k = Math.min(1, Math.abs(lean) / 0.5);
      const base = 0.75 + 0.1 * (1 - k);
      const hi = Math.min(1, base + 0.25 * k);
      const [dl, dr] = lean > 0 ? [base, hi] : [hi, base];
      queue.push([last.pz, last.px, pz, px, dl, dr]);
      if (queue.length > 20000) queue.splice(0, queue.length - 20000);
      last = { px, pz };
    },
    /** Stamp what was fed since the last frame. */
    flush() {
      let total = 0;
      while (queue.length) total += this.flushChunk();
      return total;
    },
    flushChunk() {
      let n = 0;
      const hw = TRACK.WIDTH / 2;
      while (queue.length && n < N) {
        const [z0, x0, z1, x1, dl, dr] = queue.shift();
        const dz = z1 - z0, dx = x1 - x0, L = Math.hypot(dz, dx) || 1;
        // the perpendicular in (pz, px) to the board's right (travelling downhill, +pz, the right is +px)
        const nz = -dx / L * hw, nx = dz / L * hw;
        // extend a little along the travel so segments join without gaps
        const ez = dz / L * 0.03, ex = dx / L * 0.03;
        const A = [z0 - ez - nz, x0 - ex - nx], B = [z0 - ez + nz, x0 - ex + nx], C = [z1 + ez + nz, x1 + ex + nx], D = [z1 + ez - nz, x1 + ex - nx];
        const P = [A, B, C, A, C, D], S = [-1, 1, 1, -1, 1, -1]; // -1 left edge, +1 right edge
        for (let i = 0; i < 6; i++) {
          const o = (n * 6 + i);
          pos[o * 3] = P[i][0]; pos[o * 3 + 1] = P[i][1]; pos[o * 3 + 2] = 0;
          val[o * 2] = S[i] < 0 ? dl : dr; val[o * 2 + 1] = S[i];
        }
        n++;
      }
      geo.setDrawRange(0, n * 6);
      // upload only the segments drawn, not the whole 4,096-segment buffers
      const ap = geo.attributes.position, av = geo.attributes.aVal;
      ap.clearUpdateRanges(); ap.addUpdateRange(0, n * 18); ap.needsUpdate = true;
      av.clearUpdateRanges(); av.addUpdateRange(0, n * 12); av.needsUpdate = true;
      const prevT = renderer.getRenderTarget();
      const auto = renderer.autoClear;
      renderer.autoClear = false;
      renderer.setRenderTarget(target);
      renderer.render(scene, cam);
      renderer.setRenderTarget(prevT);
      renderer.autoClear = auto;
      stamped += n;
      return n;
    },
    /** How many texels of the map hold a track (tools). */
    coverage() {
      const buf = new Uint8Array(TRACK.W * TRACK.H * 4);
      renderer.readRenderTargetPixels(target, 0, 0, TRACK.W, TRACK.H, buf);
      let n = 0, first = null;
      for (let i = 0; i < buf.length; i += 4) if (buf[i] > 20) { n++; if (!first) first = [(i / 4) % TRACK.W, Math.floor(i / 4 / TRACK.W), buf[i], buf[i + 3]]; }
      return { texels: n, first };
    },
    /** Track depth (0..1) at park points, read back from the GPU (tests and tools). */
    sample(points) {
      const out = [];
      const buf = new Uint8Array(4);
      for (const [px, pz] of points) {
        const [u, v] = trackUv(px, pz);
        const x = Math.floor(u * TRACK.W), y = Math.floor(v * TRACK.H);
        let best = 0;
        for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
          renderer.readRenderTargetPixels(target, x + ox, y + oy, 1, 1, buf);
          best = Math.max(best, buf[0] / 255);
        }
        out.push(best);
      }
      return out;
    },
  };
}
