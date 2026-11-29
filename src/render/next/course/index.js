// APEX DROP next — gameplay course features (owned by WS4). Toy-world build.
//
// Replaces the WS0 adapter (legacy MountainWorld feature meshes) with toy course features built
// at the sim's exact positions and dimensions, in a fixed small number of draws:
//   merged layers (layer.js; per-feature geometry, one draw each however many features live):
//     lit    toon-lit vertex colour: rails, posts, kickers, walls, arches, pad rails, gates ...
//     decal  lane paint on the track (stripes, chevrons, pads, thresholds), lit, no shadow cast
//     glow   unlit flat bright bands (arch strips, icons, beacons, needle bridge, gate lamps)
//     label  zone / chasm / record cards from one canvas atlas (labels.js)
//   instanced pools (dynamic.js; animated or collectable, refilled each frame from the sim):
//     stars, gems, crates, repair crate, ring hoops + glow bands, sky targets, thermal rings,
//     obstacles (pine, rock, hoodoo, ice pillar)
// All lit materials share one MeshStandardMaterial created through core/materials.js (toon ramp,
// rim, CSM and aerial fog hooks apply); the glow and label materials are MeshBasic. Merged layers
// are rewritten only when the sim spawns, prunes or flashes something.
// Interface (unchanged): new NextCourse(ctx); setTerrain(terrain); update(game, dt);
// reset(game, bestDist); syncRecordArch(bestDist).

import * as THREE from 'three';
import { makeMaterial, chainHook } from '../core/materials.js';
import { MergedLayer } from './layer.js';
import { Part } from './part.js';
import { DynPool, makeItemGeometries } from './dynamic.js';
import { GLOW_GAIN } from './palette.js';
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

const LAYERS = ['lit', 'decal', 'glow', 'label'];
const NONE = [];

// Lane colours must read in shade too. The global toon hook (lighting/toon.js) hue-shifts shaded
// ambient toward the biome shade colour (cream -> lavender), which turns a cyan rail or a coral
// arch facing away from the sun into the same lavender as the snow. This hook gives saturated
// albedos most of their own hue back in shade (same luminance, so the coloured-shadow value
// structure stays); low-saturation colours (cream, ice) keep the lavender shade.
const HUE_KEEP = /* glsl */ `
{
  vec3 hkA = diffuseColor.rgb;
  float hkMax = max( hkA.r, max( hkA.g, hkA.b ) );
  float hkSat = ( hkMax - min( hkA.r, min( hkA.g, hkA.b ) ) ) / max( hkMax, 1e-3 );
  vec3 hkL = vec3( 0.2126, 0.7152, 0.0722 );
  vec3 hkI = reflectedLight.indirectDiffuse;
  vec3 hkKeep = dot( hkI, hkL ) * hkA / max( dot( hkA, hkL ), 1e-3 );
  reflectedLight.indirectDiffuse = mix( hkI, hkKeep, 0.8 * smoothstep( 0.18, 0.6, hkSat ) );
}
`;
function injectHueKeep(shader) {
  if (!shader.fragmentShader.includes('#include <aomap_fragment>')) return;
  shader.fragmentShader = shader.fragmentShader.replace('#include <aomap_fragment>', HUE_KEEP + '\n#include <aomap_fragment>');
}
const RECORD_KEY = -1;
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

    const lit = makeMaterial('standard', { vertexColors: true, roughness: 0.82, metalness: 0 });
    lit.name = 'course:lit';
    chainHook(lit, 'courseHue', injectHueKeep);
    // paint on the track: same program as lit (the rim hook already skips up-facing surfaces)
    const decal = makeMaterial('standard', {
      vertexColors: true,
      roughness: 0.9,
      metalness: 0,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
    });
    decal.name = 'course:decal';
    chainHook(decal, 'courseHue', injectHueKeep);
    const glow = makeMaterial('basic', { vertexColors: true });
    glow.color.setScalar(GLOW_GAIN);
    glow.name = 'course:glow';
    this.atlas = new LabelAtlas();
    const label = makeMaterial('basic', { map: this.atlas.texture });
    label.name = 'course:label';
    this.mats = { lit, decal, glow, label };

    this.layers = {
      lit: new MergedLayer({ name: 'lit', maxVerts: 90000, maxIdx: 300000, material: lit, castShadow: true }),
      decal: new MergedLayer({ name: 'decal', maxVerts: 24000, maxIdx: 72000, material: decal }),
      glow: new MergedLayer({ name: 'glow', maxVerts: 30000, maxIdx: 90000, material: glow }),
      label: new MergedLayer({ name: 'label', maxVerts: 400, maxIdx: 600, material: label, uv: true }),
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
      hoop: pool('hoop', G.hoop, lit, 32),
      ringGlow: pool('ringGlow', G.ringGlow, glow, 32),
      targetCore: pool('targetCore', G.targetCore, glow, 16),
      targetGyro: pool('targetGyro', G.targetGyro, lit, 16),
      thermal: pool('thermal', G.thermal, glow, 48),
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
    const parts = { lit: new Part(), decal: new Part(), glow: new Part(), label: new Part(true) };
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
      if (se.kind !== 'needle') continue;
      const e = this._touch(se.id, 'needle', se, true);
      if (se.triggered) this._flash(e);
    }
    this.entities.forEach(this._sweep);
  }

  // ------------------------------------------------------------------------------------------
  // Instanced, animated items
  // ------------------------------------------------------------------------------------------

  _syncDynamic(c, time) {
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
          ground(T, cr.s, cr.u, 1.15, _p);
          if (cr.isRepairShard) P.repair.push(_p.x, _p.y, _p.z, 0, time * 1.4, 0);
          else P.crate.push(_p.x, _p.y, _p.z, 0, yaw + (cr.id % 3) * 0.12 - 0.12, 0);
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
    for (const pk of c.pickups || NONE) {
      if (pk.collected) continue;
      ground(T, pk.s, pk.u, pk.h, _p);
      P.gem.push(_p.x, _p.y, _p.z, Math.sin(time * 2.5 + pk.s) * 0.25, time * 3.0 + pk.s * 0.2, 0);
    }
    for (const se of c.skyEvents || NONE) {
      if (se.kind === 'thermal') {
        deck(T, se.s, se.u, se.h, _p);
        const baseY = _p.y - 6;
        for (let i = 0; i < 4; i++) {
          const ph = (time * 0.55 + i / 4) % 1;
          P.thermal.push(_p.x, baseY + ph * 22, _p.z, 0, 0, 0, 0.8 + ph * 0.45);
        }
      } else if (se.kind === 'target' && !se.triggered) {
        deck(T, se.s, se.u, se.h, _p);
        const bob = Math.sin(time * 3.6 + se.id) * 0.55;
        P.targetCore.push(_p.x, _p.y + bob, _p.z, 0, time * 2.2, 0);
        P.targetGyro.push(_p.x, _p.y + bob, _p.z, time * 1.3, time * 0.9, 0);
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
    this._syncDynamic(c, game.time || 0);
    if (typeof game.bestDist === 'number') this.syncRecordArch(game.bestDist);
  }

  /** Debug / harness: live triangles per layer and pool. */
  stats() {
    const out = {};
    for (const k of LAYERS) out[k] = Math.round(this.layers[k].drawTris);
    for (const k in this.pools) out[k] = Math.round(this.pools[k].tris);
    return out;
  }
}
