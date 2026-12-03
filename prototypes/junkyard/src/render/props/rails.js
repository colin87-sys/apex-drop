// Rails, ledges, pipes and the crane boom as props. R1 is finished in step 3 (painted round tube, paint worn to
// bare steel along the top, rust posts); the others use the same builders in simpler form until step 9.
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
export function addPaintedTube(pb, path, { colour, radius, radial = 12, square = false }) {
  const curve = pathCurve(path, radius);
  const segs = Math.max(8, Math.round(path.length / 0.25));
  const g = new THREE.TubeGeometry(curve, segs, radius, square ? 4 : radial, false);
  const paint = lin(colour), bare = lin('#b9bec7');
  pb.add(g, {
    colour: (p, n) => {
      const worn = THREE.MathUtils.smoothstep(n.y, 0.62, 0.9);
      const flake = Math.sin(p.x * 31.0 + p.z * 17.0) * 0.5 + 0.5;
      return paint.clone().lerp(bare, worn * (0.75 + 0.25 * flake));
    },
    rust: 0.15, chip: 0.5, cap: 0,
  });
}

/** Square rust posts from under the rail into the snow, with a small base plate. */
export function addPosts(pb, path, { at, top: topOffset = 0.05, size = 0.06, colour = PALETTE.rust }) {
  for (const s of at) {
    const i = Math.min(path.pts.length / 3 - 1, Math.round((s / path.length) * (path.pts.length / 3 - 1)));
    const x = path.pts[i * 3], y = path.pts[i * 3 + 1], z = path.pts[i * 3 + 2];
    const g = groundAt(x, z);
    const yTop = y - topOffset;
    pb.box(x - size / 2, g - 0.3, -z - size / 2, x + size / 2, yTop, -z + size / 2, { colour: lin(colour), rust: 1, chip: 0, cap: 1 });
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

/** Placeholder rails until step 9: painted tubes, ledges as concrete bars, pipes as plain cylinders. */
export function buildRailPlaceholder(pb, path) {
  const r = path.rail;
  const colours = { pink: PALETTE.pink, cyan: PALETTE.cyan, lime: PALETTE.lime, orange: PALETTE.orange, craneYellow: PALETTE.craneYellow };
  if (r.shape === 'pipe') {
    const rad = r.d / 2;
    const curve = pathCurve(path, rad);
    const g = new THREE.TubeGeometry(curve, Math.round(path.length / 0.5), rad, 20, true);
    pb.add(g, { colour: lin(r.material === 'steel' ? PALETTE.rust : '#a7aab2'), rust: r.material === 'steel' ? 0.9 : 0.1, chip: 0.2, cap: 1 });
    return;
  }
  if (r.shape === 'ledge' || r.shape === 'angle') {
    const curve = pathCurve(path, 0.12);
    const g = new THREE.TubeGeometry(curve, 12, r.shape === 'ledge' ? 0.2 : 0.05, 4, false);
    pb.add(g, { colour: lin(r.shape === 'ledge' ? '#a7aab2' : '#6d717a'), rust: 0.3, cap: 1 });
    return;
  }
  const rad = r.shape === 'boom' ? 0.3 : r.shape === 'flat' ? 0.04 : (r.d || 0.06) / 2;
  addPaintedTube(pb, path, { colour: colours[r.colour] || '#888', radius: rad, square: r.shape !== 'round' });
  if (r.shape !== 'boom') addPosts(pb, path, { at: [0.3, path.length - 0.3], top: rad * 2 - 0.01 });
}
