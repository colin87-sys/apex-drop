// The look scene: the snow, sky, sun, clouds, mountains, haze and trees; every prop in the park with its
// graffiti (src/render/props/park.js); the junk material and ink. Park v2: the snow is the streamed tile tree
// (src/render/tiles.js) and the sun shadow the moving near map (src/render/shadows.js), both driven from
// scene.userData.update with the rider as the focus (scene.userData.focus, set by the game).
//
// scene.userData.arrive(px, pz, heading) builds the snow within 100 m of a point at once and re-renders the near
// shadow there: the game calls it behind a white wipe (spawn, respawn, the lift).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PALETTE, LIGHT, QUALITY } from '../config.js';
import { SHARED } from './shaderLib.js';
import { createSnowMaterial } from './snow.js';
import { createTerrain } from './tiles.js';
import { createJunkMaterial } from './junk.js';
import { createOutlineMaterial } from './outline.js';
import { LOOK } from './look.js';
import { computeTerrainShadow } from './terrainShadow.js';
import { FIELD_RANGE } from '../park/layout.js';
import { buildBackdrop, backdropEnabled } from './backdrop/build.js';
import { buildImageBackdrop, imageBackdropEnabled, IMAGE_BACKDROPS } from './backdrop/imageBackdrop.js';
import { buildSkyDome, buildGlare, buildClouds, buildMountains } from './sky.js';
import { buildTrees, updateTreeLod } from './trees.js';
import { createNearShadow, CAST_LAYER } from './shadows.js';
import { PropBuilder } from './props/builder.js';
import { corrugatedWall } from './props/container.js';
import { buildTows } from './props/tows.js';
import { buildParkProps } from './props/park.js';
import { buildMainlineProps } from './props/mainline.js';
import { buildDecalGeometry, toAtlas } from './props/decals.js';
import { getGraffitiAtlas } from './graffiti.js';
import { buildPlaceholderRider, planarShadowGeometry } from './placeholderRider.js';
import { groundAt } from '../park/terrain.js';
import { MAP_ID } from '../park/layout.js';
import { pickTier as pickTierFor } from './quality.js';
import { TAG_ZONES, LINE_TAG_ZONES } from '../park/zones.js';
// PEAK PARK AAA look (src/render/peak/README.md): every hook below is gated on LOOK.aaa.<part>; WP0's stubs give today's objects
import { buildPeakSky, buildPeakGlare, peakHazeColour } from './peak/sky.js';
import { applyPeakMountains, peakSkirtTerrainShadow } from './peak/mountains.js';
import { createPeakSnowMaterial } from './peak/snowMaterial.js';
import { loadPeakTShadow, tshadowEncoding, TSHADOW_SIGNED } from './peak/tshadow.js';
import { peakShadowOpts } from './peak/lighting.js';
import { peakStreamOpts } from './peak/propsShading.js';
import { preloadPeakTextures } from './peak/textures.js';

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
  // ?fog=<density> overrides the fog for comparison stills (park v2 step 3: the plan's 0.0014 against 0.00088)
  if (LOOK?.haze && !LOOK.v1) {
    // the glacier's depth haze (shaderLib.js GLSL_HAZE): ?fog=<density> sets its length (1 / density, m); ?haze=0 turns it off for comparison stills
    const len = Number(params.get('fog')) > 0 ? 1 / Number(params.get('fog')) : LOOK.haze.len;
    SHARED.uHazeLen.value = len;
    if (params.get('haze') === '0') SHARED.uHazeMax.value = 0;
    scene.fog = new THREE.FogExp2(LOOK.aaa?.sky?.haze?.col ? peakHazeColour() : LOOK.haze.col, params.get('haze') === '0' ? 0 : 1 / len); // (the AAA sky's haze, graded back)
  } else scene.fog = new THREE.FogExp2(PALETTE.haze, Number(params.get('fog')) || LIGHT.FOG_DENSITY);
  SHARED.uSparkle.value = tier.sparkle ? 1 : 0;
  const AAA = LOOK?.aaa || null; // (PEAK PARK only; ?look=old or ?aaa=-<part> turns parts off)

  // sky
  scene.add(AAA?.sky ? buildPeakSky({ tier: tierName }) : buildSkyDome({ cirrus: tierName !== 'low' }));
  // a painted panorama of the farthest ranges (render/backdrop/imageBackdrop.js), drawn at infinity behind everything; where it is on, it
  // stands in for the authored backdrop's far layer (the near shell and the mid range stay, so the play terrain still meets real ground)
  const imageBd = imageBackdropEnabled(MAP_ID);
  if (imageBd) {
    const pano = buildImageBackdrop(MAP_ID, { tier: tierName });
    // the AAA grade leaves the painted panorama as painted (it is a finished image): JJ_NO_GRADE on its materials, set before any compile
    if (AAA?.grade && !AAA.grade.panorama) pano.traverse((o) => { if (o.material) { o.material.defines = { ...(o.material.defines || {}), JJ_NO_GRADE: 1 }; } });
    if (AAA?.sky?.haze?.col) pano.traverse((o) => { if (o.material?.uniforms?.uHaze) o.material.uniforms.uHaze.value = new THREE.Color(AAA.sky.haze.col); }); // its foot sinks into the AAA haze
    if (params.get('pano') === '0') pano.visible = false; // a measuring switch (tools/peakpark/lookcheck.mjs --pano: which pixels the painting drew)
    scene.add(pano);
  }
  if (backdropEnabled()) {
    const bd = buildBackdrop({ tier: tierName, only: AAA?.mountains?.material === 'peak' ? AAA.mountains.only : null }); // the glacier's authored ranges (render/backdrop); the old two rings otherwise
    if (imageBd) for (const c of bd.children) if (c.name === 'backdrop-far') c.visible = false;
    if (AAA?.mountains) applyPeakMountains(bd, { cfg: AAA.mountains, tier: tierName }); // addendum A: per-layer switches, the new material
    scene.add(bd);
  } else if (!imageBd) for (const m of buildMountains()) scene.add(m);
  if (MAP_ID === 'frozenwood') scene.add((await import('./props/frozenwoodDress.js')).buildFrozenBackdrop());
  // the cloud banks (sky.js): the AAA sky drops them where the panorama stands in (AAA.sky.cloudBanks false); null then
  // (or the panorama's own entry says clouds: false: the Yard's painted sky has its own, and the banks sit at infinity over its hero summit)
  const clouds = imageBd && ((AAA?.sky && AAA.sky.cloudBanks === false) || IMAGE_BACKDROPS[MAP_ID].clouds === false) ? null : buildClouds();
  if (clouds && new URLSearchParams(location.search).get('clouds') === '0') clouds.visible = false; // comparison stills
  if (clouds) scene.add(clouds);

  // PR 6: the terrain's own cast shadow, baked once (glacier only; ?tshadow=0 turns it off)
  if (LOOK?.haze && new URLSearchParams(location.search).get('tshadow') !== '0') {
    const e = LIGHT.SUN_ELEVATION, a = LIGHT.SUN_AZIMUTH, R = LOOK.tshadowRange || FIELD_RANGE;
    const rect = { x0: R[0], z0: R[1], x1: R[2], z1: R[3] }, sun = [-Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
    // the AAA snow's terrain shadow baked offline at 1.5 m (peak/tshadow.js; null when absent or its header does not match): else computed now, as before
    const ts = (AAA?.snow?.tshadow?.baked ? await loadPeakTShadow({ rect, sun, url: AAA.snow.tshadow.url }) : null) || computeTerrainShadow(groundAt, rect, sun);
    const tex = new THREE.DataTexture(ts.data, ts.nx, ts.nz, THREE.RedFormat, THREE.UnsignedByteType);
    tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.unpackAlignment = 1; tex.needsUpdate = true;
    SHARED.uTShadow.value = tex;
    SHARED.uTShadowRect.value.set(R[0], R[1], 1 / (ts.nx * ts.cell), 1 / (ts.nz * ts.cell));
    if (AAA?.mountains) peakSkirtTerrainShadow({ signed: tshadowEncoding() === 'signed', lo: TSHADOW_SIGNED.LO, span: TSHADOW_SIGNED.HI - TSHADOW_SIGNED.LO }); // the skirt carries it past the bake's edge
  }

  // snow: level 2 everywhere now, level 1 and level 0 streamed (the snow receives but does not cast: see
  // shadows.js)
  const snowMat = (AAA?.snow ? createPeakSnowMaterial : createSnowMaterial)({ tier: tierName, sparkle: tier.sparkle, cheapShadow: tier.cheapShadow });
  // perf plan stage 3.2: tiles built in a worker while playing; tools driving frames (?drive=1) keep the
  // deterministic time-sliced path unless &tileworker=1, and ?tileworker=0 turns the worker off anywhere
  const tileWorker = params.get('tileworker') === '1' || (params.get('tileworker') !== '0' && params.get('drive') !== '1');
  const terrain = createTerrain(scene, snowMat, { L0_RANGE: tier.l0Range, worker: tileWorker, ...(AAA?.snow?.wideNormal ? { tile: { wideNormal: AAA.snow.wideNormal } } : {}) });
  scene.userData.terrain = terrain;
  const c0 = cam.rider || { px: camera.position.x, pz: -camera.position.z, heading: 0 };
  terrain.prebuild(c0.px, c0.pz, 100);

  // trees
  // the small bank trees and firs cast; a bare birch casts through its denser twin on the shadow layer only
  const trees = buildTrees();
  for (const t of trees) { if (!t.name.startsWith('bare')) t.layers.enable(CAST_LAYER); scene.add(t); }

  // props: one merged mesh and ink hull per region (behind the start, Terrace A, B, C), so a region out of view
  // is culled whole; the tow ropes have their own. Graffiti, fences and tag outlines share one decal mesh.
  // (the Scrap Garden's props and its JAM wall decal are map 1's; another map has none)
  const { builders, decals, fences, d1: c1 } = MAP_ID === 'junkyard' ? buildParkProps() : { builders: {}, decals: [], fences: [], d1: null };
  const tows = new PropBuilder();
  buildTows(tows);
  const junkMat = createJunkMaterial();
  const inkMat = createOutlineMaterial();
  // park v2 step 4: the main line above and below the Garden, one merged mesh per zone (grey boxes)
  const { builders: mainline } = buildMainlineProps(); // (the Glacier's rails come from here too: the rail kinds are the shared ones)
  // a real map's own dressing: render/props/<map>.js
  const REAL_PROPS = { glacier: async () => (await import('./props/glacier.js')).buildGlacierProps().builders, indy540: async () => (await import('./props/indy540.js')).buildIndyProps().builders, frozenwood: async () => (await import('./props/frozenwood.js')).buildFrozenProps().builders, threelines: async () => { const t = (await import('./props/threelines.js')).buildThreeLinesProps(); for (const o of t.extras || []) scene.add(o); streamRecipes = t.recipes || null; return t.builders; } };
  let streamRecipes = null; // a map whose scenery streams (render/propStream.js): its cells' recipes
  if (REAL_PROPS[MAP_ID]) Object.assign(mainline, await REAL_PROPS[MAP_ID]()); // (layout.js's MAP_ID: the family, 'threelines' on PEAK PARK and MAPLE & PETROV)
  // a real map's elevated snow (540 INDY: bodies, bridges, roofs, pillows; Frozen Wood: the snow bridges): the terrain's own snow material, two-sided for the open sheets, cut per 160 m of pz and culled whole
  const SNOW_ROOFS = { indy540: async () => (await import('./props/indy540.js')).buildIndySnowRoofs(), frozenwood: async () => (await import('./props/frozenwood.js')).buildFrozenSnowRoofs() };
  if (SNOW_ROOFS[MAP_ID]) {
    const roofMat = (AAA?.snow ? createPeakSnowMaterial : createSnowMaterial)({ tier: tierName, sparkle: tier.sparkle, cheapShadow: tier.cheapShadow, doubleFace: true });
    for (const { name, geo } of await SNOW_ROOFS[MAP_ID]()) {
      const m = new THREE.Mesh(geo, roofMat);
      m.name = `snowroof:${name}`;
      m.layers.enable(CAST_LAYER);
      m.userData.far = true;
      scene.add(m);
    }
  }
  // the streamed scenery (docs-plan/MAP_SPLIT_STREAMING.md 3.2): only the cells near the rider are built; the start's are built now. ?stream=0 builds every
  // cell now and keeps it, as before (the same meshes: to compare)
  let propStream = null;
  if (streamRecipes) {
    const { createPropStream } = await import('./propStream.js');
    const all = params.get('stream') === '0';
    // a streamed piece goes to the GPU when it is shown (one draw of it with a plain material into a 1 x 1 target), and its JavaScript copy with it
    const up = { scene: new THREE.Scene(), cam: new THREE.OrthographicCamera(), target: new THREE.WebGLRenderTarget(1, 1), mat: new THREE.MeshBasicMaterial() };
    const upload = (geo) => {
      const m = new THREE.Mesh(geo, up.mat); m.frustumCulled = false; up.scene.add(m);
      const prev = renderer.getRenderTarget(); renderer.setRenderTarget(up.target); renderer.render(up.scene, up.cam); renderer.setRenderTarget(prev);
      up.scene.remove(m);
    };
    // the AAA props' stream options (peak/propsShading.js: no ink, compact buffers); ?stream=0 still wins on the ranges
    const peakOpts = AAA?.props ? peakStreamOpts(AAA.props) : {};
    propStream = createPropStream({ scene, recipes: streamRecipes, junkMat, inkMat, castLayer: CAST_LAYER, upload, opts: all ? { ...peakOpts, LOAD: 1e9, UNLOAD: 1e9, INK_LOAD: 1e9, INK_UNLOAD: 1e9 } : peakOpts });
    propStream.prebuild(c0.px, c0.pz);
    scene.userData.propStream = propStream;
  }
  // PEAK PARK: our own Tripo decorations at the Shredders placements the map was missing (peak/decor.js; ?decor=0 off)
  let decor = null;
  if (AAA?.props && (await import('../park/map.js')).MAP_ID === 'peakpark') {
    decor = await (await import('./peak/decor.js')).buildPeakDecor({ scene, castLayer: CAST_LAYER, tier: tierName });
    scene.userData.decor = decor;
  }
  const decalSets = [];
  for (const [key, pb] of [...Object.entries(builders), ['tows', tows], ...Object.entries(mainline).map(([k, b]) => [`main:${k}`, b])]) {
    if (!pb.parts.length) continue; // (a map with no tows or no Garden props has empty builders)
    const { geo, ink } = pb.build();
    const props = new THREE.Mesh(geo, junkMat);
    props.name = `props:${key}`;
    if (!key.includes('trail:')) props.layers.enable(CAST_LAYER); // (the trail casts no shadow: 3 draw calls, not 6, on a phone with shadows on)
    // every region is hidden past LIGHT.PROPS_FAR (the mountain's zones since step 6; the Scrap Garden's terraces and
    // tows since the budget pass: from the Three Sisters they were 57,000 triangles drawn 1.3 km away in the fog)
    props.userData.far = !key.startsWith('fwfar:'); // (Frozen Wood's buildings and towers are few and large: drawn at any range)
    scene.add(props);
    if (ink) {
      const hull = new THREE.Mesh(ink, inkMat);
      hull.name = `props:${key}:ink`;
      scene.add(hull);
    }
    if (pb.decals) decalSets.push([key, pb.decals]); // fidelity pass: graffiti pieces on the mountain's concrete
  }

  // Frozen Wood's lettering (signs, flags, nets, gates, tent valances, the blimp, the helipad, the tags): one atlas drawn at run time with Anton, one mesh
  if (MAP_ID === 'frozenwood') {
    const signs = await (await import('./props/frozenwoodSigns.js')).buildSignLayer(renderer, (await import('../park/terrain.js')).groundAt);
    scene.add(signs);
    scene.userData.signAtlas = signs.userData.atlas;
  }

  // JAM on the uphill face of D1 follows its ribs: a copy of the wall's ribbed surface 4 mm proud of it,
  // snapped to whole ribs so they line up
  // (the AAA look skips the 2048 atlas, ~22 MB with mips, where nothing samples it: no decal set, no Garden decals and no tag spots (game.js createTags))
  const atlasUnused = !!AAA?.perf?.skipUnusedAtlas && !decalSets.length && !decals.length && !fences.length && !c1 && !TAG_ZONES.length && !LINE_TAG_ZONES.length;
  const { texture: atlas } = atlasUnused ? { texture: null } : await getGraffitiAtlas();
  scene.userData.atlas = atlas; // the tag spots (step 11) share it
  let jamExtra = [];
  if (c1) {
    const wallA0 = -c1.hl + c1.post, wallRib = (2 * c1.hl - 2 * c1.post) / 22;
    const a0 = wallA0 + 6 * wallRib, a1 = wallA0 + 16 * wallRib;
    const jam = corrugatedWall({ axis: 'x', a0, a1, y0: c1.top - c1.H + 0.25, y1: c1.top - 0.22, face: c1.hw, out: 1, ribs: 10, lift: 0.004 });
    jam.applyMatrix4(c1.toWorld);
    jamExtra = [toAtlas(jam, 'JAM')];
  }
  const decalGeo = decals.length || fences.length || jamExtra.length ? buildDecalGeometry(decals, fences, jamExtra) : null; // (none on a map without the Garden)
  const decalMat = createJunkMaterial({ map: atlas, name: 'Graffiti', side: THREE.DoubleSide });
  for (const [key, parts] of decalSets) {
    if (!parts.length) continue;
    const g = new THREE.Mesh(mergeGeometries(parts), decalMat);
    g.name = `graffiti:${key}`;
    g.renderOrder = 2;
    g.userData.far = true;
    scene.add(g);
  }
  if (decalGeo) {
    const decalMesh = new THREE.Mesh(decalGeo, decalMat);
    decalMesh.name = 'graffiti';
    decalMesh.userData.far = true;
    decalMesh.renderOrder = 2;
    scene.add(decalMesh);
  }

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

  scene.add(AAA?.sky ? buildPeakGlare({ tier: tierName }) : buildGlare());

  // the near shadow map (?nocast=birches,firs,props drops casters, for debugging)
  for (const name of (params.get('nocast') || '').split(',').filter(Boolean)) scene.getObjectByName(name)?.layers.disable(CAST_LAYER);
  const near = createNearShadow(renderer, scene, { size: tier.shadowMap, off: params.get('shadow') === '0', ...(AAA?.sky ? peakShadowOpts({ tier: tierName, rig: AAA.rig }) : {}) });
  scene.userData.nearShadow = near;
  scene.userData.shadowInfo = { size: tier.shadowMap, texelMetres: near.state.texelMetres, tier: tierName, reason: picked.reason, cheapShadow: tier.cheapShadow, basePixelRatio };
  // the focus: the rider when there is one, else the camera (heading in park terms: world (sin h, -cos h))
  const dir = new THREE.Vector3();
  const focusNow = (c = camera) => scene.userData.focus?.() || (c.getWorldDirection(dir), { x: c.position.x, z: -c.position.z, heading: Math.atan2(dir.x, -dir.z) });
  scene.userData.arrive = (px, pz, heading = 0) => {
    terrain.prebuild(px, pz, 100);
    propStream?.prebuild(px, pz);
    scene.updateMatrixWorld(true);
    near.update(px, pz, heading, { force: true });
  };
  scene.updateMatrixWorld(true);
  near.update(c0.px, c0.pz, c0.heading || 0, { force: true });

  // Ink hulls fade to nothing by LIGHT.OUTLINE_FADE_END: a region's hull wholly further away than that draws
  // nothing visible, so it is skipped (a far terrace's ink is up to 10k triangles).
  const inks = [];
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!o.isMesh || o.material?.name !== 'Ink' || o.isSkinnedMesh || o.userData.streamed) return;
    o.geometry.computeBoundingBox();
    inks.push({ mesh: o, box: o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld) });
  });
  // Park v2 step 6: a mountain zone's props wholly further away than LIGHT.PROPS_FAR are skipped (the far view of
  // step 5 has not been built; at that range the fog has taken half their contrast)
  const farProps = [];
  scene.traverse((o) => {
    if (!o.isMesh || !o.userData.far || o.userData.streamed) return;
    o.geometry.computeBoundingBox();
    farProps.push({ mesh: o, box: o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld) });
  });
  const res = new THREE.Vector2();
  scene.userData.update = (dt, time, cameraNow = camera) => {
    const f = focusNow(cameraNow);
    const uploaded = terrain.update(cameraNow, f, (dt || 0.016) * 1000);
    near.update(f.x, f.z, f.heading || 0, { blocked: uploaded, quiet: !uploaded && (dt || 0.016) < 0.025 });
    updateTreeLod(trees, cameraNow);
    for (const k of inks) k.mesh.visible = k.box.distanceToPoint(cameraNow.position) < LIGHT.OUTLINE_FADE_END;
    for (const k of farProps) k.mesh.visible = k.box.distanceToPoint(cameraNow.position) < LIGHT.PROPS_FAR;
    if (propStream) propStream.update(cameraNow, f, (dt || 0.016) * 1000);
    if (decor) decor.update(cameraNow);
    renderer.getDrawingBufferSize(res);
    SHARED.uResolution.value.copy(res);
    SHARED.uPixelRatio.value = renderer.getPixelRatio();
    if (clouds) clouds.rotation.y += dt * 0.0015;
  };
  // the AAA look's textures (peak/textures.js) uploaded before the first frame, so no program or upload lands mid-ride
  if (AAA) await preloadPeakTextures(renderer);
  scene.userData.update(0);
}
