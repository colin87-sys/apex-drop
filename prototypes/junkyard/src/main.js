// Junkyard Jam: boot, asset loading, the fixed-step loop and the frame counter.
//
// Views (query string): ?view=look (the default) plays: the look scene with the live rider (src/game.js).
// Adding &cam=<name> shows a fixed camera instead (src/render/shotCams.js). ?view=grey is the step 2 grey-box
// park, ?view=map the top-down map and ?view=rider the rider contact sheet. M toggles the map overlay in any view.
import * as THREE from 'three';
import { SIM, PALETTE, CAMERA, FEEL, setFeelProfile, CONTROLS, setRails2, SHRED_AIR } from './config.js';
import { createFixedStep } from './sim/loop.js';
import { resolveShotCam } from './render/shotCams.js';
import { portraitFov } from './render/camera.js';
import { createMapOverlay, MAP_W, MAP_H, drawParkMap } from './debug/mapView.js';
import { createGovernor } from './render/quality.js';
import { createPerfOverlay } from './debug/perfOverlay.js';

const canvas = document.getElementById('game');
const fpsEl = document.getElementById('fps');
const params = new URLSearchParams(location.search);
const view = params.get('view') || 'look';
// Rails 2 (plan "Rail spin-on and rail tricks"): ?rails=2 makes every rail the air commits to a promised lock (more steps follow behind the same flag)
setRails2(params.get('rails') === '2' || globalThis.JJ_RAILS2 === true); // (a hosted page has no query string: a build can set window.JJ_RAILS2 before the module loads)

// Throw and Hold (PLAN-popular-tricks A2): ?controls=classic|throw, ?lefty=1|0 and ?pace=game|sandbox, kept in localStorage
// when given and read from it when absent (before the game is created).
{
  const pick = (name, valid, key) => {
    let v = params.get(name);
    try {
      if (valid.includes(v)) localStorage.setItem(key, v); else v = localStorage.getItem(key);
    } catch { /* storage may be unavailable: the URL alone then */ }
    return valid.includes(v) ? v : null;
  };
  const c = pick('controls', ['classic', 'throw'], 'junkyard-jam-controls');
  if (c) CONTROLS.THROW = c === 'throw';
  const l = pick('lefty', ['1', '0'], 'junkyard-jam-lefty');
  if (l) CONTROLS.LEFTY = l === '1';
  const pc = pick('pace', ['game', 'sandbox'], 'junkyard-jam-pace');
  if (pc) CONTROLS.PACE = pc;
  // the high chase camera option (CAMERA.HIGH; the pause panel's HIGH CAM button flips it and keeps it in the same key)
  const hc = pick('chasecam', ['high', 'std'], 'junkyard-jam-chasecam');
  if (hc && CAMERA.HIGH) CAMERA.HIGH.ON = hc === 'high';
  // the held air camera (CAMERA.FLOW.HELD): ?aircam=std turns it off for an A/B, ?aircam=held back on (kept in localStorage)
  const ac = pick('aircam', ['held', 'std'], 'junkyard-jam-aircam');
  const ag = pick('autograb', ['1', '0'], 'junkyard-jam-autograb');
  if (ag) CONTROLS.AUTO_GRAB = ag === '1';
  if (ac && CAMERA.FLOW && CAMERA.FLOW.HELD) CAMERA.FLOW.HELD.ON = ac === 'held';
}

// Start flags for comparisons on a phone (perf plan stage 0), each read once: ?aa=0 no MSAA, ?pr=<n> a fixed pixel
// ratio (governor off), ?hud=0 no HUD or streak canvas, ?fx=0 no particles (game.js), ?shadow=0 no shadow map
// (lookScene.js), ?adapt=0 no governor, ?paint=0 grooves only, no paint trail (game.js, look plan L1), ?flow=1 FLOW
// held on (look plan L0).
const flagPR = Number(params.get('pr')) > 0 ? Math.min(3, Number(params.get('pr'))) : 0;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: params.get('aa') !== '0', powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.toneMapping = THREE.NoToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(PALETTE.skyMid);
const camera = new THREE.PerspectiveCamera(CAMERA.FOV_LANDSCAPE, 1, CAMERA.NEAR, CAMERA.FAR);
let shotFov = null;

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = shotFov || (w >= h ? CAMERA.FOV_LANDSCAPE : Math.max(CAMERA.FOV_PORTRAIT, portraitFov(camera.aspect)));
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

function placeCamera(name) {
  const c = resolveShotCam(name);
  camera.position.fromArray(c.pos);
  camera.lookAt(new THREE.Vector3().fromArray(c.look));
  shotFov = c.fov;
  resize();
  return c;
}

async function buildView() {
  if (view === 'rider') {
    const { buildRiderSheet } = await import('./debug/riderSheet.js');
    sheet = buildRiderSheet(scene, params);
    return {};
  }
  if (view === 'map') {
    canvas.style.display = 'none';
    fpsEl.style.display = 'none';
    const c = document.createElement('canvas');
    c.width = MAP_W; c.height = MAP_H;
    c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;object-fit:contain;background:#fff;';
    document.body.appendChild(c);
    drawParkMap(c.getContext('2d'));
    return { static: true };
  }
  const play = view === 'look' && !params.has('cam');
  const cam = placeCamera(params.get('cam') || 'start');
  if (play) {
    const { buildLookScene } = await import('./render/lookScene.js');
    await buildLookScene(scene, renderer, camera, { ...cam, rider: null });
    // ?air=shred: Shredders' air movement (src/sim/shred); its pose library loads only then
    // (or the pause menu's AIR button, remembered in localStorage, so a published link can switch it without a query string)
    let airSaved = null; try { airSaved = localStorage.getItem('junkyard-jam-air'); } catch (e) { /* no storage */ }
    if (params.get('air') === 'shred' || (params.get('air') !== 'old' && (airSaved === 'shred' || (airSaved !== 'old' && globalThis.JJ_AIR_SHRED === true)))) {
      const [{ setShredLib }, lib] = await Promise.all([import('./sim/shred/index.js'), import('./sim/shred/airLibData.js')]);
      setShredLib(lib.default); SHRED_AIR.ON = true;
      // (air moves rebuild) the Shredders air looks up at the rider from below the jump, as their air camera does: the held
      // air camera is on with it unless ?aircam=std (or a saved choice) asked otherwise
      let acSaved = null; try { acSaved = localStorage.getItem('junkyard-jam-aircam'); } catch (e) { /* no storage */ }
      if (CAMERA.FLOW && CAMERA.FLOW.HELD && !params.get('aircam') && !acSaved) CAMERA.FLOW.HELD.ON = true;
    }
    const { createGame } = await import('./game.js');
    // ?drive=1: the touches are timed by the driven clock, so a tool's flick lasts the same simulated time as on a phone
    game = createGame({ scene, camera, canvas, params, renderer, clock: driven ? () => drivenNow : null });
    window.__game = game;
  } else if (view === 'grey') {
    const { buildGreyScene } = await import('./debug/greyScene.js');
    buildGreyScene(scene, cam);
  } else if (view === 'look') {
    const { buildLookScene } = await import('./render/lookScene.js');
    await buildLookScene(scene, renderer, camera, cam);
  }
  return {};
}

let simTime = 0, game = null, sheet = null, lodUniform = null;

// A lost WebGL context leaves the canvas empty, so only the page's blue shows: iOS drops the context under GPU memory
// pressure (or while the app is in the background) and the ride turns into a blue screen. three.js cannot bring this
// scene back on 'webglcontextrestored' (the snow tiles and streamed props free their CPU copies once uploaded), so the
// page loads itself again at once, one quality tier lower for the rest of the tab (lookScene.js pickTier reads
// GL_LOST_KEY), to make another loss less likely. A third loss within 3 minutes asks before reloading again.
// ?glLost=1 loses the context on purpose 5 s after the start, to test this.
const GL_LOST_KEY = 'jj-gl-lost';
let glLost = false;
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  if (glLost) return;
  glLost = true;
  const now = Date.now();
  let times = [];
  try { times = JSON.parse(sessionStorage.getItem(GL_LOST_KEY) || '[]').filter((t) => now - t < 180000); } catch { /* no storage */ }
  times.push(now);
  try { sessionStorage.setItem(GL_LOST_KEY, JSON.stringify(times)); } catch { /* no storage: the reload keeps the tier */ }
  console.warn(`[jj] WebGL context lost (${times.length} in 3 min, hidden ${document.hidden}, map ${params.get('map') || ''})`);
  const d = document.createElement('div');
  d.id = 'jj-gl-lost';
  d.style.cssText = 'position:fixed;inset:auto 16px 40% 16px;padding:14px;border-radius:10px;background:rgba(27,31,59,.85);font:14px/1.4 system-ui,sans-serif;text-align:center;z-index:20;color:#fff';
  document.body.appendChild(d);
  if (times.length <= 2) {
    d.textContent = 'The phone reset the graphics. Loading the map again\u2026';
    setTimeout(() => location.reload(), 400);
  } else {
    d.textContent = 'The phone keeps resetting the graphics (it is short of memory). Close other apps or tabs, then reload.';
    const b = document.createElement('button');
    b.textContent = 'Reload';
    b.style.cssText = 'display:block;margin:12px auto 0;padding:10px 16px;font:600 15px system-ui,sans-serif;border:0;border-radius:8px';
    b.onclick = () => location.reload();
    d.appendChild(b);
  }
}, false);
if (params.get('glLost') === '1') setTimeout(() => renderer.getContext().getExtension('WEBGL_lose_context')?.loseContext(), 5000);
const loop = createFixedStep({ dt: SIM.DT, maxSteps: SIM.MAX_STEPS_PER_FRAME, step: (dt) => { simTime += dt; } });
const mapOverlay = createMapOverlay();
window.addEventListener('keydown', (e) => { if (e.key === 'm' || e.key === 'M') mapOverlay.toggle(); });
// Feel profile (feel plan 3.4): the calm flow camera by default; ?feel=arcade starts with the camera and effects from
// before the plan. The pause menu's CAMERA button and the C key switch between the two, to compare on a phone.
let undoFeel = params.get('feel') === 'arcade' ? setFeelProfile('arcade') : null;
const toggleFeel = () => {
  if (undoFeel) { undoFeel(); undoFeel = null; } else undoFeel = setFeelProfile('arcade');
  if (game && game.chase && game.rider) {
    const r = game.rider;
    game.chase.reset({ ...r, heading: r.mode === 'AIR' ? Math.atan2(r.vx, r.vz) : r.heading });
  }
  window.dispatchEvent(new CustomEvent('jj:feel', { detail: FEEL.PROFILE }));
};
window.addEventListener('keydown', (e) => { if (e.key === 'c' || e.key === 'C') toggleFeel(); });
window.addEventListener('jj:feel-toggle', toggleFeel);

// The frame counter counts real frames over real time (no clamping). Adaptive resolution (src/render/quality.js)
// scales the tier's pixel ratio from the measured frame time while playing; off under automation (screenshots
// and checks measure a software renderer) unless ?adapt=1, and ?adapt=0 turns it off anywhere.
const adaptWanted = params.get('adapt') === '1' || (params.get('adapt') !== '0' && !navigator.webdriver);
let adaptive = null, basePR = renderer.getPixelRatio(), appliedScale = 1;
const showCounter = params.has('stats') || navigator.webdriver || view !== 'look' || params.has('cam');
if (!showCounter) fpsEl.style.display = 'none';
let last = performance.now(), frames = 0, fpsT = 0, fps = 0, rendered = 0;
// the ?perf=1 overlay (a long press on the pause button toggles it too); the worst frame after the title is kept
const perf = view === 'look' ? createPerfOverlay({ show: params.get('perf') === '1', build: typeof __JJ_BUILD__ !== 'undefined' ? __JJ_BUILD__ : 'dev' }) : null;
// what perf.frame reads each frame (one object, refilled)
const perfInfo = { period: 0, cap: false, cpu: 0, sim: 0, steps: 0, draw: 0, hud: 0, tile: 0, calls: 0, triangles: 0, snowTris: 0, queued: 0, shadows: 0, parts: 0, w: 0, h: 0, ratio: 1, level: 0, tier: '', scale: 1, x: undefined, z: undefined };
let drawMs = 0;
window.addEventListener('jj:perf-copy', () => {
  if (!perf || !game) return;
  const text = perf.report({ view: { w: innerWidth, h: innerHeight, dpr: +(window.devicePixelRatio || 1).toFixed(2) } });
  const done = (ok) => game.hud.perfCopied(text, ok);
  try { navigator.clipboard.writeText(text).then(() => done(true), () => done(false)); } catch { done(false); }
});
let streamMs = 0, worstAfterTitle = 0, workMax = 0, lastWorkMs = 0;
// ?drive=1 (tools): after the first frames the page stops its own loop and the tool runs frames with
// window.__tick(n, { dt, render }): n frames of dt seconds each, the last one rendered when `render`. The snow
// streams and the shadow follows exactly as in play; only the GPU work between samples is skipped.
const driven = params.get('drive') === '1';
const wantJJ = !!navigator.webdriver || driven || params.has('stats');
let drivenNow = 0;
// A frame that throws must not end the loop: the next frame is still asked for (a one-off error then costs one
// frame, not the ride). Tools that drive frames themselves (window.__tick) still see the error.
let frameErrors = 0;
function frame(now, opts) {
  if (opts) return frameBody(now, opts);
  try { frameBody(now); } catch (e) {
    if (frameErrors++ < 3) console.error('[jj] frame error', e);
    if (!(driven && rendered >= 3)) requestAnimationFrame(frame);
  }
}
function frameBody(now, { fixedDt = 0, render = true } = {}) {
  const t0 = performance.now();
  const realMs = fixedDt ? fixedDt * 1000 : now - last;
  const dt = Math.min(0.25, realMs / 1000);
  last = now;
  if (adaptive) {
    // the governor (perf plan stage 1) counts missed frames; the last frame's own work and its tile building or
    // shadow re-render tell it which misses a lower resolution would not have saved. setPixelRatio only on a step.
    const r = adaptive.frame({ interval: realMs, cpu: lastWorkMs, stream: streamMs, now: now / 1000 });
    const s = r / basePR;
    if (s !== appliedScale) { appliedScale = s; renderer.setPixelRatio(r); }
  }
  loop.advance(dt);
  if (game) game.govLevel = adaptive ? adaptive.level : 0;
  if (lodUniform) lodUniform.value = adaptive ? adaptive.level : 0; // PEAK PARK AAA look: shaderLib SHARED.uLod (peak/README.md), the look's own steps
  if (game) { game.lookLevel = adaptive ? adaptive.level : 0; game.frame(dt, window.innerHeight > window.innerWidth); }
  scene.userData.update?.(dt, simTime, camera);
  const tDraw = performance.now();
  if (render) { if (sheet) sheet.render(renderer); else if (scene.userData.overlay) scene.userData.overlay.render(renderer); else renderer.render(scene, camera); } // (the rider select draws its turntable instead of the world)
  drawMs = render ? performance.now() - tDraw : 0;
  rendered++;
  const info = renderer.info.render;
  const ts = scene.userData.terrain?.stats, ns = scene.userData.nearShadow?.state;
  streamMs = (ts?.frameBuildMs || 0) + (ns && ns.renders !== frame.shadows ? ns.lastMs : 0);
  if (ns) frame.shadows = ns.renders;
  const workMs = performance.now() - t0;
  lastWorkMs = workMs;
  if (game && game.playing !== undefined && rendered > 3) { worstAfterTitle = Math.max(worstAfterTitle, realMs); workMax = Math.max(workMax, workMs); }
  if (perf) {
    const P = perfInfo, pt = game?.perfTimes;
    P.cpu = workMs; P.sim = pt ? pt.sim : 0; P.steps = pt ? pt.steps : 0; P.hud = pt ? pt.hud : 0; P.draw = drawMs; P.tile = ts?.frameBuildMs || 0;
    P.calls = info.calls; P.triangles = info.triangles; P.snowTris = ts?.snowTris || 0; P.queued = ts?.queued || 0; P.shadows = ns?.renders || 0;
    P.parts = game ? game.fx.count() : 0; P.w = canvas.width; P.h = canvas.height; P.ratio = renderer.getPixelRatio(); P.scale = appliedScale; P.level = adaptive ? adaptive.level : 0; P.period = adaptive ? adaptive.period : 0; P.cap = !!adaptive?.cap;
    P.tier = scene.userData.shadowInfo?.tier || ''; P.x = game && game.playing ? game.rider.x : undefined; P.z = game ? game.rider.z : undefined;
    perf.frame(realMs, now / 1000, P);
  }
  frames++; fpsT += realMs / 1000;
  if (fpsT >= 0.5) {
    fps = frames / fpsT; frames = 0; fpsT = 0;
    fpsEl.textContent = `${fps.toFixed(0)} fps  ${info.calls} dc  ${(info.triangles / 1000).toFixed(0)}k tri`;
    if (game && game.paused) {
      const si = scene.userData.shadowInfo || {};
      game.hud.setPerf(`${fps.toFixed(0)} FPS${adaptive?.cap ? ' (30 HZ CAP)' : ''}  ·  ${Math.round(appliedScale * 100)}% RES ${canvas.width}x${canvas.height} L${adaptive ? adaptive.level : 0}  ·  ${(si.tier || '').toUpperCase()}  ·  ${info.calls} DC  ${(info.triangles / 1000).toFixed(0)}K TRI  ·  AUDIO ${game.audioState ? String(game.audioState()).toUpperCase() : '-'}`);
    }
  }
  // window.__jj is for tools (automation, ?drive=1, ?stats) and the open overlay; the game never reads it, so a
  // player's frame does not build it (perf plan stage 2)
  if (wantJJ || perf?.visible) {
  window.__jj = { fps, simTime, steps: loop.steps, calls: info.calls, triangles: info.triangles, renderScale: appliedScale, pixelRatio: renderer.getPixelRatio(), tier: scene.userData.shadowInfo?.tier, tierReason: scene.userData.shadowInfo?.reason, adaptive: !!adaptive,
    frameMs: realMs, workMs, workMax, worstAfterTitle, get perf() { return perf?.stats(); }, perfVisible: !!perf?.visible,
    snow: ts ? { tris: ts.snowTris, calls: ts.snowCalls, byLevel: { tris: ts.tris, calls: ts.calls }, queued: ts.queued, built: ts.built, cached: ts.cached, sliceMax: ts.sliceMax, sliceLast: ts.frameSliceMax, buildMsMax: ts.buildMsMax, frameBuildMs: ts.frameBuildMs, l1: `${ts.l1Built}/${ts.l1Total}` } : null,
    shadow: ns ? { renders: ns.renders, lastMs: ns.lastMs, cx: ns.cx, cz: ns.cz } : null };
  if (game) {
    const r = game.rider;
    window.__jj.rider = { mode: r.mode, x: r.x, y: r.y, z: r.z, speed: r.speedNow, time: r.time, stats: r.stats };
  }
  }
  if (rendered === 3) {
    window.__shotStats = { calls: info.calls, triangles: info.triangles, pixelRatio: renderer.getPixelRatio() };
    window.__shotReady = true;
  }
  if (!(driven && rendered >= 3) && !fixedDt) requestAnimationFrame(frame);
}
if (driven) window.__holes = async (opts) => (await import('./debug/holeCheck.js')).holeCheck(renderer, scene, camera, opts);
window.__tick = (n = 1, { dt = 1 / 60, render = true } = {}) => {
  for (let i = 0; i < n; i++) { drivenNow += dt * 1000; frame(drivenNow, { fixedDt: dt, render: render && i === n - 1 }); }
  return window.__jj;
};

// Shader warm-up (perf plan stage 3.1): every material in the scene, the hidden ones too (effects, rings, ink hulls
// out of range, far props), and the track map's stamp are compiled behind the title, before the first frame, so no
// program is linked in the middle of a ride (tens of milliseconds each on iOS). ?warm=0 skips it, to compare.
async function warmShaders() {
  if (params.get('warm') === '0') return;
  const t0 = performance.now(), hidden = [];
  scene.updateMatrixWorld(true);
  scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } });
  try {
    await renderer.compileAsync(scene, camera);
    if (game?.tracks) await game.tracks.warm();
  } catch (e) { console.warn('shader warm-up', e); }
  for (const o of hidden) o.visible = false;
  window.__warmMs = performance.now() - t0;
}

resize();
buildView().then(async (r) => {
  if (game) lodUniform = (await import('./render/shaderLib.js')).SHARED.uLod; // (already loaded by the look scene)
  if (!r.static && game) await warmShaders();
  if (r.static) { window.__shotReady = true; return; }
  basePR = scene.userData.shadowInfo?.basePixelRatio || renderer.getPixelRatio();
  if (flagPR) { basePR = flagPR; renderer.setPixelRatio(flagPR); }
  if (game && adaptWanted && !flagPR) adaptive = createGovernor({ base: basePR });
  if (game && params.get('hud') === '0') {
    // ?hud=0: the HUD and the streak canvas hidden (the pause button stays, for the overlay and COPY PERF)
    game.hud.root.style.visibility = 'hidden';
    game.hud.root.querySelector('.pause').style.visibility = 'visible';
    game.hud.root.querySelector('.paused').style.visibility = 'visible';
    if (game.fx.canvas) game.fx.canvas.style.display = 'none';
  }
  window.__adaptive = adaptive;
  requestAnimationFrame(frame);
}).catch((e) => { console.error(e); fpsEl.textContent = String(e); });

// Vendored-code check (?vendor=1): decode the embedded board clip pack through the copied modules.
if (params.has('vendor')) {
  import('./debug/vendorCheck.js').then((m) => m.vendorCheck(scene)).then((r) => { window.__vendor = r; });
}
window.__scene = scene;
window.__camera = camera;
window.__ready = true;
