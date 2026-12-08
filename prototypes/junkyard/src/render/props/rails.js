// Painted rail tubes and their posts (R1, the kink rail, finished in step 3: paint worn to bare steel along the
// top, rust posts). The other rails, ledges, pipes and booms are built in props/park.js with these helpers.
import * as THREE from 'three';
import { lin } from './builder.js';
import { groundAt } from '../../park/terrain.js';
import { PALETTE } from '../../config.js';

const W = (x, y, z) => new THREE.Vector3(x, y, -z); // park axes -> world

function pathCurve(path, drop = 0) {
  const v = [];
  for (let i = 0; i < path.pts.length; i += 3) v.push(W(path.pts[i], path.pts[i + 1] - drop, path.pts[i + 2]));
  return new THREE.CatmullRomCurve3(v, false, 'centripetal');
}

/** Painted tube along a rail path: colour fades to bare steel on top where boards slide. */
export function addPaintedTube(pb, path, { colour, radius, radial = 12, square = false, segs: segsOver = 0, ink = true }) {
  const curve = pathCurve(path, radius);
  const segs = segsOver || Math.max(8, Math.round(path.length / 0.25));
  const g = new THREE.TubeGeometry(curve, segs, radius, square ? 4 : radial, false);
  const paint = lin(colour), bare = lin('#b9bec7');
  pb.add(g, {
    colour: (p, n) => {
      const worn = THREE.MathUtils.smoothstep(n.y, 0.62, 0.9);
      const flake = Math.sin(p.x * 31.0 + p.z * 17.0) * 0.5 + 0.5;
      return paint.clone().lerp(bare, worn * (0.75 + 0.25 * flake));
    },
    rust: 0.15, chip: 0.5, cap: 0, ink,
  });
}

/** Square rust posts from under the rail into the snow, with a small base plate. */
export function addPosts(pb, path, { at, top: topOffset = 0.05, size = 0.06, colour = PALETTE.rust, ink = true }) {
  for (const s of at) {
    const i = Math.min(path.pts.length / 3 - 1, Math.round((s / path.length) * (path.pts.length / 3 - 1)));
    const x = path.pts[i * 3], y = path.pts[i * 3 + 1], z = path.pts[i * 3 + 2];
    const g = groundAt(x, z);
    const yTop = y - topOffset;
    pb.box(x - size / 2, g - 0.3, -z - size / 2, x + size / 2, yTop, -z + size / 2, { colour: lin(colour), rust: 1, chip: 0, cap: 1, ink });
    pb.box(x - 0.14, g - 0.05, -z - 0.14, x + 0.14, g + 0.03, -z + 0.14, { colour: lin(colour).multiplyScalar(0.8), rust: 1, cap: 1, ink: false });
  }
}

/** R1: the finished kink rail. */
export function buildKinkRail(pb, path) {
  const r = path.rail.d / 2;
  addPaintedTube(pb, path, { colour: PALETTE.pink, radius: r });
  // posts at the ends and under both kinks
  const L = path.length;
  addPosts(pb, path, { at: [0.35, 5.0, 10.1, L - 0.35], top: r * 2 - 0.01 });
  // end caps
  for (const s of [0, 1]) {
    const i = s ? path.pts.length / 3 - 1 : 0;
    const c = new THREE.SphereGeometry(r * 1.02, 10, 6);
    c.translate(path.pts[i * 3], path.pts[i * 3 + 1] - r, -path.pts[i * 3 + 2]);
    pb.add(c, { colour: lin(PALETTE.pink), chip: 0.4, cap: 0 });
  }
}
