// The look scene: the snow, sky, sun, clouds, mountains, haze and trees; every prop in the park with its
// graffiti (src/render/props/park.js); the junk material and ink; the one-time shadow render.
import * as THREE from 'three';
import { PALETTE, LIGHT, QUALITY } from '../config.js';
import { SHARED } from './shaderLib.js';
import { buildSnowGeometries, createSnowMaterial } from './snow.js';
import { createJunkMaterial } from './junk.js';
import { createOutlineMaterial } from './outline.js';
import { buildSkyDome, buildGlare, buildClouds, buildMountains } from './sky.js';
import { buildTrees, updateTreeLod } from './trees.js';
import { renderParkShadow, CAST_LAYER } from './shadows.js';
import { PropBuilder } from './props/builder.js';
import { corrugatedWall } from './props/container.js';
import { buildTows } from './props/tows.js';
import { buildParkProps } from './props/park.js';
import { buildDecalGeometry, toAtlas } from './props/decals.js';
import { getGraffitiAtlas } from './graffiti.js';
import { buildPlaceholderRider, planarShadowGeometry } from './placeholderRider.js';
import { groundAt } from '../park/terrain.js';
import { pickTier as pickTierFor } from './quality.js';

/** The quality tier for this device (src/render/quality.js), or the one ?tier= forced. */
export function pickTier(params) {
  let storage = null;
  try { storage = window.localStorage; } catch { /* blocked */ }
  return pickTierFor({
    params, storage, nav: navigator, screen: { width: screen.width, height: screen.height },
    coarse: matchMedia('(pointer: coarse)').matches,
  });
}

export async function buildLookScene(scene, renderer, camera, cam) {
  const params = new URLSearchParams(location.search);
  const picked = pickTier(params);
  const tierName = picked.tier;
  const tier = QUALITY[tierName];
  const basePixelRatio = Math.min(window.devicePixelRatio || 1, tier.maxPixelRatio);
  renderer.setPixelRatio(basePixelRatio);
  scene.background = new THREE.Color(PALETTE.skyHorizon);
  scene.fog = new THREE.FogExp2(PALETTE.haze, LIGHT.FOG_DENSITY);
  SHARED.uSparkle.value = tier.sparkle ? 1 : 0;

  // sky
  scene.add(buildSkyDome());
  for (const m of buildMountains()) scene.add(m);
  const clouds = buildClouds();
  scene.add(clouds);

  // snow
  const snowMat = createSnowMaterial({ sparkle: tier.sparkle, cheapShadow: tier.cheapShadow });
  for (const g of buildSnowGeometries()) {
    const m = new THREE.Mesh(g, snowMat);
    m.name = g.userData.skirt ? 'snow:skirt' : 'snow';
    // the snow receives but does not cast: at a 22 degree sun the banks would throw long stair-stepped shadows
    // over the park edges; faces turned from the sun already take the pale-blue tone
    scene.add(m);
  }

  // trees
  // the small bank trees and firs cast; a bare birch casts through its denser twin on the shadow layer only
  const trees = buildTrees();
  for (const t of trees) { if (!t.name.startsWith('bare')) t.layers.enable(CAST_LAYER); scene.add(t); }

  // props: one merged mesh and ink hull per region (behind the start, Terrace A, B, C), so a region out of view
  // is culled whole; the tow ropes have their own. Graffiti, fences and tag outlines share one decal mesh.
  const { builders, decals, fences, d1: c1 } = buildParkProps();
  const tows = new PropBuilder();
  buildTows(tows);
  const junkMat = createJunkMaterial();
  const inkMat = createOutlineMaterial();
  for (const [key, pb] of [...Object.entries(builders), ['tows', tows]]) {
    const { geo, ink } = pb.build();
    const props = new THREE.Mesh(geo, junkMat);
    props.name = `props:${key}`;
    props.layers.enable(CAST_LAYER);
    scene.add(props);
    if (ink) {
      const hull = new THREE.Mesh(ink, inkMat);
      hull.name = `props:${key}:ink`;
      scene.add(hull);
    }
  }

  // JAM on the uphill face of D1 follows its ribs: a copy of the wall's ribbed surface 4 mm proud of it,
  // snapped to whole ribs so they line up
  const { texture: atlas } = await getGraffitiAtlas();
  scene.userData.atlas = atlas; // the tag spots (step 11) share it
  const wallA0 = -c1.hl + c1.post, wallRib = (2 * c1.hl - 2 * c1.post) / 22;
  const a0 = wallA0 + 6 * wallRib, a1 = wallA0 + 16 * wallRib;
  const jam = corrugatedWall({ axis: 'x', a0, a1, y0: c1.top - c1.H + 0.25, y1: c1.top - 0.22, face: c1.hw, out: 1, ribs: 10, lift: 0.004 });
  jam.applyMatrix4(c1.toWorld);
  const decalGeo = buildDecalGeometry(decals, fences, [toAtlas(jam, 'JAM')]);
  const decalMesh = new THREE.Mesh(decalGeo, createJunkMaterial({ map: atlas, name: 'Graffiti', side: THREE.DoubleSide }));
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
  scene.userData.shadowInfo = { size: tier.shadowMap, texelMetres: sh.texelMetres, tier: tierName, reason: picked.reason, cheapShadow: tier.cheapShadow, basePixelRatio };

  // Ink hulls fade to nothing by LIGHT.OUTLINE_FADE_END: a region's hull wholly further away than that draws
  // nothing visible, so it is skipped (a far terrace's ink is up to 10k triangles).
  const inks = [];
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!o.isMesh || o.material?.name !== 'Ink' || o.isSkinnedMesh) return;
    o.geometry.computeBoundingBox();
    inks.push({ mesh: o, box: o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld) });
  });
  const res = new THREE.Vector2();
  scene.userData.update = (dt, time, cameraNow = camera) => {
    updateTreeLod(trees, cameraNow);
    for (const k of inks) k.mesh.visible = k.box.distanceToPoint(cameraNow.position) < LIGHT.OUTLINE_FADE_END;
    renderer.getDrawingBufferSize(res);
    SHARED.uResolution.value.copy(res);
    SHARED.uPixelRatio.value = renderer.getPixelRatio();
    clouds.rotation.y += dt * 0.0015;
  };
  scene.userData.update(0);
}
