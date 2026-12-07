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

/** The play tile rect (the seam): the tiles' own extent. */
export function tileRect() {
  return { x0: TILE_RANGE.X0, x1: TILE_RANGE.X0 + TILE_RANGE.COLS * 256, z0: TILE_RANGE.Z0, z1: TILE_RANGE.Z0 + TILE_RANGE.ROWS * 256 };
}

export function backdropEnabled() {
  if (!LOOK || LOOK.v1 || !LOOK.haze) return false;
  return !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('backdrop') === '0');
}

export function buildBackdrop() {
  const comp = { ...COMP, ...(LOOK.backdrop || {}) };
  const B = createBackdrop({ groundAt, rect: tileRect(), comp });
  // the sun in park axes (pz = -world z): see shaderLib.sunDirection
  const e = LIGHT.SUN_ELEVATION, a = LIGHT.SUN_AZIMUTH;
  const { layers } = buildBackdropMesh(B, { sun: [-Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], colours: { snowSun: PALETTE.snowSun, snowAway: PALETTE.snowAway, snowShadow: PALETTE.snowShadow, rock: PALETTE.mountainRock } });
  const mat = new THREE.ShaderMaterial({
    name: 'Backdrop', vertexColors: true, side: THREE.DoubleSide, fog: false,
    uniforms: withShared(),
    vertexShader: /* glsl */ `
      varying vec3 vWorld; varying vec3 vCol;
      void main() { vWorld = position; vCol = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      ${GLSL_HAZE}
      varying vec3 vWorld; varying vec3 vCol;
      void main() {
        gl_FragColor = vec4(jjHaze(vCol, vWorld), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const group = new THREE.Group();
  group.name = 'backdrop';
  for (const L of layers) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(L.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(L.col, 3));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(-128, -300, -1500), 20000);
    const m = new THREE.Mesh(g, mat);
    m.name = `backdrop-${L.name}`; m.renderOrder = -8; m.frustumCulled = false; m.matrixAutoUpdate = false;
    group.add(m);
  }
  group.userData.stats = { tris: layers.reduce((s, l) => s + l.tris, 0), layers: layers.map((l) => [l.name, l.tris]) };
  return group;
}
void SHARED;
