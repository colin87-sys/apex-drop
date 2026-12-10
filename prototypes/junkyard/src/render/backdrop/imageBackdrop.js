// Image backdrop: a painted 360 degree panorama of far ranges (generated with Tripo text-to-image, tools/backdrop/)
// wrapped round the camera as a band from a little below the horizon to about 20 degrees up. It stands in for the
// far ranges at "infinity": it follows the camera in x, y and z and is drawn on the far plane like the sky dome, so
// the near snow, trees and props always cover it. On the ground the near terrain hides its foot; in the air the
// near terrain drops away in the view while the band stays put, so more of the range and the sky above it opens up.
//
// Per map: a list of tiles (one texture each, so no tile is wider than 2048 px for phones), the band's elevation
// range, the azimuth of the panorama's left edge, and how much of the look's haze colour is laid over the band's
// foot (so it meets the depth haze of the far snow without a line). The sky above the ridges is keyed out of the
// images at build time (alpha), so the dome's gradient, sun and clouds show through.
//
// Cost: 1 draw per tile (4), no lighting. GPU memory (4 RGBA tiles with mips): high 2048 x 820, about 36 MB; medium
// 1536 x 615, about 20 MB; low 1024 x 410, about 9 MB. Download: about 0.4 to 0.6 MB per map and tier (webp).
// `?bd=0` draws the old procedural ranges instead (comparison stills); `?bd=1` forces the band on a map whose tiles are not marked ready.
import * as THREE from 'three';
import { PALETTE } from '../../config.js';
import { LOOK } from '../look.js';

const DEG = Math.PI / 180;

/** Per-map panoramas. az0: azimuth (deg, 0 = -Z, + to the right) of the panorama's left edge; the panorama runs a
 *  full turn to the right from there. el: the band's bottom and top elevation (deg). foot: haze laid over the bottom
 *  share of the band (0..1 of its height) and its strength. */
const PANO = { tiles: 4, az0: 0, el: [-6, 30], foot: { span: 0.3, amount: 0.85 }, haze: 0.12 }; // el: keep in step with tools/backdrop/stitch.py --band
// The tiles come from the Tripo prompt pack (16:9 ChatGPT-image views, front = downhill from the start), stitched by tools/backdrop/stitch.py.
export const IMAGE_BACKDROPS = {
  // Peak Park: one painted scene from the sky down to the ground (valleys, forests, a village, a frozen lake), 8 Tripo GPT Image 2.5 4K views at 45 degrees (towering massifs and big valleys):
  // stitch.py --span 60 --horizon 0.45 --band=-15,19 --overlap 4 --seam-search 7 (sources: project files backdrops/tripo-peak-park-v2). Below -15 deg the skirt and its cloud sea carry on as before.
  threelines: { ...PANO, ready: true, dir: 'assets/backdrops/threelines', el: [-15, 19], foot: { span: 0.04, amount: 0.5 }, haze: 0.08 },
  glacier: { ...PANO, ready: true, dir: 'assets/backdrops/glacier' },
  // The Yard: one painted scene from the sky down to the valley floor (an alpine village of chalets, frosted birch groves, a frozen pond),
  // 8 Tripo GPT Image 2.5 4K views, a hero summit straight down the course (0) and behind the start (180):
  // stitch.py --span 52 --horizon 0.42 --band=-12,18 --overlap 3 --seam-search 3 (project files backdrops/tripo-yard/SOURCES.md).
  // clouds: false: sky.js's cloud banks sit at infinity in front of the band and hid the hero summit; the painted sky carries its own.
  junkyard: { ...PANO, ready: true, dir: 'assets/backdrops/junkyard', el: [-12, 18], foot: { span: 0.04, amount: 0.5 }, haze: 0.06, clouds: false },
  indy540: { ...PANO, ready: true, dir: 'assets/backdrops/indy540' },
  frozenwood: { ...PANO, ready: true, dir: 'assets/backdrops/frozenwood' },
};

export function imageBackdropEnabled(mapId) {
  const cfg = IMAGE_BACKDROPS[mapId];
  if (!cfg) return false;
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('bd') : null;
  return q === '1' || (cfg.ready && q !== '0');
}

function bandGeometry(az0, az1, rows, segs) {
  const pos = [], uv = [], idx = [], n = rows.length;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, az = (az0 + (az1 - az0) * t) * DEG;
    const x = Math.sin(az), z = -Math.cos(az);
    for (const [el, v] of rows) { pos.push(x, Math.tan(el * DEG), z); uv.push(t, v); }
    if (i < segs) for (let r = 0; r < n - 1; r++) { const a = i * n + r; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** The band: a group of `tiles` meshes; textures stream in after the first frame (the band is invisible until then). */
export function buildImageBackdrop(mapId, { tier = 'medium' } = {}) {
  const cfg = IMAGE_BACKDROPS[mapId];
  const group = new THREE.Group();
  group.name = 'imageBackdrop';
  const hazeCol = new THREE.Color(LOOK?.haze?.col || PALETTE.haze);
  const loader = new THREE.TextureLoader();
  const suffix = tier === 'low' ? '_lo' : tier === 'medium' ? '_md' : '';
  const span = 360 / cfg.tiles;
  for (let i = 0; i < cfg.tiles; i++) {
    const mat = new THREE.ShaderMaterial({
      name: 'ImageBackdrop',
      transparent: true,
      depthWrite: false,
      fog: false,
      side: THREE.DoubleSide,
      uniforms: {
        uMap: { value: null },
        uHaze: { value: hazeCol },
        uFoot: { value: new THREE.Vector3(cfg.foot.span, cfg.foot.amount, cfg.haze) },
        uSeaHaze: { value: new THREE.Vector3(cfg.sea?.v[0] ?? 0, cfg.sea?.v[1] ?? 1, cfg.sea?.amount ?? 0) },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_Position = p.xyww; // on the far plane, like the dome
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform vec3 uHaze, uFoot, uSeaHaze;
        varying vec2 vUv;
        void main() {
          vec4 c = texture2D(uMap, vUv);
          // the foot sinks into the haze colour (where the far snow's depth haze ends), the band takes a breath of it
          float foot = 1.0 - smoothstep(0.0, uFoot.x, vUv.y);
          float seaHz = uSeaHaze.z * (1.0 - smoothstep(uSeaHaze.x, uSeaHaze.y, vUv.y)); // the painted cloud sea sits a little deeper in the air than the ranges above it
          vec3 col = mix(c.rgb, uHaze, clamp(uFoot.z + seaHz + foot * foot * uFoot.y, 0.0, 1.0));
          gl_FragColor = vec4(col, c.a);
          #include <colorspace_fragment>
        }`,
    });
    // the sides of each tile overlap their neighbours by nothing: the tiles were cut from one seamless image
    const mesh = new THREE.Mesh(bandGeometry(cfg.az0 + i * span, cfg.az0 + (i + 1) * span, cfg.rows || [[cfg.el[0], 0], [cfg.el[1], 1]], 24), mat);
    mesh.name = `imageBackdrop${i}`;
    mesh.frustumCulled = false;
    mesh.renderOrder = -9; // after the dome (-10), before the old rings' slot (-8) and everything on the ground
    mesh.visible = false;
    mesh.scale.setScalar(1000);
    mesh.onBeforeRender = (r, s, cam) => { mesh.position.copy(cam.position); mesh.updateMatrixWorld(); };
    loader.load(`${import.meta.env?.BASE_URL ?? '/'}${cfg.dir}/pano_${i}${suffix}.webp`, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.anisotropy = 4;
      mat.uniforms.uMap.value = tex;
      mesh.visible = true;
    });
    group.add(mesh);
  }
  return group;
}
