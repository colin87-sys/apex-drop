// The hole check (park v2 step 3, tools/shots.mjs --set v2step03ride): renders the current view with the sky,
// the clouds, the mountain rings and the fog off and the background magenta, reads the pixels back, and for
// every STEP-th pixel that shows the background casts the same ray on the CPU through the snow as drawn there:
// the height function sampled on the grid of the level the tile tree draws at that point (1, 4, 16 or 32 m),
// so a coarse level's lower ridge line is not taken for a hole. A pixel whose ray goes under that surface
// inside the drawn terrain is a hole: a crack, a missing tile or a skirt that does not reach.
import * as THREE from 'three';
import { snowAt } from '../park/terrain.js';

const HIDE = ['sky', 'clouds', 'mountains0', 'mountains1', 'glare'];
const DRAWN = { x0: -512, x1: 512, z0: -512, z1: 3584 }; // park px and pz covered by the tile tree

const TOP = 60; // m: no snow in the drawn area is higher than this (the highest is 28)

// the snow as a level draws it: the height on its grid, two triangles a quad (split along a-c, as the builders)
let terrain = null;
function drawnHeight(px, pz) {
  const s = terrain.stepAt(px, pz);
  if (!s || s.step === 1) return snowAt(px, pz);
  const st = s.step, u = (px - s.x0) / st, v = (pz - s.z0) / st;
  const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
  const xa = s.x0 + i * st, za = s.z0 + j * st;
  const a = snowAt(xa, za), b = snowAt(xa + st, za), c = snowAt(xa + st, za + st), d = snowAt(xa, za + st);
  return fu >= fv ? a + (b - a) * fu + (c - b) * fv : a + (c - d) * fu + (d - a) * fv;
}

/** Does the ray from `o` along `d` (world, unit) pass at least `tol(dist)` under the drawn snow inside DRAWN? */
function underSnow(o, d, far) {
  if (d.y > 0) far = Math.min(far, (TOP - o.y) / d.y);
  let t = 0.5, step = 0.5;
  while (t < far) {
    const x = o.x + d.x * t, y = o.y + d.y * t, pz = -(o.z + d.z * t);
    if (x < DRAWN.x0 + 2 || x > DRAWN.x1 - 2 || pz < DRAWN.z0 + 2 || pz > DRAWN.z1 - 2) {
      // outside the drawn area: done once the ray leaves it for good (it only gets further away)
      if (t > 50) return null;
    } else {
      const under = drawnHeight(x, pz) - y;
      const tol = 0.4 + 0.002 * t; // the merged and split cells inside a level differ from its plain grid a little
      if (under > tol) return { t, x, pz, under };
    }
    step = Math.min(8, 0.5 + t * 0.01);
    t += step;
  }
  return null;
}

export function holeCheck(renderer, scene, camera, { step = 6 } = {}) {
  terrain = scene.userData.terrain;
  const hidden = [];
  for (const name of HIDE) { const o = scene.getObjectByName(name); if (o && o.visible) { o.visible = false; hidden.push(o); } }
  const bg = scene.background, fog = scene.fog;
  scene.background = new THREE.Color(1, 0, 1);
  scene.fog = null;
  renderer.render(scene, camera);
  const gl = renderer.getContext();
  const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
  const px = new Uint8Array(w * h * 4);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
  scene.background = bg; scene.fog = fog;
  for (const o of hidden) o.visible = true;

  const o = camera.position.clone(), d = new THREE.Vector3();
  const holes = [];
  let tested = 0;
  for (let y = step >> 1; y < h; y += step) for (let x = step >> 1; x < w; x += step) {
    const i = (y * w + x) * 4;
    if (!(px[i] > 240 && px[i + 1] < 20 && px[i + 2] > 240)) continue;
    tested++;
    d.set((x / w) * 2 - 1, (y / h) * 2 - 1, 0.5).unproject(camera).sub(o).normalize();
    const hit = underSnow(o, d, camera.far);
    if (hit) holes.push({ sx: x, sy: h - 1 - y, px: +hit.x.toFixed(1), pz: +hit.pz.toFixed(1), dist: +hit.t.toFixed(0), under: +hit.under.toFixed(2) });
  }
  return { width: w, height: h, tested, holes: holes.length, sample: holes.slice(0, 8) };
}
