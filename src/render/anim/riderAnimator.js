// APEX DROP — the ?anim=2 rider animator (rider animation plan, section 5).
//
// Runs at the end of RiderRig.update() and owns the pose of the toy rider's 19 joints, the body placement and the
// vehicle skeleton, once the vehicle's clip pack has loaded (until then today's procedural pose shows):
//
//   0 base       per-vehicle loops blended by damped drivers (speed, edge, tuck, preload, air, spin/flip rate)
//   1 actions    one-shot clips started by sim events or by state changes (bots have no events): pop, land
//                soft/hard/sketchy, grabs and übers with hold windows, rail enter/loop/exit, bail + get-up
//   1b upper     celebrations on the upper-body mask, from the character pack
//   2 procedural bike crank / steer / wheels, board flex from speed
//   3 IK         feet locked to the bindings / skis / pedals, hands to the bike grips (two-bone, ik.js)
//   4 springs    accessory bones (cape, tail) as damped pendulums driven by speed and vertical acceleration
//   5 mirror     goofy characters mirror the snowboard pose (right foot forward)
//
// The wingsuit flies on the procedural flight pose until its pack loads, with the skinned membrane and the jet pack
// riding the chest bone either way.
import * as THREE from 'three';
import { attachWingMembrane } from '../toy/wingMembrane.js';
import { TOY_BONES, TOY_JOINT_PROPS, TOY_REST } from '../toy/rig.js';
import { Pose, layoutFor, maskFor } from './pose.js';
import { packIfReady, sampleClip } from './library.js';
import { ikFootToMount, ikHandToMount, qaxis, qmul } from './ik.js';
import { VEHICLE_RIGS } from './vehicleRigs.js';
import { loadVehicleRigGeometry, VehicleRig } from './vehicleRig.js';
import { personalityFor } from './personality.js';
import { RiderPolish } from './polish.js';
import { FlowLayer } from './flow.js';
import { predictAirRemaining } from '../../sim/airTrick.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const damp = (cur, target, k, dt) => cur + (target - cur) * (1 - Math.exp(-k * dt));
const smooth01 = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };

const _m = new THREE.Matrix4();
const _inv = new THREE.Matrix4();

/** Toy jet pack nozzles in chest space (tools/models/vehicles/wingsuit.mjs buildWingsuitPack). */
const PACK_NOZZLES = [[-0.086, -0.17, 0.252], [0.086, -0.17, 0.252]];

/**
 * Clip names per vehicle (no clip is shared between vehicles: plan 6.0). Missing clips fall back to the base pose,
 * so a pack can grow clip by clip.
 */
export const CLIP_SETS = {
  board: {
    base: {
      ride: 'board_ride', idle: 'board_idle', turnL: 'board_carve_heel', turnR: 'board_carve_toe', tuck: 'board_tuck',
      preload: 'board_preload', air: 'board_air', airTuck: 'board_flip_tuck', spinL: 'board_spin_l', spinR: 'board_spin_r',
      manual: 'board_butter', push: 'board_skate_push',
    },
    pop: 'board_ollie', popAlt: 'board_nollie',
    land: { soft: 'board_land_soft', hard: 'board_land_hard', sketchy: 'board_land_sketchy' },
    grab: { indy: 'board_grab_indy', method: 'board_grab_method', melon: 'board_grab_melon', japan: 'board_grab_japan', tail: 'board_grab_tail' },
    uber: ['board_uber_superman', 'board_uber_rocket', 'board_uber_onefoot'],
    rail: { '50-50 GRIND': 'board_rail_5050', BOARDSLIDE: 'board_rail_boardslide', NOSEPRESS: 'board_rail_nosepress', TAILPRESS: 'board_rail_tailpress', BLUNTSLIDE: 'board_rail_boardslide' },
    railEnter: 'board_rail_enter', railExit: 'board_rail_exit',
    bail: ['board_bail_faceplant', 'board_bail_backslam'], getup: 'board_getup',
    celebrate: 'board_celebrate', finish: 'board_hockey_stop',
    feet: { L: 'bindFront', R: 'bindBack' },
    mirror: true,
  },
  ski: {
    base: {
      ride: 'ski_ride', idle: 'ski_idle', turnL: 'ski_carve_l', turnR: 'ski_carve_r', tuck: 'ski_tuck', preload: 'ski_preload',
      air: 'ski_air', airTuck: 'ski_air_tuck', spinL: 'ski_air_layout', spinR: 'ski_air_layout', manual: 'ski_rail_slide',
    },
    pop: 'ski_pop', popAlt: 'ski_pop',
    land: { soft: 'ski_land_soft', hard: 'ski_land_hard', sketchy: 'ski_land_sketchy' },
    grab: { mute: 'ski_grab_mute', safety: 'ski_grab_safety', screamin: 'ski_grab_screamin', daffy: 'ski_grab_daffy', tailcross: 'ski_grab_tailcross' },
    uber: 'ski_uber_heli',
    rail: { default: 'ski_rail_slide' },
    railEnter: 'ski_rail_enter', railExit: 'ski_rail_exit',
    plantL: 'ski_pole_plant_l', plantR: 'ski_pole_plant_r',
    bail: ['ski_bail_yardsale'], getup: 'ski_getup',
    celebrate: 'ski_celebrate', finish: 'ski_hockey_stop',
    feet: { L: 'bindL', R: 'bindR' },
  },
  bike: {
    base: {
      ride: 'bike_ride', idle: 'bike_idle', turnL: 'bike_corner_l', turnR: 'bike_corner_r', tuck: 'bike_tuck', preload: 'bike_preload',
      air: 'bike_air', airTuck: 'bike_air', spinL: 'bike_air', spinR: 'bike_air', manual: 'bike_manual', pedal: 'bike_pedal',
    },
    pop: 'bike_punch', popAlt: 'bike_punch',
    land: { soft: 'bike_land', hard: 'bike_land_pump', sketchy: 'bike_land_sketchy' },
    grab: { whip: 'bike_trick_whip', superman: 'bike_trick_superman', tailwhip: 'bike_trick_tailwhip', nohand: 'bike_trick_nohander', tabletop: 'bike_trick_tabletop' },
    uber: 'bike_uber_backflip',
    rail: { default: 'bike_rail_peg' },
    railEnter: 'bike_rail_enter', railExit: 'bike_rail_exit',
    pump: 'bike_pump',
    bail: ['bike_bail_otb'], getup: 'bike_remount',
    celebrate: 'bike_celebrate', finish: 'bike_finish_wheelie',
    feet: { L: 'pedalL', R: 'pedalR' },
    hands: { L: 'gripL', R: 'gripR' },
  },
  wing: {
    base: { ride: 'wing_stand', idle: 'wing_stand', glide: 'wing_glide', dive: 'wing_dive', flare: 'wing_flare', bankL: 'wing_bank_l', bankR: 'wing_bank_r', prox: 'wing_proximity' },
    pop: 'wing_exit', popAlt: 'wing_exit',
    land: { soft: 'wing_land', hard: 'wing_land', sketchy: 'wing_land' },
    grab: { roll: 'wing_trick_roll', flare: 'wing_trick_skyflare', bank: 'wing_trick_knife', cobra: 'wing_trick_cobra' },
    uber: 'wing_uber_barrel',
    flareBurst: 'wing_flare_burst',
    rail: { default: 'wing_skim' },
    bail: ['wing_bail_spin'], getup: 'wing_recover',
    celebrate: 'wing_celebrate',
  },
};

const BAIL_GETUP_AT = 0.32; // seconds of wipeoutT left when the get-up starts (wipeout lasts 0.85 s)

/** One playing clip on the action or upper layer. */
class Track {
  constructor(clip, { t = 0, fadeIn = 0.08, fadeOut = 0.15, hold = null, mask = null, until = null } = {}) {
    this.clip = clip; this.t = t; this.fadeIn = fadeIn; this.fadeOut = fadeOut;
    this.hold = hold;        // () => boolean: loop inside clip.hold while true
    this.until = until;      // () => boolean: keep the last frame while true (bails)
    this.mask = mask;
    this.w = fadeIn > 0 ? 0 : 1;
    this.dying = false;
  }
}

export class RiderAnimator {
  constructor(rig) {
    this.rig = rig;
    this.membrane = null;
    this._membraneRider = null;
    this.wing = { pitch: 0, bank: 0, open: 0, flare: 0 };
    this.events = [];
    this.vehicle = null;
    this.layout = null;
    this.out = null; this.tmp = null;
    this.tracks = [];
    this.upper = null;
    this.w = {};                 // damped base weights
    this.prev = { mode: null, vy: 0, spinDeg: 0, flipDeg: 0, grabbing: false, uber: false, steerSign: 0, rail: null };
    this.spinRate = 0; this.flipRate = 0;
    this.crank = 0; this.wheelSpin = 0;
    this.vrigs = {}; this._vrigLoading = {};
    this.springs = { capeX: 0, capeV: 0, tailY: 0, tailV: 0, tailX: 0, tailXV: 0, lastVy: 0 };
    this.celebrateCooldown = 0;
    this.personality = personalityFor(rig.outfit);
    this._outfitKey = null;
    this.debug = null;           // { clip, t } (pose sheet harness): force one clip
    this.polish = new RiderPolish(this); // reactions, look-at, breathing, bumps, wind, idle
    this.flow = new FlowLayer(); // weight channels: crouch, pop, prepare-to-land, absorb, recover
    this.goofyMirror = false;
    this.active = false;         // true once a pack drives the joints
    this.joints = Object.fromEntries(TOY_BONES.map((b) => [b, rig[TOY_JOINT_PROPS[b]]]));
  }

  /** Sim events for this rider (main.js handleEvents), consumed on the next update. */
  pushEvents(events) {
    for (const e of events) this.events.push(e);
  }

  _ensureMembrane() {
    const rider = this.rig.toy?.ready ? this.rig.toy.rider : null;
    if (rider === this._membraneRider) return;
    this.membrane?.dispose();
    this.membrane = rider ? attachWingMembrane(rider) : null;
    this._membraneRider = rider;
  }

  _vehicleRig(v) {
    if (!VEHICLE_RIGS[v]?.bones.length) return null;
    if (this.vrigs[v]) return this.vrigs[v];
    if (!this._vrigLoading[v]) {
      this._vrigLoading[v] = true;
      loadVehicleRigGeometry(v).then((parts) => {
        if (!parts) return;
        const j = this.joints;
        this.vrigs[v] = new VehicleRig(v, parts, this.rig.bodyGroup, { handL: j.handL, handR: j.handR });
        this.vrigs[v].visible = false;
      }).catch((e) => { console.warn('vehicle rig failed to load', v, e); });
    }
    return null;
  }

  update(game, dt) {
    const rig = this.rig;
    if (!rig.toy?.ready) return;
    this._ensureMembrane();
    const outfitKey = rig.outfit && JSON.stringify(rig.outfit);
    if (outfitKey !== this._outfitKey) {
      // a new character in the lobby shows off its signature celebration
      if (this._outfitKey && rig.lobbyMode && this.active) this._celebrateSoon = 0.35;
      this._outfitKey = outfitKey;
      this.personality = personalityFor(rig.outfit);
    }
    if (this._celebrateSoon !== undefined && rig.toy.ready) {
      this._celebrateSoon -= dt;
      if (this._celebrateSoon <= 0) { this._celebrateSoon = undefined; this.celebrate(game.vehicle !== 'bike'); }
    }
    dt = Math.min(dt, 0.1);
    const v = game.vehicle;
    const pack = packIfReady(v);
    const set = CLIP_SETS[v];
    if (v === 'board' || v === 'ski' || v === 'bike') this._vehicleRig(v);
    packIfReady('char');
    packIfReady('react');

    const flying = v === 'wing' && game.mode === 'air' && !rig.lobbyMode;
    if (!pack || !set || (v === 'wing' && !pack.clips.has('wing_glide'))) {
      // procedural fallback (today's pose), plus the phase-1 wingsuit
      this.active = false;
      this._hideVehicleRigs(null);
      if (v === 'wing') this._wing(game, dt, flying);
      else this._relaxV2(dt);
      this._membraneUpdate(game, flying);
      this.events.length = 0;
      return;
    }

    if (v !== this.vehicle) this._switchVehicle(v);
    this.active = true;
    const P = this.out, L = this.layout;
    const inp = this._input(game, dt);

    this.goofyMirror = Boolean(set.mirror && this.personality.stance === 'goofy');
    // ---- events (sim events for the player, state changes for everyone) ----
    if (this.events.length && !this.debug) {
      const evs = this.events;
      const names = new Set(evs.map((e) => e.type || e.name || e));
      this.polish.events(names, (t) => evs.find((e) => (e.type || e.name) === t), inp, game);
      if (names.has('raceFinish')) { this.celebrate(false); this._finishFull = true; }
    }
    // after the finish line, once stopped: the full signature celebration
    if (this._finishFull && inp.speed < 2 && inp.mode === 'ground') { this._finishFull = false; this.celebrate(v !== 'bike'); }
    this._events(inp, pack, set);

    // ---- layer 0: base ----
    this._base(inp, pack, set, dt);

    // ---- layer 1: actions ----
    for (let i = 0; i < this.tracks.length; i++) {
      const tr = this.tracks[i];
      this._advance(tr, dt);
      if (tr.w > 0.001) {
        // a clip from another pack (character celebrations) only carries rider bones: keep the rest of the pose
        if (tr.clip.layout !== L) this.tmp.copy(P);
        sampleClip(tr.clip, tr.t, this.tmp);
        P.blend(this.tmp, tr.w, tr.mask);
      }
    }
    this.tracks = this.tracks.filter((tr) => !(tr.dying && tr.w <= 0.001));
    if (this.upper) {
      const tr = this.upper;
      this._advance(tr, dt);
      const cpack = packIfReady('char');
      if (tr.w > 0.001) {
        sampleClip(tr.clip, tr.t, this.tmpChar || (this.tmpChar = new Pose(layoutFor('wing'))));
        // the char pack's rider bones only (no vehicle bones)
        const src = this.tmpChar;
        for (const b of ['torso', 'chest', 'head', 'armL', 'armR', 'elbowL', 'elbowR', 'handL', 'handR']) {
          const i = L.index[b], j = src.L.index[b];
          this.tmp.q.set(src.q.subarray(j * 4, j * 4 + 4), i * 4);
        }
        const mask = maskFor(L, 'upper');
        // copy the rest from P so the blend only touches the upper body
        for (let b = 0; b < L.nb; b++) if (!mask[b]) this.tmp.q.set(P.q.subarray(b * 4, b * 4 + 4), b * 4);
        this.tmp.t.set(P.t);
        P.blend(this.tmp, tr.w, mask);
      }
      if (tr.dying && tr.w <= 0.001) this.upper = null;
      void cpack;
    }
    if (this.debug) {
      const c = pack.clips.get(this.debug.clip) || packIfReady('char')?.clips.get(this.debug.clip);
      if (c && c.layout === L) sampleClip(c, this.debug.t, P);
      else if (c) { sampleClip(c, this.debug.t, this.tmpChar || (this.tmpChar = new Pose(c.layout))); this._copyRider(this.tmpChar, P); }
    }

    // ---- polish: additive reactions, life (breathing, bumps, wind, idle), look-at ----
    if (!this.debug) this.polish.apply(inp, game, dt);

    // ---- layer 2: procedural vehicle motion ----
    this._procedural(inp, dt, set);

    // ---- flow: stretch / pitch / arm-lift channels with their own settle times (feet IK below keeps the boots on) ----
    if (!this.debug) this._flow(inp, game, dt);

    // ---- layer 3: IK (in the authored, regular-stance space) ----
    if (set.feet && !this.debug) {
      const lock = this._footLock(inp);
      ikFootToMount(P, 'L', set.feet.L, lock, v);
      ikFootToMount(P, 'R', set.feet.R, lock, v);
    }
    if (set.hands && !this.debug) {
      // a reaction may free one hand from the grips; the other stays on
      const lock = this._handLock(inp);
      ikHandToMount(P, 'L', set.hands.L, clamp(lock - this.polish.freeW('L'), 0, 1));
      ikHandToMount(P, 'R', set.hands.R, clamp(lock - this.polish.freeW('R'), 0, 1));
    }

    // ---- layer 4: springs ----
    this._springs(inp, dt);

    // ---- layer 5: mirror for goofy riders on the board ----
    if (set.mirror && this.personality.stance === 'goofy') P.mirror();
    // riding switch after a 180 landing (and through the auto-revert): the body turns with the board, but the head
    // and shoulders look over the other shoulder, down the hill. Mirroring their local yaw does exactly that, and
    // blending it with how far round the body is keeps the gaze on the fall line through the whole revert.
    if (set.mirror && Math.abs(inp.fakie) > 0.01) this._switchGaze((1 - Math.cos(inp.fakie)) / 2);

    this._apply(game, inp);
    if (v === 'wing') this._wingAttach(game, dt, flying);
    else this.wing.open = 0;
    this._membraneUpdate(game, flying);
    this.events.length = 0;
  }

  _flow(inp, game, dt) {
    const fi = {
      mode: inp.mode, speed: inp.speed, steer: inp.steer, carve: inp.carve, crouch: inp.crouch, vy: inp.vy, h: inp.h,
      flip: Math.abs(this.flipRate), kind: this._landKind, long: this._longPop,
    };
    const floated = Boolean(game.airFloat);
    const predict = game._predictAirBound || predictAirRemaining;
    this.flow.step(fi, dt, (i, airT) => predict(i.h, i.vy, airT, floated));
    // the clip layer already carries a lot of body motion on action clips; scale the flow channels to stay additive
    let busy = 0;
    for (const tr of this.tracks) busy = Math.max(busy, tr.w);
    const wing = inp.vehicle === 'wing' || inp.mode === 'rail' || inp.mode === 'wipeout';
    this.flow.apply(this.out, wing ? 0 : 1 - 0.35 * busy);
  }

  _copyRider(src, dst) {
    for (const b of TOY_BONES) {
      const i = dst.L.index[b], j = src.L.index[b];
      dst.q.set(src.q.subarray(j * 4, j * 4 + 4), i * 4);
    }
    dst.t[0] = src.t[0]; dst.t[1] = src.t[1]; dst.t[2] = src.t[2];
  }

  /** Drop every playing clip (a bot slot handed to another rider). */
  reset() {
    if (this.vehicle) this._switchVehicle(this.vehicle);
  }

  _switchVehicle(v) {
    this.vehicle = v;
    this.layout = layoutFor(v);
    this.out = new Pose(this.layout);
    this.tmp = new Pose(this.layout);
    this.tracks = [];
    this.upper = null;
    this.w = {};
    this.prev.mode = null;
    this.polish?.reset();
  }

  _input(game, dt) {
    const p = this.prev;
    const spinDeg = game.spinDeg || 0, flipDeg = game.flipDeg || 0;
    const air = game.mode === 'air';
    this.spinRate = damp(this.spinRate, air && dt > 0 ? (spinDeg - p.spinDeg) / dt : 0, 8, dt);
    this.flipRate = damp(this.flipRate, air && dt > 0 ? (flipDeg - p.flipDeg) / dt : 0, 8, dt);
    p.spinDeg = spinDeg; p.flipDeg = flipDeg;
    const goofy = this.personality.stance === 'goofy' && CLIP_SETS[game.vehicle]?.mirror;
    const steer = clamp(game.steerSmooth || 0, -1, 1);
    return {
      vehicle: game.vehicle,
      mode: this.rig.lobbyMode ? 'lobby' : game.mode,
      speed: this.rig.lobbyMode ? 0 : game.speed || 0,
      // in the authored (regular) space: a goofy rider's toe edge is on the other side
      steer: goofy ? -steer : steer,
      carve: game.carveIntensity || 0,
      crouch: clamp(game.crouchCharge || 0, 0, 1),
      tuck: Boolean(game.boosting || game.tucking),
      grabbing: Boolean(game.grabbing && game.mode === 'air'),
      grabId: game.grabObj?.id || null,
      uber: Boolean(game.uberInAir && game.mode === 'air'),
      manual: Boolean(game.manualing),
      rail: game.railGrindName || '',
      h: game.h || 0, vy: game.vy || 0,
      wingPitch: clamp(game.wingPitch || 0, -1, 1),
      flareT: game.wingFlareBurstT || 0,
      wipeoutT: game.wipeoutT || 0,
      time: game.time || 0,
      prox: game.proximityHeat || 0,
      fakie: game.fakieYaw || 0,
    };
  }

  _clip(name) {
    return (name && packIfReady(this.vehicle)?.clips.get(name)) || null;
  }

  /** Start an action clip; older actions fade out underneath. */
  play(name, opts = {}) {
    const clip = typeof name === 'string' ? this._clip(name) : name;
    if (!clip) return null;
    const startAt = opts.from === 'release' ? (clip.events?.release || 0) : opts.from === 'contact' ? (clip.events?.contact || 0) : (opts.t || 0);
    for (const tr of this.tracks) if (!tr.dying) { tr.dying = true; tr.fadeOut = Math.max(0.06, Math.min(tr.fadeOut, opts.fadeIn ?? 0.08)); }
    const tr = new Track(clip, { ...opts, t: startAt });
    this.tracks.push(tr);
    if (this.tracks.length > 3) this.tracks.shift();
    return tr;
  }

  _advance(tr, dt) {
    const c = tr.clip;
    tr.t += dt;
    if (tr.hold && c.hold && tr.hold()) {
      const [h0, h1] = c.hold;
      if (tr.t > h1) tr.t = h0 + ((tr.t - h1) % Math.max(0.05, h1 - h0));
    } else if (tr.hold && c.hold && tr.t < c.hold[1] && tr.t > c.hold[0]) {
      tr.t = c.hold[1]; // released: straight into the outro
    }
    if (tr.until && tr.until()) tr.t = Math.min(tr.t, c.duration);
    else if (!c.loop && tr.t >= c.duration - tr.fadeOut && !tr.dying) tr.dying = true;
    if (tr.dying) tr.w = Math.max(0, tr.w - dt / Math.max(0.01, tr.fadeOut));
    else tr.w = Math.min(1, tr.w + dt / Math.max(0.01, tr.fadeIn));
  }

  _current() {
    for (let i = this.tracks.length - 1; i >= 0; i--) if (!this.tracks[i].dying) return this.tracks[i];
    return null;
  }

  _events(inp, pack, set) {
    const p = this.prev;
    const ev = new Set(this.events.map((e) => e.type || e.name || e));
    const evData = (t) => this.events.find((e) => (e.type || e.name) === t);
    const mode = inp.mode;
    const was = p.mode;
    if (was !== mode && was !== null) {
      if (mode === 'air' && was !== 'air') {
        const alt = ev.has('butterPop');
        this.play(alt ? set.popAlt : set.pop, { from: 'release', fadeIn: 0.05, fadeOut: 0.18 });
      } else if ((mode === 'ground' || mode === 'pipe') && was === 'air') {
        let kind = 'soft';
        if (ev.has('landSketchy')) kind = 'sketchy';
        else if (ev.has('stomp') || p.vy < -16 || (inp.vehicle === 'bike' && ev.has('bikePump'))) kind = 'hard';
        this._landKind = kind;
        this.play(set.land[kind], { from: 'contact', fadeIn: 0.05, fadeOut: 0.2 });
      } else if (mode === 'rail') {
        this.play(set.railEnter, { fadeIn: 0.06, fadeOut: 0.12 });
      } else if (was === 'rail' && mode === 'ground') {
        this.play(set.railExit || set.land.soft, { fadeIn: 0.06, fadeOut: 0.18 });
      } else if (mode === 'wipeout') {
        const bails = set.bail;
        const pick = bails[(Math.random() * bails.length) | 0];
        this.play(pick, { fadeIn: 0.05, fadeOut: 0.12, until: () => this.prev.mode === 'wipeout' && this.prev.wipeoutT > BAIL_GETUP_AT });
        this._gotUp = false;
      }
    }
    if (mode === 'wipeout' && !this._gotUp && inp.wipeoutT <= BAIL_GETUP_AT) {
      this._gotUp = true;
      this.play(set.getup, { fadeIn: 0.1, fadeOut: 0.2 });
    }
    if (mode === 'air') {
      // a new grab, or the sim swapped the held grab (a bike frame grab replaced once a spin starts)
      if (inp.grabbing && (!p.grabbing || inp.grabId !== p.grabId)) {
        const name = set.grab[inp.grabId] || Object.values(set.grab)[0];
        this.play(name, { fadeIn: 0.06, fadeOut: 0.2, hold: () => this._in.grabbing });
      }
      if (inp.uber && !p.uber) {
        const u = Array.isArray(set.uber) ? set.uber[(Math.random() * set.uber.length) | 0] : set.uber;
        this.play(u, { fadeIn: 0.08, fadeOut: 0.25, hold: () => this._in.uber });
      }
      if (ev.has('wingFlare') && set.flareBurst) this.play(set.flareBurst, { fadeIn: 0.05, fadeOut: 0.25 });
    }
    if (ev.has('railSwitch')) this.play(set.railEnter, { fadeIn: 0.05, fadeOut: 0.12 });
    if (ev.has('bikePump') && mode === 'ground' && set.pump) this.play(set.pump, { fadeIn: 0.05, fadeOut: 0.15 });
    // pole plants at each edge change (skis)
    if (set.plantL && mode === 'ground' && inp.speed > 8) {
      const s = Math.abs(inp.steer) > 0.35 ? Math.sign(inp.steer) : 0;
      if (s && s !== p.steerSign) {
        const c = this._clip(s > 0 ? set.plantR : set.plantL);
        if (c && !this._current()) this.play(c, { fadeIn: 0.05, fadeOut: 0.12, mask: maskFor(this.layout, 'arms') });
        p.steerSign = s;
      } else if (!s && Math.abs(inp.steer) < 0.1) p.steerSign = 0;
    }
    // celebrations (upper body while riding): a big landed trick or a perfect swap, at most every 6 s
    this.celebrateCooldown -= this._dt || 0;
    const tl = evData('trickLanded');
    if (((tl && (tl.points || 0) >= 1500) || ev.has('perfectSwap')) && this.celebrateCooldown <= 0 && mode === 'ground') {
      this.celebrate();
    }
    p.mode = mode;
    p.vy = inp.vy;
    p.grabbing = inp.grabbing;
    p.grabId = inp.grabbing ? inp.grabId : null;
    p.uber = inp.uber;
    p.wipeoutT = inp.wipeoutT;
    this._in = inp;
  }

  /**
   * The character's signature celebration (char pack): full body as an action (lobby, finish) or the upper-body
   * version over the riding pose; falls back to the vehicle's own celebration.
   */
  celebrate(full = false) {
    const cp = packIfReady('char');
    const name = this.personality.celebrate + (full ? '' : '_up');
    const clip = cp?.clips.get(name) || cp?.clips.get(this.personality.celebrate);
    this.celebrateCooldown = 6;
    if (clip && full) { this.play(clip, { fadeIn: 0.15, fadeOut: 0.3 }); return true; }
    if (clip) { this.upper = new Track(clip, { fadeIn: 0.12, fadeOut: 0.25 }); return true; }
    const own = this._clip(CLIP_SETS[this.vehicle]?.celebrate);
    if (own) { this.upper = new Track(own, { fadeIn: 0.12, fadeOut: 0.25 }); return true; }
    return false;
  }

  _bw(key, target, k, dt) {
    const w = this.w;
    w[key] = damp(w[key] ?? target, target, k, dt);
    return w[key];
  }

  _sampleBase(name, t, weight) {
    const c = this._clip(name);
    if (!c || weight <= 0.002) return;
    sampleClip(c, t, this.tmp);
    this.out.blend(this.tmp, weight);
  }

  _base(inp, pack, set, dt) {
    const P = this.out, B = set.base, t = inp.time + this._phase();
    this._dt = dt;
    P.identity();
    const ride = this._clip(B.ride);
    if (ride) sampleClip(ride, t, P);
    if (inp.vehicle === 'wing') return this._baseWing(inp, set, dt, t);
    const ground = inp.mode === 'ground' || inp.mode === 'pipe' || inp.mode === 'lobby' || inp.mode === 'wipeout';
    const air = inp.mode === 'air';
    const rail = inp.mode === 'rail';
    const sp = inp.speed;
    // ground drivers (edge 18/s, crouch 12/s, tuck 9/s: plan 5.5)
    const edge = clamp(Math.abs(inp.steer) * 1.15 + inp.carve * 0.25, 0, 1) * (sp > 3 ? 1 : 0);
    const wR = this._bw('turnR', ground && inp.steer > 0 ? edge : 0, 18, dt);
    const wL = this._bw('turnL', ground && inp.steer < 0 ? edge : 0, 18, dt);
    const wT = this._bw('tuck', ground && inp.tuck ? 1 - edge * 0.5 : 0, 9, dt);
    const wP = this._bw('preload', ground ? smooth01(inp.crouch * 1.3) : 0, 12, dt);
    const wI = this._bw('idle', ground && sp < 6 ? smooth01((6 - sp) / 4) : 0, 4, dt);
    const wM = this._bw('manual', ground && inp.manual ? 1 : 0, 10, dt);
    const wPed = this._bw('pedal', ground && B.pedal && sp > 2 && sp < 14 && !inp.tuck ? 1 - smooth01((sp - 9) / 5) : 0, 4, dt);
    const wA = this._bw('air', air ? 1 : 0, air ? 14 : 30, dt);
    const wRail = this._bw('rail', rail ? 1 : 0, 14, dt);
    this._sampleBase(B.pedal, t, wPed);
    this._sampleBase(B.turnR, t, wR);
    this._sampleBase(B.turnL, t, wL);
    this._sampleBase(B.tuck, t, wT);
    this._sampleBase(B.preload, t, wP);
    this._sampleBase(B.manual, t, wM);
    this._sampleBase(B.idle, t, wI);
    if (wA > 0.002) {
      // air: neutral, tuck with the flip rate, arms leading the spin
      const c = this._clip(B.air);
      if (c) {
        sampleClip(c, t, this.tmp);
        const flip = this._bw('flip', air ? smooth01(Math.abs(this.flipRate) / 300) : 0, 10, dt);
        const spin = this._bw('spin', air ? smooth01(Math.abs(this.spinRate) / 360) : 0, 10, dt);
        const sdir = this.spinRate > 0 ? B.spinR : B.spinL;
        const pa = this.tmp2 || (this.tmp2 = new Pose(this.layout));
        if (flip > 0.002 && this._clip(B.airTuck)) { sampleClip(this._clip(B.airTuck), t, pa); this.tmp.blend(pa, flip); }
        if (spin > 0.002 && this._clip(sdir)) { sampleClip(this._clip(sdir), t, pa); this.tmp.blend(pa, spin * (1 - flip * 0.5)); }
        P.blend(this.tmp, wA);
      }
    }
    if (wRail > 0.002) {
      const name = set.rail[inp.rail] || set.rail.default || Object.values(set.rail)[0];
      this._sampleBase(name, t, wRail);
    }
  }

  _baseWing(inp, set, dt, t) {
    const B = set.base;
    const air = inp.mode === 'air';
    const wA = this._bw('air', air ? 1 : 0, air ? 6 : 12, dt);
    if (wA < 0.002) return;
    const c = this._clip(B.glide);
    if (!c) return;
    const T = this.tmp, pa = this.tmp2 || (this.tmp2 = new Pose(this.layout));
    sampleClip(c, t, T);
    const dive = this._bw('dive', Math.max(0, -inp.wingPitch), 9, dt);
    const flare = this._bw('flare', clamp(Math.max(0, inp.wingPitch) + Math.min(1, inp.flareT / 0.7) * 0.6, 0, 1), 9, dt);
    const bank = this._bw('bank', clamp(inp.steer, -1, 1), 10, dt);
    const prox = this._bw('prox', clamp(inp.prox, 0, 1), 6, dt);
    const blendIn = (name, w) => { const cc = this._clip(name); if (cc && w > 0.002) { sampleClip(cc, t, pa); T.blend(pa, w); } };
    blendIn(B.prox, prox * 0.8);
    blendIn(B.dive, dive);
    blendIn(B.flare, flare);
    blendIn(bank > 0 ? B.bankR : B.bankL, Math.abs(bank));
    this.out.blend(T, wA);
  }

  /** Random-ish per-rider phase so idles don't sync. */
  _phase() {
    if (this._ph === undefined) this._ph = Math.random() * 6;
    return this._ph;
  }

  _switchGaze(w) {
    const P = this.out, q = [0, 0, 0, 1];
    for (const b of ['chest', 'head']) {
      P.getQ(b, q);
      const m = [q[0], -q[1], -q[2], q[3]]; // the same rotation reflected left <-> right
      const d = q[0] * m[0] + q[1] * m[1] + q[2] * m[2] + q[3] * m[3] < 0 ? -1 : 1;
      for (let i = 0; i < 4; i++) q[i] = q[i] * (1 - w) + m[i] * d * w;
      const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
      P.setQ(b, q[0] / l, q[1] / l, q[2] / l, q[3] / l);
    }
  }

  _footLock(inp) {
    // feet leave the vehicle only where a clip says so (bails, superman, foot dab, skate push)
    let w = 1;
    for (const tr of this.tracks) if (tr.clip.ik && tr.clip.ik.feet === false) w -= tr.w;
    if (inp.mode === 'wipeout') w = 0;
    return clamp(w, 0, 1);
  }

  _handLock(inp) {
    let w = 1;
    for (const tr of this.tracks) if (tr.clip.ik && tr.clip.ik.hands === false) w -= tr.w;
    if (this.upper && this.upper.w > 0) w -= this.upper.w;
    if (inp.mode === 'wipeout') w = 0;
    return clamp(w, 0, 1);
  }

  _procedural(inp, dt, set) {
    const P = this.out, v = inp.vehicle;
    if (v === 'bike') {
      const R = VEHICLE_RIGS.bike;
      this.wheelSpin -= (inp.speed * dt) / R.wheelRadius;
      // pedal while slow or climbing; coast with level pedals at speed
      const pedalling = (this.w.pedal || 0) > 0.3;
      const target = pedalling ? this.crank - inp.speed * dt * 1.4 - 2.5 * dt : Math.round(this.crank / Math.PI) * Math.PI;
      this.crank = pedalling ? target : damp(this.crank, target, 6, dt);
      const q = [0, 0, 0, 1], qq = [0, 0, 0, 1];
      // wheel spin on top of the clip's wheel pose; crank / pedals from the procedural crank
      for (const b of ['wheelF', 'wheelR']) { P.getQ(b, q); qmul(q, qaxis(1, 0, 0, this.wheelSpin, qq), q); P.setQ(b, ...q); }
      P.getQ('crank', q);
      const base = q.slice();
      qmul(base, qaxis(1, 0, 0, this.crank, qq), q); P.setQ('crank', ...q);
      for (const b of ['pedalL', 'pedalR']) { P.getQ(b, q); qmul(q, qaxis(1, 0, 0, -this.crank, qq), q); P.setQ(b, ...q); }
      // steer the fork a little with the input (the clip's own steer is kept)
      const ax = R.steerAxis;
      if (inp.mode === 'ground') {
        const s = -inp.steer * 0.22 * (1 - smooth01(inp.speed / 40) * 0.6);
        P.getQ('fork', q); qmul(qaxis(ax[0], ax[1], ax[2], s, qq), q, q); P.setQ('fork', ...q);
      }
    } else if (v === 'board') {
      // nose / tail flex from speed chatter on the ground
      if (inp.mode === 'ground' && inp.speed > 12) {
        const f = Math.sin(inp.time * 23) * 0.012 * smooth01((inp.speed - 12) / 30);
        const q = [0, 0, 0, 1], qq = [0, 0, 0, 1];
        P.getQ('nose', q); qmul(q, qaxis(1, 0, 0, f, qq), q); P.setQ('nose', ...q);
        P.getQ('tail', q); qmul(q, qaxis(1, 0, 0, -f, qq), q); P.setQ('tail', ...q);
      }
    }
    void set;
  }

  _springs(inp, dt) {
    const S = this.springs, P = this.out, loose = this.personality.loose || 1;
    const acc = dt > 0 ? (inp.vy - S.lastVy) / dt : 0;
    S.lastVy = inp.vy;
    // cape (acc0): streams back with speed, kicks with vertical acceleration
    const capeTarget = -clamp(inp.speed / 45, 0, 1) * 0.9 - (inp.mode === 'air' ? 0.25 : 0);
    const k = 60 / loose, c = 7 / Math.sqrt(loose);
    S.capeV += ((capeTarget - S.capeX) * k - S.capeV * c - clamp(acc, -60, 60) * 0.02 * loose) * dt;
    S.capeX = clamp(S.capeX + S.capeV * dt, -1.6, 0.6);
    const flutter = Math.sin(inp.time * 21) * 0.05 * clamp(inp.speed / 40, 0, 1);
    // tail (acc1): wags with steering, bounces on landings
    const tailTarget = -inp.steer * 0.35 + Math.sin(inp.time * 3.1) * 0.08;
    S.tailV += ((tailTarget - S.tailY) * 40 / loose - S.tailV * 5) * dt;
    S.tailY = clamp(S.tailY + S.tailV * dt, -0.9, 0.9);
    const tailLift = clamp(inp.speed / 50, 0, 1) * 0.25;
    S.tailXV += ((tailLift - S.tailX) * 50 / loose - S.tailXV * 6 + clamp(acc, -60, 60) * 0.015 * loose) * dt;
    S.tailX = clamp(S.tailX + S.tailXV * dt, -0.6, 0.8);
    const q = [0, 0, 0, 1], qq = [0, 0, 0, 1];
    P.getQ('acc0', q); qmul(q, qaxis(1, 0, 0, S.capeX + flutter, qq), q); P.setQ('acc0', ...q);
    P.getQ('acc1', q); qmul(q, qaxis(0, 1, 0, S.tailY, qq), q); qmul(q, qaxis(1, 0, 0, S.tailX, qq), q); P.setQ('acc1', ...q);
  }

  _hideVehicleRigs(keep) {
    for (const [k, vr] of Object.entries(this.vrigs)) vr.visible = k === keep;
  }

  _apply(game, inp) {
    const rig = this.rig, P = this.out, L = this.layout;
    // body placement belongs to the clips now: bodyGroup at identity, the root carries the motion
    rig.bodyGroup.position.set(0, 0, 0);
    rig.bodyGroup.rotation.set(0, 0, 0);
    rig.hipsGroup.position.fromArray(TOY_REST.hips);
    for (const b of TOY_BONES) {
      const j = this.joints[b];
      if (!j) continue;
      j.quaternion.fromArray(P.q, L.index[b] * 4);
    }
    rig.animRoot.position.fromArray(P.t, L.tindex.root * 3);
    const v = inp.vehicle;
    const vr = this.vrigs[v];
    if (vr) {
      this._hideVehicleRigs(v);
      vr.apply(P);
      vr.updateAttached(P);
      for (const mesh of Object.values(rig.vehicles)) mesh.visible = false;
      rig.modular.vehicleSlot.visible = false;
    } else {
      this._hideVehicleRigs(null);
    }
    for (const pole of rig.skiPoles || []) pole.visible = false;
    void game;
  }

  _membraneUpdate(game, flying) {
    this.membrane?.update({
      visible: flying && this.wing.open > 0.15,
      time: game.time || 0,
      speed: game.speed || 50,
      flare: this.wing.flare,
    });
  }

  /** Wingsuit with clips: the suit opens with the air weight; the jet pack rides the chest. */
  _wingAttach(game, dt, flying) {
    const w = this.wing;
    w.open = damp(w.open, flying ? 1 : 0, flying ? 6 : 12, dt);
    w.flare = damp(w.flare, Math.min(1, (game.wingFlareBurstT || 0) / 0.7), 14, dt);
    this._packOnChest();
  }

  _packOnChest() {
    const rig = this.rig;
    const slot = rig.modular.vehicleSlot;
    if (slot.parent) {
      rig.chest.updateWorldMatrix(true, false);
      slot.parent.updateWorldMatrix(true, false);
      _m.multiplyMatrices(_inv.copy(slot.parent.matrixWorld).invert(), rig.chest.matrixWorld);
      _m.decompose(slot.position, slot.quaternion, slot.scale);
    }
    const plumes = rig.jetFlames.children;
    for (let i = 0; i < plumes.length && i < PACK_NOZZLES.length; i++) plumes[i].position.fromArray(PACK_NOZZLES[i]);
  }

  /** Wingsuit flight pose on the toy rig before the wing pack loads (plan section 6.4) + the jet pack on the chest. */
  _wing(game, dt, flying) {
    const rig = this.rig;
    const w = this.wing;
    const steer = game.steerSmooth || 0;
    w.pitch = damp(w.pitch, clamp(game.wingPitch || 0, -1, 1), 9, dt);
    w.bank = damp(w.bank, steer, 10, dt);
    w.open = damp(w.open, flying ? 1 : 0, flying ? 6 : 12, dt);
    w.flare = damp(w.flare, Math.min(1, (game.wingFlareBurstT || 0) / 0.7), 14, dt);
    const dive = Math.max(0, -w.pitch);
    const flare = Math.max(0, w.pitch) * 0.8 + w.flare * 0.6;
    const o = w.open;
    const t = game.time || 0;

    if (flying || o > 0.02) {
      const bank = w.bank;
      const armOut = 1.45 - dive * 0.62 + flare * 0.16;
      const armFwd = -0.05 - dive * 0.08 + flare * 0.22;
      const legOut = 0.3 - dive * 0.22 + flare * 0.08;
      const knee = -0.04 - flare * 0.55 - dive * 0.02;
      const flutter = Math.sin(t * 17) * 0.015;
      const mix = (j, x, y, z) => {
        j.rotation.x += (x - j.rotation.x) * o;
        j.rotation.y += (y - j.rotation.y) * o;
        j.rotation.z += (z - j.rotation.z) * o;
      };
      mix(rig.leftArm, armFwd + bank * 0.12, 0.1, -(armOut + Math.max(0, -bank) * 0.18 - Math.max(0, bank) * 0.22) + flutter);
      mix(rig.rightArm, armFwd - bank * 0.12, -0.1, armOut + Math.max(0, bank) * 0.18 - Math.max(0, -bank) * 0.22 - flutter);
      mix(rig.leftElbow, 0.05 + flare * 0.2, 0, -0.02);
      mix(rig.rightElbow, 0.05 + flare * 0.2, 0, 0.02);
      mix(rig.leftHand, 0, 0, -0.1 - flare * 0.15);
      mix(rig.rightHand, 0, 0, 0.1 + flare * 0.15);
      mix(rig.leftHip, 0.02 - flare * 0.15 + Math.max(0, bank) * 0.1, 0, -legOut);
      mix(rig.rightHip, 0.02 - flare * 0.15 + Math.max(0, -bank) * 0.1, 0, legOut);
      mix(rig.leftKnee, knee - Math.max(0, bank) * 0.12, 0, 0);
      mix(rig.rightKnee, knee - Math.max(0, -bank) * 0.12, 0, 0);
      mix(rig.leftFoot, 0.5, 0, 0);
      mix(rig.rightFoot, 0.5, 0, 0);
      mix(rig.torso, 0.02 + flare * 0.1 - dive * 0.08, -bank * 0.12, -bank * 0.16);
      mix(rig.chest, 0.04 + flare * 0.12 - dive * 0.06, -bank * 0.1, -bank * 0.08);
      mix(rig.head, 0.58 + flare * 0.2 - dive * 0.3, -bank * 0.3, 0);
    }
    this._packOnChest();
  }

  /** Joints today's poses don't drive (chest, wrists, ankles, accessories) ease back to rest. */
  _relaxV2(dt) {
    const r = this.rig;
    const k = 1 - Math.exp(-12 * dt);
    for (const j of [r.chest, r.leftHand, r.rightHand, r.leftFoot, r.rightFoot, r.acc0, r.acc1, r.animRoot]) {
      j.rotation.x -= j.rotation.x * k; j.rotation.y -= j.rotation.y * k; j.rotation.z -= j.rotation.z * k;
    }
    r.animRoot.position.multiplyScalar(1 - k);
    this.wing.open = 0;
  }

  dispose() {
    this.membrane?.dispose();
    this.membrane = null;
    this._membraneRider = null;
    for (const vr of Object.values(this.vrigs)) vr.dispose();
    this.vrigs = {};
  }
}
