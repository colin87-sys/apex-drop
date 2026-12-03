// APEX DROP — flight biome scenery for the legacy renderer (plans/flight-paths/PLAN.md section 9).
//
// Owns everything the flight draws: one static terrain for the flight span (the cliff, the face,
// the pull-out and the slipstream floor) that replaces the moving terrain ribbon there, and the
// sky fade. Built in chunks while the rider is still far before the biome (at most one chunk per
// frame, so nothing pops), removed behind the camera after touchdown. Deterministic: no random
// numbers, every shape is a function of (s, u).

import * as THREE from 'three';
import { TRACK } from '../sim/constants.js';
import { flightSky } from './vista.js';
import { FlightPickups } from './flightPickups.js';
import { TIER_COLORS } from './bossScenery.js';
import { CANYON, FLIGHT_DESIGN, FLIGHT_LANDING, FLIGHT_TIERS, tierTouch, FLIGHT_CAVE, FLIGHT_OVERHANG, FLIGHT_DRIFT, flightCave, flightCorridor, flightDrift, flightDrifts, flightLine, groundBandPhase, flightSchedule, flightSec } from '../sim/flight.js';

const OVERLAP = 30; // the flight terrain runs this far under the ribbon at each end
const BLEND = 60; // the ribbon hides from here before the lip to here after touchdown
const BUILD_AHEAD = 1500; // start building this far before the lip
const DROP_BEHIND = 300; // remove this far after touchdown
const CHUNK = 240; // metres of flight terrain per chunk (frustum culling per chunk)
const LANE_U = [-60, -54, -48, -42, -36, -30, -24, -18, -12, -6, 0, 6, 12, 18, 24, 30, 36, 42, 48, 54, 60];
const WING_U = [56, 64, 74, 86, 100, 118, 140, 166, 196, 232, 274, 322, 400, 520, 680, 880, 1120, 1400, 1700];
const VALLEY = 1500; // the valley floor runs on past touchdown (under the next biome's ribbon)
const RANGE_U = 2300; // far ranges stand this far either side of the lane
const SKY_FADE = 0.5; // per second (2 s fades)
export const SKY_RISE = [0.3, 1.2]; // s after the lip: the rings sink while the rider rises
// The run-in kicker (FEEL 2.2): built 36 m wide, the lip painted, masts every 8 m along it
// Peaks behind the lip on the run-in: metres beyond it, and foot and crest over the lip top
export const BACKDROP = { dist: 360, foot: -220, crest: 26, jag: 46, sink: 320 };
/** The landing zones (FEEL 6.2): paint across the lane, flag lines down each side. */
export const ZONES = { half: 58, poleU: [36, 52], poleH: 9, flagEvery: 10, flagW: 1.7, flagH: 5, signU: 46, signW: 16, signH: 5.5, signY: 3, dim: 0.3, lit: 0.95, idle: 0.8 };
export const KICKER = { half: 18, step: 0.5, band: 1.2, chevron: 5, chevronL: 3.2, chevronW: 5.5, masts: [8, 16, 24], mastH: 7 };

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x) => { const k = clamp01(x); return k * k * (3 - 2 * k); };
const fract = (x) => x - Math.floor(x);
/** Cheap deterministic value noise in [0, 1] on a lattice (two octaves are enough for ribs). */
function hash2(i, j) {
  return fract(Math.sin(i * 127.1 + j * 311.7) * 43758.5453);
}
function vnoise(x, y) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const fx = x - i;
  const fy = y - j;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(i, j);
  const b = hash2(i + 1, j);
  const c = hash2(i, j + 1);
  const d = hash2(i + 1, j + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

/**
 * Rock and ice for the wall and the face (PLAN 9): the ribbon's snow material, plus, where the
 * ground is steep (the per-vertex `steep` attribute), banded strata by world height, thin snow
 * ledges along the strata and ice streaks down the fall line, all in the fragment shader so they
 * are sharp at any mesh resolution and never stretch with the slope.
 */
function flightRockMaterial(world) {
  const mat = new THREE.MeshStandardMaterial({
    map: world.terrainTex,
    bumpMap: world.terrainBump,
    bumpScale: 0.18,
    roughness: 0.78,
    metalness: 0.02,
    vertexColors: true,
  });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float steep;\nattribute float lat;\nattribute float band;\nvarying float vSteep;\nvarying float vLat;\nvarying float vBand;\nvarying vec3 vFW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvSteep = steep;\nvLat = lat;\nvBand = band;\nvFW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying float vSteep;
varying float vLat;
varying float vBand;
varying vec3 vFW;
float fh21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float fn2(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(fh21(i), fh21(i + vec2(1.0, 0.0)), u.x), mix(fh21(i + vec2(0.0, 1.0)), fh21(i + vec2(1.0, 1.0)), u.x), u.y);
}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
float fRock = smoothstep(0.6, 1.2, vSteep);
diffuseColor.rgb = mix(diffuseColor.rgb, diffuse, fRock * 0.85);`)
      .replace('#include <color_fragment>', `#include <color_fragment>
if (fRock > 0.001) {
  float wob = fn2(vFW.xz * vec2(0.006, 0.002)) * 3.0 + fn2(vFW.xz * vec2(0.03, 0.01)) * 0.6;
  float yb = vFW.y * 0.07 + wob;
  float strata = clamp(0.5 + 0.35 * sin(yb * 1.7) + 0.25 * sin(yb * 4.3 + 1.3) + 0.25 * (fn2(vFW.xz * vec2(0.04, 0.015)) - 0.5), 0.0, 1.0);
  vec3 rockA = vec3(0.105, 0.125, 0.165);
  vec3 rockB = vec3(0.032, 0.040, 0.058);
  vec3 rock = mix(rockA, rockB, strata);
  // crack lines at the band edges
  rock *= 1.0 - 0.35 * smoothstep(0.93, 0.99, sin(yb * 1.7 + 0.4));
  // close-up grain: fine bedding lines and grit, so the face streams past at speed
  float fine = sin(vFW.y * 1.9 + fn2(vFW.xz * vec2(0.08, 0.03)) * 6.0);
  rock *= 0.9 + 0.1 * smoothstep(-0.2, 0.9, fine) + 0.12 * (fn2(vFW.xz * 0.45 + vFW.y * 0.3) - 0.5);
  // gullies down the fall line: the face reads as rock, not as rippling water
  float gully = fn2(vec2(vFW.x * 0.045, vFW.y * 0.004)) * 0.7 + fn2(vec2(vFW.x * 0.16, vFW.y * 0.012)) * 0.3;
  rock *= 0.62 + 0.62 * gully;
  // ice streaks down the fall line
  float ice = smoothstep(0.72, 0.9, fn2(vec2(vFW.x * 0.16, vFW.y * 0.025))) * smoothstep(0.3, 0.6, fn2(vFW.xz * 0.01 + 3.0));
  rock = mix(rock, vec3(0.20, 0.36, 0.52), ice * 0.8);
  // snow on the ledges: thin bands along the strata, broken along their length
  float ledge = smoothstep(0.95, 0.99, sin(yb * 1.7 + 2.2)) * smoothstep(0.6, 0.75, fn2(vFW.xz * vec2(0.04, 0.008) + 9.0)) * smoothstep(0.35, 0.6, gully);
  rock = mix(rock, vec3(0.78, 0.84, 0.92), ledge * 0.9);
  diffuseColor.rgb = mix(diffuseColor.rgb, rock, fRock);
}
// the valley below the face: pine forest in drifts away from the lane, for scale from far above
vec2 fw = vFW.xz * 0.009 + vec2(fn2(vFW.xz * 0.004), fn2(vFW.xz * 0.004 + 7.0)) * 2.2;
float fN = fn2(fw) * 0.65 + fn2(fw * 3.1 + 2.0) * 0.35;
float fForest = smoothstep(0.5, 0.58, fN) * smoothstep(36.0 + 60.0 * fn2(vFW.xz * 0.01), 100.0, vLat) * (1.0 - fRock);
if (fForest > 0.001) {
  float trees = smoothstep(0.35, 0.75, fn2(vFW.xz * 0.6));
  vec3 forest = mix(vec3(0.012, 0.03, 0.034), vec3(0.32, 0.4, 0.46), trees * 0.35);
  diffuseColor.rgb = mix(diffuseColor.rgb, forest, fForest * 0.9);
}
// groomed snow (FEEL 2.2): corduroy along the direction of travel and soft drifts, so no stretch
// of snow reads as one flat colour
float snowK = (1.0 - fRock) * (1.0 - fForest);
float cord = 0.5 + 0.5 * sin(vFW.x * 5.2 + fn2(vFW.xz * vec2(0.3, 0.02)) * 3.0);
float blot = fn2(vFW.xz * vec2(0.09, 0.05)) * 0.5 + fn2(vFW.xz * vec2(0.025, 0.012) + 5.0) * 0.5;
// grooming lanes a piste-basher wide (4 m), each a slightly different shade
float lane = fn2(vec2(floor(vFW.x / 4.0), 3.0));
diffuseColor.rgb *= 1.0 - snowK * (0.08 * cord + 0.16 * blot + 0.07 * lane);
// speed (FEEL 4.2 B), from the top of the face on and inside the lane: streaks along the
// direction of travel (a 25% swing) and bands across it, closing from 40 m to 16 m apart
float inLane = smoothstep(0.02, 0.3, vBand) * (1.0 - smoothstep(34.0, 46.0, vLat));
if (inLane > 0.001) {
  float streak = fn2(vec2(vFW.x * 0.55, vFW.z * 0.006)) * 0.6 + fn2(vec2(vFW.x * 2.1, vFW.z * 0.02)) * 0.4;
  diffuseColor.rgb *= 1.0 - inLane * 0.3 * smoothstep(0.25, 0.8, streak);
  float bp = fract(vBand);
  float kind = mod(floor(vBand), 3.0);
  float wob = 0.03 * sin(vFW.x * 0.15 + floor(vBand) * 1.7);
  float line = smoothstep(0.0, 0.025, bp + wob) * (1.0 - smoothstep(0.075, 0.11, bp + wob));
  vec3 bandC = kind < 0.5 ? vec3(0.30, 0.55, 0.80) : kind < 1.5 ? diffuseColor.rgb * 0.45 : mix(vec3(0.80, 0.86, 0.94), vec3(0.06, 0.08, 0.11), 1.0 - fRock);
  diffuseColor.rgb = mix(diffuseColor.rgb, bandC, inLane * line * 0.75);
}`);
  };
  mat.customProgramCacheKey = () => 'flightRock4';
  return mat;
}

/**
 * Sky fade (T16): the camera-attached cloud sea and mountain rings stand behind the lip on the
 * run-in (FEEL 2.2 step 5: something blue above the lip, not white on white) and sink during the
 * rise, from 0.3 s to 1.2 s after the lip at the float pace, before the look-down. They come back
 * in over 2 s after touchdown. Returns the new hide value (0..1); it never falls mid-flight.
 */
export function stepFlightSky(hide, s, r, dt) {
  if (r && s >= r.s0 && s <= r.s1) {
    const p = FLIGHT_DESIGN.floatPace;
    const t = smooth((s - r.s0 - SKY_RISE[0] * p) / ((SKY_RISE[1] - SKY_RISE[0]) * p));
    return dt > 0 ? Math.max(hide, t) : t;
  }
  const k = Math.min(1, SKY_FADE * Math.max(0, dt));
  let h = dt > 0 ? hide + Math.max(-k, Math.min(k, -hide)) : 0;
  if (h < 1e-4) h = 0;
  return h;
}

/** A zone's paint: the tier colour, white edge lines, its name across the middle. */
function zoneTexture(tier, sign = false) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 384;
  const g = c.getContext && c.getContext('2d');
  if (!g) return null;
  const col = '#' + TIER_COLORS[tier].toString(16).padStart(6, '0');
  if (sign) {
    // the sign board: the tier colour, a white frame, the name
    c.height = 176;
    g.fillStyle = col;
    g.fillRect(0, 0, 512, 176);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 14;
    g.strokeRect(7, 7, 498, 162);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '900 104px system-ui, sans-serif';
    g.lineWidth = 12;
    g.strokeStyle = 'rgba(10,20,40,0.9)';
    g.strokeText(tier, 256, 92);
    g.fillStyle = '#ffffff';
    g.fillText(tier, 256, 92);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  g.fillStyle = col;
  g.globalAlpha = 0.7;
  g.fillRect(0, 0, 512, 384);
  g.globalAlpha = 1;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 512, 18);
  g.fillRect(0, 366, 512, 18);
  g.fillStyle = col;
  g.fillRect(0, 18, 512, 14);
  g.fillRect(0, 352, 512, 14);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '900 120px system-ui, sans-serif';
  g.lineWidth = 14;
  g.strokeStyle = 'rgba(10,20,40,0.85)';
  g.strokeText(tier, 256, 192);
  g.fillStyle = '#ffffff';
  g.fillText(tier, 256, 192);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export class FlightScenery {
  constructor(root, world) {
    this.root = root;
    this.world = world;
    this.group = new THREE.Group();
    this.group.name = 'flight';
    this.root.add(this.group);
    this.pickups = new FlightPickups(this.group);
    this.span = null; // { key, lip, touch, a0, a1, chunks: [], next }
    this.hideRange = null; // [s0, s1] where the ribbon must not draw
    this._skyTarget = 0;
    this.mat = flightRockMaterial(world);
    this._c = new THREE.Color();
    this._snow = new THREE.Color('#e9f5ff');
    this._snowShade = new THREE.Color('#c4dcf2');
    this._rock = new THREE.Color('#4d5d72');
    this._rockDark = new THREE.Color('#2f3a4c');
    this._ice = new THREE.Color('#8fc4e8');
    this._forest = new THREE.Color('#25403f');
  }

  /** The flight span the rider is in or approaching, or null. */
  _spanFor(terrain, s) {
    if (!terrain.flight) return null;
    const lap = terrain.layout.lapOf(Math.max(0, s));
    for (const l of [lap, lap + 1]) {
      const r = terrain.planner.plan(l).rift;
      if (!r || !r.flight) continue;
      if (s >= r.s0 - BUILD_AHEAD && s <= r.s1 + DROP_BEHIND) return r;
    }
    return null;
  }

  update(game, dt) {
    const terrain = this.world.terrain;
    const s = game.s;
    const r = this._spanFor(terrain, s);
    const key = r ? `${terrain.seed}:${r.s0}` : null;
    if (this.span && (!r || this.span.key !== key || this.span.terrain !== terrain)) this.clear();
    if (r && !this.span) {
      this._start(terrain, r, key);
      this.pickups.start(terrain, r, key);
    }
    if (this.span) this.pickups.update(game, dt);
    if (this.span) {
      // Build one chunk per frame until the span is done
      // (a staged shot updates with dt 0: build everything at once)
      if (dt <= 0) while (!this.span.done) this._buildChunk();
      else if (!this.span.done) this._buildChunk();
      if (this.span.done && !this.span.ranges) this._buildRanges();
      this.hideRange = this.span.done ? [r.s0 - BLEND, r.s1 + BLEND] : null;
    } else {
      this.hideRange = null;
    }
    flightSky.hide = stepFlightSky(flightSky.hide, s, r, dt);
    if (this.span) this._litZones(game.fl ? game.fl.tier || null : this._zoneLit || null);
    const bd = this.span && this.span.backdrop;
    if (bd) {
      // sinks with the rings during the rise, and stays down for the rest of the flight
      const h = s >= this.span.lip ? flightSky.hide : 0;
      bd.position.y = -BACKDROP.sink * h;
      bd.visible = h < 0.999 && s < this.span.touch;
    }
  }

  clear() {
    this.pickups.clear();
    if (!this.span) return;
    for (const m of [...this.span.chunks, ...(this.span.rangeMeshes || [])]) {
      this.group.remove(m);
      m.traverse((o) => o.geometry && o.geometry.dispose());
    }
    for (const m of Object.values(this._zoneMat || {})) {
      if (m.band.map) m.band.map.dispose();
      m.band.dispose();
      m.flag.dispose();
      if (m.sign.map) m.sign.map.dispose();
      m.sign.dispose();
    }
    this._zoneMat = null;
    this._zoneLit = undefined;
    this.span = null;
    this.hideRange = null;
  }

  _start(terrain, r, key) {
    const lip = r.s0;
    const threadX = flightSchedule(r.flight.lap).find((p) => p.kind === 'bull')?.x ?? 0;
    const touch = r.s1;
    const a0 = lip - BLEND - OVERLAP;
    const a1 = touch + BLEND + OVERLAP;
    // Row positions: 2 m over the Edge, 3 m over the pull-out, 6 m elsewhere
    const F = r.flight;
    const b0 = r.biomeS0;
    const rows = [];
    const pull0 = b0 + (F.pull0 ?? 0);
    const pull1 = b0 + (F.pull1 ?? 0);
    for (let x = a0; x < a1; ) {
      rows.push(x);
      const step = x > lip - 8 && x < lip + 100 ? 2 : x > pull0 - 10 && x < pull1 + 10 ? 3 : 6;
      x += step;
    }
    rows.push(a1);
    // past the span the valley floor runs on, coarse, under the next biome's ribbon
    for (let x = a1 + 24; x <= touch + VALLEY; x += 24) rows.push(x);
    // Arc length along the centre (texture runs along the surface, not stretched by the slope)
    const arc = new Float64Array(rows.length);
    for (let i = 1; i < rows.length; i++) {
      const dy = terrain.groundY(rows[i], 0) - terrain.groundY(rows[i - 1], 0);
      arc[i] = arc[i - 1] + Math.hypot(rows[i] - rows[i - 1], dy);
    }
    this.span = { key, terrain, lip, touch, a0, a1, rows, arc, chunks: [], next: 0, done: false, ranges: false, r, threadX };
  }

  /** Height of the flight terrain at (s, u): the lane is the sim's ground, the wings fall away. */
  heightAt(s, u) {
    const au = Math.abs(u);
    if (au <= 60) return this._laneY(s, u);
    // Wings: the edge of the lane, then the face continues sideways as one massif (a base-jump
    // wall, not a spine): a gentle fall, buttress ribs running down the fall line
    const edge = this._laneY(s, Math.sign(u) * 60);
    const d = au - 60;
    const fall = 0.05 * d;
    const rib = (vnoise(u * 0.022 + 11, s * 0.0035) - 0.45) * 26 + (vnoise(u * 0.06 - 3, s * 0.01) - 0.5) * 8;
    // ribs on the face; the valley floor stays gentle
    const ribK = clamp01((d - 10) / 90) * clamp01((Math.abs(this.span.terrain.baseYSlope(s)) - 0.4) / 0.8);
    return edge - fall + rib * ribK - 0.3 * clamp01(d / 4);
  }

  /** The lane strip (|u| <= 60): the sim's ground in the span, the ribbon's look at each end. */
  _laneY(s, u) {
    const sp = this.span;
    const terrain = sp.terrain;
    const au = Math.abs(u);
    const kIn = smooth((s - (sp.lip - BLEND - OVERLAP)) / (BLEND + OVERLAP));
    const kOut = smooth(((sp.touch + BLEND + OVERLAP) - s) / (BLEND + OVERLAP));
    const k = Math.min(kIn, kOut);
    let y = terrain.groundY(s, u);
    if (k < 1 && au > TRACK.halfWidth) y += this._ribbonHill(s, u) * (1 - k);
    // under the ribbon in the overlaps (the ribbon wins there), and further under past the span
    // (sinking 2.5 m within 12 m: two surfaces 0.15 m apart cross wherever the moving ribbon's
    // slices resample the slope, and the crossings shimmer)
    if (s < sp.lip - BLEND) y -= 0.15 + 2.35 * smooth(((sp.lip - BLEND) - s) / 12);
    else if (s > sp.touch + BLEND) y -= 0.15 + 2.35 * smooth((s - (sp.touch + BLEND)) / 12);
    return y;
  }

  /** The ribbon's own flank hill offset (world.js _updateTerrainRibbon), so the joins match. */
  _ribbonHill(s, u) {
    const absU = Math.abs(u);
    if (absU <= TRACK.halfWidth) return 0;
    const out = absU - TRACK.halfWidth;
    const hillWave = Math.sin(s * 0.02 + u * 0.09) * 3.8 + Math.cos(s * 0.011 - u * 0.06) * 2.8;
    return Math.min(5.5, out * 0.22) + hillWave * Math.min(1, out / 14) - Math.max(0, out - 24) * 0.16;
  }

  /** Vertex colour: the ribbon's snow colours (rock and ice are drawn by the material). */
  _colour(s, u, terrain, out) {
    const b = terrain.getBiomeInfo(Math.min(s, this.span.touch + BLEND + OVERLAP));
    out.set(b.biome.groundBase).lerp(this._c.set(b.nextBiome.groundBase), b.blend);
    const wall = this._ice.set(b.biome.wallColor).lerp(this._c.set(b.nextBiome.wallColor), b.blend);
    const au = Math.abs(u);
    // the ribbon's edge shading near the ends, a wide open lane in the span
    const sp = this.span;
    const kIn = smooth((s - (sp.lip - BLEND - OVERLAP)) / (BLEND + OVERLAP));
    const kOut = smooth(((sp.touch + BLEND + OVERLAP) - s) / (BLEND + OVERLAP));
    const k = Math.min(kIn, kOut);
    // (in the span the snow runs right across: a lane-wide band of different colour read as a road)
    const edge = TRACK.halfWidth - 2 + (4000 - TRACK.halfWidth) * k;
    const mixW = au > edge ? Math.min(1, (au - edge) / 18) : 0;
    out.lerp(wall, mixW);
    if (k < 1 && au > 14.2 && au < 17.2) out.setRGB(out.r * 0.9, out.g * 0.94, Math.min(1, out.b * 1.05));
    return out;
  }

  _buildChunk() {
    const sp = this.span;
    const terrain = sp.terrain;
    const i0 = sp.next;
    let i1 = i0;
    while (i1 < sp.rows.length - 1 && sp.rows[i1] - sp.rows[i0] < CHUNK) i1++;
    sp.next = i1;
    const nR = i1 - i0 + 1;
    const cols = [...WING_U.map((x) => -x).reverse(), ...LANE_U.slice(1, -1), ...WING_U];
    // lane columns -60..60 meet the wing columns at +-56..64 (wings start under the lane edge)
    const nC = cols.length;
    const pos = new Float32Array(nR * nC * 3);
    const nor = new Float32Array(nR * nC * 3);
    const col = new Float32Array(nR * nC * 3);
    const uv = new Float32Array(nR * nC * 2);
    const st = new Float32Array(nR * nC);
    const lat = new Float32Array(nR * nC);
    const band = new Float32Array(nR * nC);
    const c = new THREE.Color();
    const e = 0.75;
    for (let a = 0; a < nR; a++) {
      const s = sp.rows[i0 + a];
      const cx = terrain.centerX(s);
      for (let b = 0; b < nC; b++) {
        const u = cols[b];
        const y = this.heightAt(s, u);
        const k = a * nC + b;
        pos[k * 3] = cx + u;
        pos[k * 3 + 1] = y;
        pos[k * 3 + 2] = -s;
        const hs = (this.heightAt(s + e, u) - this.heightAt(s - e, u)) / (2 * e);
        const hu = (this.heightAt(s, u + e) - this.heightAt(s, u - e)) / (2 * e);
        const inv = 1 / Math.hypot(hu, 1, hs);
        nor[k * 3] = -hu * inv;
        nor[k * 3 + 1] = inv;
        nor[k * 3 + 2] = hs * inv;
        const steep = Math.hypot(hs, hu);
        st[k] = steep;
        lat[k] = Math.abs(u);
        band[k] = s <= sp.touch ? groundBandPhase(sp.r.flight.lap, s - sp.r.biomeS0) : 0;
        this._colour(s, u, terrain, c);
        col[k * 3] = c.r;
        col[k * 3 + 1] = c.g;
        col[k * 3 + 2] = c.b;
        uv[k * 2] = (u + 44) / 28;
        uv[k * 2 + 1] = (sp.a0 + sp.arc[i0 + a]) / 42;
      }
    }
    const idx = [];
    for (let a = 0; a < nR - 1; a++) {
      for (let b = 0; b < nC - 1; b++) {
        const p = a * nC + b;
        const q = p + 1;
        const r = p + nC;
        const t = r + 1;
        idx.push(p, q, t, p, t, r);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setAttribute('steep', new THREE.BufferAttribute(st, 1));
    geo.setAttribute('lat', new THREE.BufferAttribute(lat, 1));
    geo.setAttribute('band', new THREE.BufferAttribute(band, 1));
    geo.setIndex(idx);
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
    const m = new THREE.Mesh(geo, this.mat);
    m.receiveShadow = true;
    m.name = 'flightTerrain';
    m.matrixAutoUpdate = false;
    this.group.add(m);
    sp.chunks.push(m);
    if (sp.next >= sp.rows.length - 1) sp.done = true;
  }

  /**
   * Far ranges fixed in the world: jagged peaks either side of the valley and across its far end,
   * so the look-down has a valley to fall into and the slipstream a funnel that is far away.
   */
  _buildRanges() {
    const sp = this.span;
    const terrain = sp.terrain;
    const pos = [];
    const col = [];
    const idx = [];
    const snow = new THREE.Color('#eef4fb');
    const rock = new THREE.Color('#3d4c63');
    const rock2 = new THREE.Color('#566a86');
    const c = new THREE.Color();
    const footY = (s) => terrain.groundY(Math.min(s, sp.touch + VALLEY), 0) - 60;
    // A strip of jagged peaks: rows of points across the range (foot .. crest .. back), columns along it
    const strip = (cols, rowAt) => {
      const nRow = 5;
      const base = pos.length / 3;
      for (let a = 0; a < cols.length; a++) {
        for (let r = 0; r < nRow; r++) {
          const p = rowAt(cols[a], r / (nRow - 1));
          pos.push(p[0], p[1], p[2]);
          const t = p[3];
          c.copy(rock).lerp(rock2, vnoise(cols[a] * 0.01, r * 1.7));
          c.lerp(snow, smooth((t - 0.6) / 0.18));
          col.push(c.r, c.g, c.b);
        }
      }
      for (let a = 0; a < cols.length - 1; a++) {
        for (let r = 0; r < nRow - 1; r++) {
          const p = base + a * nRow + r;
          const q = p + nRow;
          idx.push(p, q, p + 1, q, q + 1, p + 1);
        }
      }
    };
    // height profile across a range: t 0 foot (inner), 0.5 crest, 1 back
    const prof = (t, H, jag) => {
      const up = t <= 0.5 ? smooth(t / 0.5) ** 1.6 : 1 - 0.55 * smooth((t - 0.5) / 0.5);
      return H * up * (t > 0.3 && t < 0.7 ? 1 + jag : 1);
    };
    for (const side of [-1, 1]) {
      const cols = [];
      for (let x = sp.lip - 900; x <= sp.touch + VALLEY + 300; x += 55) cols.push(x);
      strip(side > 0 ? cols : [...cols].reverse(), (x, t) => {
        const H = 360 + 520 * vnoise(x * 0.0032 + side * 13, 3.1) + 220 * vnoise(x * 0.011 + side * 7, 8.7);
        const jag = (vnoise(x * 0.03 + side, t * 4) - 0.5) * 0.35;
        const cx = terrain.centerX(Math.min(x, sp.touch + VALLEY));
        const u = side * (RANGE_U - 700 + 1400 * t + 160 * (vnoise(x * 0.005, side * 5) - 0.5));
        const y = footY(x) + prof(t, H, jag);
        return [cx + u, y, -x, (y - footY(x)) / (360 + 520 + 220)];
      });
    }
    {
      const x0 = sp.touch + VALLEY - 100;
      const cx = terrain.centerX(x0);
      const cols = [];
      for (let u = -RANGE_U - 900; u <= RANGE_U + 900; u += 70) cols.push(u);
      strip(cols, (u, t) => {
        const H = 480 + 640 * vnoise(u * 0.003 + 31, 1.7) + 200 * vnoise(u * 0.012, 2.2);
        const jag = (vnoise(u * 0.03, t * 4 + 9) - 0.5) * 0.35;
        const y = footY(x0) + prof(t, H, jag);
        return [cx + u, y, -(x0 + 1100 * t), (y - footY(x0)) / 1320];
      });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    if (!this.rangeMat) this.rangeMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    const m = new THREE.Mesh(geo, this.rangeMat);
    m.name = 'flightRanges';
    m.matrixAutoUpdate = false;
    this.group.add(m);
    sp.rangeMeshes = [m, ...this._buildLandmarks()];
    sp.ranges = true;
  }

  /**
   * The kicker (FEEL 2.2) and the ICE GATE at the thread (two ice pillars outside the lane and a lintel high over it:
   * a 66 m by 30 m opening, nothing solid inside the lane).
   */
  _buildLandmarks() {
    const sp = this.span;
    const terrain = sp.terrain;
    const r = sp.r;
    const out = [];
    const lipH = 6;
    const ramp = 30;
    out.push(...this._buildKicker());
    // ICE GATE at the thread (the bullseye ring hangs in its middle); a lap whose thread is the
    // rock window has that instead (flightPickups builds it)
    if (!flightSchedule(r.flight.lap).some((p) => p.kind === 'bull' && p.hole)) {
      const x = r.biomeS0 + (sp.threadX ?? 0);
      const g = new THREE.Group();
      g.name = 'flightIceGate';
      if (!this.iceMat) {
        this.iceMat = new THREE.MeshStandardMaterial({ color: '#9fd8ff', emissive: '#2a6fa8', emissiveIntensity: 0.35, roughness: 0.25, metalness: 0.05, transparent: true, opacity: 0.92 });
      }
      const ln = terrain.riftLine(x);
      const lineH = ln ? ln.h : 5;
      const mid = terrain.toDeckWorld(x, 0, lineH + 34); // lintel centre: underside 30 m over the line
      for (const side of [-1, 1]) {
        const u = side * 39;
        const base = terrain.toDeckWorld(x, u, 0);
        base.y = this.heightAt(x, u) - 6;
        const h = mid.y + 6 - base.y;
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 7.5, h, 7, 1), this.iceMat);
        pillar.position.set(base.x, base.y + h / 2, base.z);
        pillar.rotation.y = side * 0.4;
        g.add(pillar);
        // a few crystal shards around the foot, leaning out of the lane
        for (let k = 0; k < 3; k++) {
          const c = new THREE.Mesh(new THREE.ConeGeometry(2.2, 12 + k * 5, 5), this.iceMat);
          c.position.set(base.x + side * (5 + k * 3), base.y + 8 + k * 2.5, base.z + (k - 1) * 6);
          c.rotation.z = side * -(0.3 + k * 0.12);
          g.add(c);
        }
      }
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(92, 8, 9), this.iceMat);
      lintel.position.set(mid.x, mid.y, mid.z);
      g.add(lintel);
      g.traverse((o) => { o.matrixAutoUpdate = true; });
      out.push(g);
    }
    out.push(this._buildZones());
    out.push(...this._buildCanyon());
    out.push(...this._buildRock());
    out.push(...this._buildDrifts());
    for (const m of out) this.group.add(m);
    return out;
  }

  /**
   * The run-in kicker in the boss kickers' language (FEEL 2.2): a groomed ramp 36 m wide in the
   * terrain's own snow (it takes the rider's shadow), dark timber walls with a glowing coping
   * stripe, a painted lip band and chevrons every 5 m, masts with flags every 8 m along the lip and
   * pennants down the run-in. Outside the walls the snow rises as shoulders to just under the lip
   * line, so every rider still launches across the full lane (the sim is unchanged).
   */
  _buildKicker() {
    const sp = this.span;
    const terrain = sp.terrain;
    const r = sp.r;
    const D = KICKER;
    const lipH = FLIGHT_DESIGN.lipH;
    const ramp = FLIGHT_DESIGN.ramp;
    const x0 = r.s0 - ramp;
    const lift = (x) => { const t = clamp01((x - x0) / ramp); return t * t * lipH; };
    const out = [];
    const mats = this._kickerMats();
    // one surface mesh: rows along the ramp, columns across (deck, step, shoulder, fall-off)
    const surface = (us, hAt, colAt) => {
      const xs = [];
      for (let i = 0; i <= 30; i++) xs.push(x0 + (ramp * i) / 30);
      const W = us.length;
      const pos = [], col = [], uv = [], idx = [], st = [], lat = [];
      const c = new THREE.Color();
      for (const x of xs) {
        for (const u of us) {
          const wp = terrain.toDeckWorld(x, u, hAt(x, u));
          pos.push(wp.x, wp.y, wp.z);
          colAt(x, u, c);
          col.push(c.r, c.g, c.b);
          // the ribbon's texture scale, laid along the ramp
          uv.push((u + 44) / 28, (x - x0 + lift(x)) / 42);
          st.push(0);
          lat.push(0);
        }
      }
      for (let i = 0; i < xs.length - 1; i++) {
        for (let j = 0; j < W - 1; j++) {
          const p = i * W + j;
          idx.push(p, p + 1, p + W + 1, p, p + W + 1, p + W);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setAttribute('steep', new THREE.Float32BufferAttribute(st, 1));
      geo.setAttribute('lat', new THREE.Float32BufferAttribute(lat, 1));
      geo.setAttribute('band', new THREE.Float32BufferAttribute(new Float32Array(lat.length), 1));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      const m = new THREE.Mesh(geo, this.mat);
      m.receiveShadow = true;
      m.matrixAutoUpdate = false;
      return m;
    };
    const snow = new THREE.Color('#eef6ff');
    const groom = new THREE.Color('#d9e8f7');
    const shoulderC = new THREE.Color('#c9dbee');
    const shoulderDark = new THREE.Color('#a9c0da');
    // the deck: groomed snow, faint corduroy lines along the ramp (vertex colour every column)
    const deckU = [];
    for (let j = 0; j <= 24; j++) deckU.push(-D.half + (2 * D.half * j) / 24);
    const deck = surface(deckU, (x) => lift(x), (x, u, c) => c.copy((Math.round((u + D.half) / (D.half / 12)) % 2) ? snow : groom));
    deck.name = 'flightKicker';
    out.push(deck);
    // shoulders: rough snow from the wall out past the lane, just under the lip line, then
    // falling away to the slope (bluer and darker, so the ramp stands out between them)
    for (const side of [-1, 1]) {
      const us = [];
      for (const v of [D.half, D.half + 0.3, D.half + 4, D.half + 9, D.half + 14, FLIGHT_DESIGN.laneHalf + 4, FLIGHT_DESIGN.laneHalf + 10, FLIGHT_DESIGN.laneHalf + 18]) us.push(side * v);
      if (side < 0) us.reverse();
      const sh = surface(us, (x, u) => {
        const au = Math.abs(u);
        const top = lift(x) - D.step * clamp01((x - x0) / ramp) ** 2;
        if (au <= D.half + 0.3) return top; // the foot of the wall's visible step
        const fall = clamp01((au - (FLIGHT_DESIGN.laneHalf + 4)) / 14);
        const wob = 0.35 * Math.sin(x * 0.37 + au * 0.8) * clamp01((au - D.half - 1) / 4);
        return top * (1 - smooth(fall)) + wob - 0.6 * fall;
      }, (x, u, c) => {
        const n = vnoise(x * 0.25, u * 0.3);
        return c.copy(shoulderC).lerp(shoulderDark, 0.25 + 0.6 * n);
      });
      sh.name = 'flightKickerShoulder';
      out.push(sh);
    }
    const g = new THREE.Group();
    g.name = 'flightKickerDress';
    const strip = (pts0, pts1, mat) => {
      const pos = [], idx = [];
      for (let i = 0; i < pts0.length; i++) { pos.push(pts0[i].x, pts0[i].y, pts0[i].z, pts1[i].x, pts1[i].y, pts1[i].z); }
      for (let i = 0; i < pts0.length - 1; i++) { const p = i * 2; idx.push(p, p + 2, p + 1, p + 1, p + 2, p + 3); }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, mat);
      m.receiveShadow = true;
      g.add(m);
      return m;
    };
    const N = 30;
    const along = (fn) => { const a = []; for (let i = 0; i <= N; i++) a.push(fn(x0 + (ramp * i) / N)); return a; };
    const W = (x, u, h) => terrain.toDeckWorld(x, u, h);
    // timber walls from the deck edge down under the shoulder, a glowing coping along the top
    for (const side of [-1, 1]) {
      const u = side * D.half;
      strip(along((x) => W(x, u, lift(x))), along((x) => W(x, u, lift(x) - D.step - 1.2)), mats.timber);
      strip(along((x) => W(x, u, lift(x) + 0.02)), along((x) => W(x, u + side * 0.35, lift(x) + 0.02)), mats.coping);
      strip(along((x) => W(x, u + side * 0.01, lift(x) + 0.01)), along((x) => W(x, u + side * 0.01, lift(x) - 0.28)), mats.coping);
    }
    // the painted lip: a 1.2 m band across the top edge, laid on the snow
    const lipBand = (xa, xb, ua, ub, mat, hOff = 0.03) => {
      const xs = [xa, (xa + xb) / 2, xb];
      const p0 = xs.map((x) => W(x, ua, lift(x) + hOff));
      const p1 = xs.map((x) => W(x, ub, lift(x) + hOff));
      return strip(p0, p1, mat);
    };
    // (gold: bright against the dark peaks behind it, the boss finale's colour)
    lipBand(r.s0 - D.band, r.s0, D.half, -D.half, mats.lipPaint);
    // the lip's front face, dark timber, from the edge down past the cliff top
    strip(deckU.map((u) => W(r.s0, u, lipH)), deckU.map((u) => W(r.s0 + 0.6, u, -14)), mats.timber);
    // chevrons every 5 m up the ramp, pointing at the lip
    for (let x = r.s0 - D.chevron; x > x0 + 2; x -= D.chevron) {
      for (const side of [-1, 1]) {
        // one arm: from the centre line back and out
        const p0 = [], p1 = [];
        for (let k = 0; k <= 4; k++) {
          const f = k / 4;
          const u = side * (0.6 + f * D.chevronW);
          const xa = x - f * D.chevronL;
          p0.push(W(xa, u, lift(xa) + 0.04));
          p1.push(W(xa - 0.9, u, lift(xa - 0.9) + 0.04));
        }
        strip(side > 0 ? p0 : p1, side > 0 ? p1 : p0, mats.chevron);
      }
    }
    // masts every 8 m along the lip, standing on its front edge, flags on top
    for (const mu of D.masts) {
      for (const side of [-1, 1]) {
        const u = side * mu;
        const base = W(r.s0 + 0.35, u, lipH - 1.5);
        const top = W(r.s0 + 0.35, u, lipH + D.mastH);
        const pole = new THREE.Mesh(this._mastGeo || (this._mastGeo = new THREE.CylinderGeometry(0.09, 0.12, 1, 8)), mats.steel);
        pole.position.set(base.x, (base.y + top.y) / 2, base.z);
        pole.scale.y = top.y - base.y;
        pole.castShadow = true;
        pole.name = 'flightLipMast';
        pole.userData.u = u;
        g.add(pole);
        const flag = new THREE.Mesh(this._flagGeo || (this._flagGeo = new THREE.PlaneGeometry(2.4, 1.5)), mu === 8 ? mats.flagGold : mats.flag);
        flag.position.set(top.x + side * 1.25, top.y - 0.85, top.z);
        g.add(flag);
        // a coping-coloured foot where the mast meets the lip
        const foot = new THREE.Mesh(this._footGeo || (this._footGeo = new THREE.BoxGeometry(0.5, 0.5, 0.5)), mats.coping);
        foot.position.set(base.x, W(r.s0, u, lipH).y + 0.1, base.z - 0.1);
        g.add(foot);
      }
    }
    // pennants down both sides of the run-in, outside the shoulders
    for (let x = r.s0 - 10; x >= r.s0 - 70; x -= 10) {
      for (const side of [-1, 1]) {
        const u = side * (FLIGHT_DESIGN.laneHalf + 2);
        const h0 = x > x0 ? lift(x) - D.step : 0;
        const b0 = W(x, u, h0 - 0.5);
        const pole = new THREE.Mesh(this._mastGeo, mats.steel);
        pole.position.set(b0.x, b0.y + 2.1, b0.z);
        pole.scale.y = 4.2;
        g.add(pole);
        const flag = new THREE.Mesh(this._penGeo || (this._penGeo = new THREE.PlaneGeometry(1.6, 1.0)), (Math.round(x / 10) % 2) ? mats.flag : mats.flagGold);
        flag.position.set(b0.x + side * 0.85, b0.y + 3.6, b0.z);
        g.add(flag);
      }
    }
    g.traverse((o) => { o.matrixAutoUpdate = true; });
    out.push(g);
    out.push(this._buildLipBackdrop());
    return out;
  }

  /**
   * Dark blue peaks standing 3 to 8 degrees over the lip line from the run-in (FEEL 2.2 step 5):
   * a strip 520 m beyond the lip, so the lip has something to stand against. They sink away with
   * the sky's rings during the rise (update()), long before the look-down could see under them.
   */
  _buildLipBackdrop() {
    const sp = this.span;
    const terrain = sp.terrain;
    const r = sp.r;
    const lip = terrain.toDeckWorld(r.s0, 0, FLIGHT_DESIGN.lipH);
    const pos = [], col = [], idx = [];
    const rock = new THREE.Color('#34568f');
    const rock2 = new THREE.Color('#4769a3');
    const snowC = new THREE.Color('#dbe8f7');
    const c = new THREE.Color();
    const rows = 5;
    const cols = [];
    for (let u = -1000; u <= 1000; u += 18) cols.push(u);
    for (const u of cols) {
      // a saw of peaks over a floor that never dips under the lip line from the run-in
      const ph = u / 150 + 0.6 * vnoise(u * 0.01, 2.0);
      const peak = Math.pow(1 - Math.abs(2 * fract(ph) - 1), 1.6);
      const crest = BACKDROP.crest + BACKDROP.jag * peak * (0.6 + 0.8 * vnoise(Math.floor(ph) * 3.1, 1.3)) + 4 * vnoise(u * 0.08, 4.1);
      const x = r.s0 + BACKDROP.dist + 0.08 * Math.abs(u);
      for (let k = 0; k < rows; k++) {
        const t = k / (rows - 1); // 0 foot, 1 crest
        const y = lip.y + BACKDROP.foot + (crest - BACKDROP.foot) * t;
        pos.push(lip.x + u, y, -x);
        c.copy(rock).lerp(rock2, vnoise(u * 0.03, k * 1.9));
        if (k === rows - 1) c.lerp(snowC, 0.25 + 0.5 * peak);
        col.push(c.r, c.g, c.b);
      }
    }
    for (let a = 0; a < cols.length - 1; a++) {
      for (let k = 0; k < rows - 1; k++) {
        const p = a * rows + k;
        idx.push(p, p + rows, p + 1, p + 1, p + rows, p + rows + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeBoundingSphere();
    if (!this.backdropMat) this.backdropMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });
    const m = new THREE.Mesh(geo, this.backdropMat);
    m.name = 'flightLipBackdrop';
    m.renderOrder = -1;
    sp.backdrop = m;
    return m;
  }

  /**
   * The three landing zones over the runout, in the boss jumps' tier colours (FEEL 6.2): a paint
   * band across the whole lane, ZONE 40 m long, centred where that tier's line meets the snow, the
   * tier's name painted in it, and a line of tier-coloured flags down each side. Once the rider's
   * zone is latched it is lit and the other two dim (update()).
   */
  _buildZones() {
    const sp = this.span;
    const terrain = sp.terrain;
    const r = sp.r;
    const Z = ZONES;
    const g = new THREE.Group();
    g.name = 'flightZones';
    this._zoneMat = {};
    const steel = this._kickerMats().steel;
    const pole = new THREE.CylinderGeometry(0.14, 0.2, Z.poleH, 6);
    // a feather flag: a tall banner down the pole's trailing side, bowed a little
    const flagGeo = new THREE.PlaneGeometry(Z.flagW, Z.flagH, 1, 4);
    { const a = flagGeo.attributes.position; for (let i = 0; i < a.count; i++) { const y = a.getY(i); a.setX(i, a.getX(i) + Z.flagW / 2 + 0.12 * (1 - (2 * y) / Z.flagH) ** 2); } }
    flagGeo.rotateY(Math.PI / 2);
    const signGeo = new THREE.PlaneGeometry(Z.signW, Z.signH);
    for (const tier of FLIGHT_TIERS) {
      const c = r.biomeS0 + tierTouch(r.flight.lap, tier);
      const s0 = c - FLIGHT_LANDING.zone / 2;
      const s1 = c + FLIGHT_LANDING.zone / 2;
      const mat = new THREE.MeshBasicMaterial({ map: zoneTexture(tier), color: 0xffffff, transparent: true, opacity: Z.idle, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, toneMapped: false });
      const flagMat = new THREE.MeshStandardMaterial({ color: TIER_COLORS[tier], emissive: TIER_COLORS[tier], emissiveIntensity: 0.35, side: THREE.DoubleSide });
      const signMat = new THREE.MeshBasicMaterial({ map: zoneTexture(tier, true), color: 0xffffff, side: THREE.DoubleSide, toneMapped: false });
      this._zoneMat[tier] = { band: mat, flag: flagMat, sign: signMat };
      const rows = 14, cols = 12;
      const pos = [], uv = [], idx = [];
      for (let i = 0; i <= rows; i++) {
        const s = s0 + ((s1 - s0) * i) / rows;
        for (let k = 0; k <= cols; k++) {
          const u = -Z.half + (2 * Z.half * k) / cols;
          const p = terrain.toDeckWorld(s, u, 0);
          pos.push(p.x, this.heightAt(s, u) + 0.08, p.z);
          uv.push(k / cols, i / rows);
          if (i < rows && k < cols) {
            const a = i * (cols + 1) + k, d = a + cols + 1;
            idx.push(a, a + 1, d, a + 1, d + 1, d); // (counter-clockwise from above)
          }
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const band = new THREE.Mesh(geo, mat);
      band.name = 'flightZone';
      band.userData.tier = tier;
      band.userData.s = [s0, s1];
      band.renderOrder = 2;
      g.add(band);
      // flag lines: feather flags every flagEvery m down each side, two rows
      for (const side of [-1, 1]) {
        for (const pu of Z.poleU) {
          for (let s = s0; s <= s1 + 0.01; s += Z.flagEvery) {
            const u = side * pu;
            const b = terrain.toDeckWorld(s, u, 0);
            const y = this.heightAt(s, u);
            const m = new THREE.Mesh(pole, steel);
            m.position.set(b.x, y + Z.poleH / 2, b.z);
            m.name = 'flightZonePole';
            g.add(m);
            const f = new THREE.Mesh(flagGeo, flagMat);
            f.position.set(b.x, y + Z.poleH - Z.flagH / 2 - 0.2, b.z);
            f.name = 'flightZoneFlag';
            f.userData.tier = tier;
            g.add(f);
          }
        }
        // the sign at the zone's start, facing up the hill: its name, both sides
        const b = terrain.toDeckWorld(s0, side * Z.signU, 0);
        const sg = new THREE.Mesh(signGeo, signMat);
        sg.position.set(b.x, this.heightAt(s0, side * Z.signU) + Z.signY + Z.signH / 2, b.z);
        sg.rotation.y = -side * 0.35;
        sg.name = 'flightZoneSign';
        g.add(sg);
        for (const dx of [-Z.signW / 2 + 0.6, Z.signW / 2 - 0.6]) {
          const leg = new THREE.Mesh(pole, steel);
          leg.scale.y = (Z.signY + Z.signH) / Z.poleH;
          leg.position.set(b.x + dx * Math.cos(side * 0.35), this.heightAt(s0, side * Z.signU) + (Z.signY + Z.signH) / 2, b.z + dx * Math.sin(side * 0.35));
          g.add(leg);
        }
      }
    }
    return g;
  }

  /** Light the rider's zone once it is latched; the others dim (FEEL 6.2). */
  _litZones(tier) {
    if (!this._zoneMat || this._zoneLit === tier) return;
    this._zoneLit = tier;
    for (const t of FLIGHT_TIERS) {
      const m = this._zoneMat[t];
      if (!m) continue;
      m.band.opacity = !tier ? ZONES.idle : t === tier ? ZONES.lit : ZONES.dim;
      m.flag.emissiveIntensity = !tier ? 0.35 : t === tier ? 0.9 : 0.1;
    }
  }

  _kickerMats() {
    if (this._kMats) return this._kMats;
    const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra });
    // (the boss kickers' palette: bossScenery.js mats.skirt, coping, flag, gold, steel)
    this._kMats = {
      timber: std(0x2a2622, { side: THREE.DoubleSide, roughness: 0.85 }),
      coping: std(0xff3b8d, { emissive: 0xa0154f, emissiveIntensity: 0.7, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      chevron: std(0xff3b8d, { emissive: 0x7a1040, emissiveIntensity: 0.45, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      flag: std(0xff3b8d, { side: THREE.DoubleSide }),
      lipPaint: std(0xffd000, { emissive: 0x8a6a00, emissiveIntensity: 0.6, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      flagGold: std(0xffd000, { emissive: 0x7a5a00, emissiveIntensity: 0.4, side: THREE.DoubleSide }),
      steel: std(0x5c6670, { metalness: 0.6 }),
    };
    return this._kMats;
  }

  /**
   * The canyon walls (the sim's flightCorridor): two jagged rock faces either side of the line,
   * leaning out as they climb (a V, never a roof: the sky stays open), snow on their tops. They
   * rise out of the slope where the canyon opens, so it closes in around you and lets go again.
   */
  _buildCanyon() {
    const sp = this.span;
    const terrain = sp.terrain;
    const r = sp.r;
    const lap = r.flight.lap;
    const b0 = r.biomeS0;
    // across the wall: [outward from the wall line (m), height over the line (m)]
    const PROF = [[0.6, -9], [0, -1], [0.4, 6], [1.6, 14], [3.6, 22], [7, 31], [12, 39], [19, 45], [27, 48]];
    const nP = PROF.length;
    const cor = { uc: 0, w: 0 };
    const rows = [];
    for (let s = r.s0; s <= r.s1; s += 3) {
      flightCorridor(s - b0, lap, cor);
      if (cor.w >= CANYON.open - 0.5) continue;
      rows.push([s, cor.uc, cor.w]);
    }
    if (!rows.length) return [];
    if (!this.wallMat) this.wallMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, flatShading: true, side: THREE.DoubleSide });
    const rock = new THREE.Color('#5d6878'), rock2 = new THREE.Color('#3b4452'), snow = new THREE.Color('#eef5ff'), c = new THREE.Color();
    const meshes = [];
    for (const side of [-1, 1]) {
      const pos = [], col = [], idx = [];
      let row = 0;
      let prevS = -1e9;
      for (const [s, uc, w] of rows) {
        if (s - prevS > 4) row = 0; // a gap (open stretch): start a new strip
        prevS = s;
        const k = Math.min(1, Math.max(0, (CANYON.open - w) / 12)); // rises out of the slope
        const line = terrain.riftLine(s);
        const lh = line ? line.h : 0;
        for (let j = 0; j < nP; j++) {
          const [o, hh] = PROF[j];
          const n1 = vnoise(s * 0.045 + side * 7, j * 0.9), n2 = vnoise(s * 0.13 - j * 2.1, side * 3.3);
          const jag = j >= 2 ? (n1 - 0.5) * 5 + (n2 - 0.5) * 2.2 : 0;
          const u = uc + side * (w + 0.2 + (o + Math.max(0, jag)) * (0.6 + 0.4 * k));
          const h = lh + (hh + (j >= 2 ? (n2 - 0.5) * 4 : 0)) * k - (1 - k) * 4;
          const wp = terrain.toDeckWorld(s, u, h);
          pos.push(wp.x, wp.y, wp.z);
          const top = j >= nP - 3 ? Math.min(1, (j - (nP - 4)) * 0.4 + n1 * 0.3) : j >= 3 && n2 > 0.72 ? 0.6 : 0; // snow on top, on a few ledges
          c.copy(rock).lerp(rock2, n1 * 0.8).lerp(snow, top);
          col.push(c.r, c.g, c.b);
        }
        if (row > 0) {
          const b = pos.length / 3 - nP, a = b - nP;
          for (let j = 0; j < nP - 1; j++) idx.push(a + j, b + j, a + j + 1, a + j + 1, b + j, b + j + 1);
        }
        row++;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      const m = new THREE.Mesh(geo, this.wallMat);
      m.name = side < 0 ? 'flightCanyonL' : 'flightCanyonR';
      m.matrixAutoUpdate = false;
      meshes.push(m);
    }
    return meshes;
  }

  /**
   * Lap 3's rock (VARIETY.md sections 4 and 5): the OVERHANG, a shelf of rock out of a cliff over
   * half the lane, dark underneath and snow on top, growing out of the cliff at each end; and the
   * CAVE, the canyon roofed over for its last stretch, dark inside, with a rock face round its
   * mouth and daylight at the far end. Swept profiles along the flight, like the canyon walls.
   */
  /**
   * The snow drifts on the floor (FLIGHT_DRIFT): a rounded mound of wind-packed snow across half
   * the lane, the sim's own height (flightDrift) laid on the lane surface, white on its crest
   * and its windward face, blue in its lee, so it reads from 2 s out against the grey floor.
   */
  _buildDrifts() {
    const sp = this.span;
    const terrain = sp.terrain;
    const lap = sp.r.flight.lap;
    const b0 = sp.r.biomeS0;
    const out = [];
    if (!this.driftMat) this.driftMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const crest = new THREE.Color('#ffffff'), face = new THREE.Color('#bcd3f0'), foot = new THREE.Color('#5f7fae'), lee = new THREE.Color('#8fa9d2'), c = new THREE.Color();
    const cor = { uc: 0, w: 0 };
    for (const d of flightDrifts(lap)) {
      const pos = [], col = [], idx = [];
      const NX = 13, NU = 14;
      for (let i = 0; i < NX; i++) {
        const x = d.x - 1 + ((d.len + 2) * i) / (NX - 1);
        const s = b0 + x;
        flightCorridor(x, lap, cor);
        const sec = flightSec(x, lap);
        const cx = terrain.centerX(s);
        // across: from just short of the centre (its ramp) out to the wall
        const uA = cor.uc - d.side * 1.6, uB = cor.uc + d.side * (cor.w + 1);
        for (let j = 0; j < NU; j++) {
          const f = j / (NU - 1);
          const u = uA + (uB - uA) * Math.pow(f, 1.8); // (denser near its ramp)
          const h = flightDrift(x, lap, u - cor.uc) * sec;
          pos.push(cx + u, this.heightAt(s, u) + h + 0.03, -s);
          const t = (x - d.x) / d.len; // 0 its upwind foot .. 1 its lee foot
          // (a blue foot where it rises out of the floor, a white crest, the lee in blue shade)
          const hk = Math.min(1, h / (d.h * sec));
          c.copy(foot).lerp(face, Math.min(1, hk * 3)).lerp(crest, Math.max(0, hk - 0.6) / 0.4 * (t < 0.6 ? 1 : 0.5)).lerp(lee, t > 0.55 ? Math.min(1, (t - 0.55) * 2.2) * 0.8 : 0);
          col.push(c.r, c.g, c.b);
        }
        if (i > 0) {
          const b = i * NU, a = b - NU;
          for (let j = 0; j < NU - 1; j++) idx.push(a + j, b + j, a + j + 1, a + j + 1, b + j, b + j + 1);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      const m = new THREE.Mesh(geo, this.driftMat);
      m.material.side = THREE.DoubleSide;
      m.name = 'flightDrift';
      m.receiveShadow = true;
      m.matrixAutoUpdate = false;
      out.push(m);
    }
    return out;
  }

  _buildRock() {
    const sp = this.span;
    const terrain = sp.terrain;
    const r = sp.r;
    const lap = r.flight.lap;
    const b0 = r.biomeS0;
    const out = [];
    if (!this.wallMat) this.wallMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, flatShading: true, side: THREE.DoubleSide });
    const rock = new THREE.Color('#5d6878'), rock2 = new THREE.Color('#3b4452'), dark = new THREE.Color('#1c222c'), snow = new THREE.Color('#eef5ff');
    const c = new THREE.Color();
    const cor = { uc: 0, w: 0 };
    const _ln = { h: 0, slope: 0 };
    // one strip: rows of profile points (u, h over the deck, colour), quads between rows
    const strip = (rows, closed, name) => {
      const pos = [], col = [], idx = [];
      const n = rows[0].length;
      rows.forEach((row, i) => {
        for (const [s, u, h, cc] of row) {
          const wp = terrain.toDeckWorld(s, u, h);
          pos.push(wp.x, wp.y, wp.z);
          col.push(cc.r, cc.g, cc.b);
        }
        if (i > 0) {
          const b = i * n, a = b - n;
          for (let j = 0; j < n - (closed ? 0 : 1); j++) {
            const j1 = (j + 1) % n;
            idx.push(a + j, b + j, a + j1, a + j1, b + j, b + j1);
          }
        }
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      const m = new THREE.Mesh(geo, this.wallMat);
      m.name = name;
      m.matrixAutoUpdate = false;
      out.push(m);
    };
    const sched = flightSchedule(lap);
    // --- the overhang
    const oh = sched.find((p) => p.kind === 'overhang');
    if (oh) {
      const O = FLIGHT_OVERHANG;
      const W = O.wall, E = O.edge + 0.35;
      const ln = { h: 0, slope: 0 };
      const rows = [];
      for (let x = oh.x - 16; x <= oh.x + oh.len + 6; x += 3) {
        flightCorridor(x, lap, cor);
        const sec = flightSec(x, lap);
        // its underside rides O.over over the line (normal metres), above the chase camera
        const U = flightLine(x, lap, ln).h / sec + O.over + 0.25;
        // grows out of the cliff over the 16 m before its lip and folds back into it after
        const g = Math.min(1, Math.max(0, (x - (oh.x - 16)) / 16), Math.max(0, (oh.x + oh.len + 6 - x) / 6));
        const gs = g * g * (3 - 2 * g);
        const n1 = vnoise(x * 0.05, 1.3), n2 = vnoise(x * 0.17, 4.1);
        const lip = E + (n1 - 0.3) * 1.2 + n2 * 0.5;
        const P = [
          [W + 4, -5, rock2], [W + 0.5, 0.5, rock2], [W - 0.6, U - 0.6, dark],
          [W - 5, U + 0.1, dark], [lip + 3, U + (n2 - 0.5) * 0.3, dark], [lip + 0.5, U + 0.3, dark],
          [lip, U + 1.3 + n2 * 0.4, rock2], [lip + 0.3, U + 2.7, rock],
          [lip + 2.8, U + 3.6 + n1 * 0.6, snow], [lip + 8, U + 5 + n2, snow], [W - 3, U + 7 + n1 * 1.5, snow],
          [W + 1.5, U + 12 + n2 * 2, rock], [W + 8, U + 15 + n1 * 2, snow],
        ];
        const row = P.map(([o, h, cc], j) => {
          // (the shelf's points slide back into the cliff where it is still growing)
          const oo = j >= 2 && j <= 10 ? W + (o - W) * gs : o;
          return [b0 + x, cor.uc + oh.side * oo, h * sec, c.clone().copy(cc).lerp(rock2, j >= 3 && j <= 5 ? 0 : n1 * 0.25)];
        });
        rows.push(row);
      }
      strip(rows, false, 'flightOverhang');
    }
    // --- the cave
    const cave = flightCave(lap);
    if (cave) {
      const rows = [];
      let mouth0 = null, mouth1 = null;
      for (let x = cave.x0; x <= cave.x1 + 0.01; x += 3) {
        flightCorridor(x, lap, cor);
        const sec = flightSec(x, lap);
        const lh = flightLine(x, lap, _ln).h;
        const cw = Math.min(cor.w, FLIGHT_CAVE.w) + 0.25;
        const R = FLIGHT_CAVE.roof * sec + 0.3;
        const n1 = vnoise(x * 0.06, 2.2), n2 = vnoise(x * 0.19, 7.7);
        // deeper in, darker (the far mouth is daylight)
        const f = (x - cave.x0) / (cave.x1 - cave.x0);
        const inner = c.clone().copy(rock2).lerp(dark, Math.min(1, 0.4 + 1.6 * Math.min(f, 1 - f) * 2));
        const P = [
          [-cw - 0.3, -lh - 2, inner], [-cw, -lh * 0.4, inner], [-cw + 0.3, R * 0.5, inner], [-cw * 0.78, R + 0.2 + n2 * 0.3, inner],
          [-cw * 0.38, R + 1.1 + n1 * 0.4, inner], [0, R + 1.4, inner], [cw * 0.38, R + 1.1 + n2 * 0.4, inner],
          [cw * 0.78, R + 0.2 + n1 * 0.3, inner], [cw - 0.3, R * 0.5, inner], [cw, -lh * 0.4, inner], [cw + 0.3, -lh - 2, inner],
          [cw + 7, -lh - 2, rock2], [cw + 6 + n1 * 2, R + 5, rock], [cw * 0.4, R + 8 + n2 * 1.5, snow],
          [-cw * 0.4, R + 8.5 + n1 * 1.5, snow], [-cw - 6 - n2 * 2, R + 5, rock], [-cw - 7, -lh - 2, rock2],
        ];
        const row = P.map(([du, h, cc]) => [b0 + x, cor.uc + du, lh + h, cc]);
        rows.push(row);
        if (!mouth0) mouth0 = { x, row };
        mouth1 = { x, row };
      }
      strip(rows, true, 'flightCave');
      // the rock faces round each mouth: from the opening out to a ragged rim
      for (const [m, big] of [[mouth0, 1], [mouth1, 0.55]]) {
        const inn = m.row.slice(0, 11);
        const rim = inn.map(([s, u, h], j) => {
          const a = (j / 10) * Math.PI;
          const nx = vnoise(j * 0.7 + big * 5, 3.3);
          flightCorridor(m.x, lap, cor);
          const du = u - cor.uc;
          return [s - big * 1.5, cor.uc + du * (1.9 + big * 0.6) + Math.sign(du) * (6 + nx * 6) * big, h + (Math.sin(a) * (14 + nx * 8) + 2) * big, j % 3 ? rock : rock2];
        });
        strip([inn.map(([s, u, h]) => [s, u, h, rock2]), rim], false, big > 0.9 ? 'flightCaveMouth' : 'flightCaveExit');
      }
    }
    return out; // (_buildLandmarks adds them to the group)
  }
}
