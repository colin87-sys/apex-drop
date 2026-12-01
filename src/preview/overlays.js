// APEX DROP — level previewer: 3D overlays (racing line, jump arcs, landing zones, markers).
//
// Every overlay is built in world space from the racing line and the marker list, chunked by
// course distance so only the pieces near the playhead are drawn. Marker kinds draw through
// MARKER_DRAWERS, so a new marker source can add its own 3D shape next to its data.

import * as THREE from 'three';
import { TRACK } from '../sim/constants.js';
import { MODE_AIR, MODE_GLIDE, flyJump } from './racingLine.js';
import { BOSS_ZONE_COLORS, JUMP_COLORS } from './markers.js';

export const LINE_COLORS = { ground: '#00b7ff', air: '#ffd43b', glide: '#3dffa8' };
const CHUNK = 120; // metres per racing-line chunk
const LINE_LIFT = 0.25;

/** Fade a basic material out close to the camera, so lines through the rider never fill the screen. */
export function fadeNearCamera(mat, near = 5, far = 18) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vCamDist;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvCamDist = -mvPosition.z;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vCamDist;')
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>\ngl_FragColor.a *= smoothstep(${near.toFixed(1)}, ${far.toFixed(1)}, vCamDist);`);
  };
  mat.customProgramCacheKey = () => `fade${near}:${far}`;
  return mat;
}

function ribbon(points, width, colors, lift = 0) {
  // points: [{x,y,z}], a cross-shaped ribbon (flat + upright) so it reads from any angle
  const n = points.length;
  const pos = new Float32Array(n * 4 * 3);
  const col = new Float32Array(n * 4 * 3);
  const idx = [];
  const tmp = new THREE.Vector3();
  const side = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < n; i++) {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(n - 1, i + 1)];
    tmp.set(b.x - a.x, b.y - a.y, b.z - a.z).normalize();
    side.crossVectors(tmp, up).normalize().multiplyScalar(width / 2);
    const p = points[i];
    const y = p.y + lift;
    const o = i * 12;
    pos.set([p.x - side.x, y, p.z - side.z, p.x + side.x, y, p.z + side.z, p.x, y - width / 2, p.z, p.x, y + width / 2, p.z], o);
    const c = colors[i];
    for (let k = 0; k < 4; k++) col.set([c.r, c.g, c.b], o + k * 3);
    if (i < n - 1) {
      const v = i * 4;
      idx.push(v, v + 4, v + 1, v + 1, v + 4, v + 5, v + 2, v + 6, v + 3, v + 3, v + 6, v + 7);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  return geo;
}

/** A strip lying on the terrain from s0 to s1 across [u0, u1]. */
function groundStrip(terrain, s0, s1, u0, u1, lift = 0.12, step = 1.5) {
  const ns = Math.max(2, Math.ceil((s1 - s0) / step) + 1);
  const nu = Math.max(2, Math.ceil((u1 - u0) / 2) + 1);
  const pos = new Float32Array(ns * nu * 3);
  const idx = [];
  for (let i = 0; i < ns; i++) {
    const s = s0 + ((s1 - s0) * i) / (ns - 1);
    const cx = terrain.centerX(s);
    for (let j = 0; j < nu; j++) {
      const u = u0 + ((u1 - u0) * j) / (nu - 1);
      pos.set([cx + u, terrain.groundY(s, u) + lift, -s], (i * nu + j) * 3);
      if (i < ns - 1 && j < nu - 1) {
        const a = i * nu + j;
        idx.push(a, a + nu, a + 1, a + 1, a + nu, a + nu + 1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  return geo;
}

const _labelCache = new Map();
const _lp = new THREE.Vector3();
/** Billboard text label (always readable: no depth test, constant-ish size). */
export function makeLabel(text, color = '#ffffff', sub = '', maxDist = 320) {
  const key = `${text}|${color}|${sub}`;
  let tex = _labelCache.get(key);
  if (!tex) {
    const c = document.createElement('canvas');
    const ctx = c.getContext('2d');
    const font = '700 44px "Chakra Petch", system-ui, sans-serif';
    const subFont = '600 28px "Chakra Petch", system-ui, sans-serif';
    ctx.font = font;
    let w = ctx.measureText(text).width;
    if (sub) {
      ctx.font = subFont;
      w = Math.max(w, ctx.measureText(sub).width);
    }
    c.width = Math.ceil(w + 44);
    c.height = sub ? 104 : 68;
    ctx.fillStyle = 'rgba(8, 12, 22, 0.78)';
    const r = 14;
    ctx.beginPath();
    ctx.roundRect(0, 0, c.width, c.height, r);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 8, c.height);
    ctx.font = font;
    ctx.fillStyle = '#ffffff';
    ctx.textBaseline = 'top';
    ctx.fillText(text, 24, 10);
    if (sub) {
      ctx.font = subFont;
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.fillText(sub, 24, 62);
    }
    tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.userData = { aspect: c.width / c.height };
    _labelCache.set(key, tex);
  }
  const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false, transparent: true, fog: false, sizeAttenuation: false });
  const sp = new THREE.Sprite(mat);
  const h = sub ? 0.062 : 0.04; // fraction-of-screen sizing (sizeAttenuation off)
  sp.scale.set(h * tex.userData.aspect, h, 1);
  sp.center.set(0, 0);
  sp.renderOrder = 10;
  sp.userData.labelHeight = h;
  sp.userData.maxDist = maxDist;
  return sp;
}

function post(height, radius, color) {
  const g = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, height, 8),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, fog: false })
  );
  g.position.y = height / 2;
  return g;
}

/**
 * Drawers per marker kind: (overlays, marker) => Object3D | null. Add an entry here (or call
 * registerMarkerDrawer) when a new marker source needs a 3D shape; everything else gets a label.
 */
export const MARKER_DRAWERS = {
  boss: drawBossJump,
};

export function registerMarkerDrawer(kind, fn) {
  MARKER_DRAWERS[kind] = fn;
}

function drawBossJump(ov, m) {
  const b = m.boss;
  const t = ov.terrain;
  const g = new THREE.Group();
  const at = (s, u, h = 0) => new THREE.Vector3(t.centerX(s) + u, t.groundY(s, u) + h, -s);
  // run-in flag
  const wind = post(5, 0.12, '#ffffff');
  const wg = new THREE.Group();
  wg.add(wind);
  wg.position.copy(at(b.windupStartS, -TRACK.halfWidth + 1));
  g.add(wg);
  // lip post and apex ring
  const lip = new THREE.Group();
  lip.add(post(9, 0.22, m.color));
  lip.position.copy(at(b.lipS, 0));
  g.add(lip);
  if (b.apexS != null) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(3.2, 0.22, 8, 32),
      new THREE.MeshBasicMaterial({ color: m.color, transparent: true, opacity: 0.85, fog: false })
    );
    const ap = at(b.apexS, 0, b.apexHeightM || 8);
    ring.position.copy(ap);
    ring.rotation.y = Math.atan(t.centerXSlope(b.apexS));
    g.add(ring);
  }
  // tier landing zones across the run
  for (const [tier, z] of Object.entries(b.zones || {})) {
    const strip = new THREE.Mesh(
      groundStrip(t, z.s0, z.s1, -TRACK.halfWidth, TRACK.halfWidth, 0.16),
      new THREE.MeshBasicMaterial({ color: BOSS_ZONE_COLORS[tier] || '#ffffff', transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
    );
    g.add(strip);
    const lab = makeLabel(tier, BOSS_ZONE_COLORS[tier] || '#fff', '', 110);
    lab.position.copy(at((z.s0 + z.s1) / 2, TRACK.halfWidth - 2, 1.2));
    lab.scale.multiplyScalar(0.8);
    g.add(lab);
  }
  // landmark placeholder at its real height
  const lm = b.landmark;
  if (lm) {
    const H = lm.heightM || 20;
    const box = new THREE.Mesh(
      new THREE.CylinderGeometry(H * 0.14, H * 0.2, H, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: m.color, wireframe: true, transparent: true, opacity: 0.55, fog: false })
    );
    const base = at(lm.s, lm.u);
    box.position.set(base.x, base.y + H / 2, base.z);
    g.add(box);
    const lab = makeLabel(lm.kind.toUpperCase().replace(/-/g, ' '), m.color, `${H} m landmark`, 420);
    lab.position.set(base.x, base.y + H + 1, base.z);
    g.add(lab);
  }
  const title = makeLabel(`BOSS ${b.n} · ${b.name}`, m.color, `${b.border.replace('>', ' → ')} · ${b.kind}`, 360);
  title.position.copy(at(b.lipS, 0, 10));
  g.add(title);
  g.userData.s0 = b.windupStartS - 20;
  g.userData.s1 = b.runoutEndS + 20;
  return g;
}

export class PreviewOverlays {
  constructor(scene, terrain) {
    this.scene = scene;
    this.terrain = terrain;
    this.root = new THREE.Group();
    this.root.name = 'preview-overlays';
    scene.add(this.root);
    this.groups = {
      line: new THREE.Group(),
      jumps: new THREE.Group(),
      markers: new THREE.Group(),
    };
    for (const g of Object.values(this.groups)) this.root.add(g);
    this.lineMat = fadeNearCamera(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, fog: false, depthWrite: false, side: THREE.DoubleSide }));
    this.labels = [];
  }

  clear() {
    for (const g of Object.values(this.groups)) {
      for (const c of [...g.children]) {
        g.remove(c);
        c.traverse((o) => {
          if (o.geometry) o.geometry.dispose();
          if (o.material && o.material !== this.lineMat) o.material.dispose();
        });
      }
    }
  }

  build(line, markers) {
    this.clear();
    this._buildLine(line);
    this._buildJumps(line);
    this._buildMarkers(markers);
    this.labels = [];
    this.root.traverse((o) => {
      if (o.isSprite) this.labels.push(o);
    });
  }

  /** Labels only within their reading distance of the camera (keeps far-off text from piling up). */
  fadeLabels(camPos, scale = 1) {
    for (const sp of this.labels) {
      sp.getWorldPosition(_lp);
      sp.visible = _lp.distanceTo(camPos) < (sp.userData.maxDist || 320);
      if (!sp.userData.baseScale) sp.userData.baseScale = sp.scale.clone();
      sp.scale.set(sp.userData.baseScale.x * scale, sp.userData.baseScale.y * scale, 1);
    }
  }

  _buildLine(line) {
    const t = this.terrain;
    const cGround = new THREE.Color(LINE_COLORS.ground);
    const cAir = new THREE.Color(LINE_COLORS.air);
    const cGlide = new THREE.Color(LINE_COLORS.glide);
    for (let a = 0; a < line.n - 1; a += CHUNK) {
      const b = Math.min(line.n - 1, a + CHUNK);
      const pts = [];
      const cols = [];
      for (let i = a; i <= b; i += 2) {
        const s = line.s0 + i * line.step;
        pts.push({ x: t.centerX(s) + line.u[i], y: line.y[i], z: -s });
        cols.push(line.mode[i] === MODE_AIR ? cAir : line.mode[i] === MODE_GLIDE ? cGlide : cGround);
      }
      const mesh = new THREE.Mesh(ribbon(pts, 0.6, cols, LINE_LIFT), this.lineMat);
      mesh.renderOrder = 4;
      mesh.userData.s0 = line.s0 + a * line.step;
      mesh.userData.s1 = line.s0 + b * line.step;
      this.groups.line.add(mesh);
    }
  }

  _arc(flight, color, width, opacity) {
    const t = this.terrain;
    const pts = [];
    const cols = [];
    const c = new THREE.Color(color);
    for (let i = 0; i < flight.pts.length; i += 2) {
      const [s, y] = flight.pts[i];
      pts.push({ x: t.centerX(s) + flight.u, y, z: -s });
      cols.push(c);
    }
    const mat = fadeNearCamera(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity, fog: false, depthWrite: false, side: THREE.DoubleSide }));
    const m = new THREE.Mesh(ribbon(pts, width, cols, 0.4), mat);
    m.renderOrder = 5;
    return m;
  }

  _buildJumps(line) {
    const t = this.terrain;
    for (const { jump: j, design } of line.flights) {
      const g = new THREE.Group();
      const color = JUMP_COLORS[j.size] || '#ffb800';
      g.add(this._arc(design, color, 0.55, 0.95));
      // the biome band's slowest and fastest riders: case short / overshoot
      g.add(this._arc(flyJump(t, j, j.biomeBand[0]), '#6ec6ff', 0.3, 0.7));
      g.add(this._arc(flyJump(t, j, j.biomeBand[1]), '#ff6b6b', 0.3, 0.7));
      // landing zones (LANDING_GRADES): knuckle, short, sweet, deep, flat
      const hw = 3.6;
      const zones = [
        [j.knuckleS - 6, j.landS + 1, '#ff3b3b'],
        [j.landS + 1, j.sweet0, '#ffb000'],
        [j.sweet0, j.sweet1, '#2bff88'],
        [j.sweet1, j.landEnd, '#3aa0ff'],
        [j.landEnd, j.landEnd + 14, '#ff3b3b'],
      ];
      for (const [s0, s1, c] of zones) {
        if (s1 <= s0) continue;
        g.add(new THREE.Mesh(
          groundStrip(t, s0, s1, j.u - hw, j.u + hw, 0.14),
          new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.45, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, fog: false })
        ));
      }
      // touchdown dot of the design rider
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 8), new THREE.MeshBasicMaterial({ color, fog: false }));
      dot.position.set(t.centerX(design.touchS) + j.u, t.groundY(design.touchS, j.u) + 0.4, -design.touchS);
      g.add(dot);
      const lab = makeLabel(`${j.size} JUMP`, color, `${j.band[0]}–${j.band[1]} m/s · ${j.airTime.toFixed(1)} s air`, 260);
      lab.position.set(t.centerX(j.lipS) + j.u + 1, t.deckY(j.lipS, j.u) + j.lipH + 3, -j.lipS);
      g.add(lab);
      g.userData.s0 = j.rampS - 40;
      g.userData.s1 = j.exitS + 20;
      this.groups.jumps.add(g);
    }
  }

  _buildMarkers(markers) {
    const t = this.terrain;
    for (const m of markers) {
      if (m.kind === 'jump' || m.kind === 'biome') continue; // jumps draw above; biomes are the sky
      const draw = MARKER_DRAWERS[m.kind];
      let obj = draw ? draw(this, m) : null;
      if (!obj) {
        obj = new THREE.Group();
        const u = m.u ?? 0;
        const lab = makeLabel(m.label, m.color, m.detail ? m.detail.slice(0, 48) : '', 260);
        lab.position.set(t.centerX(m.s) + u, t.deckY(m.s, u) + (m.h ?? 7), -m.s);
        obj.add(lab);
        obj.userData.s0 = m.s - 60;
        obj.userData.s1 = (m.s1 ?? m.s) + 20;
      }
      this.groups.markers.add(obj);
    }
  }

  setVisible(key, on) {
    if (this.groups[key]) this.groups[key].visible = on;
  }

  /** Show only the pieces near the camera's stretch of course. */
  cull(sLo, sHi) {
    for (const g of Object.values(this.groups)) {
      for (const c of g.children) {
        c.visible = c.userData.s1 >= sLo && c.userData.s0 <= sHi;
      }
    }
  }
}
