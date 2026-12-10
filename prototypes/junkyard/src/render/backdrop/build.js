// Glacier look plan PR 4: the backdrop's three meshes (near shell, mid range, far range) from mesh.js, one program ('Backdrop'), 0 textures.
// Fixed in the world (true parallax). Replaces sky.js buildMountains() on the glacier. `?backdrop=0` draws the old rings instead (comparison stills).
import * as THREE from 'three';
import { PALETTE, LIGHT } from '../../config.js';
import { groundAt } from '../../park/terrain.js';
import { TILE_RANGE } from '../../park/layout.js';
import { SHARED, GLSL_HAZE, withShared } from '../shaderLib.js';
import { LOOK } from '../look.js';
import { createBackdrop, COMP } from './generate.js';
import { buildBackdropMesh } from './mesh.js';
import { buildTown, forestCards } from './town.js';
import { buildSpindrift } from './spindrift.js';
import { cardGeometry } from '../trees.js';
import { createJunkMaterial } from '../junk.js';

/** The play tile rect (the seam): the tiles' own extent. */
export function tileRect() {
  return { x0: TILE_RANGE.X0, x1: TILE_RANGE.X0 + TILE_RANGE.COLS * 256, z0: TILE_RANGE.Z0, z1: TILE_RANGE.Z0 + TILE_RANGE.ROWS * 256 };
}

export function backdropEnabled() {
  if (!LOOK || LOOK.v1 || !LOOK.haze || LOOK.ranges === false) return false; // ranges: false keeps a map on sky.js's rings (or another far layer)
  return !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('backdrop') === '0');
}

/** `only` (PEAK PARK's AAA skirt, peak/mountains.js; absent everywhere else): { layers: [mesh.js layer rows], town: false, spindrift: false, forest } builds
 *  just those layers, indexed with smooth normals, cast-shadow flags and outside distances (mesh.js `extra`), and skips the parts set false. Their
 *  material is a stand-in until peak/mountains.js applyPeakMountains gives them theirs. */
export function buildBackdrop({ tier = 'medium', only = null } = {}) {
  const comp = { ...COMP, ...(LOOK.backdrop || {}), ...(LOOK.comp || {}) }; // LOOK.comp: composition overrides (flipZ, valley, peaks)
  const B = createBackdrop({ groundAt, rect: tileRect(), comp });
  // the sun in park axes (pz = -world z): see shaderLib.sunDirection
  const e = LIGHT.SUN_ELEVATION, a = LIGHT.SUN_AZIMUTH;
  const { layers } = buildBackdropMesh(B, { ...(only ? { layers: only.layers, extra: true, sink: only.sink || null, ground: groundAt } : {}), sun: [-Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], colours: { snowSun: PALETTE.snowSun, snowAway: PALETTE.snowAway, snowShadow: PALETTE.snowShadow, rock: PALETTE.mountainRock, ...Object.fromEntries(Object.entries(LOOK?.backdrop || {}).filter(([, v]) => typeof v === 'string' && v[0] === '#')) } }); // colours only: the Yard's backdrop row also carries its composition
  const mat = new THREE.ShaderMaterial({
    name: 'Backdrop', vertexColors: true, side: THREE.DoubleSide, fog: false,
    uniforms: withShared(),
    vertexShader: /* glsl */ `
      attribute vec3 rockCol; attribute float rockAmt;
      varying vec3 vWorld; varying vec3 vCol; varying vec3 vRockCol; varying float vRockAmt;
      void main() { vWorld = position; vCol = color; vRockCol = rockCol; vRockAmt = rockAmt; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      ${GLSL_HAZE}
      varying vec3 vWorld; varying vec3 vCol; varying vec3 vRockCol; varying float vRockAmt;
      void main() {
        // a crisp snow line: the interpolated rock amount is cut at a narrow band (wider far away, so it does not shimmer), broken by a cheap
        // world-space ripple so the edge does not follow the triangle edges
        float rip = sin(vWorld.x * 0.013 + vWorld.y * 0.021) * sin(vWorld.z * 0.011 - vWorld.y * 0.017) * 0.12;
        float aa = max(fwidth(vRockAmt) * 1.5, 0.03);
        float rk = smoothstep(0.42 - aa, 0.42 + aa, vRockAmt + rip);
        gl_FragColor = vec4(jjHaze(mix(vCol, vRockCol, rk), vWorld), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const group = new THREE.Group();
  group.name = 'backdrop';
  for (const L of layers) {
    const g = new THREE.BufferGeometry();
    if (only) {
      g.setAttribute('position', new THREE.BufferAttribute(L.pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(L.nrm, 3));
      g.setAttribute('shd', new THREE.BufferAttribute(L.shd, 1));
      g.setAttribute('outD', new THREE.BufferAttribute(L.out, 1));
      g.setIndex(new THREE.BufferAttribute(L.index, 1));
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(-128, -300, -1500), 20000);
      const m = new THREE.Mesh(g, mat);
      m.name = `backdrop-${L.name}`; m.renderOrder = -8; m.frustumCulled = false; m.matrixAutoUpdate = false; m.userData.peakSkirt = true;
      group.add(m);
      continue;
    }
    g.setAttribute('position', new THREE.BufferAttribute(L.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(L.col, 3));
    g.setAttribute('rockCol', new THREE.BufferAttribute(L.rcol, 3));
    g.setAttribute('rockAmt', new THREE.BufferAttribute(L.ramt, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(-128, -300, -1500), 20000);
    const m = new THREE.Mesh(g, mat);
    m.name = `backdrop-${L.name}`; m.renderOrder = -8; m.frustumCulled = false; m.matrixAutoUpdate = false;
    group.add(m);
  }
  // PR 5: the valley town and the far lift lines (one merged mesh, the same material), the near forest cards (one instanced mesh), the spindrift (one mesh)
  const tn = only?.town === false ? { merged: { tris: 0 }, chalets: 0 } : buildTown(B);
  if (only?.town !== false) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(tn.merged.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(tn.merged.col, 3));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(-128, -400, -2000), 20000);
    const m = new THREE.Mesh(g, mat); m.name = 'backdrop-town'; m.renderOrder = -7; m.frustumCulled = false; m.matrixAutoUpdate = false; group.add(m); }
  const cards = only?.forest === false ? [] : forestCards(B, 2500);
  if (cards.length) { const geo = cardGeometry(4.0, 8.2, 0.6, PALETTE.firGreen), im = new THREE.InstancedMesh(geo, createJunkMaterial({ capThreshold: 0.42, name: 'Forest cards' }), cards.length);
    const q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    cards.forEach((t, i) => { q.setFromAxisAngle(up, t.rot); sc.setScalar(t.scale); p.set(t.px, t.y - 1.5, -t.pz); im.setMatrixAt(i, new THREE.Matrix4().compose(p, q, sc)); });
    im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.name = 'backdrop-forest'; im.frustumCulled = false; group.add(im); }
  if (tier !== 'low' && only?.spindrift !== false) group.add(buildSpindrift(B));
  group.userData.backdrop = B; // (peak/mountains.js: the skirt's forest cards are checked against the height function)
  group.userData.stats = { tris: layers.reduce((s, l) => s + l.tris, 0) + tn.merged.tris + cards.length * 2, town: tn.merged.tris, cards: cards.length, chalets: tn.chalets, layers: layers.map((l) => [l.name, l.tris]) };
  return group;
}
void SHARED;
