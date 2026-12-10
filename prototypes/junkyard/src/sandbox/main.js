// Throw and Hold sandbox (sandbox.html): a test bed for the gesture-first air controls, separate from the game.
// One kicker after another on flat snow. The right thumb throws (flick = spin or flip, keep circling = wind it
// bigger, a cross flick while spinning = cork or rodeo, a flick after it ends = the next trick); the left thumb holds
// (a short swipe from where it lands = nose, tail, mute or melon, a tap = indy, a still press = stalefish, kept down
// = tweak). Both thumbs leave ink. The rider is the game's own model, animator (Shredders grab poses) and trick
// rotation filter, fed a small sim of its own; nothing here changes the game.
import * as THREE from 'three';
import { PALETTE, POSEANIM } from '../config.js';
import { SHARED } from '../render/shaderLib.js';
import { createRiderView } from '../render/riderView.js';
import { createPoseAnim } from '../render/poseAnim/index.js';
import { variantsFromParams } from '../render/poseAnim/variants.js';
import { createTrickPose } from '../render/trickPose.js';
import { createCarveLean } from '../render/carveLean.js';

// ---------- tuning (m, s, px, ms) ----------
const T = {
  V: 13, G: 9.8, LIP_H: 1.5, RAMP_L: 7, RUN_IN: 1.9, // speed, gravity, the kicker, seconds of riding between jumps
  FLICK_PX: 30, FLICK_MS: 200, TAP_PX: 14, TAP_MS: 220, STICK_PX: 22, PRESS_MS: 220, EARLY_DEG: 70,
  SPIN_RATE: 720, FLIP_RATE: 560, // deg/s the rider can turn (winding past what fits bails you)
  BAIL_DEG: 40, LAND_WIN: 0.3, GRAB_FROM: 0.12, GRAB_WIN: [0.35, 0.65],
};
const DEG = Math.PI / 180, PI = Math.PI;
const hash = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
const AIRS = { cShort: 1.4, cMid: 1.9, cBig: 2.5 };

// ---------- three.js ----------
const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = new THREE.Color(PALETTE.skyMid);
scene.fog = new THREE.Fog(PALETTE.skyMid, 40, 140);
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 400);
scene.add(new THREE.HemisphereLight(0xffffff, 0x9db4f0, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(-20, 30, 10); scene.add(sun);

// snow with faint grooves and specks, so speed reads (the plane snaps by whole tiles, so the marks stay put)
function snowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'); g.fillStyle = '#f4f7ff'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(147,169,230,${0.08 + hash(i) * 0.18})`; g.fillRect(hash(i * 3.1) * 256, hash(i * 7.7) * 256, 2 + hash(i * 1.3) * 5, 2); }
  for (let i = 0; i < 7; i++) { g.fillStyle = 'rgba(147,169,230,0.13)'; g.fillRect(20 + i * 34 + hash(i) * 10, 0, 2, 256); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(80, 80); t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4; return t;
}
const SNOW_TILE = 400 / 80;
const snowMat = new THREE.MeshLambertMaterial({ map: snowTexture() });
const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), snowMat);
ground.rotation.x = -PI / 2; scene.add(ground);
// the kicker: a curved ramp (RAMP_L long, LIP_H high) and a short back, 4 m wide; its lip at x = 0 of the shape
function kickerGeo() {
  const s = new THREE.Shape();
  s.moveTo(-T.RAMP_L, 0);
  for (let i = 1; i <= 16; i++) { const u = i / 16; s.lineTo(-T.RAMP_L + u * T.RAMP_L, T.LIP_H * u * u); }
  s.lineTo(0.6, T.LIP_H * 0.85); s.lineTo(2.2, 0); s.lineTo(-T.RAMP_L, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 4, bevelEnabled: false });
  g.rotateY(PI / 2); g.translate(-2, 0, 0); // shape x -> forward (three -z), extrusion -> across
  return g;
}
const KGEO = kickerGeo(), KEDGE = new THREE.EdgesGeometry(KGEO, 20);
const kickers = [0, 1].map(() => {
  const m = new THREE.Mesh(KGEO, new THREE.MeshLambertMaterial({ color: 0xd2ddf7 }));
  m.add(new THREE.LineSegments(KEDGE, new THREE.LineBasicMaterial({ color: 0x5a6fae })));
  scene.add(m); return m;
});
// trees and flags along the run, placed by tile so they stay put as the rider passes
const TILE = 9, NT = 44;
const trees = new THREE.InstancedMesh(new THREE.ConeGeometry(1.1, 3.6, 7).translate(0, 1.8, 0), new THREE.MeshLambertMaterial({ color: 0x2f5d62 }), NT);
scene.add(trees);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
function placeTrees(z) {
  const base = Math.floor(z / TILE) - 6;
  for (let i = 0; i < NT; i++) {
    const tile = base + (i >> 1), side = i & 1 ? 1 : -1, h = hash(tile * 2 + (i & 1));
    _p.set(side * (9 + h * 16), 0, -(tile * TILE + h * 5)); const k = 0.7 + hash(tile + 9.3 * side) * 0.9;
    _s.set(k, k, k); _m.compose(_p, _q, _s); trees.setMatrixAt(i, _m);
  }
  trees.instanceMatrix.needsUpdate = true;
}

// the rider: the game's view, animator, trick filter and carve lean
const view = createRiderView(scene, { shadowKind: 'ellipse' });
// move variants: the game's switches (POSEANIM.VARIANTS, ?variants=0 / 1, ?variant=<id>, ?vseed=), ?variantdebug=1 the label
const vparams = new URLSearchParams(location.search);
if (vparams.get('head') === '0') POSEANIM.HEAD_LOOK = false; // the head look off (A/B)
const anim = createPoseAnim({ variants: variantsFromParams(vparams, POSEANIM, (move, fit, id) => console.info(`[variants] ${move}: fit ${fit.join(' ')} -> ${id}`)) });
const variantLabel = vparams.get('variantdebug') === '1';
const trickPose = createTrickPose();
const carve = createCarveLean();

// ---------- HUD and chips ----------
const ink = document.getElementById('ink'), ictx = ink.getContext('2d');
let W = 0, H = 0;
function resize() {
  W = innerWidth; H = innerHeight;
  renderer.setSize(W, H, false);
  camera.aspect = W / H; camera.fov = W >= H ? 55 : 70; camera.updateProjectionMatrix();
  const pr = Math.min(devicePixelRatio || 1, 2);
  ink.width = W * pr; ink.height = H * pr; ictx.setTransform(pr, 0, 0, pr, 0, 0);
  SHARED.uResolution.value.set(W * renderer.getPixelRatio(), H * renderer.getPixelRatio());
  SHARED.uPixelRatio.value = renderer.getPixelRatio();
}
addEventListener('resize', resize); resize();
const $ = (id) => document.getElementById(id);
let airT = 1.9, slow = false, lefty = false, paused = true;
for (const id of Object.keys(AIRS)) $(id).onclick = () => { airT = AIRS[id]; for (const k of Object.keys(AIRS)) $(k).classList.toggle('on', k === id); };
$('cSlow').onclick = () => { slow = !slow; $('cSlow').classList.toggle('on', slow); };
$('cLefty').onclick = () => { lefty = !lefty; $('cLefty').classList.toggle('on', lefty); };
$('cHelp').onclick = () => { $('help').hidden = false; paused = true; };
$('go').onclick = () => { $('help').hidden = true; paused = false; };

// ---------- the run ----------
const run = { z: 0, y: 0, lipZ: T.V * T.RUN_IN + T.RAMP_L, prevLip: -100, phase: 'ride', sw: false, score: 0, best: 0, groundT: 9 };
let air = null, snap = null;
let callout = { text: '', sub: '', t: 9, col: '#fff' };
const floaters = [];
const pop = (text, col) => { floaters.push({ text, col, t: 0 }); if (floaters.length > 4) floaters.shift(); };

function takeoff() {
  const AT = airT, vy = (T.G * AT * AT / 2 - T.LIP_H) / AT;
  air = { T: AT, t: 0, vy, segs: [], yaw: 0, pitch: 0, grab: null, grabHeld: false, grabT: 0, grabBlend: 0, grabbedOnce: false, tweaked: false, perfectGrab: false, stomp: false };
  run.phase = 'air';
  anim.event({ type: 'takeoff', kind: 'pop', air: AT });
  for (const f of touches.values()) { f.armed = true; f.hist = [[f.x, f.y, f.lastT]]; if (f.role === 'hold') { f.inAir = true; f.restOnly = true; f.ox = f.x; f.oy = f.y; f.t0 = performance.now(); f.moved = 0; } }
}
const segDeg = (s) => (s.axis === 'pitch' ? s.flips * 360 : s.base + 180 * s.halves);
const curSeg = () => (air ? air.segs.find((s) => s.prog < segDeg(s) - 0.5) || null : null);
function land() {
  const a = air;
  let left = 0;
  for (const s of a.segs) left += Math.max(0, segDeg(s) - s.prog);
  const name = airName(a), bail = left > T.BAIL_DEG;
  // odd half turns of yaw land switch
  const halves = Math.round(a.segs.filter((s) => s.axis === 'yaw').reduce((n, s) => n + s.sign * s.prog, 0) / 180);
  if (!bail && Math.abs(halves) % 2 === 1) run.sw = !run.sw;
  snap = { yaw: a.yaw - Math.round(a.yaw / PI) * PI, pitch: a.pitch - Math.round(a.pitch / (2 * PI)) * 2 * PI };
  anim.event(bail ? { type: 'land', cased: true, grade: 'HARD', drop: 3, airTime: a.T } : { type: 'land', grade: 'CLEAN', stomp: a.stomp ? 'STOMPED' : null, drop: 2, airTime: a.T });
  if (bail) callout = { text: 'BAIL', sub: `${name || 'STRAIGHT AIR'}: ${Math.round(left)}° short`, t: 0, col: '#ff6b6b' };
  else {
    const pts = scoreAir(a); run.score += pts; run.best = Math.max(run.best, pts);
    $('sc').textContent = run.score; $('best').textContent = 'Best air ' + run.best;
    callout = { text: `${a.stomp ? 'STOMPED' : 'LANDED'}  +${pts}`, sub: name || 'STRAIGHT AIR', t: 0, col: a.stomp ? '#ffc94a' : '#fff' };
  }
  run.phase = 'ride'; run.y = 0; run.groundT = 0;
  run.prevLip = run.lipZ; run.lipZ = run.z + T.V * T.RUN_IN + T.RAMP_L;
  for (const f of touches.values()) { f.inAir = false; f.picked = false; f.seg = null; f.grabbing = false; }
  air = null;
}

// ---------- names and score ----------
function segName(s) {
  if (s.kind === 'back' || s.kind === 'front') return (s.flips > 1 ? 'DOUBLE ' : '') + (s.kind === 'back' ? 'BACKFLIP' : 'FRONTFLIP');
  const side = s.sign > 0 ? 'BS' : 'FS', deg = segDeg(s);
  if (s.kind === 'cork') return `${side} CORK ${deg}`;
  if (s.kind === 'rodeo') return `${side} RODEO ${deg}`;
  return `${side} ${deg}`;
}
const grabName = (a) => (a.grab ? (a.tweaked ? 'TWEAKED ' : '') + (a.grab === 'melon' && a.tweaked ? 'METHOD' : a.grab.toUpperCase()) : '');
const airName = (a) => [a.segs.map(segName).join(' > '), grabName(a)].filter(Boolean).join(' + ');
function scoreAir(a) {
  let pts = 0;
  for (const s of a.segs) pts += (s.axis === 'yaw' ? segDeg(s) / 180 * 100 : 0) + (s.axis === 'pitch' ? s.flips * 300 : 0) + (s.kind === 'cork' || s.kind === 'rodeo' ? 200 : 0);
  if (a.grab) pts += 150 + (a.tweaked ? 100 : 0) + (a.perfectGrab ? 50 : 0);
  let mul = 1; if (a.segs.length >= 2) mul *= 1.5; if (a.segs.length >= 3) mul *= 1.33; if (a.stomp) mul *= 1.25;
  return Math.round(pts * mul);
}

// ---------- touches ----------
const touches = new Map();
const isHoldSide = (x) => (lefty ? x > W * 0.6 : x < W * 0.4);
const dir4 = (dx, dy) => (Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
const inLand = () => air && air.t >= air.T - T.LAND_WIN;
canvas.addEventListener('pointerdown', (e) => {
  if (paused) return;
  e.preventDefault(); try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic */ }
  const t = performance.now(), x = e.clientX, y = e.clientY;
  touches.set(e.pointerId, { role: isHoldSide(x) ? 'hold' : 'throw', x, y, ox: x, oy: y, t0: t, lastT: t, moved: 0, pts: [[x, y, t]], hist: [[x, y, t]],
    seg: null, turn: 0, head: null, hx: x, hy: y, picked: false, flash: 0, armed: true, inAir: run.phase === 'air', restOnly: false, grabbing: false });
}, { passive: false });
canvas.addEventListener('pointermove', (e) => {
  const f = touches.get(e.pointerId); if (!f) return;
  const list = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
  for (const c of list.length ? list : [e]) move(f, c.clientX, c.clientY, performance.now());
});
const up = (e) => { const f = touches.get(e.pointerId); if (!f) return; release(f, performance.now()); touches.delete(e.pointerId); };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

function move(f, x, y, t) {
  f.x = x; f.y = y; f.lastT = t; f.moved = Math.max(f.moved, Math.hypot(x - f.ox, y - f.oy));
  f.pts.push([x, y, t]); f.hist.push([x, y, t]);
  while (f.hist.length > 2 && t - f.hist[0][2] > T.FLICK_MS) f.hist.shift();
  if (f.role === 'throw') throwMove(f, x, y); else holdMove(f, x, y);
}
// right thumb: a flick, then the stroke's turning winds the trick
function throwMove(f, x, y) {
  if (f.seg) {
    const dx = x - f.hx, dy = y - f.hy;
    if (Math.hypot(dx, dy) < 7) return;
    const h = Math.atan2(dy, dx) / DEG;
    if (f.head !== null) f.turn += ((h - f.head + 540) % 360) - 180;
    f.head = h; f.hx = x; f.hy = y;
    wind(f);
    return;
  }
  if (!f.armed || run.phase !== 'air') return;
  const o = f.hist[0], dx = x - o[0], dy = y - o[1];
  if (Math.hypot(dx, dy) >= T.FLICK_PX) { f.armed = false; flick(f, dir4(dx, dy), dx, dy); }
}
function flick(f, d, dx, dy) {
  const a = air, cur = curSeg(), side = d === 'left' || d === 'right', sgn = d === 'right' ? 1 : -1;
  f.flash = 1;
  const take = (s) => { f.seg = s; f.turn = 0; f.head = Math.atan2(dy, dx) / DEG; f.hx = f.x; f.hy = f.y; f.w0 = s.halves; f.f0 = s.flips; };
  if (cur && cur.kind === 'spin' && !side) { cur.kind = d === 'up' ? 'cork' : 'rodeo'; take(cur); pop(cur.kind.toUpperCase(), '#ffc94a'); return; }
  if (cur && cur.axis === 'yaw' && side && cur.sign === sgn) { cur.halves = Math.min(cur.halves + 1, (1080 - cur.base) / 180); take(cur); pop('+180', '#ffc94a'); return; }
  if (cur && cur.axis === 'pitch' && !side) { cur.flips = Math.min(2, cur.flips + 1); take(cur); pop('DOUBLE', '#ffc94a'); return; }
  if (cur) { pop('still turning', '#ff9a9a'); return; }
  const s = side ? { axis: 'yaw', kind: 'spin', sign: sgn, base: 360, halves: 0, flips: 0, prog: 0 }
    : { axis: 'pitch', kind: d === 'up' ? 'back' : 'front', sign: d === 'up' ? -1 : 1, base: 0, halves: 0, flips: 1, prog: 0 };
  a.segs.push(s); take(s);
}
function wind(f) {
  const s = f.seg, n = Math.floor((Math.abs(f.turn) + T.EARLY_DEG) / 180);
  if (s.axis === 'pitch') { const fl = Math.min(2, f.f0 + Math.floor((Math.abs(f.turn) + T.EARLY_DEG) / 360)); if (fl !== s.flips) { s.flips = fl; f.flash = 1; } return; }
  const h = Math.min((1080 - s.base) / 180, f.w0 + n);
  if (h !== s.halves) { s.halves = h; f.flash = 1; }
}
// left thumb: the grab stick
const GRAB_OF = { up: 'nose', down: 'tail', right: 'mute', left: 'melon' };
const toeRight = () => !run.sw; // regular: toes to the screen's right; riding switch mirrors it
function holdMove(f, x, y) {
  if (run.phase !== 'air' || f.picked || !f.inAir) return;
  const dx = x - f.ox, dy = y - f.oy;
  if (Math.hypot(dx, dy) < T.STICK_PX) return;
  let d = dir4(dx, dy);
  if ((d === 'left' || d === 'right') && !toeRight()) d = d === 'left' ? 'right' : 'left';
  grab(GRAB_OF[d], f);
}
function grab(g, f) {
  const a = air; f.picked = true; f.flash = 1;
  if (a.grabbedOnce) { pop('one grab an air', '#ff9a9a'); return; }
  if (inLand() || a.t < T.GRAB_FROM) return;
  a.grab = g; a.grabHeld = true; a.grabT = 0; a.grabbedOnce = true; f.grabbing = true;
  const p = a.t / a.T; a.perfectGrab = p >= T.GRAB_WIN[0] && p <= T.GRAB_WIN[1];
  if (a.perfectGrab) pop('PERFECT GRAB', '#c6f432');
}
function release(f, t) {
  const quick = t - f.t0 <= T.TAP_MS && f.moved < T.TAP_PX;
  if (run.phase === 'air' && quick && inLand()) { if (!air.stomp) { air.stomp = true; pop('STOMP!', '#fff'); } return; }
  if (f.role === 'hold' && run.phase === 'air' && quick && f.inAir && !f.picked) grab('indy', f);
  if (f.grabbing && air) air.grabHeld = false;
  f.seg = null;
}

// ---------- the loop ----------
let last = performance.now(), wasAir = false;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (paused) dt = 0; else if (slow) dt *= 0.45;
  step(dt, now);
  draw3d(dt);
  drawHud(now, dt);
}
function step(dt, now) {
  for (const p of floaters) p.t += dt;
  while (floaters.length && floaters[0].t > 1.1) floaters.shift();
  callout.t += dt; run.groundT += dt;
  run.z += T.V * dt;
  if (run.phase === 'ride') {
    const s = run.z - (run.lipZ - T.RAMP_L);
    run.y = s > 0 && s < T.RAMP_L ? T.LIP_H * (s / T.RAMP_L) ** 2 : 0;
    if (run.z >= run.lipZ) takeoff();
  }
  if (run.phase === 'air') {
    const a = air; a.t += dt;
    run.y = T.LIP_H + a.vy * a.t - T.G * a.t * a.t / 2;
    // a fresh left thumb kept still becomes STALEFISH
    for (const f of touches.values()) {
      if (f.role === 'hold' && f.inAir && !f.picked && !f.restOnly && !a.grabbedOnce && f.moved < T.TAP_PX && now - f.t0 >= T.PRESS_MS / (slow ? 0.45 : 1) && !inLand()) grab('stalefish', f);
    }
    if (a.grabHeld) a.grabT += dt;
    if (a.grabHeld && a.grabT >= 0.5 && !a.tweaked) { a.tweaked = true; pop('TWEAKED', '#5fe3ff'); }
    a.grabBlend = a.grabHeld ? Math.min(1, a.grabBlend + dt / 0.12) : Math.max(0, a.grabBlend - dt / 0.2);
    // the rotation: one segment at a time, at the rider's top rate
    const s = curSeg();
    if (s) { const rate = s.axis === 'yaw' ? T.SPIN_RATE : T.FLIP_RATE; s.prog = Math.min(segDeg(s), s.prog + rate * dt); }
    let yaw = 0, pitch = 0;
    for (const g of a.segs) { if (g.axis === 'yaw') yaw += g.sign * g.prog * DEG; else pitch += g.sign * g.prog * DEG; }
    a.yaw = yaw; a.pitch = pitch;
    if (a.t >= a.T) land();
  }
  for (const f of touches.values()) f.flash = Math.max(0, f.flash - dt * 2.5);
}

const camPos = new THREE.Vector3(2.4, 3, 7), camLook = new THREE.Vector3();
function draw3d(dt) {
  const a = air, inAir = run.phase === 'air';
  const s = curSeg();
  const kind = s ? (s.axis === 'pitch' ? 'flip' : s.kind) : null;
  const trick = {
    yaw: a ? a.yaw : 0, pitch: a ? a.pitch : 0, tilt: 0, shifty: 0, grab: a && (a.grabHeld || a.grabBlend > 0) ? a.grab : null, grabBlend: a ? a.grabBlend : 0, grabT: a ? a.grabT : 0,
    active: kind, sign: s ? s.sign : 0, queued: 0, target: s ? segDeg(s) * DEG : 0, progress: s ? s.prog * DEG : 0, latched: false,
  };
  const airLeft = a ? Math.max(0, a.T - a.t) : 0;
  const tp = trickPose.update(dt, { yaw: trick.yaw, pitch: trick.pitch, active: kind, sign: trick.sign, target: trick.target, progress: trick.progress, hold: false, queued: 0, airLeft,
    mode: inAir ? 'AIR' : 'RIDE', switch: run.sw, snap: !inAir && wasAir ? snap : null, lip: null });
  wasAir = inAir;
  const onRamp = !inAir && run.y > 0;
  const st = {
    mode: inAir ? 'AIR' : 'RIDE', speed: T.V, steer: 0, switch: run.sw, grind: null, zone: onRamp || (run.lipZ - run.z < T.V * 0.6), press: false, pressT: 0, pressEnd: null, pressSide: null,
    butter: 0, jibYaw: 0, speedCheck: 0, popPrep: false, lip: null, airLeft, landLeft: inAir ? airLeft : 0, paused: false, set: null, duck: false, armed: false, pull: 0, push: 0,
    wallLock: false, trick, tp, rdt: dt, canGrow: false, peak: null, fingerSteer: 0, flowCrouch: 0,
  };
  st.carve = carve.update(dt, { steer: 0, speed: T.V, mode: st.mode, flowLean: 0, trick, grab: !!trick.grab, grind: null, press: false, lip: null, wall: false, wallTheta: 0, paused: dt === 0 });
  if (dt > 0) anim.update(dt, st);
  view.applyPose(anim.pose);
  view.update({ x: 0, y: run.y, z: run.z, yaw: 0, roll: st.carve.roll, trickQ: tp.q, switch: run.sw, speed: T.V, squash: anim.figureSquash || 0, ground: { y: onRamp ? run.y : 0 } }, dt);
  // world
  ground.position.set(0, 0, -Math.round(run.z / SNOW_TILE) * SNOW_TILE);
  kickers[0].position.set(0, 0, -run.lipZ); kickers[1].position.set(0, 0, -run.prevLip);
  placeTrees(run.z);
  // chase camera: behind, a little to the side and above, easing its height
  const k = 1 - Math.exp(-dt * 4);
  camPos.x += (2.0 - camPos.x) * k; camPos.y += (run.y * 0.7 + 2.1 - camPos.y) * k; camPos.z = -(run.z - 5.6);
  camera.position.copy(camPos);
  camLook.set(0, run.y * 0.85 + 1.0, -(run.z + 3));
  camera.lookAt(camLook);
  SHARED.uTime.value += dt;
  renderer.render(scene, camera);
}

// ---------- the 2D layer: ink, timing bar, words ----------
function drawHud(now) {
  const c = ictx;
  c.clearRect(0, 0, W, H);
  // timing bar between the score and the chips
  const cl = document.querySelector('.chips').getBoundingClientRect().left, bx = 112, bw = Math.max(150, Math.min(340, cl - 20 - bx)), by = 20;
  const AT = air ? air.T : airT;
  c.fillStyle = '#1b2350b0'; c.beginPath(); c.roundRect(bx - 6, by - 6, bw + 12, 26, 13); c.fill();
  c.fillStyle = '#c6f43266'; c.fillRect(bx + bw * T.GRAB_WIN[0], by, bw * (T.GRAB_WIN[1] - T.GRAB_WIN[0]), 14);
  c.fillStyle = '#ffffff66'; c.fillRect(bx + bw * (1 - T.LAND_WIN / AT), by, bw * T.LAND_WIN / AT, 14);
  c.font = '700 10px system-ui,sans-serif'; c.textAlign = 'center';
  c.fillStyle = '#efffd8'; c.fillText('GRAB', bx + bw * 0.5, by + 11);
  c.fillStyle = '#fff'; c.fillText('LAND', bx + bw * (1 - T.LAND_WIN / AT / 2), by + 11);
  if (air) { const m = bx + bw * Math.min(1, air.t / air.T); c.fillStyle = '#ffc94a'; c.fillRect(m - 2, by - 4, 4, 22); }
  // ink
  for (const f of touches.values()) {
    const hold = f.role === 'hold', col = hold ? '95,227,255' : '255,201,74';
    while (f.pts.length > 2 && now - f.pts[0][2] > 420) f.pts.shift();
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (let i = 1; i < f.pts.length; i++) {
      const [x0, y0] = f.pts[i - 1], [x1, y1, t1] = f.pts[i], age = Math.max(0, 1 - (now - t1) / 420);
      c.strokeStyle = `rgba(${col},${0.15 + 0.75 * age})`; c.lineWidth = 3 + 9 * age + f.flash * 6;
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
    }
    c.fillStyle = `rgba(${col},${0.35 + f.flash * 0.6})`; c.beginPath(); c.arc(f.x, f.y, 22 + f.flash * 10, 0, 2 * PI); c.fill();
    if (!hold && f.seg) { // the wind dots
      const yaw = f.seg.axis === 'yaw', max = yaw ? (1080 - f.seg.base) / 180 : 2, lit = yaw ? f.seg.halves : f.seg.flips;
      for (let i = 0; i < max; i++) { const an = -PI / 2 + i * 0.5; c.fillStyle = i < lit ? '#ffc94a' : '#ffffff50'; c.beginPath(); c.arc(f.x + Math.cos(an) * 46, f.y + Math.sin(an) * 46, 7, 0, 2 * PI); c.fill(); }
    }
    if (hold && f.inAir && !f.picked && run.phase === 'air') { // the stick's four grabs under a fresh left thumb
      c.font = '800 12px system-ui,sans-serif'; c.textAlign = 'center'; c.fillStyle = '#ffffffd0';
      const [L, R] = toeRight() ? ['MELON', 'MUTE'] : ['MUTE', 'MELON'];
      c.fillText('NOSE', f.ox, f.oy - 40); c.fillText('TAIL', f.ox, f.oy + 50); c.fillText(L, f.ox - 56, f.oy + 4); c.fillText(R, f.ox + 56, f.oy + 4);
    }
  }
  // words
  c.textAlign = 'center'; c.shadowColor = '#0008'; c.shadowBlur = 6;
  if (air) {
    const n = air.segs.map(segName).join(' > '), g = grabName(air), fs = Math.max(20, Math.min(30, W * 0.035));
    c.font = `800 ${fs}px system-ui,sans-serif`;
    if (n) { c.fillStyle = '#fff'; c.fillText(n, W * 0.25, 90); }
    if (g) { c.fillStyle = '#5fe3ff'; c.fillText(g, W * 0.25, 90 + fs + 4); }
  } else if (callout.t < 2.2) {
    c.globalAlpha = Math.max(0, 1 - Math.max(0, callout.t - 1.6) / 0.6);
    c.fillStyle = callout.col; c.font = `800 ${Math.max(24, Math.min(38, W * 0.045))}px system-ui,sans-serif`; c.fillText(callout.text, W / 2, 84);
    c.fillStyle = '#fff'; c.font = '700 16px system-ui,sans-serif'; c.fillText(callout.sub, W / 2, 110); c.globalAlpha = 1;
  }
  if (variantLabel) {
    const v = anim.info.variants;
    c.textAlign = 'left'; c.font = '600 12px ui-monospace,monospace'; c.fillStyle = '#fff';
    c.fillText(v ? `VAR grab=${v.grab || '-'} spin=${v.spin || '-'} land=${v.land || '-'} air=${[v.takeoff, v.windup, v.set, v.air, v.flip, v.shifty, v.reach, v.release, v.prep].filter(Boolean).join(',') || '-'} n=${v.n}` : 'VAR off', 8, H - 10);
    c.textAlign = 'center';
  }
  floaters.forEach((p, i) => { c.globalAlpha = Math.max(0, 1 - p.t / 1.1); c.fillStyle = p.col; c.font = '800 18px system-ui,sans-serif'; c.fillText(p.text, W * 0.68, H * 0.4 - p.t * 40 - i * 4); });
  c.globalAlpha = 1; c.shadowBlur = 0;
}

window.__sandbox = { get air() { return air; }, get phase() { return run.phase; }, get callout() { return callout; }, get score() { return run.score; } };
requestAnimationFrame(frame);
