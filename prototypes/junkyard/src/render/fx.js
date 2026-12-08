// Effects. The gold pop zones: chevrons painted on the last 3 m of every kicker, and gold bands on the ends of
// the rails, that glow and pulse as the rider approaches. (Spray, sparks, ribbons and streaks arrive in step 10.)
import * as THREE from 'three';
import { POP_ZONES } from '../park/zones.js';
import { LIGHT } from '../config.js';
import { groundAt } from '../park/terrain.js';
import { toLocal, toWorldFrame } from '../park/footprints.js';
import { RAILS_Q, railAt, zoneRange } from '../sim/railQuery.js';
import { WALL_GEOM, wallSurfacePoint, wallArcLeft } from '../sim/rider.js';

const GOLD = '#FFC21A';

function chevronTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 128, 128);
  // one solid chevron pointing up the texture (toward the lip), with a dark edge so it reads on white snow
  const shape = () => {
    g.beginPath();
    g.moveTo(16, 96); g.lineTo(64, 40); g.lineTo(112, 96); g.lineTo(112, 70); g.lineTo(64, 14); g.lineTo(16, 70);
    g.closePath();
  };
  g.lineJoin = 'round';
  shape(); g.lineWidth = 10; g.strokeStyle = 'rgba(110,60,0,0.6)'; g.stroke();
  shape(); g.fillStyle = GOLD; g.fill();
  g.beginPath(); g.moveTo(24, 74); g.lineTo(64, 27); g.lineTo(104, 74);
  g.lineWidth = 4; g.strokeStyle = 'rgba(255,250,215,0.95)'; g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

const _pw = [0, 0];
function buildPopZoneChunk(ZONES_IN) {
  const pos = [], uv = [], zone = [], idx = [];
  const NX = 8, NZ = 10;
  ZONES_IN.forEach((p, k) => {
    const base = pos.length / 3;
    const W = p.px1 - p.px0, L = p.pz1 - p.pz0;
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
      const lx = p.px0 + 0.3 + (W - 0.6) * (i / NX), lz = p.pz0 + L * (j / NZ);
      // a turned kicker's zone is written in its own frame (zones.js `fr`); the chevrons are laid out in the world
      const px = p.fr ? toWorldFrame(p.fr, lx, lz, _pw)[0] : lx, pz = p.fr ? _pw[1] : lz;
      pos.push(px, groundAt(px, pz) + 0.035, -pz);
      // chevrons about 1 m wide, two rows over the 3 m zone; v runs downhill
      // v grows toward the lip; the texture's chevron points to +v
      uv.push((lx - p.px0) / 1.4, (lz - p.pz0) / 1.5);
      zone.push(k);
    }
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const a = base + j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('zone', new THREE.Float32BufferAttribute(zone, 1));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  const glow = new Float32Array(CHUNK);
  const mat = zoneMaterial(glow);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'popZones';
  mesh.renderOrder = 3;
  return {
    mesh,
    /** Glow each zone by how close the rider is to it, coming toward it. */
    update(r, dt) {
      mat.uniforms.uTime.value += dt;
      ZONES_IN.forEach((p, k) => {
        const cx = (p.px0 + p.px1) / 2;
        let rx = r.x, rz = r.z;
        if (p.fr) { toLocal(p.fr, r.x, r.z, _pw); rx = _pw[0]; rz = _pw[1]; }
        const ahead = p.pz0 - rz; // metres before the zone starts
        const inside = rx >= p.px0 - 1 && rx <= p.px1 + 1 && rz >= p.pz0 - 0.5 && rz <= p.pz1;
        const lateral = Math.abs(rx - cx) - (p.px1 - p.px0) / 2;
        let g = 0;
        if (inside) g = 1;
        else if (ahead > 0 && ahead < 30 && lateral < 6) g = (1 - ahead / 30) * (1 - Math.max(0, lateral) / 6);
        glow[k] += (g - glow[k]) * Math.min(1, dt * 8);
      });
    },
  };
}

/** The gold chevrons' material: `glow` per zone of the chunk (0..1) brightens and pulses it; `tint` (0..1) turns it
 *  cyan (pipe plan P5: a wall on an exit line). */
function zoneMaterial(glow, tint = new Float32Array(CHUNK)) {
  return new THREE.ShaderMaterial({
    name: 'PopZones',
    transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), map: { value: chevronTexture() }, uGlow: { value: glow }, uTint: { value: tint }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute float zone;
      varying vec2 vUv;
      varying float vGlow;
      varying float vTint;
      uniform float uGlow[${CHUNK}];
      uniform float uTint[${CHUNK}];
      #include <fog_pars_vertex>
      void main() {
        vUv = uv;
        int z = int(zone + 0.5);
        float gl = 0.0, tn = 0.0;
        for (int i = 0; i < ${CHUNK}; i++) if (i == z) { gl = uGlow[i]; tn = uTint[i]; }
        vGlow = gl;
        vTint = tn;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D map;
      uniform float uTime;
      varying vec2 vUv;
      varying float vGlow;
      varying float vTint;
      #include <fog_pars_fragment>
      void main() {
        // chevrons march toward the lip
        vec4 c = texture2D(map, vec2(vUv.x, vUv.y - uTime * 0.9));
        float pulse = 0.75 + 0.25 * sin(uTime * 9.0);
        float a = c.a * mix(0.35, 1.0, vGlow) * mix(1.0, pulse, vGlow);
        vec3 col = c.rgb * (1.0 + 0.35 * vGlow);
        col = mix(col, vec3(0.35, 0.95, 1.0) * (0.6 + 0.6 * dot(c.rgb, vec3(0.33))), vTint);
        gl_FragColor = vec4(col, a);
        #include <fog_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

// ---- Wall gold zones (FABLE-REVIEW 2a): on every contour wall, chevrons on the last WALL_BAND m of its face
// below the lip, pointing at the lip: a tap or flick while the rider rides through them pops it off the lip. They
// glow while the rider rides that wall and pulse in the zone (rider.wallZone). On an exit line (pipe plan P5:
// rider.wallRide.exit) they turn cyan: a pop leaves over the lip. ----
const WALL_BAND = 1.6;

function buildWallZoneChunk(WALLS_IN) {
  const pos = [], uv = [], zone = [], idx = [];
  WALLS_IN.forEach((g, k) => {
    const q = g.q, base = pos.length / 3;
    const NX = Math.max(2, Math.round((q.pz1 - q.pz0) / 1.5)), NZ = 4;
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
      const v = q.pz0 + 0.5 + (q.pz1 - q.pz0 - 1) * (i / NX);
      const d = Math.max(0, g.xr - WALL_BAND * (1 - j / NZ) * Math.min(1, g.xr / 3)); // up the face, to the lip
      const p = wallSurfacePoint(g, d - 0.02, v);
      pos.push(p[0], groundAt(p[0], p[1]) + 0.05, -p[1]);
      uv.push((v - q.pz0) / 1.4, (j / NZ) * (WALL_BAND / 1.5));
      zone.push(k);
    }
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const a = base + j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('zone', new THREE.Float32BufferAttribute(zone, 1));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  const glow = new Float32Array(CHUNK), tint = new Float32Array(CHUNK);
  const mat = zoneMaterial(glow, tint);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'wallZones';
  mesh.renderOrder = 3;
  return {
    mesh,
    update(r, dt) {
      mat.uniforms.uTime.value += dt;
      WALLS_IN.forEach((g, k) => {
        let v = 0;
        // (pipe plan P3: bright only on a locked wall; a wall that did not lock stays dim)
        if (r.wallRide && r.wallRide.g === g) v = r.wallRide.lock || g.q.bank ? (r.wallZone ? 1 : 0.6) : 0.15;
        else if (r.z > g.q.pz0 - 30 && r.z < g.q.pz1 && Math.abs(r.x - g.q.lipPx) < 20) v = 0.3;
        glow[k] += (v - glow[k]) * Math.min(1, dt * 8);
        const e = r.wallRide && r.wallRide.g === g && r.wallRide.exit ? 1 : 0;
        tint[k] += (e - tint[k]) * Math.min(1, dt * 10);
      });
    },
  };
}

// ---- Rail gold zones: the last stretch of every rail, ledge and pipe glows gold (the pop zone is the last
// GRIND.POP_ZONE_TIME seconds, about 3.5 m at grind speed). A band along the riding line, brightening as the
// rider comes toward the rail and pulsing while it is in the zone. ----
const RAIL_ZONE_LEN = 3.5;

// The zone sits at the exit end of the direction of travel. Map 1's rails run the way they are ridden (`rail.exit` unset: the last 3.5 m of the path). A Glacier rail
// carries `exit` ('end' | 'start' | 'both', derived from its downhill direction, layout/glacier/build.js): its zone is drawn at that end, and the other end's zone
// appears (dimmed in) only while the rider grinds toward it (the rail ridden uphill from its far end, D17).
function railZoneList(rails) {
  const out = [];
  for (const q of rails) {
    if (q.spans && !q.spans.length) continue; // a rail buried along its whole length (spans = []) has no free end to mark
    const ex = q.rail.exit;
    if (!ex) out.push({ q, end: 'end', base: 1 });
    else if (ex === 'both') out.push({ q, end: 'end', base: 0.5 }, { q, end: 'start', base: 0.5 }); // a flat rail is entered from either end: both zones dimmed until the rider is on it
    else out.push({ q, end: ex, base: 1 }, { q, end: ex === 'end' ? 'start' : 'end', base: 0 });
  }
  return out;
}

function buildRailZoneChunk(ZONES_IN) {
  const pos = [], uv = [], zone = [], idx = [];
  const a = {};
  ZONES_IN.forEach((zn, k) => {
    const q = zn.q, fromStart = zn.end === 'start';
    const wide = q.shape === 'pipe' || q.shape === 'boom' || q.shape === 'ledge';
    const half = q.shape === 'pipe' ? 0.26 : q.shape === 'boom' ? 0.2 : q.shape === 'ledge' ? 0.16 : Math.max(0.05, (q.rail.d || 0.06) / 2 + 0.012);
    const [z0, z1] = zoneRange(q, zn.end, RAIL_ZONE_LEN), N = 14, R = wide ? 1 : 8;
    const base = pos.length / 3;
    for (let j = 0; j <= N; j++) {
      const s = fromStart ? z1 - (z1 - z0) * (j / N) : z0 + (z1 - z0) * (j / N); // a start-end zone is walked from its inner edge to the start (stripes run toward the exit)
      railAt(q, s, a);
      const th = Math.hypot(a.tx, a.tz) || 1, px = a.tz / th, pz = -a.tx / th;
      for (let i = 0; i <= R; i++) {
        let x, y, z;
        if (wide) { const u = (i - 0.5) * 2 * half; x = a.x + px * u; z = a.z + pz * u; y = a.y + 0.012; }
        else {
          // a sleeve around a thin rail (its centre sits half a diameter under the riding line)
          const ang = (i / R) * Math.PI * 2, rc = q.feet;
          x = a.x + px * Math.cos(ang) * half; z = a.z + pz * Math.cos(ang) * half; y = a.y - rc + Math.sin(ang) * half;
        }
        pos.push(x, y, -z);
        uv.push(i / R, fromStart ? (z1 - s) / 1.2 : (s - z0) / 1.2);
        zone.push(k);
      }
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < R; i++) {
      const p0 = base + j * (R + 1) + i, p1 = p0 + 1, p2 = p0 + R + 1, p3 = p2 + 1;
      idx.push(p0, p2, p1, p1, p2, p3);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('zone', new THREE.Float32BufferAttribute(zone, 1));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  const NZ = Math.max(1, ZONES_IN.length), glow = new Float32Array(NZ), show = new Float32Array(NZ).map((_, i) => (ZONES_IN[i] ? ZONES_IN[i].base : 0));
  const mat = new THREE.ShaderMaterial({
    name: 'RailZones',
    transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uGlow: { value: glow }, uShow: { value: show }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute float zone;
      varying vec2 vUv;
      varying float vGlow;
      varying float vShow;
      uniform float uGlow[${NZ}];
      uniform float uShow[${NZ}];
      #include <fog_pars_vertex>
      void main() {
        vUv = uv;
        int z = int(zone + 0.5);
        float gl = 0.0, sh = 0.0;
        for (int i = 0; i < ${NZ}; i++) if (i == z) { gl = uGlow[i]; sh = uShow[i]; }
        vGlow = gl;
        vShow = sh;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying float vGlow;
      varying float vShow;
      #include <fog_pars_fragment>
      void main() {
        // gold stripes running toward the rail's end
        float f = fract(vUv.y - uTime * 1.6);
        float stripe = smoothstep(0.0, 0.08, f) * (1.0 - smoothstep(0.5, 0.58, f));
        float pulse = 0.8 + 0.2 * sin(uTime * 10.0);
        vec3 gold = vec3(1.0, 0.76, 0.1);
        vec3 col = mix(gold * 0.85, vec3(1.0, 0.93, 0.6), stripe) * (1.0 + 0.4 * vGlow * pulse);
        float a = mix(0.55, 1.0, vGlow) * mix(0.75, 1.0, stripe) * vShow;
        if (a < 0.01) discard;
        gl_FragColor = vec4(col, a);
        #include <fog_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'railZones';
  mesh.renderOrder = 3;
  return {
    mesh,
    /** Brighten a rail's zone as the rider comes toward it and while grinding it; pulse in the zone. */
    update(r, dt) {
      mat.uniforms.uTime.value += dt;
      ZONES_IN.forEach((zn, k) => {
        const q = zn.q;
        let g = 0, sh = zn.base;
        if (r.mode === 'GRIND' && r.grind && r.grind.q === q) {
          const ahead = !q.rail.exit || (r.grind.dir > 0) === (zn.end === 'end'); // (map 1: always the end)
          // the zone at the end the rider is travelling toward
          if (q.rail.exit) sh = ahead ? 1 : 0; // on the rail: only the zone ahead
          g = ahead ? (r.railZone ? 1 : 0.75) : 0;
        } else {
          railAt(q, zn.end === 'end' ? 0 : q.length, a); // the far (entry) end of this zone
          const d = Math.hypot(a.x - r.x, a.z - r.z);
          if (d < 20) g = 0.5 * (1 - d / 20);
        }
        glow[k] += (g - glow[k]) * Math.min(1, dt * 8);
        show[k] += (sh - show[k]) * Math.min(1, dt * 8);
      });
    },
  };
}

// Park v2 budget pass: the pop and rail zones are cut into chunks of at most CHUNK features, in order down the
// hill, so a chunk out of view is culled and one further than LIGHT.PROPS_FAR from the camera is not drawn (one
// mesh for the whole mountain was drawn from the summit to the finish, 15,000 triangles). Each chunk's glow
// array is its own, so every feature glows (one array of 8 or 16 left the later ones dark).
const CHUNK = 12;
function chunked(list, keyZ, build, name) {
  const sorted = [...list].sort((a, b) => keyZ(a) - keyZ(b));
  const group = new THREE.Group();
  group.name = name;
  const parts = [];
  for (let i = 0; i < sorted.length; i += CHUNK) {
    const c = build(sorted.slice(i, i + CHUNK));
    c.mesh.name = `${name}:${i / CHUNK}`;
    c.mesh.geometry.computeBoundingBox();
    group.add(c.mesh);
    parts.push(c);
  }
  return {
    mesh: group,
    update(r, dt, camera = null) {
      for (const c of parts) {
        if (camera) c.mesh.visible = c.mesh.geometry.boundingBox.distanceToPoint(camera.position) < LIGHT.PROPS_FAR;
        if (c.mesh.visible) c.update(r, dt);
      }
    },
  };
}
export const buildPopZones = () => chunked(POP_ZONES, (p) => p.pz0, buildPopZoneChunk, 'popZones');
export const buildRailZones = () => chunked(railZoneList(RAILS_Q), (z) => z.q.z0, buildRailZoneChunk, 'railZones');
export const buildWallZones = () => chunked(Object.values(WALL_GEOM), (g) => g.q.pz0, buildWallZoneChunk, 'wallZones');

// ---- Pipe plan P3 (2.2, 2.10): the lip marker. From the moment a wall locks: a bar 3 m long on the lip where the
// rider will arrive (the wall point at v + va x the time to the lip). Gold, cyan on an exit line; it flashes white
// when a pop is taken and thickens with the duck's charge. It fades out over FADE s after the take-off. (Active-reload
// plan A4: its ring, which closed as the rider rose, is gone: the bar is the pipe's gold zone, the timing bar the
// air's one timing shape. state.close still gives how far up the wall the rider is, 1 at the lock, 0 at the lip.) ----
const CYAN = new THREE.Color(0.35, 0.95, 1.0), GOLDC = new THREE.Color(GOLD), WHITE = new THREE.Color(1, 1, 1);
export function buildLipMarker() {
  const FADE = 0.3;
  const group = new THREE.Group();
  group.name = 'lipMarker';
  const barMat = new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, depthWrite: false, fog: true, opacity: 0 });
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 3), barMat);
  bar.renderOrder = 4;
  group.add(bar);
  group.visible = false;
  let cur = null, arc0 = 1, popWas = 0, flash = 0, alpha = 0;
  const m = {
    mesh: group,
    /** Read-only, for tests and tools: what the marker shows now. */
    state: { on: false, close: 0, color: 'white', at: null },
    update(r, dt, camera = null) {
      const w = r.wallRide;
      const on = !!(w && w.lock && w.ws > 0);
      if (on) {
        const g = w.g;
        if (w !== cur) { cur = w; arc0 = Math.max(0.5, wallArcLeft(g, w.d, w.v)); popWas = w.pop; flash = 0; }
        const left = wallArcLeft(g, w.d, w.v), tLip = left / Math.max(0.5, w.ws);
        const p = wallSurfacePoint(g, g.xr, w.v + w.va * Math.cos(w.a || 0) * tLip);
        const y = groundAt(p[0], p[1]) + 0.08;
        bar.position.set(p[0], y, -p[1]);
        bar.rotation.set(0, Math.atan2(g.V[0], -g.V[1]), 0);
        const close = Math.min(1, Math.max(0, left / arc0)); // 1 at the lock, 0 at the lip
        if (w.pop && !popWas) flash = 0.25; // the pop was taken: a white flash
        popWas = w.pop;
        barMat.color.copy(w.exit ? CYAN : GOLDC).lerp(WHITE, Math.min(1, flash / 0.25));
        const charge = r.setView ? r.setView().charge || 0 : 0;
        bar.scale.set(1 + 1.5 * charge, 1 + 1.5 * charge, 1);
        alpha = 1;
        m.state = { on: true, close, color: w.exit ? 'cyan' : r.wallZone ? 'gold' : 'white', at: [p[0], y, p[1]], flash: flash > 0 };
      } else {
        cur = null;
        alpha = Math.max(0, alpha - dt / FADE);
        m.state = { on: false, close: 0, color: m.state.color, at: alpha > 0 ? m.state.at : null };
      }
      flash = Math.max(0, flash - dt);
      barMat.opacity = 0.9 * alpha;
      group.visible = alpha > 0;
    },
  };
  return m;
}
