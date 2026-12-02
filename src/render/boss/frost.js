// APEX DROP — boss jump kit for Frost Park (LIFT GAP, BREACH, THE GIANT'S BOARD).
// This arena's materials live here, not in the BossScenery constructor
// (plans/boss-jumps/briefs/00-shared-prep.md P4). Builders here are called with `this` = the
// BossScenery, like its methods.
//
// BIG FROST is the arena's hero: the game's toy rider as a giant snow statue, its face a screen
// (art/landmarks/big-frost-build.py builds both poses). Lap 1 he stands on the horizon, lap 2 in
// the frozen lake beside your line (a height gauge), lap 3 beside the landing holding his board
// out as LEGEND's slide.

import * as THREE from 'three';
import { BOSS_KICKER } from '../../sim/boss.js';
import { loadLandmark } from '../bossScenery.js';

function shared(m) {
  m.userData = m.userData || {};
  m.userData.shared = true;
  return m;
}
const std = (color, extra = {}) => shared(new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra }));

/** Frost Park materials. */
export const FROST = {
  snow: std(0xf6f9ff),
  snowShade: std(0xb4cbec),
  dye: std(0x1f6bff, { emissive: 0x0a3aa8, emissiveIntensity: 0.5 }),
  timber: std(0x8a6440),
  timberDark: std(0x4a3524),
  net: std(0xff7a12, { emissive: 0x7a2a00, emissiveIntensity: 0.35, side: THREE.DoubleSide }),
  ice: std(0xbfe9ff, { roughness: 0.2, metalness: 0.05, emissive: 0x1a5a88, emissiveIntensity: 0.2 }),
  iceDeep: std(0x6cc3ee, { roughness: 0.2, emissive: 0x0d4a78, emissiveIntensity: 0.25 }),
  iceGlow: std(0x8fe6ff, { emissive: 0x2fd0ff, emissiveIntensity: 1.6 }),
  slate: std(0x26303e, { roughness: 0.6 }),
  steel: std(0x6b7784, { metalness: 0.5, roughness: 0.45 }),
  liftYellow: std(0xffc21a, { emissive: 0x6a4a00, emissiveIntensity: 0.3 }),
  hutRed: std(0xd8352a),
  hutYellow: std(0xf2b81c),
  hutBlue: std(0x2f6fd8),
  flagCyan: std(0x2fd0ff, { emissive: 0x0a6a8a, emissiveIntensity: 0.5, side: THREE.DoubleSide }),
  flagWhite: std(0xffffff, { side: THREE.DoubleSide }),
  boardBase: std(0x1a3f9a, { roughness: 0.5 }),
  boardTop: std(0x15203a, { roughness: 0.55 }),
  boardEdge: std(0xe8f4ff, { emissive: 0x7fbfff, emissiveIntensity: 0.6 }),
  noseGlow: std(0xffe27a, { emissive: 0xffc21a, emissiveIntensity: 1.6 }),
  pad: std(0xff3b8d, { emissive: 0xc0105a, emissiveIntensity: 1.2 }),
  splash: shared(new THREE.MeshBasicMaterial({ color: 0xe8f8ff, transparent: true, opacity: 0.85, depthWrite: false })),
  ring: shared(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })),
};

/** BIG FROST placeholder: a three-sphere snowman, 27 units tall at scale 1 (stands in until the GLB loads). */
export function frostPlaceholder(g, base, scale) {
  const parts = [
    [0, 6, 12],
    [0, 15, 9],
    [0, 22.5, 6.5],
  ];
  for (const [, y, d] of parts) this._put(g, this.sphere, this.mats.frost, new THREE.Vector3(base.x, base.y + y * scale, base.z), d * scale, d * scale, d * scale);
  this._put(g, this.box, this.mats.gold, new THREE.Vector3(base.x, base.y + 26.5 * scale, base.z), 6 * scale, 0.8 * scale, 6 * scale);
}

/**
 * The two GLB poses, measured on the models (big-frost-build.py), as fractions of the model's
 * height from its lowest point: `levels` are the belt, shoulder and goggles (the height gauge),
 * `hands` is where the hold pose's open hands are (height, and reach in front of his feet).
 */
export const FROST_MODEL = {
  stand: { file: 'big-frost', levels: [0.53, 0.72, 0.893], halfWidth: 0.33 },
  hold: { file: 'big-frost-hold', hands: { y: 0.48, fwd: 0.42 }, halfWidth: 0.28 },
  // arms up in a goalpost, palms on top (1.0 of the height), forearm centres at +-armX, radius armR
  lift: { file: 'big-frost-lift', headTop: 0.6813, shoulder: 0.4862, armX: 0.2464, armR: 0.046, halfWidth: 0.29 },
};

// ---------- the face screen: one canvas atlas, four reactions ----------
const FACES = ['idle', 'alert', 'heart', 'bail'];
let faceAtlas = null;
function faceTexture() {
  if (faceAtlas) return faceAtlas;
  const W = 256;
  const c = document.createElement('canvas');
  c.width = W * FACES.length;
  c.height = 160;
  const x = c.getContext('2d');
  for (let i = 0; i < FACES.length; i++) {
    const ox = i * W;
    x.fillStyle = '#071226';
    x.fillRect(ox, 0, W, 160);
    x.fillStyle = FACES[i] === 'heart' ? '#ff4f9a' : FACES[i] === 'bail' ? '#ffb02f' : '#7fe8ff';
    x.strokeStyle = x.fillStyle;
    x.lineWidth = 16;
    x.lineCap = 'round';
    if (FACES[i] === 'idle') {
      for (const ex of [80, 176]) {
        x.beginPath();
        x.ellipse(ox + ex, 80, 22, 34, 0, 0, Math.PI * 2);
        x.fill();
      }
    } else if (FACES[i] === 'alert') {
      x.font = 'bold 130px sans-serif';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText('!!', ox + W / 2, 86);
    } else if (FACES[i] === 'heart') {
      x.beginPath();
      x.moveTo(ox + 128, 140);
      x.bezierCurveTo(ox + 20, 70, ox + 70, 0, ox + 128, 50);
      x.bezierCurveTo(ox + 186, 0, ox + 236, 70, ox + 128, 140);
      x.fill();
    } else {
      for (const ex of [80, 176]) {
        x.beginPath();
        x.moveTo(ox + ex - 24, 56);
        x.lineTo(ox + ex + 24, 104);
        x.moveTo(ox + ex + 24, 56);
        x.lineTo(ox + ex - 24, 104);
        x.stroke();
      }
      x.beginPath();
      x.moveTo(ox + 104, 134);
      x.lineTo(ox + 152, 134);
      x.stroke();
    }
  }
  faceAtlas = new THREE.CanvasTexture(c);
  faceAtlas.colorSpace = THREE.SRGBColorSpace;
  return faceAtlas;
}

/**
 * BIG FROST, `H` metres tall, feet at world point `pos`, facing world yaw `yaw` (0 faces +Z, back
 * up the course). The procedural snowman stands in until the GLB loads. Returns the group; its
 * `userData.face(name)` shows a reaction ('idle', 'alert', 'heart', 'bail') once the model is in.
 * `backdrop`: self-lit and fog-free materials of its own (the horizon statue, lap 1).
 */
export function bigFrost(g, { pose = 'stand', H, pos, yaw = 0, backdrop = false, stretch = 0 }) {
  const spec = FROST_MODEL[pose];
  const fg = new THREE.Group();
  fg.name = 'big-frost';
  fg.position.copy(pos);
  fg.rotation.y = yaw;
  frostPlaceholder.call(this, fg, new THREE.Vector3(0, 0, 0), H / 27);
  // The GLB replaces the stand-in when it loads: keep it out of the jump's bake, bake it on its own
  fg.userData.dynamic = true;
  this._bake(fg);
  g.add(fg);
  let faceTex = null;
  const show = (name) => {
    if (!faceTex) return;
    faceTex.offset.x = Math.max(0, FACES.indexOf(name)) / FACES.length;
  };
  fg.userData.face = show;
  // stretch (lift pose): his forearms can reach `stretch` m higher, set by stretchTo(0..1) (a morph target)
  const morphs = [];
  fg.userData.stretchTo = (k) => {
    for (const o of morphs) o.morphTargetInfluences[0] = k;
  };
  loadLandmark(spec.file).then((src) => {
    if (!src || !fg.parent) return;
    const m = src.clone();
    const bb = new THREE.Box3().setFromObject(m);
    const k = H / (bb.max.y - bb.min.y);
    m.scale.setScalar(k);
    m.position.set(0, -bb.min.y * k, 0);
    if (stretch && pose === 'lift') {
      // Forearms only: vertices out past the head (|x| over the forearm's inner edge) and above the
      // elbows move up, fully from 30 % of the way from the shoulders to the palms
      m.updateMatrixWorld(true); // (m has no parent yet: its world matrix is its own)
      const H0 = H; // m is scaled and stands on y 0 here
      const xIn = (spec.armX - spec.armR * 1.6) * H0;
      const y0 = spec.shoulder * H0 + 0.04 * H0;
      const y1 = (spec.shoulder + 0.3 * (1 - spec.shoulder)) * H0;
      const dy = stretch;
      const cx = ((bb.min.x + bb.max.x) / 2) * k;
      const v = new THREE.Vector3();
      m.traverse((o) => {
        if (!o.isMesh || !o.geometry.attributes.position) return;
        o.geometry = o.geometry.clone();
        const pos = o.geometry.attributes.position;
        const inv = new THREE.Matrix4().copy(o.matrixWorld).invert();
        const out = new Float32Array(pos.count * 3);
        let moved = 0;
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
          const q = Math.max(0, Math.min(1, (v.y - y0) / Math.max(1e-6, y1 - y0)));
          const w = Math.abs(v.x - cx) > xIn ? q * q * (3 - 2 * q) : 0;
          const o0 = new THREE.Vector3(v.x, v.y, v.z).applyMatrix4(inv);
          v.y += w * dy;
          v.applyMatrix4(inv);
          out[i * 3] = v.x - o0.x;
          out[i * 3 + 1] = v.y - o0.y;
          out[i * 3 + 2] = v.z - o0.z;
          if (w > 0) moved++;
        }
        if (!moved) return;
        o.geometry.morphAttributes.position = [new THREE.BufferAttribute(out, 3)];
        o.geometry.morphTargetsRelative = true;
        o.updateMorphTargets();
        o.morphTargetInfluences[0] = 0;
        morphs.push(o);
      });
    }
    m.traverse((o) => {
      if (!o.isMesh) return;
      if (o.material.name === 'face') {
        faceTex = faceTexture().clone();
        faceTex.repeat.set(1 / FACES.length, 1);
        faceTex.needsUpdate = true;
        o.material = new THREE.MeshBasicMaterial({ map: faceTex, fog: !backdrop });
        return;
      }
      if (backdrop) {
        // Far away it is lit like a painted backdrop: its own light, no fog wash
        const mat = o.material.clone();
        mat.emissive = mat.color.clone().multiplyScalar(0.75);
        mat.emissiveIntensity = 1;
        mat.fog = false;
        o.material = mat;
      } else {
        o.castShadow = true;
      }
    });
    fg.clear();
    fg.add(m);
    show('idle');
  });
  return fg;
}

/**
 * Lap 1's promise: BIG FROST far down the valley, head and shoulders over the ridge, self-lit
 * like the Summit's mountain. Drawn per jump in front of the rider; the valley opens over the
 * run-in (vista.js) so the horizon ranges don't hide him.
 */
export function frostHorizon(g, b, { dist = 900, H = 300, u = -40 } = {}) {
  const t = this.terrain;
  g.userData.valley = [b.windupS - 400, b.windupS + 40, b.lipS + 400, b.lipS + 900];
  const s = b.lipS + dist;
  const base = t.toWorld(s, u, 0);
  // Face him back up the course, turned a little toward the line
  const yaw = -Math.atan2(t.centerXSlope(s), 1) - Math.sign(u) * 0.35;
  const hz = this._horizonGroup(g, H + 60);
  return bigFrost.call(this, hz, { pose: 'stand', H, pos: new THREE.Vector3(base.x, base.y, base.z), yaw, backdrop: true });
}

/** A gauge ring round BIG FROST at world height y: swells and fades in a tier colour. */
export function gaugeRing(g, x, y, z, r, color) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 6, 48), FROST.ring.clone());
  m.material.color.setHex(color);
  m.rotation.x = Math.PI / 2;
  m.position.set(x, y, z);
  m.userData.dynamic = true;
  m.userData.r = r;
  g.add(m);
  return m;
}

// ---------- the run-in and the kicker ----------
/**
 * A Frost Park kicker: the sim's riding surface and lip as they are, dressed per jump.
 *   'snow': a park kicker (white snow walls, blue dye lines on the lip, timber frame at the back)
 *   'ice':  cut blue ice blocks with a snow lip (BREACH)
 *   'board': the lip dressed as the nose of a giant snowboard (THE GIANT'S BOARD)
 */
export function frostKicker(g, b, style = 'snow') {
  const t = this.terrain;
  const len = b.lipS - b.rampS;
  const hw = BOSS_KICKER.width / 2;
  const lift = (x) => {
    const k = Math.max(0, Math.min(1, x / len));
    return k * k * b.lipH;
  };
  const wall = style === 'ice' ? FROST.ice : style === 'board' ? FROST.boardBase : FROST.snow;
  const trim = style === 'board' ? FROST.boardEdge : style === 'ice' ? FROST.snow : FROST.dye;
  const N = 18;
  for (const side of [-1, 1]) {
    const u = side * hw;
    const top = [];
    const bot = [];
    const cop = [];
    for (let i = 0; i <= N; i++) {
      const x = (len * i) / N;
      top.push(t.toWorld(b.rampS + x, u, lift(x)));
      bot.push(t.toWorld(b.rampS + x, u * 1.25, -0.4)); // snow walls splay out at the foot
      cop.push(t.toWorld(b.rampS + x, u, Math.max(0, lift(x) - (style === 'ice' ? 1.4 : 0.6))));
    }
    this._strip(g, top, bot, wall);
    this._strip(g, top, cop, trim);
    if (style === 'ice') {
      // Block joints: dark seams up and across the wall
      for (let i = 2; i <= N; i += 2) {
        const x = (len * i) / N;
        const h = lift(x);
        if (h < 2) continue;
        this._beam(g, t.toWorld(b.rampS + x, u * 1.01, 0), t.toWorld(b.rampS + x, u * 1.01, h - 1.4), 0.25, 0.25, FROST.iceDeep);
      }
      for (let y = 3; y < b.lipH - 1.5; y += 3) {
        const x0 = len * Math.sqrt(y / b.lipH);
        this._beam(g, t.toWorld(b.rampS + x0, u * 1.01, y), t.toWorld(b.lipS, u * 1.01, y), 0.25, 0.25, FROST.iceDeep);
      }
    }
    if (style === 'board') {
      // His graphics down the side: three white chevrons
      for (let i = 0; i < 3; i++) {
        const x = len * (0.55 + i * 0.14);
        const h = lift(x);
        this._beam(g, t.toWorld(b.rampS + x, u * 1.01, h * 0.25), t.toWorld(b.rampS + x + 4, u * 1.01, h * 0.6), 0.3, 0.9, FROST.snow);
      }
    }
  }
  // The front face of the lip (the wall you see from the landing)
  const lip = t.toWorld(b.lipS, 0, 0);
  this._put(g, this.box, style === 'board' ? FROST.boardBase : style === 'ice' ? FROST.iceDeep : FROST.snowShade, new THREE.Vector3(lip.x, lip.y + b.lipH / 2 - 0.2, lip.z - 0.3), hw * 2, b.lipH + 0.4, 0.5);
  if (style === 'snow') {
    // Timber frame showing at the back: posts and braces on the lip's face
    for (let i = 0; i <= 6; i++) {
      const u = -hw + (2 * hw * i) / 6;
      this._put(g, this.box, FROST.timber, new THREE.Vector3(lip.x + u, lip.y + b.lipH / 2, lip.z - 0.7), 0.5, b.lipH, 0.5);
      if (i < 6) {
        const u2 = -hw + (2 * hw * (i + 1)) / 6;
        this._beam(g, new THREE.Vector3(lip.x + u, lip.y + 0.5, lip.z - 0.8), new THREE.Vector3(lip.x + u2, lip.y + b.lipH - 1, lip.z - 0.8), 0.3, 0.3, FROST.timberDark);
      }
    }
  }
  // Two blue dye lines across the lip (painted on the riding surface, the paint the park uses)
  if (style !== 'board') {
    for (const dx of [-1.2, -4]) {
      const p = t.toWorld(b.lipS + dx, 0, lift(len + dx) + 0.05);
      this._put(g, this.box, style === 'ice' ? FROST.snow : FROST.dye, p, hw * 2, 0.06, 0.6, Math.atan2(2 * b.lipH * (len + dx), len * len) * -1);
    }
  } else {
    // Nose of a giant board: an upturned glowing edge right across the lip
    const p = t.toWorld(b.lipS - 0.6, 0, b.lipH + 0.1);
    this._put(g, this.box, FROST.boardEdge, p, hw * 2 + 0.6, 0.25, 1.2);
  }
  // Feather flags on the lip corners instead of lattice towers
  for (const side of [-1, 1]) featherFlag.call(this, g, t.toWorld(b.lipS, side * (hw + 2.5), 0), b.lipH + 9, side > 0 ? FROST.flagCyan : FROST.flagWhite);
}

/** A tall feather flag: a pole and a long curved banner down one side. */
export function featherFlag(g, foot, H, mat) {
  this._put(g, this.cyl, FROST.steel, new THREE.Vector3(foot.x, foot.y + H / 2, foot.z), 0.18, H, 0.18);
  const n = 5;
  for (let i = 0; i < n; i++) {
    const k = i / n;
    const w = 1.6 * Math.sin(Math.PI * (0.25 + 0.75 * (1 - k)));
    this._put(g, this.box, mat, new THREE.Vector3(foot.x + w / 2 + 0.1, foot.y + H * (0.4 + 0.58 * k) + H * 0.06, foot.z), w, (H * 0.58) / n + 0.05, 0.05);
  }
}

/** Orange safety netting down both sides of the run-in (replaces the red and white tape). */
export function frostFunnel(g, b) {
  const t = this.terrain;
  const hw = BOSS_KICKER.width / 2;
  const s0 = b.windupS + 10;
  const s1 = b.rampS - 2;
  const n = Math.max(4, Math.round((s1 - s0) / 12));
  const uAt = (k) => {
    const f = Math.max(0, (k - 0.4) / 0.6);
    return 15.5 + (hw + 0.6 - 15.5) * (f * f * (3 - 2 * f));
  };
  for (const side of [-1, 1]) {
    let prev = null;
    let prevB = null;
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      const s = s0 + (s1 - s0) * k;
      const u = side * uAt(k);
      const base = t.toWorld(s, u, 0);
      this._put(g, this.cyl, FROST.steel, new THREE.Vector3(base.x, base.y + 0.8, base.z), 0.1, 1.6, 0.1);
      const top = t.toWorld(s, u, 1.5);
      const bot = t.toWorld(s, u, 0.15);
      if (prev) {
        // A net panel: a strip between the two rails
        this._strip(g, [prev, top], [prevB, bot], FROST.net);
      }
      prev = top;
      prevB = bot;
    }
  }
}

/** A snow gun on a tower: a grey mast and a fat barrel aimed across the piste. */
export function snowGun(g, foot, side) {
  this._put(g, this.cyl, FROST.steel, new THREE.Vector3(foot.x, foot.y + 4, foot.z), 0.35, 8, 0.35);
  const m = this._put(g, this.cyl, FROST.snowShade, new THREE.Vector3(foot.x - side * 0.8, foot.y + 8.3, foot.z), 1.4, 2.6, 1.4);
  m.rotation.z = side * 1.1;
  this._put(g, this.cyl, FROST.liftYellow, new THREE.Vector3(foot.x - side * 1.9, foot.y + 8.9, foot.z), 0.9, 0.4, 0.9);
}

/** An ice-fishing hut: a small coloured shed with a pitched roof and a stove pipe. */
export function fishingHut(g, foot, mat, yaw = 0) {
  const h = new THREE.Group();
  h.position.copy(foot);
  h.rotation.y = yaw;
  const put = (geo, m, x, y, z, sx, sy, sz, rz = 0) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.scale.set(sx, sy, sz);
    o.rotation.z = rz;
    h.add(o);
  };
  put(this.box, mat, 0, 1.4, 0, 3.2, 2.8, 2.6);
  put(this.box, FROST.snow, -0.85, 3.2, 0, 2.0, 0.25, 3.0, 0.5);
  put(this.box, FROST.snow, 0.85, 3.2, 0, 2.0, 0.25, 3.0, -0.5);
  put(this.cyl, FROST.slate, 1.0, 3.8, 0.6, 0.25, 1.6, 0.25);
  put(this.box, FROST.slate, 0, 1.0, 1.31, 0.9, 1.8, 0.05);
  g.add(h);
  return h;
}
