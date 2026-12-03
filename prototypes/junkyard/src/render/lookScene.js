// Step 3 look slice: the snow, sky, sun, clouds, mountains, haze and trees; the one-time shadow render; the
// junk material and ink; one finished container (D1, primer red, with JAM on its uphill face and its two
// drums) and the kink rail R1. Everything else stands in as grey placeholders until step 9.
import * as THREE from 'three';
import { PALETTE, LIGHT, QUALITY } from '../config.js';
import { SHARED } from './shaderLib.js';
import { buildSnowGeometries, createSnowMaterial } from './snow.js';
import { createJunkMaterial } from './junk.js';
import { createOutlineMaterial } from './outline.js';
import { buildSkyDome, buildGlare, buildClouds, buildMountains } from './sky.js';
import { buildTrees } from './trees.js';
import { renderParkShadow, CAST_LAYER } from './shadows.js';
import { PropBuilder } from './props/builder.js';
import { buildContainer, buildDrum, corrugatedWall } from './props/container.js';
import { buildKinkRail, buildRailPlaceholder } from './props/rails.js';
import { buildTows } from './props/tows.js';
import { buildPlaceholders } from './props/placeholders.js';
import { makePieceTexture } from './graffiti.js';
import { buildPlaceholderRider, planarShadowGeometry } from './placeholderRider.js';
import { BOXES } from '../park/layout.js';
import { RAIL_PATHS } from '../park/rails.js';
import { BONK_TARGETS } from '../park/zones.js';
import { groundAt } from '../park/terrain.js';

export function pickTier(params) {
  const forced = params.get('tier');
  if (forced && QUALITY[forced]) return forced;
  const phone = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600;
  return phone ? 'medium' : 'high';
}

export async function buildLookScene(scene, renderer, camera, cam) {
  const params = new URLSearchParams(location.search);
  const tierName = pickTier(params);
  const tier = QUALITY[tierName];
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, tier.maxPixelRatio));
  scene.background = new THREE.Color(PALETTE.skyHorizon);
  scene.fog = new THREE.FogExp2(PALETTE.haze, LIGHT.FOG_DENSITY);
  SHARED.uSparkle.value = tier.sparkle ? 1 : 0;

  // sky
  scene.add(buildSkyDome());
  for (const m of buildMountains()) scene.add(m);
  const clouds = buildClouds();
  scene.add(clouds);

  // snow
  const snowMat = createSnowMaterial({ sparkle: tier.sparkle });
  for (const g of buildSnowGeometries()) {
    const m = new THREE.Mesh(g, snowMat);
    m.name = g.userData.skirt ? 'snow:skirt' : 'snow';
    // the snow receives but does not cast: at a 22 degree sun the banks would throw long stair-stepped shadows
    // over the park edges; faces turned from the sun already take the pale-blue tone
    scene.add(m);
  }

  // trees
  // the small bank trees and firs cast; a bare birch casts through its denser twin on the shadow layer only
  for (const t of buildTrees()) { if (!t.name.startsWith('bare')) t.layers.enable(CAST_LAYER); scene.add(t); }

  // props: D1 finished, R1 finished, the rest as placeholders. One merged mesh plus its ink hull.
  const pb = new PropBuilder();
  const d1 = BOXES.find((b) => b.id === 'D1');
  const c1 = buildContainer(pb, d1, { colour: PALETTE.primerRed });
  for (const b of BONK_TARGETS.filter((t) => t.id === 'B1' || t.id === 'B2')) {
    buildDrum(pb, b.x, b.y0 + 0.08, -b.z, b.id === 'B1' ? PALETTE.primerRed : PALETTE.fadedBlue);
  }
  for (const p of RAIL_PATHS) {
    if (p.id === 'R1') buildKinkRail(pb, p);
    else buildRailPlaceholder(pb, p);
  }
  buildPlaceholders(pb, { skip: ['D1', 'B1', 'B2'] });
  buildTows(pb);
  const { geo, ink } = pb.build();
  const junkMat = createJunkMaterial();
  const props = new THREE.Mesh(geo, junkMat);
  props.name = 'props';
  props.layers.enable(CAST_LAYER);
  scene.add(props);
  const inkMat = createOutlineMaterial();
  const hull = new THREE.Mesh(ink, inkMat);
  hull.name = 'props:ink';
  scene.add(hull);

  // JAM on the uphill face of D1, following its ribs
  const tex = await makePieceTexture('JAM', { font: 'JJ Sedgwick', colours: [PALETTE.pink, PALETTE.orange], halo: PALETTE.cyan, deco: 'stars', seed: 3, tilt: -0.05 });
  // the decal is a copy of the wall's ribbed surface 4 mm proud of it, snapped to whole ribs so they line up
  const wallA0 = -c1.hl + c1.post, wallRib = (2 * c1.hl - 2 * c1.post) / 22;
  const a0 = wallA0 + 3 * wallRib, a1 = wallA0 + 18 * wallRib;
  const decal = corrugatedWall({ axis: 'x', a0, a1, y0: c1.top - c1.H + 0.25, y1: c1.top - 0.22, face: c1.hw, out: 1, ribs: 15, lift: 0.004 });
  decal.applyMatrix4(c1.toWorld);
  const n = decal.getAttribute('position').count;
  decal.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  const dj = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { dj[i * 3] = 0.25; dj[i * 3 + 1] = 0.45; dj[i * 3 + 2] = 0; }
  decal.setAttribute('junk', new THREE.BufferAttribute(dj, 3));
  const decalMesh = new THREE.Mesh(decal, createJunkMaterial({ map: tex, name: 'Graffiti' }));
  decalMesh.name = 'graffiti';
  decalMesh.renderOrder = 2;
  scene.add(decalMesh);

  // stand-in rider for scale, with a planar shadow
  if (cam.rider) {
    const r = cam.rider;
    const y = groundAt(r.px, r.pz);
    const rp = buildPlaceholderRider();
    const holder = new THREE.Group();
    holder.position.set(r.px, y, -r.pz);
    // travel direction in world: (sin h, 0, -cos h); the figure's board runs along local -z
    holder.rotation.y = -r.heading;
    holder.updateMatrixWorld(true);
    const body = new THREE.Mesh(rp.geo, createJunkMaterial({ name: 'Rider' }));
    const rinkMat = createOutlineMaterial({ widthPx: LIGHT.OUTLINE_RIDER_PX });
    const rink = new THREE.Mesh(rp.ink, rinkMat);
    holder.add(body, rink);
    scene.add(holder);
    const sg = planarShadowGeometry(rp.geo.clone().applyMatrix4(holder.matrixWorld), y);
    const shadow = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ color: PALETTE.snowShadow, fog: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }));
    shadow.name = 'rider:shadow';
    scene.add(shadow);
  }

  scene.add(buildGlare());

  // the one-time park shadow (?nocast=birches,firs,props drops casters, for debugging)
  for (const name of (params.get('nocast') || '').split(',').filter(Boolean)) scene.getObjectByName(name)?.layers.disable(CAST_LAYER);
  const sh = renderParkShadow(renderer, scene, { size: tier.shadowMap });
  scene.userData.shadowInfo = { size: tier.shadowMap, texelMetres: sh.texelMetres, tier: tierName };

  const res = new THREE.Vector2();
  scene.userData.update = (dt) => {
    renderer.getDrawingBufferSize(res);
    SHARED.uResolution.value.copy(res);
    SHARED.uPixelRatio.value = renderer.getPixelRatio();
    clouds.rotation.y += dt * 0.0015;
  };
  scene.userData.update(0);
}
