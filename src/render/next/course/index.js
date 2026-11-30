// APEX DROP next — gameplay course features (owned by WS4). Street-graffiti build.
//
// Course features built at the sim's exact positions and dimensions, in a fixed small number of
// draws:
//   merged layers (layer.js; per-feature geometry, one draw each however many features live):
//     lit    toon-lit vertex colour + graffiti decals: rails, posts, kickers, walls, gantries ...
//     decal  paint on the track (splats, stencil chevrons, pads, thresholds), lit, no shadow cast
//     glow   unlit bright bands (ring edges, beacons, needle bridge, gate lamps)
//     label  zone / chasm / record cards from one canvas atlas (labels.js)
//   instanced pools (dynamic.js; animated or collectable, refilled each frame from the sim):
//     stars, gems, crates, repair crate, ring bands + glow edges, sky targets, thermal rings,
//     obstacles (pine, rock, hoodoo, ice pillar)
// Decoration is free: every lit / decal / glow vertex carries a uv into ONE graffiti atlas
// (atlas.js: tags, stencils, stickers, drips, splats, hazard stripes) sampled by the shared
// materials with an alpha test, so tags and stickers add vertices, never draws or programs.
// All lit materials are MeshStandard made through core/materials.js (toon ramp, rim, CSM and
// aerial fog hooks apply) plus the course shade hook below (hue keep + halftone dot screen in
// shade). Merged layers are rewritten only when the sim spawns, prunes or flashes something;
// their repack is time-sliced (layer.js step()).
// Interface (unchanged): new NextCourse(ctx); setTerrain(terrain); update(game, dt);
// reset(game, bestDist); syncRecordArch(bestDist).

import * as THREE from 'three';
import { makeMaterial, chainHook } from '../core/materials.js';
import { HALFTONE } from '../lighting/toon.js';
import { MergedLayer } from './layer.js';
import { Part } from './part.js';
import { DynPool, makeItemGeometries } from './dynamic.js';
import { GLOW_GAIN } from './palette.js';
import { courseAtlas } from './atlas.js';
import { LabelAtlas, SLOT_CHASM, SLOT_RECORD } from './labels.js';
import {
  buildFeature,
  buildMiniKicker,
  buildChasm,
  buildZoneGate,
  buildRecordArch,
  buildPad,
  buildSlalom,
  buildNeedle,
  ground,
  deck,
} from './features.js';
import { buildFlank, buildTargetRig, FLANK_PIECES } from './flank.js';

const LAYERS = ['lit', 'decal', 'glow', 'label'];
const NONE = [];

// Course paint in shade (course materials only, chained after the global toon hook):
//  - hue keep: the global toon shade hue-shifts ambient toward the biome shade colour, which turns
//    a cyan rail or a pink wall facing away from the sun into the same lavender as the snow.
//    Saturated albedos get most of their own hue back in shade (same luminance), and a floor
//    keeps neon paint bright in shade (the key art's shadows are deep saturated colour, not mud).
//  - halftone: a screen-space dot screen (45 degrees) in the shaded band only. Inside the dots
//    the paint goes deeper and toward the biome shade hue (plum / indigo / violet), so shadows on
//    features read as printed colour, never grey. Dot cell size and strength per tier
//    (uCourseHT: cell px, amount, depth); 0 amount turns it off (e.g. if the post adds one).
const COURSE_SHADE = {
  uCourseShade: { value: new THREE.Vector4(0.85, 0.8, 0, 0) }, // x: shade floor of saturated paint, y: of white paint (share of albedo)
  uCourseHT: { value: new THREE.Vector4(1.0, 1.0, 0.6, 0) }, // x: dot cell as a share of WS2's global cell
  uApexDot: HALFTONE.uApexDot, // WS2's global dot screen (cell px scaled with the buffer): same grid
};
const SHADE_PARS = /* glsl */ `
uniform vec4 uCourseShade;
uniform vec4 uCourseHT;
uniform vec4 uApexDot;
vec3 csRgb2Hsv( vec3 c ) {
  vec4 K = vec4( 0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0 );
  vec4 p = mix( vec4( c.bg, K.wz ), vec4( c.gb, K.xy ), step( c.b, c.g ) );
  vec4 q = mix( vec4( p.xyw, c.r ), vec4( c.r, p.yzx ), step( p.x, c.r ) );
  float d = q.x - min( q.w, q.y );
  return vec3( abs( q.z + ( q.w - q.y ) / ( 6.0 * d + 1e-6 ) ), d / ( q.x + 1e-6 ), q.x );
}
vec3 csHsv2Rgb( vec3 c ) {
  vec3 p = abs( fract( c.xxx + vec3( 1.0, 2.0 / 3.0, 1.0 / 3.0 ) ) * 6.0 - 3.0 );
  return c.z * mix( vec3( 1.0 ), clamp( p - 1.0, 0.0, 1.0 ), c.y );
}
// comic shade of a paint hue: yellow -> orange, orange -> red, pink -> magenta, lime -> green,
// cyan -> blue (never toward brown / grey)
float csShift( float h ) {
  return h < 0.09 ? -0.012 : ( h < 0.2 ? -0.05 : ( h > 0.8 ? -0.06 : 0.07 ) );
}
`;
const shadeChunk = (toon) => /* glsl */ `
{
  vec3 hkA = diffuseColor.rgb;
  float hkMax = max( hkA.r, max( hkA.g, hkA.b ) );
  float hkSat = ( hkMax - min( hkA.r, min( hkA.g, hkA.b ) ) ) / max( hkMax, 1e-3 );
  vec3 hkL = vec3( 0.2126, 0.7152, 0.0722 );
  vec3 hkI = reflectedLight.indirectDiffuse;
  float hkW = smoothstep( 0.18, 0.6, hkSat );
  vec3 hkKeep = dot( hkI, hkL ) * hkA / max( dot( hkA, hkL ), 1e-3 );
  vec3 hkOut = mix( hkI, hkKeep, 0.92 * hkW );
  hkOut = max( hkOut, hkA * uCourseShade.x * hkW );
  ${
    toon
      ? `
  float htShade = 1.0 - apexToonLit;
  vec3 htHue = uApexToonShade.rgb / max( max( uApexToonShade.r, max( uApexToonShade.g, uApexToonShade.b ) ), 1e-3 );
  // white paint and concrete in shade: a light tint of the biome shade hue, never mud
  hkOut = max( hkOut, hkA * uCourseShade.y * mix( vec3( 1.0 ), htHue, 0.55 ) * ( 1.0 - hkW ) );
  // saturated paint shifts to its comic shade hue in shade (same value, more saturation)
  vec3 htHsv = csRgb2Hsv( max( hkOut, vec3( 1e-4 ) ) );
  float htSh = csShift( htHsv.x );
  vec3 htHalf = csHsv2Rgb( vec3( fract( htHsv.x + htSh * 0.5 ), min( 1.0, htHsv.y * 1.05 ), htHsv.z ) );
  hkOut = mix( hkOut, htHalf, hkW * htShade );
  vec2 htP = gl_FragCoord.xy / max( uCourseHT.x * uApexDot.x, 2.0 );
  htP = vec2( htP.x + htP.y, htP.x - htP.y ) * 0.70710678;
  float htD = length( fract( htP ) - 0.5 );
  float htR = 0.46 * sqrt( clamp( htShade * uCourseHT.y, 0.0, 1.0 ) );
  float htM = ( 1.0 - smoothstep( htR - 0.06, htR + 0.06, htD ) ) * htShade * step( 0.001, uCourseHT.y );
  // inside a dot: saturated paint takes its full comic shade hue (a little deeper, more
  // saturated); whites and concrete go deeper toward the biome shade hue
  vec3 htPaint = csHsv2Rgb( vec3( fract( htHsv.x + htSh ), min( 1.0, htHsv.y * 1.12 + 0.08 ), htHsv.z * min( 1.0, uCourseHT.z * 1.35 ) ) );
  vec3 htDeep = mix( hkOut * uCourseHT.z * mix( vec3( 1.0 ), htHue, 0.5 ), htPaint, hkW );
  hkOut = mix( hkOut, htDeep, htM );`
      : ''
  }
  reflectedLight.indirectDiffuse = hkOut;
}
`;
function injectCourseShade(shader) {
  if (!shader.fragmentShader.includes('#include <aomap_fragment>')) return;
  const toon = shader.fragmentShader.includes('apexToonLit') && shader.fragmentShader.includes('uApexToonShade');
  Object.assign(shader.uniforms, COURSE_SHADE);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\n' + SHADE_PARS)
    .replace('#include <aomap_fragment>', shadeChunk(toon) + '\n#include <aomap_fragment>');
}
// per tier: dot cell (share of the global cell), amount, depth inside the dots
const HT_TIER = { high: [1.0, 1.0, 0.6], medium: [1.0, 1.0, 0.62], low: [1.15, 0.85, 0.66] };

// Course paint keeps its lane colour at range: the shared aerial perspective (core/materials.js
// 'aerial' hook) is applied at a capped strength on course features (lit + glow), so a far kicker
// or ring still reads yellow / lime through the haze. Ground paint (decal layer) keeps the full
// fog so it matches the terrain under it.
const COURSE_FOG = { uCourseFog: { value: 0.45 } };
const AERIAL_LINE = 'gl_FragColor.rgb = apexAerial(gl_FragColor.rgb, vApWorldPos);';
function injectCourseFog(shader) {
  if (!shader.fragmentShader.includes(AERIAL_LINE)) return;
  Object.assign(shader.uniforms, COURSE_FOG);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform float uCourseFog;')
    .replace(AERIAL_LINE, '{ vec3 cfC = gl_FragColor.rgb; gl_FragColor.rgb = mix( cfC, apexAerial( cfC, vApWorldPos ), uCourseFog ); }');
}
// Near-camera dissolve (course materials only): geometry closer than uCourseNear.y metres to
// the camera breaks up into a halftone dot screen and is gone inside uCourseNear.x, so a chase or
// staged camera that ends up on a kicker deck, inside a crate burst or against a ring sees the
// course beyond instead of a wall of paint (the standard camera-occluder fade, done as comic
// dots on the screen grid). Discarded fragments write no depth: the post ink skips them too.
// x: gone within, y: solid beyond (m), z: dot cell (px), w: 1 = on
const COURSE_NEAR = { uCourseNear: { value: new THREE.Vector4(1.6, 3.6, 6, 1) } };
const NEAR_CHUNK = /* glsl */ `
if ( uCourseNear.w > 0.5 ) {
  float cnF = smoothstep( uCourseNear.x, uCourseNear.y, distance( vApWorldPos, cameraPosition ) );
  if ( cnF < 0.999 ) {
    vec2 cnP = gl_FragCoord.xy / max( uCourseNear.z, 2.0 );
    cnP = vec2( cnP.x + cnP.y, cnP.x - cnP.y ) * 0.70710678;
    if ( length( fract( cnP ) - 0.5 ) > 0.72 * cnF ) discard;
  }
}
`;
function injectCourseNear(shader) {
  if (!shader.fragmentShader.includes('varying vec3 vApWorldPos')) return;
  if (!shader.fragmentShader.includes('#include <clipping_planes_fragment>')) return;
  Object.assign(shader.uniforms, COURSE_NEAR);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform vec4 uCourseNear;')
    .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + NEAR_CHUNK);
}
const RECORD_KEY = -1;
/** Entity key of a fork flank piece (negative, never collides with sim ids or RECORD_KEY). */
export const flankKey = (forkId, piece) => -(forkId * 8 + piece + 10);
const _p = new THREE.Vector3();

export class NextCourse {
  constructor(ctx) {
    this.ctx = ctx;
    this.terrain = null;
    this._frame = 0;
    this.entities = new Map();
    this.recordDist = 0;

    this.root = new THREE.Group();
    this.root.name = 'next:course';
    this.root.userData.budget = 'course';
    ctx.scene.add(this.root);

    // one graffiti atlas for every course surface: plain geometry samples its SOLID cell, decals
    // cut their shape out with the alpha test (shadow casters too: three's depth variant copies
    // map + alphaTest)
    const atlas = courseAtlas();
    this.atlasTex = atlas;
    const lit = makeMaterial('standard', { vertexColors: true, roughness: 0.82, metalness: 0, map: atlas, alphaTest: 0.5 });
    lit.name = 'course:lit';
    // the course runs its own dot screen (on WS2's grid) that keeps paint in its own hue
    lit.userData.noHalftone = true;
    chainHook(lit, 'courseShade', injectCourseShade);
    chainHook(lit, 'courseFog', injectCourseFog);
    chainHook(lit, 'courseNear', injectCourseNear);
    // paint on the track: same program as lit (the rim hook already skips up-facing surfaces)
    const decal = makeMaterial('standard', {
      vertexColors: true,
      roughness: 0.9,
      metalness: 0,
      map: atlas,
      alphaTest: 0.5,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
    });
    decal.name = 'course:decal';
    decal.userData.noHalftone = true;
    chainHook(decal, 'courseShade', injectCourseShade);
    chainHook(decal, 'courseNear', injectCourseNear);
    const glow = makeMaterial('basic', { vertexColors: true, map: atlas, alphaTest: 0.5 });
    glow.color.setScalar(GLOW_GAIN);
    glow.name = 'course:glow';
    chainHook(glow, 'courseFog', injectCourseFog);
    chainHook(glow, 'courseNear', injectCourseNear);
    // flat neon paint (unlit, gain 1): ring bands and thermals keep their lime at every distance
    // and on the face turned away from the sun; same program family as glow (no new draws)
    const paint = makeMaterial('basic', { vertexColors: true, map: atlas, alphaTest: 0.5 });
    paint.name = 'course:paint';
    chainHook(paint, 'courseFog', injectCourseFog);
    chainHook(paint, 'courseNear', injectCourseNear);
    this.atlas = new LabelAtlas();
    const label = makeMaterial('basic', { map: this.atlas.texture });
    label.name = 'course:label';
    this.mats = { lit, decal, glow, label, paint };

    this.layers = {
      lit: new MergedLayer({ name: 'lit', maxVerts: 110000, maxIdx: 330000, material: lit, castShadow: true }),
      decal: new MergedLayer({ name: 'decal', maxVerts: 24000, maxIdx: 72000, material: decal }),
      glow: new MergedLayer({ name: 'glow', maxVerts: 30000, maxIdx: 90000, material: glow }),
      label: new MergedLayer({ name: 'label', maxVerts: 400, maxIdx: 600, material: label }),
    };
    for (const k of LAYERS) this.root.add(this.layers[k].mesh);

    const G = makeItemGeometries();
    const pool = (name, geo, mat, cap, castShadow = false) => {
      const p = new DynPool(name, geo, mat, cap, { castShadow });
      this.root.add(p.mesh);
      return p;
    };
    this.pools = {
      star: pool('star', G.star, lit, 48),
      gem: pool('gem', G.gem, lit, 256),
      crate: pool('crate', G.crate, lit, 64, true),
      repair: pool('repair', G.repair, lit, 16, true),
      hoop: pool('hoop', G.hoop, paint, 32),
      ringGlow: pool('ringGlow', G.ringGlow, glow, 32),
      targetCore: pool('targetCore', G.targetCore, glow, 16),
      targetGyro: pool('targetGyro', G.targetGyro, lit, 16),
      thermal: pool('thermal', G.thermal, paint, 48),
      pine: pool('pine', G.pine, lit, 48, true),
      rock: pool('rock', G.rock, lit, 48, true),
      hoodoo: pool('hoodoo', G.hoodoo, lit, 48, true),
      icePillar: pool('icePillar', G.icePillar, lit, 48, true),
    };
    this._poolList = Object.values(this.pools);
    this._nearOnlyDone = false;
    this._castTier = null;
    // drop entities the sim no longer lists (bound once: no per-frame closure or entry arrays)
    this._sweep = (e, id) => {
      if (e.seen !== this._frame && id !== RECORD_KEY) this._remove(id, e);
    };
  }

  setTerrain(terrain) {
    if (this.terrain && terrain !== this.terrain) this._clearAll();
    this.terrain = terrain;
  }

  reset(game, bestDist) {
    this.terrain = game.terrain;
    this._clearAll();
    this.syncRecordArch(bestDist || 0);
  }

  _clearAll() {
    for (const k of LAYERS) this.layers[k].clear();
    this.entities.clear();
    this.recordDist = 0;
  }

  // ------------------------------------------------------------------------------------------
  // Merged entities
  // ------------------------------------------------------------------------------------------

  _build(kind, obj, flashed) {
    const parts = { lit: new Part(), decal: new Part(), glow: new Part(), label: new Part() };
    const T = this.terrain;
    switch (kind) {
      case 'feature':
        buildFeature(parts, T, obj);
        break;
      case 'mini':
        buildMiniKicker(parts, T, obj);
        break;
      case 'chasm':
        buildChasm(parts, T, obj, SLOT_CHASM);
        break;
      case 'zone':
        buildZoneGate(parts, T, obj, this.atlas.slotForZone(obj.zoneId));
        break;
      case 'pad':
        buildPad(parts, T, obj, flashed);
        break;
      case 'gate':
        buildSlalom(parts, T, obj, flashed);
        break;
      case 'needle':
        buildNeedle(parts, T, obj, flashed);
        break;
      case 'record':
        buildRecordArch(parts, T, obj, SLOT_RECORD);
        break;
      case 'flank':
        buildFlank(parts, T, obj.fork, obj.piece);
        break;
      case 'target':
        if (T.getBiomeInfo(obj.s).biome.id !== 'chasm') buildTargetRig(parts, T, obj, deck);
        break;
    }
    const out = {};
    for (const k of LAYERS) out[k] = parts[k].empty ? null : parts[k].build();
    return out;
  }

  _touch(id, kind, obj, flashable = false) {
    let e = this.entities.get(id);
    if (!e) {
      const data = this._build(kind, obj, false);
      e = { kind, entries: {}, alt: null, flashed: false, seen: 0 };
      for (const k of LAYERS) e.entries[k] = data[k] ? this.layers[k].add(data[k]) : null;
      if (flashable) {
        const alt = this._build(kind, obj, true);
        e.alt = {};
        for (const k of LAYERS) e.alt[k] = alt[k] ? alt[k].col : null;
      }
      this.entities.set(id, e);
    }
    e.seen = this._frame;
    return e;
  }

  _flash(e) {
    if (e.flashed || !e.alt) return;
    e.flashed = true;
    for (const k of LAYERS) if (e.alt[k] && e.entries[k]) this.layers[k].recolor(e.entries[k], e.alt[k]);
  }

  _remove(id, e) {
    for (const k of LAYERS) if (e.entries[k]) this.layers[k].remove(e.entries[k]);
    this.entities.delete(id);
  }

  /** Personal-best finish arch at s = bestDist (shown from 100 m). */
  syncRecordArch(bestDist) {
    const rounded = bestDist && bestDist >= 100 ? Math.round(bestDist) : 0;
    if (rounded === this.recordDist) return;
    const old = this.entities.get(RECORD_KEY);
    if (old) this._remove(RECORD_KEY, old);
    this.recordDist = rounded;
    if (!rounded || !this.terrain) return;
    this.atlas.setRecord(rounded);
    const data = this._build('record', rounded, false);
    const e = { kind: 'record', entries: {}, alt: null, flashed: false, seen: Infinity };
    for (const k of LAYERS) e.entries[k] = data[k] ? this.layers[k].add(data[k]) : null;
    this.entities.set(RECORD_KEY, e);
  }

  _syncMerged(c) {
    for (const f of c.features || NONE) this._touch(f.id, 'feature', f);
    // fork flank walls: 4 pieces per fork under negative keys, at most one piece built per frame
    // (a piece is a few thousand vertices: building a whole fork at once cost ~13 ms)
    let flankBuilt = this._flankAll === true ? null : false;
    for (const fk of c.forks || NONE) {
      for (let p = 0; p < FLANK_PIECES; p++) {
        const key = flankKey(fk.id, p);
        const e = this.entities.get(key);
        if (e) e.seen = this._frame;
        else if (!flankBuilt) {
          this._touch(key, 'flank', { fork: fk, piece: p });
          if (flankBuilt === false) flankBuilt = true;
        }
      }
    }
    for (const cl of c.chasmLaunchers || NONE) this._touch(cl.id, 'chasm', cl);
    for (const zg of c.zoneGates || NONE) this._touch(zg.id, 'zone', zg);
    for (const mk of c.miniKickers || NONE) this._touch(mk.id, 'mini', mk);
    for (const pad of c.pads || NONE) {
      const e = this._touch(pad.id, 'pad', pad, true);
      if (pad.triggered || pad.butterAwarded) this._flash(e);
    }
    for (const g of c.slalomGates || NONE) {
      const e = this._touch(g.id, 'gate', g, true);
      if (g.passed) this._flash(e);
    }
    for (const se of c.skyEvents || NONE) {
      if (se.kind === 'target') {
        this._touch(se.id, 'target', se);
        continue;
      }
      if (se.kind !== 'needle') continue;
      const e = this._touch(se.id, 'needle', se, true);
      if (se.triggered) this._flash(e);
    }
    this.entities.forEach(this._sweep);
  }

  // ------------------------------------------------------------------------------------------
  // Instanced, animated items
  // ------------------------------------------------------------------------------------------

  _syncDynamic(c, time, game) {
    const T = this.terrain;
    const P = this.pools;
    const list = this._poolList;
    for (let i = 0; i < list.length; i++) list[i].begin();
    for (const f of c.features || NONE) {
      const yaw = -Math.atan(T.centerXSlope(f.s));
      if (f.type === 'pipe' && f.stars) {
        for (const st of f.stars) {
          if (st.collected) continue;
          ground(T, st.s, st.u, st.h, _p);
          P.star.push(_p.x, _p.y, _p.z, 0, yaw + time * 2.6 + st.id, 0);
        }
      } else if (f.type === 'rings' && f.rings) {
        for (const r of f.rings) this._ring(r, time, 1.4);
      } else if (f.type === 'smash' && f.crates) {
        for (const cr of f.crates) {
          if (cr.smashed) continue;
          // smash crates drawn 15% over the sim's size (chunky hero read; collision unchanged)
          ground(T, cr.s, cr.u, 1.3, _p);
          if (cr.isRepairShard) P.repair.push(_p.x, _p.y, _p.z, 0, time * 1.4, 0, 1.15);
          else P.crate.push(_p.x, _p.y, _p.z, 0, yaw + (cr.id % 3) * 0.12 - 0.12, 0, 1.15);
        }
      }
    }
    for (const cl of c.chasmLaunchers || NONE) for (const r of cl.rings || NONE) this._ring(r, time, 1.2);
    for (const o of c.obstacles || NONE) {
      if (o.smashed) continue;
      ground(T, o.s, o.u, 0, _p);
      const ry = (o.id * 1.7) % 6.283;
      if (o.kind === 'crate') P.crate.push(_p.x, _p.y + 1.05, _p.z, 0, ry, 0, 2.1 / 2.2);
      else if (o.kind === 'pine') P.pine.push(_p.x, _p.y, _p.z, 0, ry, 0, 0.95);
      else if (o.kind === 'hoodoo') P.hoodoo.push(_p.x, _p.y, _p.z, 0, ry, 0, 0.92);
      else if (o.kind === 'icePillar') P.icePillar.push(_p.x, _p.y, _p.z, 0, ry, 0);
      else P.rock.push(_p.x, _p.y, _p.z, 0, ry, 0);
    }
    // pickups the player has already passed are dropped (they can never be reached again and,
    // between the rider and the chase camera, they only block the view)
    const passed = (typeof game.s === 'number' ? game.s : -Infinity) - 0.3;
    for (const pk of c.pickups || NONE) {
      if (pk.collected || pk.s < passed) continue;
      ground(T, pk.s, pk.u, pk.h, _p);
      P.gem.push(_p.x, _p.y, _p.z, Math.sin(time * 2.5 + pk.s) * 0.25, time * 3.0 + pk.s * 0.2, 0);
    }
    for (const se of c.skyEvents || NONE) {
      if (se.kind === 'thermal') {
        deck(T, se.s, se.u, se.h, _p);
        const baseY = _p.y - 6;
        // the chevrons turn to face the camera (a flat marker never goes edge-on)
        const cam = this.ctx.camera;
        const yaw = cam ? Math.atan2(cam.position.x - _p.x, cam.position.z - _p.z) : -Math.atan(T.centerXSlope(se.s));
        for (let i = 0; i < 4; i++) {
          const ph = (time * 0.55 + i / 4) % 1;
          P.thermal.push(_p.x, baseY + ph * 22, _p.z, 0, yaw, 0, 0.7 + ph * 0.5);
        }
      } else if (se.kind === 'target' && !se.triggered) {
        // hangs from the rig's cable (index: buildTargetRig): the gyro faces the flight path and
        // spins in its own plane so its top stays on the hanger; the core spins inside it
        deck(T, se.s, se.u, se.h, _p);
        const yaw = -Math.atan(T.centerXSlope(se.s));
        P.targetCore.push(_p.x, _p.y, _p.z, 0, time * 2.2, 0);
        P.targetGyro.push(_p.x, _p.y, _p.z, 0, yaw, time * 0.9 + se.id);
      }
    }
    for (let i = 0; i < list.length; i++) list[i].end();
  }

  _ring(r, time, spin) {
    if (r.collected) return;
    const T = this.terrain;
    deck(T, r.s, r.u, r.h, _p);
    const yaw = -Math.atan(T.centerXSlope(r.s));
    this.pools.hoop.push(_p.x, _p.y, _p.z, 0, yaw, time * spin * 0.5 + r.id, r.radius);
    this.pools.ringGlow.push(_p.x, _p.y, _p.z, 0, yaw, 0, r.radius);
  }

  // ------------------------------------------------------------------------------------------

  _tierShadows() {
    const tier = this.ctx.tier ? this.ctx.tier.id : 'high';
    if (tier === this._castTier) return;
    this._castTier = tier;
    const ht = HT_TIER[tier] || HT_TIER.medium;
    COURSE_SHADE.uCourseHT.value.set(ht[0], ht[1], ht[2], 0);
    COURSE_NEAR.uCourseNear.value.z = Math.max(4, HALFTONE.uApexDot.value.x * ht[0]);
    // low tier: triangles are the tight budget; the merged course does not cast there
    this.layers.lit.mesh.castShadow = tier !== 'low';
    for (const k of ['crate', 'repair', 'pine', 'rock', 'hoodoo', 'icePillar']) this.pools[k].mesh.castShadow = tier !== 'low';
  }

  update(game, dt) {
    void dt;
    if (!this.terrain || game.terrain !== this.terrain) this.setTerrain(game.terrain);
    this._frame++;
    if (!this._nearOnlyDone && this.ctx.lighting && this.ctx.lighting.nearCascadeOnly) {
      for (const k of ['crate', 'repair', 'pine', 'rock', 'hoodoo', 'icePillar']) this.ctx.lighting.nearCascadeOnly(this.pools[k].mesh);
      this._nearOnlyDone = true;
    }
    this._tierShadows();
    const c = game.course;
    this._syncMerged(c);
    // time-sliced repack of the merged layers: one layer, ~6k vertices per frame at most
    for (const k of LAYERS) {
      if (this.layers[k].packing) {
        this.layers[k].step(6000);
        break;
      }
    }
    this._syncDynamic(c, game.time || 0, game);
    if (typeof game.bestDist === 'number') this.syncRecordArch(game.bestDist);
  }

  /** Staged shots / loading: build every pending flank piece now (no per-frame cap). */
  buildAllNow(game) {
    if (!this.terrain || game.terrain !== this.terrain) return;
    this._flankAll = true;
    this._syncMerged(game.course);
    this._flankAll = false;
    for (const k of LAYERS) while (this.layers[k].packing) this.layers[k].step(1e9);
  }

  /** Debug / harness: live triangles per layer and pool. */
  stats() {
    const out = {};
    for (const k of LAYERS) out[k] = Math.round(this.layers[k].drawTris);
    for (const k in this.pools) out[k] = Math.round(this.pools[k].tris);
    return out;
  }
}
