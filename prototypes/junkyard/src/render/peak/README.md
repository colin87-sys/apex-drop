# Peak Park AAA look: hooks and stubs (WP0)

Plan: `/mnt/project-files/aaa-peakpark/PLAN.md`. WP0 wired every hook; each stub falls back to today's behaviour, so the AAA profile renders
pixel-identical to the baseline (15/15 stills, `tools/peakpark/shots.mjs`). After WP0 each file below belongs to the package named.

## Switches
- Profile: `look.js` registers `PROFILES.peakpark = PEAK_LOOK` (`{ ...THREELINES_LOOK, aaa: PEAK_AAA }`). Maple & Petrov, Three Lines and the other maps keep their profile; `LOOK.aaa` is undefined there, so no hook runs.
- `?look=old`: Peak Park on `THREELINES_LOOK` (no `aaa`). `?look=aaa`: `PEAK_LOOK` on the whole Three Lines family (tools).
- `?aaa=-sky,-grade,-snow,-deep,-spray,-props,-mountains` turns parts off (`LOOK.aaa.<part> = false`); `?aaa=none` turns all seven off. `rig` and `perf` are platform data and always on.
- The tile worker cannot see the page query: `PEAK_LOOK` must keep `palette`, `light`, `camera`, `zoneGrade`, `comp`, `rock`, `haze`, `snow`, `sky`, `backdrop` equal to Three Lines' (`tests/peakProfile.test.mjs` fails otherwise). Put new numbers under `aaa`, never in those keys.
- Grade constants and every other module-load decision are read once; never flip a `define` after start (PLAN.md 3.4).

## Data
`profile.js` only spreads `tables/*.js`, which are pure data (no imports; JSON-equal; loaded in Node and the worker). Hook gates test the part (truthy object or `false`); a stub's own switch inside the table decides old vs new.

| Table | Owner | Read as | WP0 inert value |
|---|---|---|---|
| `tables/sky.js` SKY, GRADE, RIG, SHADOW, MOUNTAINS | WP1 | `LOOK.aaa.sky`, `.grade`, `.rig` (+ `.rig.shadow`), `.mountains` | `cloudBanks: true`, `grade.identity: true`, `mountains.layers` all true, `material: 'old'` |
| `tables/snow.js` SNOW | WP2 | `LOOK.aaa.snow` | `material: 'old'`, `tshadow.baked: false` |
| `tables/deep.js` DEEP | WP3 | `LOOK.aaa.deep` | `filter: 'old'`, `trench.on: false` |
| `tables/spray.js` SPRAY | WP4 | `LOOK.aaa.spray` | `on: false` |
| `tables/perf.js` PERF | WP5a | `LOOK.aaa.perf` | `ktx2: false`; `skipUnusedAtlas: true` (live, see below) |
| `tables/props.js` PROPS | WP5b | `LOOK.aaa.props` | `shading: 'old'`, `ink: true`, `compact: false` |

## Hooks (file: where, gate, call)
| Where | Gate | Call (stub signature) | Owner |
|---|---|---|---|
| `shaderLib.js` SHARED | always (values from `LOOK.aaa.rig`, inert defaults elsewhere) | new uniforms `uSunCol`, `uSkyAmb`, `uGndAmb`, `uSssCol` (Vector3, linear), `uLod` (float, governor level, written by `main.js` each frame), `uGroundTexel` (Vector2, 1 / PAINT.SIZE) | WP0 |
| `shaderLib.js` grade | `LOOK.aaa.grade` | appends `gradeGLSL(cfg)` (`peak/grade.js`) to `colorspace_pars_fragment`; `colorspace_fragment` becomes `#ifndef JJ_NO_GRADE gl_FragColor.rgb = jjGrade(gl_FragColor.rgb); #endif` + original. Opt out with `material.defines.JJ_NO_GRADE = 1` | WP1 |
| `lookScene.js` sky | `aaa.sky` | `buildPeakSky({ tier }) -> Object3D` (`peak/sky.js`) | WP1 |
| `lookScene.js` panorama | `aaa.grade && !aaa.grade.panorama` | sets `JJ_NO_GRADE` on the image backdrop's materials (no edit to `imageBackdrop.js`) | WP1 |
| `lookScene.js` mountains (addendum A) | `aaa.mountains` | `applyPeakMountains(group, { cfg: aaa.mountains, tier }) -> group` (`peak/mountains.js`): `cfg.layers.{near,mid,far,town,forest,spindrift} = false` hides a layer; `cfg.material === 'peak'` swaps the layer material | WP1 |
| `lookScene.js` cloud banks | `aaa.sky.cloudBanks === false` and panorama on | `clouds` is null (update is null-safe) | WP1 |
| `lookScene.js` terrain shadow | `aaa.snow.tshadow.baked` | `await loadPeakTShadow({ rect: {x0,z0,x1,z1}, sun: [x,y,z], url }) -> { data: Uint8Array R8, nx, nz, cell } or null` (`peak/tshadow.js`); null computes at run time as before | WP2 |
| `lookScene.js` snow + snow roofs | `aaa.snow` | `createPeakSnowMaterial({ tier, sparkle, cheapShadow, doubleFace? }) -> ShaderMaterial` (`peak/snowMaterial.js`), same attributes/uniforms as `createSnowMaterial` | WP2 |
| `lookScene.js` prop stream | `aaa.props` | `peakStreamOpts(cfg) -> opts` merged into `createPropStream({ opts })` (`peak/propsShading.js`); also `peakPropDefines(cfg) -> defines` for `junk.js` | WP5b |
| `lookScene.js` graffiti atlas | `aaa.perf.skipUnusedAtlas` | skips `getGraffitiAtlas()` when there is no decal set, no Garden decal/fence/JAM and no tag spot (`TAG_ZONES`, `LINE_TAG_ZONES`): the only consumers of `scene.userData.atlas` (`game.js` `createTags`). True on Peak Park. It saves the atlas's canvas work and CPU memory only: at the baseline the atlas was never sampled there, so three.js never uploaded it (the GL ledger shows the same texture memory before and after) | WP5a |
| `lookScene.js` glare | `aaa.sky` | `buildPeakGlare({ tier }) -> Object3D` (`peak/sky.js`) | WP1 |
| `lookScene.js` near shadow | `aaa.sky` | `peakShadowOpts({ tier, rig }) -> {}` spread into `createNearShadow(renderer, scene, opts)` (`peak/lighting.js`); WP1 adds the options to `shadows.js` | WP1 |
| `lookScene.js` end | `LOOK.aaa` | `await preloadPeakTextures(renderer)` before the first frame (`peak/textures.js`) | WP5a |
| `game.js` | none (undefined-safe) | `view.update({ ..., pitch: rf.pitch, deep: rf.deep })`, `fx.update({ ..., deep: rf.deep })`, `game.deep = rf.deep`, `paintState.trench = game.deep?.trench`, `paintState.powder = game.deep?.d` before `paint.step` | WP3 / WP4 fill them |
| `main.js` | none | `SHARED.uLod.value = adaptive ? adaptive.level : 0` each frame | WP5a reads it |

## Stub modules (final signatures)
- `grade.js`: `gradeGLSL(cfg) -> string` defining `vec3 jjGrade(vec3 c)`; `identity: true` gives `return c;`.
- `lighting.js`: `GLSL_PEAK_LIGHT` (declares `uniform vec3 uSunCol, uSkyAmb, uGndAmb, uSssCol`; needs `uSunDir`) with `vec3 jjPeakLight(vec3 albedo, vec3 N, vec3 V, float shadow, float ao, float sss, float gloss)` (v0 body, not called yet); `peakShadowOpts({ tier, rig }) -> object`.
- `sky.js`: `buildPeakSky({ tier })`, `buildPeakGlare({ tier })` -> `THREE.Object3D`.
- `mountains.js`: `applyPeakMountains(group, { cfg, tier }) -> group`; `peakSkirtTerrainShadow({ signed, lo, span })` (lookScene.js, once the baked terrain shadow is loaded: the skirt carries its border texel past the bake's edge and lets it go over 260 m).
- `fir.js`: `firV3Geometry({ lod: 0 | 1 | 2, green, deep, tip, bark, seed })`: the fir (369 / 105 / 4 triangles) with authored normals and `junk` = (class, occlusion, snow load); the card (lod 2) stores 2 + the height along it in `junk.z` and `junk.js` draws its tiers. `tables/props.js`: `fir: 'v3'`, `firLod`, `firSnow { cut, noise, rim, cardTiers, shade, deep }`.
- `snowMaterial.js`: `createPeakSnowMaterial(opts) -> THREE.ShaderMaterial`.
- `tshadow.js`: `async loadPeakTShadow({ rect, sun, url }) -> { data, nx, nz, cell } | null`.
- `deepSnow.js` (pure): `createDeepSnow(cfg) -> { out, step({ dt, d, vReal, mode, airTime, impact }) -> out { d, sink, pitch, trench }, reset() }`. WP0 reproduces riderFrame's binary sink. WP3 makes `riderFrame.js` output `out.pitch` and `out.deep` (the same object each frame).
- `sprayPlan.js` (pure): `planSpray(state, mem, cfg, out = []) -> out` (spawns `{ kind, x, y, z, vx, vy, vz, size, life }`).
- `spray.js`: `createPeakSpray(scene, { tier, cfg }) -> { active, update(dt, rider, deep, camera), burst(kind, x, y, z, strength), count(), dispose() }`; `active: false` keeps `effects.js` on today's emitters.
- `textures.js`: `loadPeakTexture(name, { colour, repeat, anisotropy, fallback, md, ktx2, nearest, tier }) -> THREE.Texture` (a 1x1 placeholder at once, image swapped on load; one GPU copy per name); `async preloadPeakTextures(renderer)`. Each `.ktx2` is checked for the KTX 2.0 identifier on its own: a missing file (a 404, or a host's fallback page) sends only that texture to its PNG. Every peak texture ships a `.ktx2` (`tools/peakpark/encode-ktx2.mjs`; `snow_glitter` stays raw and point-sampled).
- `propsShading.js`: `peakStreamOpts(cfg) -> object`, `peakPropDefines(cfg) -> object`.
- `decor.js`: `await buildPeakDecor({ scene, castLayer, tier }) -> { group, update(camera), stats } | null`: our own Tripo decorations at the Shredders placements Peak Park was missing (houses, eagles, red pillars, gate frames, helipads, parked cars, a flag pole, snow fence runs; `src/park/layout/threelines/data/peakDecor.js` from `tools/peakpark/decor-place.mjs`, models `public/assets/peak/tripo_decor.bin` + `tripo_decor[_md].ktx2` from `tools/peakpark/assets/decor2bin.mjs`). One InstancedMesh per model and LOD (LOD0 within 110 m, LOD1 to `LIGHT.PROPS_FAR`), junk.js's AAA program with the atlas as base colour (`JJ_DECOR_MAP`). Colliders: `build.js` addScenery (houses, cars, helipad decks as prisms; pillars, eagle rocks, gate posts, the flag pole as posts; fences none). `?decor=0` turns both off.
- `powder.js` (pure, live): `surfaceRamps(map) -> { g0, g1, r0, r1, groomed, rock }` and `powderAt(px, pz, out) -> { powder, groomed, rock }`: the game's own surface rule (`src/park` surface map: groomed where R >= 0.49, rock where G > 0.3, built shapes groomed) with a soft edge on the powder side (`tables/snow.js` `surface`). One ramp for the snow shader, the sink, the trench and the spray: `tables/deep.js` `dRange` and `tables/spray.js` `powderCurve` are null (no second curve).

## Measurement (`tools/peakpark/`)
- `shots.mjs --out dir [--root <checkout>] [--q "look=old"] [--only P01,P05]`: 15 stills (`cams.mjs`), 390x844 / 844x390 at scale 1, deterministic (seeded per-module `Math.random`, a virtual clock): two runs are byte-identical. P01 is the owner's screenshot view.
- `census.mjs --out file.json [--root] [--q] [--tier medium] [--throttle 4] [--check]`: the Peak line ride under 4x CPU throttle: draw calls, triangles, programs, compiles after start, upload bytes, per-frame main-thread ms, a GL-level texture + render-target + buffer ledger, load time, heap, process RSS. `--check` against `perf-budget.json` (PLAN.md 3.6).
- Both tools patch the served `src/park/blobFiles.js` in the browser (`lib.mjs` `blobShim`): at the baseline commit Peak Park and Maple & Petrov lack `'tl.surface'` in their blob lists and do not start in any browser.
- `shots.mjs` also renders the scenery views S01-S14 (`cams.mjs`); `--map glacier --probe "t=" --values 0.05,0.35,0.7` renders another map (regression stills against `--root <baseline checkout>`).
- `probe.mjs --q "<query>" --eval "<expression>" [--map glacier] [--shot file.png] [--dist]`: opens the game headless, evaluates an expression in the page, prints `{ readyMs, out, errors }`.
- `lookcheck.mjs --dir <stills> --pano <the same stills rendered with --q pano=0>`: `lavenderScene` (the rule without the painted panorama's own pixels; `?pano=0` hides the painting) and `lavenderRel` (dark pixels with B >= 1.35 x R also pass).
- `assets/rock-height.py`: rebuilds the rock texture's alpha as a structure height (blocks high, cracks low) from its luminance; the snow / rock contour, crack snow and prop snow caps are cut through it.

## Snow / rock rule (`snowMaterial.js`)
One edge value from the slope and the painted mask, both pushed by the rock texture's height; a narrow fixed threshold (no half-blend, no `fwidth` of a texture: both read as static). Fine cracks hold snow up close and close with distance (their threshold never passes the height's far mean); ledges from the macro's slow channel hold at any distance; snow against rock takes `tables/snow.js` `rockTuck`. No screen-derivative bump on rock. Where the game's map says groomed the slope makes no rock (`tables/snow.js` `rockOnGroomed`): on this map the park's shapes are in the heightfield, and a kicker's side wall is snow.
