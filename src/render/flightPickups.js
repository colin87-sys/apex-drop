// APEX DROP — flight pickups for the legacy renderer (plans/flight-paths PLAN 3.2, 8.4).
// Rings, the flare gate and the bullseye are drawn square to the flight path; shards are small
// crystals. Every pickup of the flight exists from the moment the span is built (no pop-in in the
// look-down). Taken rings flash outward for 0.25 s; taken shards shrink away. Instanced: 4 draws.
import * as THREE from 'three';
import { flightFor, flightLine, flightSchedule, flightSec } from '../sim/flight.js';
import { BIOME_DESIGN } from '../sim/grammar.js';
import { VEHICLES } from '../sim/constants.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

// The flight's built obstacles (art/flight/*-build.py, VARIETY.md section 5). Each model has a
// 'Body' and a 'Trim' mesh; the trim is the lit edge, tinted per state here.
const modelCache = new Map();
export const FLIGHT_MODEL_R = { arch: 7 }; // the radius each model was built at
const BRIDGE_SPAN = 40; // the bridge model's span between its posts (art/flight/bridge-build.py)
export function loadFlightModel(name) {
  if (!modelCache.has(name)) {
    const url = `${import.meta.env?.BASE_URL ?? '/'}assets/flight/${name}.glb`;
    modelCache.set(name, typeof document === 'undefined' ? Promise.resolve(null) : new GLTFLoader().loadAsync(url).then((gl) => {
      gl.scene.traverse((o) => {
        if (!o.isMesh) return;
        if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals();
        if (/^Trim/.test(o.name) || /^Trim/.test(o.parent?.name || '')) o.userData.trim = true;
        else o.material.flatShading = true;
      });
      return gl.scene;
    }).catch(() => null));
  }
  return modelCache.get(name);
}

const MAX = 128;
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _sc = new THREE.Vector3();
const _e = new THREE.Euler();
const _line = { h: 0, slope: 0 };
const ZERO = new THREE.Vector3(0, 0, 0);

const COL = {
  ring: new THREE.Color('#38f2ff'),
  next: new THREE.Color('#fff36b'),
  gate: new THREE.Color('#ff9a2e'),
  bull: new THREE.Color('#ff3fa4'),
  shard: new THREE.Color('#9ff7ff'),
  arch: new THREE.Color('#ffb02e'),
  missed: new THREE.Color('#4a6a80'),
  flash: new THREE.Color('#ffffff'),
  taken: new THREE.Color('#7a5a2a'),
};

export class FlightPickups {
  constructor(group) {
    this.group = group;
    const ringGeo = new THREE.TorusGeometry(1, 0.075, 8, 48);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, fog: false });
    this.rings = new THREE.InstancedMesh(ringGeo, ringMat, MAX);
    this.rings.frustumCulled = false;
    this.rings.name = 'flightRings';
    // a soft inner glow disc so a ring reads at distance against snow and sky
    const discGeo = new THREE.RingGeometry(0.9, 1.0, 48);
    const discMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false, toneMapped: false, fog: false });
    this.halos = new THREE.InstancedMesh(discGeo, discMat, MAX);
    this.halos.frustumCulled = false;
    const shardGeo = new THREE.OctahedronGeometry(0.55, 0);
    shardGeo.scale(0.7, 1.25, 0.7);
    const shardMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    this.shards = new THREE.InstancedMesh(shardGeo, shardMat, MAX);
    this.shards.frustumCulled = false;
    this.shards.name = 'flightShards';
    // arches: half rings standing on the surface (fly under them), thicker, with a glow band
    const archGeo = new THREE.TorusGeometry(1, 0.11, 8, 32, Math.PI);
    this.arches = new THREE.InstancedMesh(archGeo, ringMat, 32);
    this.arches.frustumCulled = false;
    this.arches.name = 'flightArches';
    const archHaloGeo = new THREE.RingGeometry(0.86, 1.0, 32, 1, 0, Math.PI);
    this.archHalos = new THREE.InstancedMesh(archHaloGeo, discMat, 32);
    this.archHalos.frustumCulled = false;
    for (const m of [this.rings, this.halos, this.shards, this.arches, this.archHalos]) {
      m.count = 0;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      group.add(m);
    }
    this.archModel = null;
    this._archObjs = [];
    this.bridgeModel = null;
    this._bridgeObjs = [];
    loadFlightModel('bridge-rope').then((m) => {
      this.bridgeModel = m;
      if (m && this.sched) this._buildArchObjs();
    });
    loadFlightModel('arch-ring').then((m) => {
      this.archModel = m;
      if (m && this.sched) this._buildArchObjs();
    });
    this.sched = null;
    this.flash = null; // per pickup: time since taken (seconds), or -1
    this.key = null;
  }

  /** Build for a flight span (all pickups at once). */
  start(terrain, r, key) {
    this.key = key;
    this.terrain = terrain;
    this.r = r;
    this.sched = flightSchedule(r.flight.lap);
    this.flash = new Float32Array(this.sched.length).fill(-1);
    this.state = new Uint8Array(this.sched.length);
    this.pos = this.sched.map((p) => this._place(p));
    this._ringIx = [];
    this._shardIx = [];
    this._archIx = [];
    for (let i = 0; i < this.sched.length; i++) {
      const k = this.sched[i].kind;
      if (k === 'bridge') continue;
      (k === 'shard' ? this._shardIx : k === 'arch' ? this._archIx : this._ringIx).push(i);
    }
    this.arches.count = this.archHalos.count = Math.min(32, this._archIx.length);
    this.rings.count = this.halos.count = Math.min(MAX, this._ringIx.length);
    // landing lane labels (the next biome's own vehicle is the BEST LINE)
    this._clearLabels();
    const home = BIOME_DESIGN[terrain.getBiomeInfo(r.biomeS0 + flightFor(r.flight.lap).biomeLen + 20).biome.id]?.home;
    for (let i = 0; i < this.sched.length; i++) {
      const p = this.sched[i];
      if (p.kind !== 'land') continue;
      const spr = laneLabel(p.veh.toUpperCase(), p.veh === home, VEHICLES[p.veh]?.color || '#ffffff');
      if (!spr) continue;
      const w = this.pos[i];
      spr.position.set(w.x, w.y + p.r + 2.6, w.z);
      this.group.add(spr);
      this._labels.push(spr);
    }
    this.shards.count = Math.min(MAX, this._shardIx.length);
    this._buildArchObjs();
    this._write(0, null);
  }

  /** One built arch per arch pickup, once the model has loaded (the line arch stands in until then). */
  _buildArchObjs() {
    this._clearArchObjs();
    if (this.bridgeModel) {
      for (let i = 0; i < this.sched.length; i++) {
        const p = this.sched[i];
        if (p.kind !== 'bridge') continue;
        const o = this.bridgeModel.clone();
        const trims = [];
        o.traverse((m) => {
          if (!m.isMesh || !m.userData.trim) return;
          m.material = new THREE.MeshBasicMaterial({ color: COL.arch, toneMapped: false });
          trims.push(m.material);
        });
        const w = this.pos[i];
        o.position.set(w.x, w.y, w.z);
        o.rotation.set(w.pitch, 0, 0);
        // posts 3 m into the walls (they lean out above the floor); the ledges sink into the rock
        o.scale.set((2 * (p.w + 3)) / BRIDGE_SPAN, 1, 1);
        o.name = 'flightBridgeModel';
        o.userData.trims = trims;
        o.userData.i = i;
        this.group.add(o);
        this._bridgeObjs.push(o);
      }
    }
    if (!this.archModel) return;
    for (const i of this._archIx) {
      const o = this.archModel.clone();
      const trims = [];
      o.traverse((m) => {
        if (!m.isMesh || !m.userData.trim) return;
        m.material = new THREE.MeshBasicMaterial({ color: COL.arch, toneMapped: false });
        trims.push(m.material);
      });
      const w = this.pos[i];
      const p = this.sched[i];
      const k = p.r / FLIGHT_MODEL_R.arch;
      o.position.set(w.x, w.y, w.z);
      // a wall arch lies on its side, standing out of that wall (+u is +x: its feet on the wall,
      // the opening toward the canyon)
      o.rotation.set(w.pitch, 0, p.side ? (p.side * Math.PI) / 2 : 0);
      o.scale.setScalar(k);
      o.name = 'flightArchModel';
      o.userData.trims = trims;
      this.group.add(o);
      this._archObjs.push(o);
    }
  }

  _clearArchObjs() {
    for (const o of [...this._archObjs, ...(this._bridgeObjs || [])]) {
      this.group.remove(o);
      for (const m of o.userData.trims) m.dispose();
    }
    this._archObjs = [];
    this._bridgeObjs = [];
  }

  _landCol(veh) {
    return (this._lc ||= {})[veh] ||= new THREE.Color(VEHICLES[veh]?.color || '#ffffff');
  }

  _clearLabels() {
    for (const l of this._labels || []) {
      this.group.remove(l);
      l.material.map.dispose();
      l.material.dispose();
    }
    this._labels = [];
  }

  clear() {
    this._clearLabels();
    this._clearArchObjs();
    this.sched = null;
    this.key = null;
    this.rings.count = this.halos.count = this.shards.count = 0;
    this.arches.count = this.archHalos.count = 0;
  }

  /** World position and path pitch of a pickup. */
  _place(p) {
    const T = this.terrain;
    const b0 = this.r.biomeS0;
    const lap = this.r.flight.lap;
    const s = b0 + p.x;
    const line = flightLine(p.x, lap, _line);
    const h = line.h + p.off * flightSec(p.x, lap);
    const wp = T.toDeckWorld(s, p.u, h);
    const gw = T.baseYSlope(s) + line.slope;
    return { x: wp.x, y: wp.y, z: wp.z, pitch: Math.atan(gw) };
  }

  update(game, dt) {
    if (!this.sched) return;
    const fl = game.fl && game.fl.r === this.r ? game.fl : null;
    // pick up state changes from the sim (collected 1, missed 2)
    if (fl) {
      for (let i = 0; i < this.sched.length; i++) {
        const g = fl.got[i];
        if (g !== this.state[i]) {
          this.state[i] = g;
          if (g === 1) this.flash[i] = 0;
        }
      }
    }
    for (let i = 0; i < this.flash.length; i++) if (this.flash[i] >= 0) this.flash[i] += Math.max(0, dt);
    this._write(game.time, fl);
  }

  _write(time, fl) {
    let next = -1;
    if (fl) for (let i = fl.pkNext; i < this.sched.length; i++) if (!fl.got[i] && this.sched[i].kind !== 'shard' && this.sched[i].kind !== 'land') { next = i; break; }
    this._ringIx.forEach((i, k) => {
      if (k >= MAX) return;
      const p = this.sched[i], w = this.pos[i];
      let s = p.r;
      const f = this.flash[i];
      if (this.state[i] === 1) s = f < 0.25 ? p.r * (1 + 2.2 * f) : 0; // flash outward, then gone
      _e.set(w.pitch, 0, 0);
      _q.setFromEuler(_e);
      _p.set(w.x, w.y, w.z);
      if (s <= 0) _m.compose(_p, _q, ZERO);
      else _m.compose(_p, _q, _sc.set(s, s, p.kind === 'ring' ? 1 : 1.6));
      this.rings.setMatrixAt(k, _m);
      this.halos.setMatrixAt(k, _m);
      const c = p.kind === 'land' ? (this.state[i] === 2 ? COL.missed : this._landCol(p.veh)) : this.state[i] === 2 ? COL.missed : i === next ? COL.next : COL[p.kind] || COL.ring;
      this.rings.setColorAt(k, c);
      this.halos.setColorAt(k, c);
    });
    for (const o of this._bridgeObjs) {
      const i = o.userData.i, f = this.flash[i];
      const c = this.state[i] === 2 ? COL.missed : this.state[i] === 1 ? (f < 0.3 ? COL.flash : COL.taken) : i === next ? COL.next : COL.arch;
      for (const m of o.userData.trims) m.color.copy(c);
    }
    const built = this._archObjs.length > 0;
    this._archIx.forEach((i, k) => {
      if (k >= 32) return;
      if (built) {
        // the arch stays standing: its lit edge flashes white when you pass, then dims
        const f = this.flash[i];
        const c = this.state[i] === 2 ? COL.missed : this.state[i] === 1 ? (f < 0.3 ? COL.flash : COL.taken) : i === next ? COL.next : COL.arch;
        for (const m of this._archObjs[k].userData.trims) m.color.copy(c);
        this.arches.setMatrixAt(k, _m.compose(_p.set(0, 0, 0), _q.identity(), ZERO));
        this.archHalos.setMatrixAt(k, _m);
        return;
      }
      const p = this.sched[i], w = this.pos[i];
      let sc = p.r;
      const f = this.flash[i];
      if (this.state[i] === 1) sc = f < 0.25 ? p.r * (1 + 1.6 * f) : 0;
      _e.set(w.pitch, 0, p.side ? (p.side * Math.PI) / 2 : 0);
      _q.setFromEuler(_e);
      _p.set(w.x, w.y, w.z);
      if (sc <= 0) _m.compose(_p, _q, ZERO);
      else _m.compose(_p, _q, _sc.set(sc, sc, 1.6));
      this.arches.setMatrixAt(k, _m);
      this.archHalos.setMatrixAt(k, _m);
      const c = this.state[i] === 2 ? COL.missed : i === next ? COL.next : COL.arch;
      this.arches.setColorAt(k, c);
      this.archHalos.setColorAt(k, c);
    });
    this._shardIx.forEach((i, k) => {
      if (k >= MAX) return;
      const w = this.pos[i];
      const f = this.flash[i];
      let s = 1;
      if (this.state[i] === 1) s = f < 0.2 ? 1 - f / 0.2 : 0;
      _e.set(0, time * 2.4 + i, 0);
      _q.setFromEuler(_e);
      _p.set(w.x, w.y + Math.sin(time * 3 + i) * 0.12, w.z);
      _m.compose(_p, _q, s > 0 ? _sc.set(s, s, s) : ZERO);
      this.shards.setMatrixAt(k, _m);
      this.shards.setColorAt(k, COL.shard);
    });
    for (const m of [this.rings, this.halos, this.shards, this.arches, this.archHalos]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }
}

/** A lane label sprite: the vehicle's name in its colour, with BEST LINE over the best one. */
function laneLabel(text, best, color) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext && c.getContext('2d');
  if (!g) return null;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 8;
  g.strokeStyle = 'rgba(0,0,0,0.85)';
  if (best) {
    g.font = '900 30px system-ui, sans-serif';
    g.fillStyle = '#fff36b';
    g.strokeText('\u2605 BEST LINE', 128, 30);
    g.fillText('\u2605 BEST LINE', 128, 30);
  }
  g.font = '900 52px system-ui, sans-serif';
  g.fillStyle = color;
  g.strokeText(text, 128, 84);
  g.fillText(text, 128, 84);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, toneMapped: false, fog: false }));
  spr.scale.set(8, 4, 1);
  spr.name = 'flightLaneLabel';
  return spr;
}
