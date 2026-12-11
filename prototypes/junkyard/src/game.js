// Play mode: the look scene with a live rider. The simulation steps at a fixed 1/120 s; rendering interpolates
// between the last two steps. On load the title card shows over a slow orbit (40 m out, 18 m up) of the rider
// riding on autopilot; the first touch (or key) hands the board to the player at once, wherever the rider is,
// and the camera snaps to the chase pose. With no input after that, the rider cruises and the line magnet and
// edge assist do the rest. The pause menu resumes, lists the spots, and RESTART (like EXIT TO MAPS) opens the map menu to pick the spawn.
//
// Query parameters: &t=<seconds> fast-forwards the simulation before the first frame (screenshots),
// &line=centre|left|right picks the autopilot's first line (the title ride then takes each in turn), &pops=0 stops it
// popping the rail gaps and &tricks=0 stops its showcase tricks, &freeze=1 holds the simulation (the camera still settles),
// &play=1 starts with the player in control. A fast-forward (&t) or &play=1 skips the title (chase camera).
// &hints=1 runs the hints during the autopilot ride (screenshots). Park v2: &start=summit (or &line=main)
// starts on the summit pad with the autopilot on the main line (the default from step 4).
import { SIM, worldRate, airClockOn, realTime, realSpeed, QUALITY, CAMERA, FEEL, BOOST, CHAIN, TRICK, STYLE, SCORE, JIB, SET, LANDING, AIRFLOW, LANDFX, AIR, BAR, CIRCLES, PAINT, HITFX, FLOWLAYER, TRICKLAYER, POSEANIM, CONTROLS, CROUCH, CHECK, applyLook, SLED_WHY_TEXT } from './config.js';
import { createBarController } from './ui/timingBar.js';
import { circleR, peakSpot, sweepAngles, landPhase } from './ui/timingCircles.js';
import { createLandCircle } from './render/landCircle.js';
import { createFixedStep } from './sim/loop.js';
import { createRider, popZoneAt, WALL_GEOM, pipeFloorAt } from './sim/rider.js';
import { createAutopilot } from './sim/autopilot.js';
import { createChaseCamera } from './render/camera.js';
import { railAhead } from './sim/railAhead.js'; // feel pass R2: the rail ahead, for the camera's rail approach
import { createRiderView } from './render/riderView.js';
import { createTailsView } from './render/tailsView.js';
import { riderState } from './render/riderAnim.js';
import { createPoseAnim } from './render/poseAnim/index.js';
import { variantsFromParams } from './render/poseAnim/variants.js';
import { createRiderFrame, snapRider, hangOf } from './render/riderFrame.js';
import { buildPopZones, buildRailZones, buildWallZones, buildLipMarker } from './render/fx.js';
import { buildNaturalCues } from './render/naturalCue.js';
import { buildFlowGuide, guideOn, GUIDE_KEY } from './render/flowGuide.js';
import { createTowHandle } from './render/towHandle.js';
import { createSledView } from './render/sled.js';
import { attachGestures } from './input/gestures.js';
import { createControl } from './input/control.js';
import { ilog } from './input/inputlog.js';
import { createInputLogView } from './ui/inputlogView.js';
import { createHud, configurePopups, speedFlashOf } from './ui/hud.js';
import { createGuide } from './ui/guide.js';
import { createHints, HINT_MS } from './ui/hints.js';
import { createScore, SPOTS } from './sim/score.js';
import { createEffects } from './render/effects.js';
import { createTracks } from './render/tracks.js';
import { createPaintRules, heatOf } from './render/paintRules.js';
import { SHARED } from './render/shaderLib.js';
import { laneTheme } from './park/layout/themes.js';
import { SPOT_IDS, PARAMS } from './park/layout.js';
import { skinOf, paintColours, hudVars, rgb } from './render/skins.js';
import { loadRider, saveRider, riderById } from './ui/riders.js';
import { createRiderSelect } from './ui/riderSelect.js';
import { loadRigged } from './render/riggedRider.js';
import { createSfx } from './audio/sfx.js';
import { createCuePlayer } from './audio/cues.js';
import { createHaptics } from './ui/haptics.js';
import { createZoneLook } from './render/zoneLook.js';
import { LOOK } from './render/look.js';
import { createLaneCues } from './sim/laneCues.js';
import { snowAt, groundAt } from './park/terrain.js';
import { toLocal, toWorldFrame } from './park/footprints.js';
import { createShell, loadSave, writeSave, progressOf, targetsOf } from './ui/shell.js';
import { FOUND } from './sim/targets.js';
import { ARC_COUNT } from './park/targets/guides.js';
import { HIDDEN } from './park/targets/index.js';
import { MAP_ID } from './park/map.js';
import { trailOn } from './park/trail/params.js';
import { createPointer } from './park/trail/pointer.js';
import { createTrailPointer } from './ui/trailPointer.js';
import { createTags } from './render/tags.js';
import { zoneAt, POP_ZONES, GARDEN_SPAWN, SPAWN as SUMMIT_SPAWN, tagZoneAt, tagHitAt, tricking, LANE_TAG_COUNT, TAG_ZONES, LINE_TAG_ZONES } from './park/zones.js';
import * as THREE from 'three';
import { COLLIDERS } from './park/colliders.js';
import { GLACIER_SPAWNS } from './park/layout/glacier/spawns.js';
import { spawnsOf, chosenSpawn, spawnAt, spawnKey } from './park/spawnList.js';
import { MENU_MAPS, MAP_FAMILY, infoOf, setMapAndReload } from './park/map.js';
import { SPAWNS as LAYOUT_SPAWNS, PARK as LAYOUT_PARK } from './park/layout.js';
import { createMapMenu } from './ui/mapMenu.js';
import { createSpawnMap } from './ui/spawnMap.js';
import { createTrailMap } from './ui/trailMap.js';
import { TRAIL, FLOW, FLOW_ROUTES, LIFT_LINES } from './park/layout.js';
// The Glacier's spawn map needs its run lines, lift and region edges. Loaded only on the Glacier (dynamic import), so the other maps never download its layout chunk.
const { LINES: G_LINES, LIFT: G_LIFT } = MAP_ID === 'glacier' ? await import('./park/layout/glacier/index.js') : { LINES: [], LIFT: {} };
// the trail's off-trail pointer (src/park/trail/pointer.js): Three Lines only for now; a map with a trail adapter adds its own row here
const TRAIL_MOD = MAP_ID === 'threelines' && trailOn() ? await import('./park/layout/threelines/trail.js') : null;
const { regionAt: gRegionAt } = MAP_ID === 'glacier' ? await import('./park/layout/glacier/play.js') : { regionAt: null };
const { GUIDANCE: TL_GUIDE } = MAP_FAMILY === 'threelines' ? await import('./park/layout/threelines/index.js') : { GUIDANCE: null };

const SET_PIECES = new Set(COLLIDERS.filter((c) => c.setPiece).map((c) => c.id));

const POP_ACCENT = { spin: '#19D3F3', flip: '#FF2E88', grab: '#B6F01E', rail: '#FF7A1A', gap: '#FFC21A', wall: '#F5C518', ground: '#1FC7D4', other: '#FFFFFF' };
const tmpV = new THREE.Vector3();
// controls fix: the trick's name as it starts, coloured by family
const TRICK_ACCENT = { spin: '#19D3F3', flip: '#FF2E88', cork: '#FF2E88', rodeo: '#FF2E88', shifty: '#FFFFFF' };
const GRAB_SHORT = { indy: 'INDY', method: 'METHOD', melon: 'MELON', tail: 'TAIL', nose: 'NOSE', mute: 'MUTE', stalefish: 'STALEFISH', crail: 'CRAIL', seatbelt: 'SEATBELT', roastbeef: 'ROAST BEEF', japan: 'JAPAN' };
import { STANCE_NAMES as STYLE_NAMES } from './sim/jib.js'; // trick depth: the nine rail stances
import { grabOf, grabLabel, stickGrab } from './sim/tricks.js'; // control review C2: grabs by place

const _zl = [0, 0];
export function createGame({ scene, camera, canvas, params, renderer, clock = null }) {
  // Park v2 step 4: the game starts on the summit pad and the title ride follows the main line. `?start=garden`
  // or `?line=centre|left|right` starts in the Scrap Garden as before (the title ride then laps its three lines).
  // (the glacier has no Scrap Garden: those params fall back to the summit and the main line)
  const gardenLine = MAP_ID === 'junkyard' && (['centre', 'left', 'right'].includes(params.get('line')) || /^garden/.test(params.get('line') || ''));
  const summit = MAP_ID !== 'junkyard' || (params.get('start') !== 'garden' && !gardenLine);
  // every map's spawn points (src/park/spawnList.js; the Glacier's are the game's own): ?spawn=<id> or the saved choice
  // for this map; the first is the map's default start. ?start=garden / ?line= on map 1 still start in the Garden.
  const storage = (() => { try { return window.localStorage; } catch (e) { return null; } })();
  const SPAWN_LIST = spawnsOf(MAP_ID, { layoutSpawns: LAYOUT_SPAWNS, park: LAYOUT_PARK });
  const DEFAULT_SPAWN = SPAWN_LIST[0].id;
  const spawnById = (id) => SPAWN_LIST.find((s) => s.id === id);
  let spawnId = summit ? chosenSpawn(MAP_ID, SPAWN_LIST, { search: typeof location !== 'undefined' ? location.search : '', storage }) : (spawnById('garden') ? 'garden' : DEFAULT_SPAWN);
  const spawnOf = (id) => (id === DEFAULT_SPAWN || !spawnById(id) ? SUMMIT_SPAWN : spawnAt(spawnById(id), groundAt));
  let SPAWN = summit ? spawnOf(spawnId) : GARDEN_SPAWN;
  const rider = createRider({ spawn: params.has('spawn') || params.has('t') || params.get('play') === '1' ? SPAWN : (summit ? SUMMIT_SPAWN : GARDEN_SPAWN) }); // (the title ride starts on the crest)
  const LINE_ALIAS = { centre: 'gardenCentreLap', left: 'gardenLeftLap', right: 'gardenRightLap' };
  const lineOf = (name) => LINE_ALIAS[name] || name;
  const LINE_ORDER = ['gardenCentreLap', 'gardenLeftLap', 'gardenRightLap'];
  const railPops = params.get('pops') !== '0'; // the autopilot pops the rail gaps (as a showcase)
  const showTricks = params.get('tricks') !== '0'; // and throws a trick in each big air
  const gardenParam = MAP_ID !== 'junkyard' && (['centre', 'left', 'right'].includes(params.get('line')) || /^garden/.test(params.get('line') || ''));
  const firstLine = lineOf(gardenParam ? 'main' : (params.get('line') || (summit ? 'main' : 'centre')));
  let autopilot = createAutopilot({ line: firstLine, railPops, tricks: showTricks });
  const HIGH_CAM_MAP = !!(CAMERA.HIGH && (CAMERA.HIGH.MAPS || []).includes(MAP_ID));
  const chase = createChaseCamera(camera, { high: HIGH_CAM_MAP });
  // look plan L3: the skin (?skin=marmalade | grapeSoda | signal): the rider's parts, the paint slots, the air streak
  // and the HUD's CSS variables (--skin-primary, --skin-secondary, --skin-accent, --skin-ink) take its colours
  // the rider select (src/ui/riderSelect.js): the saved rider's colours on the procedural rider until its rigged model
  // is in the game; ?skin= still wins (and is not saved)
  let riderId = loadRider(storage);
  let skinName = params.get('skin') || riderId;
  let skin = skinOf(skinName);
  const applySkinColours = () => {
    paintColours(skin).forEach((h, i) => SHARED.uPaint.value[i].set(h));
    if (typeof document !== 'undefined') for (const [k, v] of Object.entries(hudVars(skin))) document.documentElement.style.setProperty(k, v);
  };
  applySkinColours();
  const view = createRiderView(scene, { skin: skinName, shadowKind: QUALITY[scene.userData.shadowInfo?.tier || 'medium']?.riderShadow });
  // look plan L2: the scarf (tails from the collar). Off: the owner found it janky, coming out of the jacket;
  // ?tails=1 still shows it
  const tails = params.get('tails') === '1' ? createTailsView(scene, { skin, low: scene.userData.shadowInfo?.tier === 'low' }) : null;
  // rider animation overhaul: the pose animator (it wraps the old one: ANIM: OLD on the pause panel, or ?anim=old)
  if (params.get('anim') === 'old') POSEANIM.ON = false;
  if (params.get('brake') === 'old') { CROUCH.UP_HOLD = false; CHECK.MAP = false; } // the speed check pass (10 Dec): its gesture rule and the maps' own floor and bite off, for a side by side
  if (params.get('pop') === 'old') Object.assign(CROUCH, { BUFFER: false, TOUCH_TIME: false, LATCH: false, STROKE_UP: false, ANY_THUMB: false, NO_RIDE_HOLD: false, CANCEL_LIFT: false, SECTORS: false, RIDE_HOLD_OFF: false, GATE_RECHECK: false, KICK_UP_UNGATED: false, SHORT_PX: 0, GUARD_VERT: false, KICK_SIDE_WIDE: false, REARM_TURN: 0 }); // make duck and pop never miss: ?pop=old turns its rules off, for a side by side
  if (params.get('carveroll')) POSEANIM.CARVE_ROLL = +params.get('carveroll') || null;
  if (params.get('head') === '0') POSEANIM.HEAD_LOOK = false; // the head look off: the head as typed on the chest (A/B)
  // move variants (POSEANIM.VARIANTS): ?variants=0 / 1, ?variant=<id>, ?vseed=<int>; each pick logs one console line
  const variantPicker = variantsFromParams(params, POSEANIM, (move, fit, id) => console.info(`[variants] ${move}: fit ${fit.join(' ')} -> ${id}`));
  const anim = createPoseAnim({ variants: variantPicker });
  const riderFrame = createRiderFrame({ anim }); // the displayed rider (shared with tools/rider-jank.mjs)
  const zones = buildPopZones();
  scene.add(zones.mesh);
  const railZones = buildRailZones();
  scene.add(railZones.mesh);
  const wallZones = buildWallZones();
  scene.add(wallZones.mesh);
  const naturalCues = buildNaturalCues(); // S4: the white-blue chevrons before every natural lip (Glacier only; one draw call)
  if (naturalCues) scene.add(naturalCues.mesh);
  const flowGuide = buildFlowGuide(); // FLOW_r1: the line arrows on the snow (Frozen Wood only; one draw call; ?guide=0 or the map menu turns them off)
  if (flowGuide) { flowGuide.mesh.visible = guideOn({ search: location.search, storage }); scene.add(flowGuide.mesh); }
  const lipMarker = buildLipMarker(); // pipe plan P3: the lip marker and its ring on a locked wall
  scene.add(lipMarker.mesh);
  const towHandle = createTowHandle(scene);
  const sledView = PARAMS?.sled ? createSledView(scene) : null; // S3: the snowmobile and its rope (Glacier only)
  const fx = createEffects(scene, { quality: scene.userData.shadowInfo?.tier === 'low' ? 0.5 : 1, particles: params.get('fx') !== '0' });
  // look plan L1: the ground map follows the rider over the whole mountain (512 on the low tier); the paint rules
  // stamp grooves, the paint band and the landing splats into it. ?paint=0 leaves the grooves only (A/B on a phone)
  const tracks = renderer ? createTracks(renderer, { low: scene.userData.shadowInfo?.tier === 'low' }) : null;
  const paint = tracks ? createPaintRules({ sink: tracks.push, paint: params.get('paint') !== '0' }) : null;
  const paintState = { px: 0, pz: 0, heading: 0, lean: 0, steer: 0, speed: 0, onSnow: false, ny: 1, heat: 0, line: false, press: null };
  const accentC = new THREE.Color(skin.accent);
  let paintFrame = 0;
  const sfx = createSfx();
  // v2-circles2 A1: the timing cues (src/audio/cues.js): a sound and a buzz for every result; ?cues=0 silences them
  // A2: the settings from the save (SOUND / CUES / BUZZ on the pause panel); ?sound=0 and ?cues=0 for the tools (not saved)
  const save = loadSave();
  const settings = { ...save.settings };
  if (params.get('sound') === '0') settings.sound = false;
  if (params.get('cues') === '0') settings.cues = false;
  const haptics = createHaptics({ on: settings.buzz });
  // the pause panel's labels; CAM (the high chase camera option, CAMERA.HIGH) only on its maps (null hides the button)
  const viewSettings = () => ({ ...settings, anim: POSEANIM.ON, cam: HIGH_CAM_MAP ? !!CAMERA.HIGH.ON : null });
  const applySettings = () => { sfx.setMuted(!settings.sound); sfx.setCues(settings.cues); haptics.on = settings.buzz; };
  applySettings();
  const cuePlayer = createCuePlayer({ sfx, haptics, settings });
  let score = createScore();
  const titleMode = !params.has('t') && params.get('play') !== '1';
  const hintsAlways = params.get('hints') === '1';
  const holdFlow = params.get('flow') === '1';
  // flow layer plan 2.7: ?flowlayer=0 gives back the old body; ?flowdebug=1 prints the layer's phase, stretch and ownership
  if (params.get('flowlayer') === '0') FLOWLAYER.ON = false;
  // trick layer plan 4.9: ?tricklayer=0 gives back the body without it; ?trickgain= scales its offsets (0.6 to 1.6); ?flowgain= the flow
  // layer's (1 is the study's numbers, the shipped value is 1.25); ?trickdebug=1 prints the layer's phase, tuck, pull and gain
  if (params.get('tricklayer') === '0') TRICKLAYER.ON = false;
  // visibility pass: ?look=big sets the strongest settings in one go (config.js applyLook); ?flowgain= and ?trickgain= after it still win
  applyLook(params.get('look'));
  { const g = parseFloat(params.get('trickgain')); if (Number.isFinite(g)) TRICKLAYER.GAIN = Math.min(TRICKLAYER.GAIN_MAX, Math.max(TRICKLAYER.GAIN_MIN, g)); }
  { const g = parseFloat(params.get('flowgain')); if (Number.isFinite(g)) FLOWLAYER.GAIN = Math.min(3, Math.max(0.6, g)); }
  let trickDebug = null;
  if (params.get('trickdebug') === '1') {
    trickDebug = document.createElement('div');
    trickDebug.style.cssText = 'position:fixed;left:6px;bottom:28px;z-index:50;font:600 11px ui-monospace,monospace;color:#fff;background:rgba(0,0,0,0.55);padding:3px 6px;border-radius:4px;pointer-events:none;white-space:pre';
    document.body.appendChild(trickDebug);
  }
  // move variants: ?variantdebug=1 shows which sub-branch fired (anim.info.variants), above the trick debug line
  let variantDebug = null;
  if (params.get('variantdebug') === '1') {
    variantDebug = document.createElement('div');
    variantDebug.style.cssText = 'position:fixed;left:6px;bottom:66px;z-index:50;font:600 11px ui-monospace,monospace;color:#fff;background:rgba(0,0,0,0.55);padding:3px 6px;border-radius:4px;pointer-events:none;white-space:pre';
    document.body.appendChild(variantDebug);
  }
  let flowDebug = null;
  if (params.get('flowdebug') === '1') {
    flowDebug = document.createElement('div');
    flowDebug.style.cssText = 'position:fixed;left:6px;bottom:6px;z-index:50;font:600 11px ui-monospace,monospace;color:#fff;background:rgba(0,0,0,0.55);padding:3px 6px;border-radius:4px;pointer-events:none;white-space:pre';
    document.body.appendChild(flowDebug);
  }
  // active-reload plan R1: the timing bar (?bar=land: only at the end of an air, owner decision 1's other option)
  if (params.get('bar') === 'land') BAR.MODE = 'land';
  // coin's feedback: two small circles by the rider instead of the bar (CIRCLES); ?bar=1 (or ?bar=land) brings the bar back
  const circlesOn = CIRCLES.ON && !params.has('bar');
  const peakXY = { x: null, y: null, dir: 0 };
  const landCircle = createLandCircle(scene, { colour: skin.secondary }); // the LAND circle on the snow (its moving ring in the skin's secondary)
  const barCtl = createBarController();
  // the target layer (TARGET_LAYER_PLAN.md 2.3, 2.5): hidden targets found before pay AGAIN, not FIRST; the finish card
  // counts the arcs ever done on this map
  for (const id of Object.keys(targetsOf(save, MAP_ID).found)) FOUND.add(id);
  const ARC_TOTAL = ARC_COUNT;
  const restoreSpots = (sc) => { for (const id of Object.keys(progressOf(save, MAP_ID).spots)) if (id in sc.spots) sc.spots[id] = true; };
  restoreSpots(score);
  configurePopups({ TIME: FEEL.POPUP_TIME, MAX: FEEL.POPUP_MAX, RISE: FEEL.POPUP_RISE });
  const hud = createHud({ onSled: PARAMS?.sled ? () => { if (!game.paused) game.sledPress = true; } : null, onPause: (on) => setPaused(on), onRestart: () => openMaps(), onGuide: () => openGuide(), onMaps: () => openMaps(),
    onSetting: (k) => { if (k === 'cam') { if (!HIGH_CAM_MAP) return; CAMERA.HIGH.ON = !CAMERA.HIGH.ON; try { localStorage.setItem('junkyard-jam-chasecam', CAMERA.HIGH.ON ? 'high' : 'std'); } catch (e) { /* no storage */ } hud.setSettings(viewSettings(), { buzz: haptics.available }); return; } if (k === 'anim') { POSEANIM.ON = !POSEANIM.ON; hud.setSettings(viewSettings(), { buzz: haptics.available }); return; } settings[k] = !settings[k]; save.settings = { ...save.settings, [k]: settings[k] }; writeSave(save); applySettings(); hud.setSettings(viewSettings(), { buzz: haptics.available }); }, sticky: params.get('freeze') === '1', peakStyle: params.get('peak') === 'ring' ? 'ring' : CIRCLES.PEAK_STYLE });
  hud.setSettings(viewSettings(), { buzz: haptics.available });
  const spawnMap = MAP_ID === 'glacier' ? createSpawnMap({
    spawns: GLACIER_SPAWNS, lines: G_LINES, regionAt: gRegionAt,
    lift: (() => { const st = G_LIFT.stations || []; const a = st.find((q) => q.id === 'LST_T') || st[0], b = st.find((q) => q.id === 'LST_B'); return a && b ? [[a.px, a.pz], [b.px, b.pz]] : null; })(),
    where: () => ({ x: rider.x, z: rider.z }),
    onPick: (id) => pickSpawn(id),
    onClose: () => mapMenu.open(spawnId), // (opened from the map menu: back to it)
  }) : null;
  // the map menu (src/ui/mapMenu.js): every map, and this map's spawns. From the title's map chip and the pause menu's EXIT TO MAPS
  const mapMenu = createMapMenu({
    maps: MENU_MAPS.map(infoOf), current: MAP_ID, spawns: SPAWN_LIST,
    onSpawn: (id) => pickSpawn(id),
    onMap: (id) => setMapAndReload(id),
    onClose: () => { if (game.paused) hud.showPause(true); },
    onMapView: spawnMap ? () => spawnMap.open(spawnId) : null,
    toggle: flowGuide ? { label: 'LINE ARROWS', sub: 'arrows on the snow to the next feature',
      get on() { return flowGuide.mesh.visible; },
      set on(v) { flowGuide.mesh.visible = !!v; try { storage?.setItem(GUIDE_KEY, v ? '1' : '0'); } catch (e) { /* private mode */ } } } : null,
  });
  /** Pick a spawn: saved for this map, used by RESTART from now on, and the rider goes there now (the run starts if it had not). */
  function pickSpawn(id) {
    if (!spawnById(id)) return;
    spawnId = id; SPAWN = spawnOf(id); mapMenu.spawnId = id;
    try { storage?.setItem(spawnKey(MAP_ID), id); } catch (e) { /* private mode */ }
    shell.setSpawnName(spawnById(id).name);
    record({ type: 'spawn-pick', id });
    if (!game.playing) start();
    restart();
    setPaused(false);
  }
  // the pause screen's trail map (Frozen Wood): every line, feature, lift and the rider; RESUME rides on, MENU shows the pause panel, a number drops you in
  const trailMap = createTrailMap({ trail: TRAIL, flow: FLOW, routes: FLOW_ROUTES, lifts: LIFT_LINES, spawns: SPAWN_LIST,
    where: () => ({ x: rider.x, z: rider.z, heading: rider.heading }),
    onPick: (id) => pickSpawn(id), onResume: () => setPaused(false), onMenu: () => { /* the pause panel is under it */ } });
  if (trailMap) { // a TRAIL MAP button on the pause panel opens it again
    const btns = hud.root.querySelector('.paused .buttons'), b = document.createElement('button');
    b.className = 'trailmapbtn'; b.textContent = 'TRAIL MAP'; b.style.background = '#19D3F3';
    b.addEventListener('click', (e) => { e.stopPropagation(); trailMap.open(spawnId); });
    btns.insertBefore(b, btns.children[1] || null);
  }
  const zoneLook = createZoneLook({ scene, fx, sfx, hud, fogLock: params.has('fog') || !!LOOK?.haze });
  const laneCues = createLaneCues();
  // controls fix: "How to trick", from the pause menu (back to the menu on a tap), and a 6 s glance on the first ride
  const guide = createGuide(hud.root, { onClose: () => { if (game.paused) hud.showPause(true); } });
  // trick depth stage 3: first-ride hints (one line, at most twice per device each, never two within 10 s)
  const hints = createHints({ guideOn: () => guide.visible });
  const hintTally = { duck: false, grinds: 0, styled: false, railEnds: 0, walls: 0, golds: 0, slashes: 0, checks: 0, fastT: 0, pipePops: 0, highCarves: 0, pushed: false, axis: 0, plainSpins: 0, plain360: 0 };
  const hint = (id) => { const t = hints.offer(id, rider.time); if (t) hud.hint(t, HINT_MS); }; // (air plan H1: hints wait for the ground)
  function hintOn(e) {
    const H = hintTally;
    if (e.type === 'grind' && e.kind !== 'tow') { H.grinds++; if (H.grinds >= 2 && !H.styled) hint('stance'); }
    if (e.type === 'grind-style' && e.style !== '5050') H.styled = true;
    if (e.type === 'grind-end' && e.how === 'end' && ++H.railEnds >= 2) hint('popoff');
    if (e.type === 'wall' && !e.kind) H.wallAt = rider.time;
    if (e.type === 'wall-tap') H.wallAt = null;
    if (e.type === 'takeoff' && e.perfect && e.from && !(e.set && e.set.dir) && ++H.golds >= 3) hint('swipe');
    if (e.type === 'takeoff' && e.tier === 'SET') hint('carve');
    if (e.type === 'land' && e.airTime > 1 && !e.stomp) hint('ring');
    // pipe plan P3: the second locked wall ridden to a lip slash with no input; the third popped wall with no spin
    if (e.type === 'wall' && e.kind === 'lip' && ++H.slashes >= 2) hint(H.slashes >= 4 ? 'push' : 'pipe');
    // pipe plan P4: the second carve over 60% with no input (or the fourth lip slash, above) teaches the push-off;
    // the first push-off landed teaches the plant
    if (e.type === 'wall' && e.kind === 'carve' && e.top >= 0.6 * e.height && ++H.highCarves >= 2) hint('push');
    if (e.type === 'takeoff') H.pushed = e.kind === 'push';
    if (e.type === 'land' && H.pushed) { H.pushed = false; hint('plant'); }
    if (e.type === 'trick-refused' && e.why === 'axis' && !CONTROLS.THROW && ++H.axis >= 2) hint('axis'); // one rotation at a time
    if (CONTROLS.THROW && e.type === 'land' && e.tricks) {
      // Throw and Hold: the left thumb after a long air with no grab, the cork after the second plain spin, the wind after the third 360
      const spins = e.tricks.filter((t) => t.family === 'spin');
      if (e.airTime > 1 && !e.tricks.some((t) => t.family === 'grab')) hint('grab');
      if (spins.length && ++H.plainSpins >= 2) hint('axis');
      if (spins.some((t) => /\b360$/.test(t.name)) && ++H.plain360 >= 3) hint('wind');
    }
    if (e.type === 'takeoff' && e.kind === 'quarter' && e.pop && WALL_GEOM[e.from] && !(e.set && e.set.dir) && ++H.pipePops >= 3) hint('pipeSpin');
  }
  /** Each frame: the hints that wait on a state rather than an event. */
  function hintStep() {
    const H = hintTally, st = rider.tricks.state;
    if (H.wallAt != null && rider.time - H.wallAt > 0.4) { H.wallAt = null; if (++H.walls >= 2) hint('wall'); }
    const g = rider.jib && rider.jib.ground;
    if (g && !g.spin && g.halves === 0 && g.t > 0.5) hint('butter');
    // (pipe plan P3: never on a pipe wall or its floor: the pipe's own hints teach it)
    if (score.line && rider.mode === 'RIDE' && !g && !rider.wallRide && !pipeFloorAt(rider.x, rider.z) && score.lineTimer() * (SCORE.LINE_OPEN + SCORE.LINE_FADE) < SCORE.LINE_OPEN + SCORE.LINE_FADE - 3) hint('manual');
    if (!CONTROLS.THROW && rider.mode === 'AIR' && st.grabHeld && st.grabT > 0.3 && !gestures.grabPlace()) hint('grab');
    // controls plan v3: a rider over 79 km/h on the snow for 2 s who has not checked this run is shown the slash
    H.fastT = rider.mode === 'RIDE' && rider.speedKmh() > 79 ? H.fastT + 1 / 60 : 0;
    if (H.fastT > 2 && !H.checks) { hint('check'); H.fastT = 0; }
    // two-thumb playtest: a crouch let go on a kicker's run with no pop taken yet (its charge fades in CHARGE_KEEP s)
    if (H.duck && !rider.popPrep && rider.mode === 'RIDE' && rider.crouchZone && !rider.popAt) hint('crouch');
    H.duck = !!rider.popPrep;
  }
  function openGuide() { hud.showPause(false); guide.show(); }
  function openMaps() { hud.showPause(false); mapMenu.open(spawnId); }
  const shell = createShell(hud, { title: titleMode, save, onMaps: () => mapMenu.open(spawnId), onRiders: () => { if (!game.playing) game.riderSelect.open(riderId); }, riderName: riderById(riderId)?.name.split(' ')[0] || '', spawnName: spawnById(spawnId).name, spawnCount: SPAWN_LIST.length });
  // arriving from the map menu's RIDE <MAP>: the menu opens again on this map's spawns (when it has a choice)
  { let sw = null; try { sw = sessionStorage.getItem('jj-map-switched'); sessionStorage.removeItem('jj-map-switched'); } catch (e) { sw = null; } if (sw === MAP_ID && titleMode && SPAWN_LIST.length > 1) setTimeout(() => mapMenu.open(spawnId), 300); }
  const tags = scene.userData.atlas && (TAG_ZONES.length || LINE_TAG_ZONES.length) ? createTags(scene, scene.userData.atlas, { done: progressOf(save, MAP_ID).tags }) : null;
  const tagsDone = new Set(progressOf(save, MAP_ID).tags);
  const runTags = new Set(), tagQueue = []; // fun pass 1f: the line tags sprayed this run, and those to show
  const orbit = { a: -0.6, c: null };
  const wipe = document.createElement('div');
  wipe.style.cssText = 'position:fixed;inset:0;background:#fff;opacity:0;pointer-events:none;transition:opacity 0.12s linear;';
  document.body.appendChild(wipe);

  // trick-depth stage 1: the recogniser knows the rider's mode (rail flicks, the confirm gate, the diagonal assist)
  const gestures = attachGestures(canvas, { inAir: () => rider.mode === 'AIR', mode: () => rider.mode, kickerRun: () => !!rider.kickerRun, crouchZone: () => !!rider.crouchZone, wallNear: () => !!rider.wallRide || !!rider.wallAhead, ...(clock ? { now: clock, eventTime: false } : {}) });
  canvas.addEventListener('pointerdown', (e) => {
    hud.touch(e.clientX, e.clientY, e.timeStamp);
    // animation plan A1: the touch flinch for a finger going down on the snow (not a second finger while steering);
    // in the air the legs set
    if ((rider.mode === 'RIDE' || rider.mode === 'AIR') && gestures.recognizer.fingers <= 1) anim.event({ type: 'touch' });
  }, { passive: true });
  let startFinger = null;
  const source = {
    // the finger that started the ride does not also pop when it lifts
    drain: () => gestures.drain().filter((e) => {
      if (startFinger === null || e.id !== startFinger) return true;
      if (e.type === 'up') startFinger = null;
      return e.type !== 'tap';
    }),
    steer: () => gestures.steer(),
    holding: () => gestures.holding(),
    press: () => gestures.press(),
    // trick depth: the press (up: nose, down: tail): the rail stance pad, and on the snow the presses, manuals and
    // butters (stage 2) and the duck (control review C1)
    pressDir: () => gestures.pressDir(),
    grab: () => gestures.grab(),
    // control review C2: grabs by place: the hold's drag direction and where a second finger touched
    grabDir: () => gestures.grabDir(),
    grabPlace: () => gestures.grabPlace(),
    // air plan G1: the screen, for the quarter a tap in the air touched (AIRFLOW.TAP_GRAB)
    screen: () => gestures.screen(),
    // Throw and Hold: the right thumb throws and the left holds in the air (CONTROLS.THROW; control.js reads it)
    throwOn: () => true,
  };
  const control = createControl(source);
  if (params.get('inputlog') === '1') { ilog.enable(true); createInputLogView(ilog); } // the missed-input log (src/input/inputlog.js): listens only

  const trailPtr = TRAIL_MOD && params.get('ptr') !== '0' ? { logic: createPointer(TRAIL_MOD.getTrailRuntime()), ui: createTrailPointer(hud.root) } : null; // (?ptr=0 hides the pointer only)
  const game = { mapId: MAP_ID, terrain: scene.userData.terrain, zone: null, zoneLook, lipMarker, settings, audioState: () => sfx.ctxState, // (v2-circles2 A2: for the perf line)
    rider, chase, autopilot, control, hud, gestures, guide: null, score, view, tails, anim, fx, tracks, sfx, shell, tags, titleMode,
    playing: false,
    paused: false,
    scoreSeen: 0,
    timeScale: 1,
    prev: null,
    seen: 0,
    govLevel: 0, // the resolution governor's level (main.js): the scarf drops a strand from level 2
    hitPause: 0, hang: 1, pipeCues: {}, // (pipe plan P3: MORE ANGLE and MORE SPEED shown so far)
    log: [], // recent events for tests and tools
    lineName: firstLine,
    spawnMap, mapMenu, spawnList: SPAWN_LIST, pickSpawn, get spawnId() { return spawnId; },
  };
  // the snow streams and the near shadow follows this point (src/render/lookScene.js)
  scene.userData.focus = () => ({ x: rider.x, z: rider.z, heading: rider.mode === 'AIR' ? Math.atan2(rider.vx, rider.vz) : rider.heading });
  let arriveAt = 0; // when the snow around a respawn point is built (behind the white wipe)
  window.__events = game.log;
  const record = (e) => { game.log.push(e); if (game.log.length > 200) game.log.splice(0, 100); };

  function start(fingerId = null) {
    if (game.playing) return;
    game.playing = true;
    startFinger = fingerId;
    hud.hidePrompt();
    shell.hideTitle();
    if (titleMode) {
      // the attract ride's points were not the player's: start from zero, keep the saved spots
      score = game.score = createScore();
      restoreSpots(score);
      game.scoreSeen = rider.events.length;
      chase.reset(rider);
    }
    sfx.unlock();
    // the first ride on this device (not the tools' fast-forwards and driven pages): a glance at the gestures
    if ((titleMode || params.get('guide') === '1') && params.get('drive') !== '1' && guide.firstRun()) guide.show({ auto: true });
    // a chosen spawn other than the default start: the run starts there (the title ride rode from the default)
    if (titleMode && summit && spawnId !== DEFAULT_SPAWN) rider.respawn('restart', SPAWN);
    record({ type: 'start', t: rider.time });
  }
  if (params.get('play') === '1') start();
  if (hintsAlways) hud.hidePrompt(); // screenshots of the hints on the autopilot ride

  /** The rider select's pick: saved, and the rider, paint, streak, LAND circle and HUD take its colours now. */
  function setRider(id) {
    if (!riderById(id)) return;
    riderId = id;
    saveRider(id, storage);
    record({ type: 'rider-pick', id });
    shell.setRiderName(riderById(id).name.split(' ')[0]);
    loadRiderModel(id);
    if (params.get('skin') || skinName === id) return;
    skinName = id; skin = skinOf(id);
    applySkinColours();
    view.setSkin(id);
    accentC.set(skin.accent);
    const u = landCircle.mesh.material.uniforms && landCircle.mesh.material.uniforms.uSkin;
    if (u) u.value.set(...rgb(skin.secondary));
  }
  // the rider's rigged model (src/render/riggedRider.js) on the game's poses; the procedural rider until it loads, and
  // if it fails. ?rigged=0 keeps the procedural rider (in the rider's colours), to compare.
  let modelWant = null;
  function loadRiderModel(id) {
    const r = riderById(id);
    if (modelWant === id) return;
    modelWant = id;
    if (params.get('rigged') === '0' || !r || !r.model || !renderer) { view.setRigged(null); return; }
    loadRigged(r.model).then((g) => {
      if (modelWant !== id) return;
      view.setRigged(g);
      game.riderModel = { id, tris: view.rigged ? view.rigged.tris : 0 };
      record({ type: 'rider-model', id });
    }, (e) => { console.warn('rider model', id, e); if (modelWant === id) { view.setRigged(null); game.riderModel = { id, failed: String(e && e.message || e) }; } });
  }
  loadRiderModel(riderId);
  // before the first ride of a visit (and from the title's RIDER chip): RIDE saves the pick and starts the run. Not on
  // pages driven by tools (webdriver, ?drive=1, ?play=1, fast-forwards) unless ?riders=1; ?riders=0 never opens it.
  const riderSelect = createRiderSelect({ scene, current: riderId, onRide: (id) => { setRider(id); start(); }, onBack: () => {} });
  game.riderSelect = riderSelect; game.setRider = setRider; Object.defineProperty(game, 'riderId', { get: () => riderId });
  const autoRiders = params.get('riders') === '1' || (params.get('riders') !== '0' && titleMode && !navigator.webdriver && params.get('drive') !== '1');
  if (autoRiders) {
    let seen = null; try { seen = sessionStorage.getItem('jj-riders-seen'); sessionStorage.setItem('jj-riders-seen', '1'); } catch (e) { seen = null; }
    if (!seen || params.get('riders') === '1') riderSelect.open(riderId);
  }

  function restart() {
    rider.respawn('restart', SPAWN);
    score.line = null;
  }

  function setPaused(on) {
    game.paused = on;
    if (!on) guide.hide();
    if (trailMap) { if (on) trailMap.open(spawnId); else trailMap.close(); }
    hud.showPause(on, SPOTS.filter((p) => SPOT_IDS.includes(p.id)).map((p) => ({ label: p.label, done: score.spots[p.id] })));
    // air plan S1: what the one multiplier is made of
    if (on) { const m = score.multiplier(), l = score.linkMul(), st = score.line ? Math.min(STYLE.MAX_MARKS, score.styleMarks()) * STYLE.PER_MARK : 0;
      hud.setMulBreak(score.line ? `MULTIPLIER x${score.shownMul()} = NEW TRICKS x${+m.toFixed(2)} \u00d7 LINK x${+l.toFixed(2)}${st ? ` · STYLE +${Math.round(st * 100)}% at the bank` : ''}` : 'NO LINE OPEN'); }
    if (!on) { gestures.drain(); game.sledPress = false; loop.reset && loop.reset(); }
  }

  const RAIL_PAD = { up: 'NOSE', down: 'TAIL', left: 'BOARD', right: 'LIP' }; // controls plan v3: the rail pad's four words
  const snap = () => snapRider(rider);

  /**
   * Animation plan A1: the duck's charge seen and heard. At SET.CHARGE_POINT (the loaded pop point) the outline flashes
   * white with a tick and 8 ms; at full it turns gold and stays, a higher tick and 12 ms; a pop kept for the lip
   * pulses it white until the lip.
   */
  function coilCues(dt) {
    // (controls plan v3: only a crouch, never a press, charges the coil)
    const ducking = rider.mode === 'RIDE' && (rider.duckT || 0) > 0 && (rider.popPrep || !(rider.pressT > 0));
    const ch = ducking ? rider.setView().charge : 0;
    game.coilCharge = ch;
    const lvl = ch >= 1 - 1e-6 ? 2 : ch >= SET.CHARGE_POINT ? 1 : 0;
    if (lvl > (game.coilLvl || 0)) {
      sfx.play('coiltick', { n: lvl });
      haptics.pulse(lvl === 2 ? 12 : 8);
      game.coilFlash = 0;
    }
    game.coilLvl = lvl;
    game.coilFlash = (game.coilFlash ?? 9) + dt;
    game.armedT = game.armed ? (game.armedT || 0) + dt : 0;
    if (game.armed && rider.mode === 'RIDE') view.glow('#ffffff', 0.55 + 0.45 * Math.cos(game.armedT * 2 * Math.PI * 6));
    else if (lvl === 2) view.glow('#FFC83D', 1);
    else if (lvl === 1 && game.coilFlash < 0.12) view.glow('#ffffff', 1);
    else view.glow(null, 0);
  }

  function step(dt) {
    game.prev = snap();
    if (!game.playing) {
      // the first touch, tap, flick or steering key takes over
      const k = gestures.keys;
      const ev = gestures.drain();
      const d = ev.find((e) => e.type === 'down' || e.type === 'tap' || e.type === 'flick');
      const held = d && d.type === 'down' && !ev.some((e) => e.type === 'up' && e.id === d.id);
      if (d || k.left || k.right) start(held ? d.id : null);
    }
    const input = game.playing ? control.input(rider) : autopilot.input(rider);
    if (game.sledPress) { game.sledPress = false; if (game.playing) input.sled = true; } // S3: the HUD button
    rider.step(dt, input);
    // Three Lines, kick to rail: on the run-in of a kicker that throws onto a pipe too high to reach from the snow, say so (once per approach)
    if (TL_GUIDE && game.playing && rider.mode === 'RIDE') {
      let on = null;
      for (const f of TL_GUIDE.KICK_FEEDS) {
        const dx = rider.x - f.c[0], dz = rider.z - f.c[1], al = dx * f.u[0] + dz * f.u[1];
        if (al > -f.L - 14 && al < -2 && Math.abs(dx * f.u[1] - dz * f.u[0]) < 2.5 && Math.cos(rider.heading - Math.atan2(f.u[0], f.u[1])) > 0.8) { on = f; break; }
      }
      if (on && game.kickFeed !== on.kicker) hud.hint('POP AT THE LIP FOR THE PIPE', 1800);
      game.kickFeed = on ? on.kicker : null;
    }
    // the board cuts the track map while it rides on snow (not on box tops, rails or in the air)
    // (feel plan 3.3: where the drawn rider is, so the idle arcs cut an S)
    if (tracks) {
      const fl = riderFrame.flow.out, S = paintState;
      S.px = rider.x + fl.dx; S.pz = rider.z + fl.dz; S.heading = rider.heading + fl.yaw; S.lean = rider.lean + fl.lean;
      S.steer = rider.steer || 0; S.speed = rider.speedNow || 0; S.press = rider.press || null;
      S.onSnow = rider.mode === 'RIDE' && rider.y - snowAt(rider.x, rider.z) < 0.15;
      if (S.onSnow) { // the ground's normal y (central differences, no allocation)
        const e = 0.3, hx = groundAt(S.px + e, S.pz) - groundAt(S.px - e, S.pz), hz = groundAt(S.px, S.pz + e) - groundAt(S.px, S.pz - e);
        S.ny = 1 / Math.sqrt(1 + (hx * hx + hz * hz) / (4 * e * e));
      }
      S.heat = heatOf(score.shownMul(), score.flowOn); S.line = !!score.line;
      // PEAK PARK AAA deep snow (src/render/peak/README.md): the last drawn frame's trench depth and powder weight for the ground map's A stamp (WP3);
      // undefined until riderFrame.js fills out.deep
      S.trench = game.deep?.trench; S.powder = game.deep?.d;
      tracks.rider(S.px, S.pz, dt);
      paint.step(S);
      for (let i = game.scoreSeen; i < rider.events.length; i++) paint.event(rider.events[i], S);
    }
    // scoring runs with the simulation (deterministic for fast-forwards)
    const ev = rider.events;
    for (; game.scoreSeen < ev.length; game.scoreSeen++) { ilog.rider(ev[game.scoreSeen]); score.event(ev[game.scoreSeen], rider); }
    score.step(dt, rider);
    // look plan L0: ?flow=1 holds FLOW on (shots and A/B of the FLOW look)
    if (holdFlow) { score.flowOn = true; score.flowT = SCORE.FLOW_TIME; score.flow = 100; }
    // fun pass 1f: a line tag hit with a trick sprays (in the fixed step, so fast-forwards spray the same)
    if (game.playing || params.get('tagsAuto') === '1') {
      const h = tagHitAt(rider, tricking(rider), runTags);
      if (h) {
        runTags.add(h.id);
        const got = [...runTags].filter((id) => id[0] === h.id[0]).length;
        score.event({ type: 'tag', id: h.id, lane: h.lane, set: got === (LANE_TAG_COUNT[h.lane] || 0) }, rider);
        tagQueue.push(h.id);
      }
    }
    if (ffwd) {
      // the last moments of a fast-forward also run the effects, so a frozen screenshot shows its spray and sparks
      const fxOn = ffEnd - rider.time < 1.2;
      for (; game.seen < ev.length; game.seen++) {
        riderFrame.event(ev[game.seen]);
        if (fxOn) fx.event(ev[game.seen], rider);
        if (game.playing || hintsAlways) shell.event(ev[game.seen]);
      }
      anim.update(dt, animState());
      if (fxOn) fx.update(dt, rider, { streak: rider.mode === 'AIR' && (!!rider.tricks.state.grab || rider.burstT > 0), streakColor: accentC });
    }
  }
  let ffwd = false, ffEnd = 0, portraitNow = false; // (the last frame's orientation: animState also runs in the ?t= fast-forward)
  const animState = () => riderState(rider, { zone: !!popZoneAt(rider.x, rider.z), paused: game.paused, portrait: portraitNow });
  const loop = createFixedStep({ dt: SIM.DT, maxSteps: SIM.MAX_STEPS_PER_FRAME, step });

  /** Fun pass 1e/1f: the finish card's numbers (the score's card, with the tags of each lane). */
  function finishCard() {
    const c = score.lastFinish || score.finishCard();
    const tb = tags ? tagsByLane() : {};
    const t = targetsOf(save, MAP_ID);
    const arcs = ARC_TOTAL ? `ARCS ${Object.keys(t.arcs).length}/${ARC_TOTAL}${HIDDEN.length ? `  ·  FOUND ${Object.keys(t.found).length}/${HIDDEN.length}` : ''}` : null;
    return { ...c, tags: Object.keys(tb).length ? tb : null, arcs };
  }
  function tagsByLane() {
    const out = {};
    for (const t of tags.tags) if (t.lane) { const o = out[t.lane] || (out[t.lane] = [0, 0]); o[1]++; if (runTags.has(t.id)) o[0]++; }
    return out;
  }

  /** v2-circles2 V3: a STOMP's snow spark at the LAND ring's radius and the speed lines' kick (owner decision 6). */
  function stompKick() {
    if (!circlesOn) return;
    fx.sparks(rider.x, rider.y, rider.z, CIRCLES.LAND_R, skin.secondary);
    fx.kick(0.6, 0.2);
  }

  /** Air plan LF1: a touchdown (or a STOMP touched just after it) starts the landing beat. */
  function landBeat(e) {
    if (!LANDFX.ON) return;
    const vib = (p) => haptics.pulse(p);
    if (e.type === 'stomp') { // late: the beat becomes a STOMP if its stamp has not shown yet
      const b = game.beat;
      if (b && !b.stamped && e.kind === 'STOMPED') { b.kind = 'STOMPED'; b.saved = !!e.saved; sfx.play('stomp'); vib(LANDFX.HAPTIC.STOMPED); stompKick(); }
      return;
    }
    if (!(e.airTime >= LANDFX.MIN_AIR)) return;
    const stomped = e.stomp === 'STOMPED';
    if (e.rail && !stomped) return; // a rail lock gets the beat only when stomped ("LOCKED")
    const kind = stomped ? 'STOMPED' : e.grade || 'CLEAN';
    game.beat = { at: rider.time + LANDFX.STAMP_AT, kind, rail: !!e.rail, pts: 0, plain: !(e.tricks && e.tricks.length), saved: !!e.saved, stamped: false };
    if (stomped) { sfx.play('stomp'); if (!e.rail) stompKick(); } else if (kind === 'SKETCHY') sfx.play('scrape');
    vib(LANDFX.HAPTIC[kind]);
  }

  function handleEvents() {
    const ev = rider.events;
    for (; game.seen < ev.length; game.seen++) {
      const e = ev[game.seen];
      record(e);
      riderFrame.event(e);
      fx.event(e, rider);
      sfx.event(e);
      if (game.playing || hintsAlways) shell.event(e);
      // air plan LF1: a STOMP kicks the camera's sink LANDFX.SINK_KICK deeper in place of a shake
      if (e.type === 'land') chase.onLand((e.drop || 0) * (LANDFX.ON && e.stomp === 'STOMPED' ? LANDFX.SINK_KICK : LANDFX.ON && e.grade === 'SKETCHY' ? LANDFX.SINK_SKETCHY : 1));
      // feel pass L2: PERFECT and SKETCHY flash the speed readout with the landing's speed change (nothing on CLEAN)
      if (e.type === 'land' && LANDFX.ON && game.playing) hud.speedFlash(speedFlashOf(e, rider.takeIn, skin.accent));
      if (e.type === 'land' || (e.type === 'stomp' && e.late)) landBeat(e);
      if (game.playing) hintOn(e);
      if (e.type === 'slash' && e.check) { hintTally.checks++; haptics.pulse(8); if (hintTally.checks === 2) hint('checkHold'); }
      if (e.type === 'grind-style') { hud.note(STYLE_NAMES[e.style] || e.style, 700); if (e.style === 'nosepress' || e.style === 'tailpress') { sfx.play('coiltick', { n: e.style === 'nosepress' ? 2 : 1 }); haptics.pulse(8); } }
      // trick depth stage 1: the rail multiplier rising (a new counted stance, a switch-up, a spin on)
      if (e.type === 'rail-mul') hud.note(`RAIL x${e.mul}`, 900);
      if (e.type === 'switch-up') hud.note('SWITCH-UP', 700);
      // Throw and Hold: a spin on the rail (a throw-thumb side flick), named the way the air's are (right is BS)
      if (e.type === 'rail-spin') { hud.note(`${e.dir === 'right' ? 'BS' : 'FS'} ${e.halves * 180} ON RAIL`, 800); haptics.pulse(8); }
      // trick depth stage 2: the ground tricks' names as they land
      if (e.type === 'press') hud.note(e.name, 900);
      if (e.type === 'ollie') hud.note(e.name, 700);
      if (e.type === 'wall-tap') hud.note(e.air ? 'WALL BONK' : 'WALL TAP', 800);
      if ((e.type === 'bonk' && e.tapped) || e.type === 'bonk-tapped') hud.note('TAPPED BONK', 700);
      // controls fix: every trick is named the moment it starts (or goes bigger), with the chain it scores at
      if (e.type === 'trick-start' || e.type === 'trick-extend') {
        // under the name: which trick of this air it is and the chain multiplier it scores at
        // air plan H1: one name line, no sub-line (the chain is top right); the take-off's tier word (control review
        // C1) for 0.6 s in the band; a latched grab joins the name ("FS 540 · MUTE")
        const n = e.n || rider.tricks.state.airChain;
        // (pipe plan P3: a spin thrown off a wall's lip keeps the take-off's note beside its tier)
        const wn = game.wallNote && rider.time - game.wallNote.t < 0.05 ? `${game.wallNote.text} · ` : '';
        if (e.type === 'trick-start' && e.tier && e.tier !== 'LATE' && n === 1) hud.note(`${wn}${e.tier}`, wn ? 900 : 600);
        game.airName = e.name;
        hud.trickName(game.airGrab ? `${e.name} · ${game.airGrab}` : e.name, TRICK_ACCENT[e.kind] || '#fff', '');
      }
      // control review C0: an opposite flick stops the spin on its next half turn
      // control review L1: the landing touch
      // (air plan LF1: the word waits for the landing stamp; no shake)
      if (e.type === 'stomp') { barCtl.land(e.kind); if (!LANDFX.ON) hud.note(e.kind === 'STOMPED' ? (e.saved ? 'STOMPED · SAVED' : 'STOMPED') : 'GOOD', 800); }
      if (e.type === 'trick-check') hud.trickName(`${e.name} · CHECKED`, TRICK_ACCENT[e.kind] || '#fff', '', 700);
      if (e.type === 'trick-flourish') hud.trickName('STYLE!', '#fff', '', 600);
      // active-reload A2: a refused input gets a soft tick and the bar's marker blinks once
      if (e.type === 'trick-refused') { sfx.play('refuse'); barCtl.refuse(); }
      // active-reload plan R2: the jams (a dull clunk, two short buzzes; the bar greys) and PERFECT GRAB
      if (e.type === 'grab-jam' || e.type === 'land-jam') {
        barCtl.jam(e.type === 'grab-jam' ? 'GRAB' : e.when); // (its 'miss' cue: the soft thud and the buzz)
        if (circlesOn) hud.jamWord(e.type === 'grab-jam' ? 'GRAB LATE' : e.when); // v2-circles2 V3 (owner decision 10)
      }
      if (e.type === 'grab-latch') {
        barCtl.grab(!!e.peaked); // (its cue: the PERFECT GRAB chime, or the dull click of a plain grab)
        game.airGrab = e.name;
        hud.trickName(game.airName ? `${game.airName} · ${e.name}` : e.name, '#B6F01E', '', 1400);
        if (e.place && !CONTROLS.THROW) hud.grabPick(`${e.place.row[0]}${e.place.col[0]}`);
      }
      // (slice 2) the second hand: the grab's name changes in place; the lawn dart is named once it has been held STRETCH_MIN
      if (e.type === 'grab-two') { game.airGrab = e.name; hud.trickName(game.airName ? `${game.airName} · ${e.name}` : e.name, '#B6F01E', '', 1400); }
      if (e.type === 'lawn-dart') hud.trickName(e.name, TRICK_ACCENT[e.kind] || '#fff', '', 1000);
      if (e.type === 'takeoff' || e.type === 'land' || e.type === 'respawn') { game.airName = null; game.airGrab = null; }
      if (e.type === 'respawn' || e.type === 'lift') { game.beat = null; game.stompRow = 0; }
      if (e.type === 'boost') { hud.stamp('BOOST!'); chase.shake(0.05); }
      if (e.type === 'boost-ready') hud.note('BOOST READY · DOUBLE TAP', 1200);
      // physics audit C.4: contacts with the park's objects in the air (sim/collide.js)
      if (e.type === 'graze') {
        if (e.how === 'tap') { hud.stamp(e.inverted ? 'UPSIDE-DOWN TAP' : 'BEAM TAP'); if (FEEL.HIT_PAUSE_ALL) game.hitPause = FEEL.HIT_PAUSE; chase.shake(0.05); }
        else if (e.how === 'wire') hud.note('WIRE TAP', 800);
        else if (e.how === 'roof') hud.note('ROOF TAP', 800);
        else if (e.how === 'close') hud.note('CLOSE CALL', 700);
      }
      // world objects (stage W2): a named ring is a stamp (SWISH), any other ring a note; the rest use the trick list
      if (e.type === 'hoop' && e.through && !e.h1) { if (e.label) hud.stamp(e.label); else hud.note('THREAD', 800); chase.shake(0.04); }
      if (e.type === 'hoop' && !e.through && e.rim) hud.note('RIM', 600);
      if (e.type === 'diamond' && e.through) chase.shake(0.02); // the diamond run: a tick per frame (the run's stamp comes from score.js)
      if (e.type === 'graze-end' && e.time > 0.05) hud.note(`CEILING SLIDE ${realTime(e.time).toFixed(1)} s`, 1000);
      if (e.type === 'smack') {
        // collisions stage C7 (plan 3): the shake and haptic by severity (HITFX); a knockback always pauses and
        // pushes the camera away from the object
        const sev = e.knockback ? 'knockback' : 'smack';
        if (e.knockback) { hud.stamp('KNOCKBACK'); game.hitPause = FEEL.HIT_PAUSE; chase.kick(e.nx || 0, e.nz || 0); } else {
          hud.stamp('SMACK'); if (FEEL.HIT_PAUSE_ALL) game.hitPause = FEEL.HIT_PAUSE;
        }
        chase.shake(HITFX.SHAKE[sev]); if (HITFX.HAPTIC[sev]) haptics.pulse(HITFX.HAPTIC[sev]);
      }
      // (a lighter hit: a BUMP shakes a little and shows a note, a CLIP barely)
      if ((e.type === 'wall' || e.type === 'air-hit') && (e.sev === 'bump' || e.sev === 'clip')) {
        chase.shake(HITFX.SHAKE[e.sev]); if (HITFX.HAPTIC[e.sev]) haptics.pulse(HITFX.HAPTIC[e.sev]);
        if (e.sev === 'bump') hud.note('BUMP', 600);
      }
      if (e.type === 'rock-bump') { chase.shake(0.05); haptics.pulse(10); } // (C5: a low rock ridden over)
      // pipe plan P3 (2.10): the wall answers every input. At the take-off: POP, PERFECT POP or AIR with the height
      // over the lip; a lip slash names itself; a line too shallow to lock, or a locked one too slow for the lip, says
      // so (the first two times each)
      if (e.type === 'takeoff' && e.kind === 'quarter' && WALL_GEOM[e.from]) {
        const over = e.over ?? Math.max(0, e.vy) ** 2 / (2 * AIR.GRAVITY);
        game.wallNote = { text: `${e.pop ? (e.perfect ? 'PERFECT POP' : 'POP') : 'AIR'} +${over.toFixed(1)} m`, t: rider.time };
        hud.note(game.wallNote.text, 900);
      }
      if (e.type === 'wall' && e.kind === 'lip') hud.note('LIP SLASH', 800);
      // pipe plan P4: the push-off, the cutback, the wall hop at their take-off; the plant's name as it starts
      if (e.type === 'wall-trick' && e.kind !== 'plant') hud.note(e.name, 900);
      if (e.type === 'wall-plant' && e.phase === 'start') hud.note(e.name, 1100);
      if (e.type === 'wall-lock' && e.why === 'angle' && (game.pipeCues.angle = (game.pipeCues.angle || 0) + 1) <= 2) hud.note('MORE ANGLE', 900);
      if (e.type === 'wall' && e.kind === 'carve' && e.short && (game.pipeCues.speed = (game.pipeCues.speed || 0) + 1) <= 2) hud.note('MORE SPEED', 900);
      if (e.type === 'pop' && e.late && e.wall) hud.note('LATE POP', 700);
      if (e.type === 'pop') {
        // fun pass 1c: a PERFECT POP stops the world for a beat (render side), with a ring and a kick of shake
        // (off a pipe wall the take-off's note above names it, with the height)
        if (e.perfect) { if (!e.wall) hud.note('PERFECT POP', 900); game.hitPause = FEEL.HIT_PAUSE; chase.shake(0.06); }
        game.armed = false;
        haptics.pulse(e.perfect ? 18 : 8);
      }
      // animation plan A1: a pop kept for the kicker's lip answers the finger now (the snap, the spray, the load
      // sound, the outline pulsing white to the lip); the PERFECT POP's hit pause waits for the lip, where the body
      // moves
      if (e.type === 'pop-armed') {
        game.armed = true;
        if (e.perfect) { game.hitPause = 0; game.hitAtLip = true; }
        haptics.pulse(6);
      }
      if (e.type === 'takeoff') {
        if (game.hitAtLip && e.perfect) game.hitPause = FEEL.HIT_PAUSE;
        if (e.pop) chase.onPop();
        game.hitAtLip = false; game.armed = false;
      }
      if (e.type === 'respawn' || e.type === 'lift') { game.hitAtLip = false; game.armed = false; }
      if (e.type === 'sled' && e.phase === 'refuse') game.sledWhy = SLED_WHY_TEXT[e.why] || '';
      if (e.type === 'lap' && !game.playing && LINE_ORDER.includes(game.lineName)) {
        // the title ride shows each line in turn
        const next = LINE_ORDER[(LINE_ORDER.indexOf(game.lineName) + 1) % LINE_ORDER.length];
        game.lineName = next;
        autopilot = game.autopilot = createAutopilot({ line: next, railPops, tricks: showTricks });
      }
      if (e.type === 'finish') hud.finish({ time: realTime(e.time), top: realSpeed(e.top * 3.6), ...finishCard(), ...(TL_GUIDE ? { tip: 'RIDE ON INTO THE LIFT FOR THE TOP' } : {}) });
      if ((e.type === 'respawn' && e.reason === 'restart') || e.type === 'lift') { runTags.clear(); tagQueue.length = 0; if (tags) tags.resetLines(); }
      if (e.type === 'respawn' || e.type === 'lift') {
        wipe.style.opacity = '1';
        arriveAt = performance.now() + 130; // build behind the wipe once it is white (0.12 s), then clear it
        game.wipeHold = (e.wipe || 0.25) * 1000;
        game.prev = null;
        chase.reset(rider);
      }
    }
    // keep the event list short; the score and the display hold their own positions in it
    if (ev.length > 2000) {
      const cut = Math.min(game.seen, game.scoreSeen, ev.length - 200);
      ev.splice(0, cut); game.seen -= cut; game.scoreSeen -= cut;
    }
    const mergePop = { pts: 0, names: [], accent: null, add(pts, name, acc) { this.pts += pts; if (name) this.names.push(name); if (!this.accent) this.accent = acc; } };
    for (const o of score.out.splice(0)) {
      // air plan H1: one landing's entries (and its style mark) merge into one pop-up ("+7,119  FS 540 + MUTE")
      const beat = game.beat && !game.beat.stamped ? game.beat : null; // air plan LF1: the landing's points go on its stamp
      if (o.type === 'entry') { hud.entry(o); if (o.family !== 'speed') { if (beat) beat.pts += o.pts; else mergePop.add(o.pts, o.name, POP_ACCENT[o.family] || '#fff'); } }
      else if (o.type === 'bank') { game.stompRow = 0; hud.bank(o); sfx.play('bank'); if (game.playing) shell.best(o.total); }
      else if (o.type === 'mult-up') { hud.multUp(o.why); sfx.play('chain', { steps: Math.min(6, Math.round(o.mult)) }); } // air plan S1
      else if (o.type === 'grade') { if (!beat) hud.grade(o.grade); }
      else if (o.type === 'style') { if (!beat) mergePop.add(0, o.mark, '#B6F01E'); if (game.playing) hint('style'); } // trick depth 3.4
      else if (o.type === 'gap' || o.type === 'slalom' || o.type === 'diamond-run') hud.stamp(o.label);
      else if (o.type === 'hidden') { hud.stamp(o.label); sfx.play('hidden'); if (game.playing) shell.found(o.id); } // the target layer
      else if (o.type === 'arc') { if (game.playing) shell.arc(o.id); }
      else if (o.type === 'gold') { hud.gold(o.label, o.name); sfx.play('perfect'); }
      else if (o.type === 'spot') { hud.note(`SPOT: ${o.label.toUpperCase()}`, 1600); anim.event({ type: 'celebrate' }); if (game.playing) shell.spot(o.id); }
      else if (o.type === 'flow' && o.on) hud.stamp('FLOW');
      else if (o.type === 'tagset') { hud.stamp(`ALL ${o.lane.toUpperCase()} TAGS`); sfx.play('perfect'); }
      else if (o.type === 'link' && o.switched) zoneLook.banner(rider.time); // (air plan S1: the multiplier says +LANE SWITCH)
    }
    // air plan LF1: the stamp, LANDFX.STAMP_AT s after the touchdown
    if (game.beat && !game.beat.stamped && rider.time >= game.beat.at) {
      const b = game.beat;
      b.stamped = true;
      if (b.kind === 'STOMPED' && !b.rail) game.stompRow = (game.stompRow || 0) + 1; else if (!b.rail) game.stompRow = 0;
      const row = b.kind === 'STOMPED' && game.stompRow >= LANDFX.IN_A_ROW ? ` x${game.stompRow}` : '';
      const word = b.rail ? 'LOCKED' : b.kind === 'STOMPED' ? `STOMPED${b.saved ? ' · SAVED' : ''}${row}` : b.plain ? `${b.kind} · AIR` : b.kind;
      hud.landStamp({ kind: b.kind, word, pts: b.pts, count: LANDFX.COUNT_TIME, scale: b.rail ? LANDFX.RAIL_SCALE : 1, ms: LANDFX.STAMP_SHOW * 1000 });
      if (b.kind === 'STOMPED') sfx.play('stampchime');
    }
    if (mergePop.names.length) {
      const ns = mergePop.names.length > 3 ? [...mergePop.names.slice(0, 2), `+${mergePop.names.length - 2} MORE`] : mergePop.names;
      hud.popup(mergePop.pts > 0 ? `+${Math.round(mergePop.pts).toLocaleString('en-US')}` : '+STYLE', ns.join(' + '), mergePop.accent || '#fff');
    }
    // animation plan A1: a side flick on the snow (a carve, a pre-wind) winds the shoulders that way
    for (const a of control.actions.splice(0)) if (a.type === 'carve' && rider.mode === 'RIDE') anim.event({ type: 'flick-wind', dir: a.dir.includes('left') ? 'left' : 'right' });
    // zone themes Z2: the zone's snow grade, fog, flurry and sound bed follow the rider; its name card on entry
    // (not again for the same zone within 20 s, never within 2 s of a lane banner)
    zoneLook.update(rider);
    // lane themes L4: the split banner at each lane sign and the lane banner after the split
    if (game.playing || !titleMode) for (const c of laneCues.step(rider, score.lane)) {
      if (c.type === 'split') hud.split(c.sign.ways);
      else hud.lane(c.theme, c.stakes);
    }
    game.zone = zoneLook.state.zone;
  }

  // optional fast-forward (deterministic screenshots)
  const ff = parseFloat(params.get('t') || '0');
  const freeze = params.get('freeze') === '1';
  ffwd = true;
  ffEnd = rider.time + ff;
  for (let t = 0; t < ff; t += SIM.DT) step(SIM.DT);
  ffwd = false;
  game.seen = rider.events.length;
  // after a fast-forward the display shows what the last moment left on it (the last chips, a fresh grade)
  { const out = score.out.splice(0); const keep = out.filter((o) => o.type === 'entry').slice(-4); const lastBank = out.map((o) => o.type).lastIndexOf('bank');
    score.out.push(...keep.filter((o) => out.indexOf(o) > lastBank), ...out.slice(-2).filter((o) => o.type === 'grade' || o.type === 'gap' || o.type === 'gold')); }
  // (a fast-forward past the arch in the last 4 s still shows the finish card, for stills)
  { const f = rider.events.filter((e) => e.type === 'finish').pop();
    if (f && rider.run.finished && rider.time - rider.run.t0 - f.time < 4) hud.finish({ time: realTime(f.time), top: realSpeed(f.top * 3.6), ...finishCard() }); }
  if (params.get('pause') === '1') setPaused(true);
  chase.reset(rider);
  scene.userData.arrive?.(rider.x, rider.z, rider.heading); // the snow and shadow where the ride starts

  let airK = 0; // 0 on the snow, 1 in the air: how far the world clock has eased to the air's rate
  { const g = parseFloat(params.get('airg')); if (Number.isFinite(g) && g >= 8 && g <= 25) SIM.AIR_G = g; }
  // ?pace=game: the snow's clock as it was before the speed pass (gravity 12.5, 11.8% faster than Shredders) for a side by side; ?pace=shredders is the default
  if (params.get('pace') === 'game') SIM.WORLD_RATE = Math.sqrt(12.5 / 15);
  game.frame = (dt, portrait) => {
    portraitNow = !!portrait;
    gestures.tick(); // holds start on the gesture clock (a finger down in the air grabs)
    if (arriveAt && performance.now() >= arriveAt) {
      arriveAt = 0;
      scene.userData.arrive?.(rider.x, rider.z, rider.heading);
      setTimeout(() => { wipe.style.opacity = '0'; }, Math.max(0, game.wipeHold - 130));
    }
    // timeScale slows the world for headless checks, where a software-rendered frame takes ~300 ms
    // feel pass G1: SIM.WORLD_RATE is the world clock (gravity 15 sim = 10 real); the HUD converts times and speeds
    // fun pass 1a: hang time. Near the top of a big air the world runs up to FEEL.HANG_SLOW slower (the fixed step
    // only advances less per frame: the simulation itself is untouched)
    // feel pass 9 Dec: the air's own clock (SIM.AIR_G), eased in after a take-off and out after a landing; with it on there is no hang-time slow-down
    const airOn = airClockOn();
    airK = Math.max(0, Math.min(1, airK + (rider.mode === 'AIR' ? dt / SIM.AIR_IN : -dt / SIM.AIR_OUT)));
    const rate = airOn ? worldRate(airK) : SIM.WORLD_RATE;
    const hang = airOn ? 1 : hangOf(rider);
    game.hang = hang;
    // fun pass 1c: the hit pause after a PERFECT POP holds the simulation (real time, never during a fast-forward)
    let held = false;
    if (game.hitPause > 0) { game.hitPause -= dt; held = true; }
    const tSim = performance.now(), steps0 = loop.steps;
    const alpha = freeze || game.paused ? 1 : held ? loop.advance(0) : loop.advance(dt * game.timeScale * hang * rate);
    game.perfTimes.sim = performance.now() - tSim; game.perfTimes.steps = loop.steps - steps0;
    handleEvents();
    const adt = freeze ? 0 : held ? dt * 0.05 : Math.min(dt, 0.1) * game.timeScale * hang * rate;
    // animation plan A1: the finger's pull and push reach the rider's pose at once (drawn only)
    const fingerOn = game.playing && rider.mode === 'RIDE';
    const pull = fingerOn ? gestures.pull() : 0, push = fingerOn ? gestures.push() : 0;
    const rf = riderFrame.frame({ dt, adt, alpha, prev: game.prev, now: snap(), rider, zone: !!popZoneAt(rider.x, rider.z), paused: game.paused, pull, push });
    if (trickDebug) { const t = anim.trick; trickDebug.textContent = TRICKLAYER.ON ? `trick ${t.phase} tuck ${t.tuck.toFixed(2)} pull ${t.pull.toFixed(2)} gain ${t.gain.toFixed(2)} stage ${TRICKLAYER.STAGE}` : 'trick off'; }
    if (variantDebug) { const v = anim.info.variants; variantDebug.textContent = v ? `VAR grab=${v.grab || '-'} spin=${v.spin || '-'} land=${v.land || '-'} n=${v.n}${v.fit != null && v.fit < 1 ? ` fit=${v.fit.toFixed(2)}` : ''}` : 'VAR off'; }
    if (variantDebug && anim.info.variants) { const v = anim.info.variants; variantDebug.textContent += ` rail=${v.rail || '-'} on=${v.railOn || '-'} off=${v.railOff || v.pressOff || '-'} press=${v.press || '-'} butter=${v.butter || '-'}`; } // (slice 5)
    if (flowDebug) { const f = anim.flow; flowDebug.textContent = FLOWLAYER.ON ? `flow ${f.phase} stretch ${f.stretch.toFixed(2)} own ${f.own.toFixed(2)} apply ${f.apply.toFixed(2)} stage ${FLOWLAYER.STAGE}` : 'flow off'; }
    if (variantDebug && anim.info.variants) { const v = anim.info.variants; variantDebug.textContent += ` air=${[v.takeoff, v.windup, v.set, v.air, v.flip, v.shifty, v.reach, v.release, v.prep].filter(Boolean).join(',') || '-'}`; } // (slice 4)
    coilCues(dt);
    if (trailPtr) { trailPtr.logic.update(dt, { x: rider.x, z: rider.z, mode: rider.mode, heading: rider.heading, paused: game.paused || !game.playing }); trailPtr.ui.set(trailPtr.logic.state, rider.heading); }
    const p = rf.p;
    view.applyPose(anim.pose);
    game.deep = rf.deep; // PEAK PARK AAA deep snow: { d, sink, pitch, trench } from riderFrame.js (WP3), else undefined
    view.update({ ...p, roll: rf.roll, yaw: rf.viewYaw, trickQ: rf.q, switch: rider.switch, speed: rider.speedNow, squash: rf.squash, pitch: rf.pitch, deep: rf.deep, rim: chase.held }, adt);
    if (tails) tails.update(rf, anim.pose, game.paused ? 0 : adt, game.govLevel || 0); // (main.js sets govLevel from the governor)
    if (game.camHold) {
      // a fixed camera for tools (shell-check screenshots): { pos: [x, y, z], at: [x, y, z] } in world space
      camera.position.set(...game.camHold.pos);
      camera.lookAt(...game.camHold.at);
    } else if (titleMode && !game.playing) {
      // the title orbit: 40 m out, 18 m up, circling the rider slowly
      orbit.c = orbit.c ? orbit.c.lerp(tmpV.set(p.x, p.y, -p.z), 1 - Math.pow(0.5, dt / 0.6)) : new THREE.Vector3(p.x, p.y, -p.z);
      orbit.a += dt * 0.11;
      const cx = orbit.c.x + Math.cos(orbit.a) * 40, cz = orbit.c.z + Math.sin(orbit.a) * 40;
      camera.position.set(cx, Math.max(orbit.c.y + 18, snowAt(cx, -cz) + 6), cz);
      camera.lookAt(orbit.c.x, orbit.c.y + 1.5, orbit.c.z);
      const fov = portrait ? 62 : 50;
      if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    } else chase.update({ ...rider, ...rf.cam, heading: rf.cam.yaw, speedNow: rider.speedNow, railAhead: CAMERA.RAIL_APPROACH ? railAhead(rider, CAMERA.RAIL_APPROACH.TIME) : null }, dt, { portrait, coil: game.coilCharge || 0 }); // feel plan 3.3: a share of the idle arcs
    zones.update(p, dt, camera);
    railZones.update(rider, dt, camera);
    wallZones.update(rider, dt, camera);
    if (naturalCues) naturalCues.update(rider, dt);
    if (flowGuide && flowGuide.mesh.visible) flowGuide.update(rider, dt);
    lipMarker.update(rider, dt, camera);
    towHandle.update(rider, p);
    if (sledView) sledView.update(rider, p);
    fx.update(adt, { ...rider, coilPull: pull, coilCharge: game.coilCharge || 0, x: p.x, y: p.y, z: p.z, mode: rider.mode, grind: rider.grind, heading: rider.heading, lean: rider.lean, speedNow: rider.speedNow, vx: rider.vx, vz: rider.vz, deep: rf.deep }, { streak: rider.mode === 'AIR' && (!!rider.tricks.state.grab || rider.burstT > 0), streakColor: accentC, camera, renderer, realDt: freeze ? 0 : Math.min(dt, 0.1) });
    sfx.update(rider);
    // physics audit C4: the landing prediction meets a solid or overhead object ahead (not a set piece): a heads-up,
    // once per air per object, while there is still time to steer or flip
    if (rider.mode === 'AIR' && rider.landing && rider.landing.hit && (rider.landing.hit.cls === 'solid' || rider.landing.hit.cls === 'overhead')) {
      const h = rider.landing.hit, key = `${rider.takeoffY}|${h.id}`, left = h.time - (rider.time - (rider.landingAt ?? rider.time));
      if (game.warned !== key && left > 0.2 && left < 1.2 && !SET_PIECES.has(h.id)) { game.warned = key; hud.note('HEADS UP', 700); }
    }
    // fun pass 1g: the music builds a layer with each LINE step (FEEL.MUSIC_LAYERS) and with Flow
    { const m = score.linkMul(); const L = FEEL.MUSIC_LAYERS; const layers = Math.max(m >= L[2] ? 3 : m >= L[1] ? 2 : m >= L[0] && score.link.steps > 0 ? 1 : 0, score.flowOn ? 3 : 0);
      sfx.musicUpdate(layers, game.playing && !game.paused); }
    // and the score pop-ups ride with the rider (projected 1.9 m above the board)
    tmpV.set(p.x, p.y + 1.9, -p.z).project(camera);
    hud.updatePopups(Math.min(dt, 0.1), tmpV.z < 1 && Math.abs(tmpV.x) < 1.1 && Math.abs(tmpV.y) < 1.1 ? [(tmpV.x * 0.5 + 0.5) * innerWidth, (-tmpV.y * 0.5 + 0.5) * innerHeight] : null);
    // active-reload plan (R1, A4): the timing bar at the top centre (src/ui/timingBar.js), the one timing shape of an
    // air (the landing ring, the ring around the rider and the grab ring are gone): its ticks, the gold haptic and the
    // rider's outline glowing the block the marker is in; the corner words (then ticks) with its lime block
    { const lv0 = rider.landView && (game.playing || hintsAlways) ? rider.landView() : null;
      const lv = lv0 && lv0.hit && rider.landing.hit && SET_PIECES.has(rider.landing.hit.id) ? { ...lv0, hit: false } : lv0;
      const pk = lv && rider.peakOf ? rider.peakOf() : null, st = rider.tricks.state;
      const key = rider.mode === 'AIR' ? `${rider.takeoffY}|${(rider.time - rider.airTime).toFixed(2)}` : null;
      if (key && key !== game.barKey && lv && lv.T >= BAR.MIN_AIR) { game.barKey = key; game.barWords = shell.barAir(); }
      const b = barCtl.frame({ air: rider.mode === 'AIR', key, t: rider.airTime, lv, top: pk ? pk.top : null, dt: Math.min(dt, 0.1) * (freeze ? 0 : 1), portrait, labels: !!game.barWords });
      if (!circlesOn) hud.timingBar(b.draw);
      else {
        // the PEAK circle just above and ahead of the rider (eased, kept in view, out of the top centre); the LAND
        // circle on the snow at the predicted landing point (by the rider instead when it cannot be seen there)
        const c = b.draw && b.draw.circles, gone = !b.draw || b.draw.gone, pk = c && !gone ? c.peak : null, ld = c ? c.land : null;
        const W = innerWidth, H = innerHeight, R = circleR(W, H);
        const spot = () => {
          tmpV.set(p.x, p.y + 1.6, -p.z).project(camera);
          const hx = (tmpV.x * 0.5 + 0.5) * W, hy = (-tmpV.y * 0.5 + 0.5) * H;
          const sp = Math.hypot(rider.vx || 0, rider.vz || 0) || 1;
          tmpV.set(p.x + (rider.vx || 0) / sp * 3, p.y + 1.6, -(p.z + (rider.vz || 0) / sp * 3)).project(camera);
          const dx = (tmpV.x * 0.5 + 0.5) * W - hx;
          // the rider's head eased (and the side it travels to held once picked), then placed: always in view
          const e = peakXY.x === null || freeze ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) / CIRCLES.EASE);
          peakXY.x = peakXY.x === null ? hx : peakXY.x + (hx - peakXY.x) * e;
          peakXY.y = peakXY.y === null ? hy : peakXY.y + (hy - peakXY.y) * e;
          if (!peakXY.dir) peakXY.dir = Math.abs(dx) < 8 ? 1 : Math.sign(dx);
          return peakSpot([peakXY.x, peakXY.y], peakXY.dir, W, H, R);
        };
        let ps = null, ls = null;
        if (pk) { const [x, y] = spot(); ps = { x, y, R, ...pk, labels: !!game.barWords }; }
        // (for the tools: the sweep's head and window arc in degrees, the LAND circle's phase)
        game.peakSweep = pk ? sweepAngles(pk.u, pk.band, pk.lead) : null;
        game.landPhase = ld && !gone ? landPhase(ld) : null;
        const lr = landCircle.update(ld, lv, { dt: Math.min(dt, 0.1) * (freeze ? 0 : 1), camera, portrait, viewW: W, groundAt, gone });
        if (ld && !gone && lr.fallback) {
          const [x, y] = spot();
          ls = { x, y, R, u: ld.u, band: ld.gold, good: ld.good, in: ld.in, state: ld.state === 'STOMPED' ? 'perfect' : ld.state === 'GOOD' ? 'plain' : ld.state, labels: !!game.barWords };
        }
        if (!pk && !ls && gone) { peakXY.x = peakXY.y = null; peakXY.dir = 0; }
        hud.peakCircle(ps);
        hud.landCircle(ls);
        game.landUp = !!(ld && !gone && (lr.shown || ls));
        game.landOnSnow = !!(ld && !gone && lr.shown && !ls);
      }
      // v2-circles2 A1: every cue through the cue player (the ticks, the window opening, every result); the tools read cueLog
      const played = cuePlayer.play(b.cues, rider.time);
      game.cueFrame = played;
      if (played.length) { (game.cueLog || (game.cueLog = [])).push(...played.map((x) => ({ ...x, t: +rider.time.toFixed(3), air: +(rider.airTime || 0).toFixed(3) }))); if (game.cueLog.length > 50) game.cueLog.splice(0, game.cueLog.length - 50); }
      // (v2-circles2 owner decision 3: with the circles, gold means "tap now" for both windows; the bar keeps lime)
      view.rim(b.rim === 'lime' ? (circlesOn ? 0xFFC21A : 0xC6F432) : b.rim === 'gold' ? (circlesOn ? 0xFFC21A : 0xFFC83D) : null, Math.min(dt, 0.1));
      game.barUp = !!(b.draw && !b.draw.gone);
      game.bar = b.draw;
      game.peakUp = !!(circlesOn && b.draw && !b.draw.gone && b.draw.circles && b.draw.circles.peak);
      let corners = null;
      if (!CONTROLS.THROW && game.barUp && game.bar.grab && !st.latches && AIRFLOW.TAP_GRAB && (!circlesOn || game.peakUp)) { // (circles: with the PEAK circle)
        const toeRight = !st.switchAtTakeoff;
        corners = {};
        for (const row of ['top', 'bottom']) for (const col of ['left', 'right']) corners[row[0] + col[0]] = GRAB_SHORT[grabOf(null, { row, col }, toeRight)] || '';
      }
      hud.grabCorners(corners, !!game.barWords); }
    // air plan H1: the upper-centre band waits through an air and AIRFLOW's quiet beat after it
    hud.band(freeze ? 0 : Math.min(dt, 0.1), rider.mode === 'AIR');
    if (tracks) {
      // look plan L1: the stripe band (heat from 0.5, always under FLOW: the zone's colour), the zone's paint colour,
      // and the governor's levels (2 and up: no stripes or drops, stamps every second frame)
      const lvl = game.lookLevel || 0, heat = paintState.heat;
      tracks.skipOdd = lvl >= 2; paint.lite = lvl >= 2;
      SHARED.uStripe.value.set(lvl >= 2 ? 0 : score.flowOn || heat >= PAINT.STRIPE_HEAT ? 1 : 0, score.flowOn ? 1 : 0);
      const zn = zoneAt(rider.x, rider.z), th = laneTheme(score.lane);
      const zc = (zn && zn.paint) || PAINT.LANE[th] || PAINT.DEFAULT[3];
      if (zc !== game.zonePaint) { game.zonePaint = zc; SHARED.uPaint.value[3].set(zc); }
      tracks.flush(paintFrame++);
    }
    // tag spots: riding past one sprays it in
    if (tags) {
      // fun pass 1f: the line tags the step hit spray now
      for (const id of tagQueue.splice(0)) {
        const s = tags.spray(id);
        if (s) { fx.mist(s.centre.x, s.centre.y, s.centre.z, s.colours, 70); sfx.play('spray'); hud.note(`TAG ${[...runTags].filter((x) => x[0] === id[0]).length}/${LANE_TAG_COUNT[s.lane] || 0}`, 900); record({ type: 'tag', id, t: rider.time }); }
      }
      if (game.playing && !freeze) {
        const t = tagZoneAt(rider.x, rider.z, tagsDone);
        if (t) {
          tagsDone.add(t.id);
          const s = tags.spray(t.id);
          if (s) { fx.mist(s.centre.x, s.centre.y, s.centre.z, s.colours); sfx.play('spray'); shell.tag(t.id); record({ type: 'tag', id: t.id, t: rider.time }); }
        }
      }
      tags.update(adt || dt);
    }
    // hints (only while the player rides, or always with &hints=1)
    if (game.playing || hintsAlways) {
      const zoneAhead = rider.mode === 'RIDE' ? POP_ZONES.find((z) => {
        let rx = rider.x, rz = rider.z;
        if (z.fr) { toLocal(z.fr, rx, rz, _zl); rx = _zl[0]; rz = _zl[1]; }
        return rx >= z.px0 - 1 && rx <= z.px1 + 1 && rz < z.pz1 - 0.3 && z.pz0 - rz < 15;
      }) : null;
      let ring = null;
      if (zoneAhead) {
        let zx = (zoneAhead.px0 + zoneAhead.px1) / 2, zz = (zoneAhead.pz0 + zoneAhead.pz1) / 2;
        if (zoneAhead.fr) { toWorldFrame(zoneAhead.fr, zx, zz, _zl); zx = _zl[0]; zz = _zl[1]; }
        tmpV.set(zx, zoneAhead.lipY + 0.4, -zz).project(camera);
        if (tmpV.z < 1 && Math.abs(tmpV.x) < 1 && Math.abs(tmpV.y) < 1) ring = [(tmpV.x * 0.5 + 0.5) * innerWidth, (-tmpV.y * 0.5 + 0.5) * innerHeight];
      }
      const tst = rider.tricks.state;
      shell.update({ mode: rider.mode, zoneAhead, ring, busy: rider.mode === 'AIR' && (tst.grabBlend > 0.05 || !!(tst.active && !tst.active.done) || (CONTROLS.THROW && (tst.latches > 0 || tst.grabHeld))) });
    }
    if (game.playing) hintStep();
    const tHud = performance.now();
    if (PARAMS?.sled) { // S3: the snowmobile button's face and the refusal's reason
      const sl = rider.sled, face = !game.playing ? 'hidden' : sl.state === 'tow' ? 'towing' : sl.cooldown > 0 ? 'cool' : sl.state === 'idle' || sl.state === 'outro' ? (sl.ready ? 'ready' : 'off') : 'towing';
      hud.setSled(face, game.sledWhy || ''); game.sledWhy = '';
      if (face === 'ready' && !game.sledHinted) { game.sledHinted = true; try { if (!localStorage.getItem('jj-sled-hint')) { localStorage.setItem('jj-sled-hint', '1'); hud.setSled(face, 'SLOW? CALL THE SLED (T)'); } } catch (e) { /* no storage */ } }
    }
    hud.setSpeed(realSpeed(rider.speedKmh())); // feel pass G1: the player reads real km/h
    hud.setBoost(rider.meter, rider.burstT / BOOST.TIME);
    hud.setChain(rider.tricks.chainMul(), rider.tricks.state.chain, CHAIN.MAX_STEPS);
    hud.setWalls(score.walls()); // pipe plan P6: the wall chain
    // controls fix: while a hold is on in the air, the four grab drags around the finger and the grab's name
    { const st = rider.tricks.state, at = gestures.recognizer.holdAt || (gestures.keys.shift ? { x: innerWidth / 2, y: innerHeight * 0.6 } : null);
      const on = JIB.GRAB_DRAG && game.playing && rider.mode === 'AIR' && gestures.holding() && at; // (off: corner taps only, no picker)
      // control review C2: the four drags from here, named for this place and the stance at the take-off
      const toeRight = !st.switchAtTakeoff, place = gestures.grabPlace(), dir = gestures.grabDir();
      const g = on ? (st.grabBlend > 0.3 && st.grab ? st.grab : grabOf(dir, place, toeRight)) : null;
      const labels = on ? Object.fromEntries(['up', 'down', 'left', 'right'].map((d) => [d, GRAB_SHORT[grabOf(d, place, toeRight)]])) : null;
      // controls plan v3: on a rail the same four-way pad shows at the thumb: NOSE above, TAIL below, the slides beside it
      const jr = rider.jib && rider.jib.rail, railAt = !on && game.playing && rider.mode === 'GRIND' && jr && !jr.wall && rider.grind && rider.grind.kind === 'rail' ? gestures.anchorAt() : null;
      // Throw and Hold E2: the left thumb's stick shows NOSE, TAIL, MELON and MUTE round where it landed until a grab is taken
      // (or the grab cut-off passes), then the live name of the grab, tweak included; the winding thumb's pips sit over it
      let stickHint = null, windHud = null;
      if (CONTROLS.THROW && game.playing && rider.mode === 'AIR') {
        const so = gestures.stickAt();
        if (so) game.stickOrigin = so;
        const pk = rider.peakOf();
        if (so && !st.latches && !(pk && rider.airTime > pk.cut)) {
          stickHint = { at: so, sel: null, name: '', labels: { up: GRAB_SHORT.nose, down: GRAB_SHORT.tail, left: GRAB_SHORT[stickGrab('left', toeRight)], right: GRAB_SHORT[stickGrab('right', toeRight)],
            // (move list check: the diagonals, small, when the stick reads them)
            ...(CONTROLS.STICK_DIAG_SECTOR > 0 ? Object.fromEntries(['up-left', 'up-right', 'down-left', 'down-right'].map((d) => [d, GRAB_SHORT[stickGrab(d, toeRight)]])) : {}) } };
        } else if (st.latches && st.grab && game.stickOrigin) {
          stickHint = { at: game.stickOrigin, sel: null, name: grabLabel(st.grab, st.grabT >= TRICK.TWEAK_AFTER), labels: { up: '', down: '', left: '', right: '' } };
        }
        // (Opus check: the trick line follows the tweak too, so a melon kept down reads "BS 540 · METHOD" like the stick's chip)
        if (st.latched && st.grab && game.airGrab) {
          const nm = grabLabel(st.grab, st.grabT >= TRICK.TWEAK_AFTER);
          if (nm !== game.airGrab) { game.airGrab = nm; hud.trickName(game.airName ? `${game.airName} · ${nm}` : nm, '#B6F01E', '', 1400); }
        }
        const wa = gestures.windAt(), a = st.active && !st.active.done ? st.active : null;
        if (wa && a && a.kind !== 'shifty' && a.axis === wa.axis) {
          const tier = a.tier || SET.TIERS[SET.TIERS.length - 1];
          windHud = a.axis === 'yaw'
            ? { at: wa, lit: Math.round(a.target / Math.PI) - 2, max: Math.min(tier.halves, 8) - 2 }
            : { at: wa, lit: Math.round(a.target / (2 * Math.PI)) - 1, max: tier.flips - 1 };
        }
      } else game.stickOrigin = null;
      hud.windPips(windHud);
      hud.grabHint(stickHint || (on ? { at, sel: ['up', 'down', 'left', 'right'].includes(dir) ? dir : null, labels, name: grabLabel(g, st.grabT >= TRICK.TWEAK_AFTER) }
        : railAt ? { at: railAt, sel: gestures.pressDir(), labels: RAIL_PAD, name: STYLE_NAMES[jr.stance] || '' } : null));
      // the press, live: POP while crouching (its underline fills with the charge), the manual or the rail press as it counts
      let live = null;
      if (game.playing && rider.mode === 'RIDE' && rider.popPrep) { const ch = Math.min(1, rider.setView().charge); live = { name: 'POP', secs: -1, pts: 0, charge: ch, gold: ch >= 1 - 1e-6 }; }
      else if (game.playing && rider.mode === 'RIDE' && rider.jib.ground && rider.jib.ground.t > 0.12 && !rider.jib.ground.spin) { const gd = rider.jib.ground; live = { name: gd.end === 'nose' ? 'NOSE MANUAL' : 'TAIL MANUAL', secs: realTime(gd.t), pts: JIB.PRESS_PER_S * gd.t, charge: 0, gold: false }; }
      else if (game.playing && railAt && (jr.stance === 'nosepress' || jr.stance === 'tailpress')) live = { name: STYLE_NAMES[jr.stance], secs: realTime(jr.t), pts: 0, charge: 0, gold: false };
      hud.pressLive(live); }
    hud.setLink(score.linkMul(), score.linkTimer(), game.playing || !titleMode ? score.lane : null);
    hud.setLine({ run: score.runTotal(), shown: score.shownMul(), pace: score.pace(), total: score.line ? score.lineTotal() : 0, mult: score.multiplier(), flow: score.flow, flowOn: score.flowOn, timer: score.lineTimer(), open: !!score.line, fade: score.lineFade(), style: score.line ? Math.min(STYLE.MAX_MARKS, score.styleMarks()) * STYLE.PER_MARK : 0 });
    game.perfTimes.hud = performance.now() - tHud;
  };
  // the perf overlay's split (perf plan stage 0): the fixed steps of this frame and the HUD block's JavaScript
  game.perfTimes = { sim: 0, steps: 0, hud: 0 };
  /** Run the simulation for `seconds` at once (tools): stamps tracks as it goes, calls onStep(rider) each step. */
  game.simulate = (seconds, onStep) => {
    for (let t = 0; t < seconds; t += SIM.DT) {
      step(SIM.DT);
      if (onStep && onStep(rider) === false) break;
      if (tracks && Math.round(t / SIM.DT) % 120 === 0) tracks.flush();
    }
    if (tracks) tracks.flush();
    game.seen = rider.events.length;
  };
  game.loop = loop;
  game.paint = paint;
  game.popZoneAt = popZoneAt;
  game.guide = guide;
  game.start = start; // tools (touch-check): hand the board to the player at a chosen moment, as the first touch does
  return game;
}
