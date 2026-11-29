// APEX DROP — Procedural 3-Feature Strategic Fork & Endless Course Generator

import { BIOMES, FEATURE_TYPES, TRACK, ZONES } from './constants.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class CourseGenerator {
  constructor(terrain, seed = 1337) {
    this.terrain = terrain;
    this.seed = seed;
    this.rng = mulberry32(seed + 7919);

    // Riders Republic-style RHYTHM + STRUCTURED SPORT ZONES:
    // Alternates exclusive sport playgrounds (Snowboard Park, MTB Downhill, Wingsuit Corridor,
    // Ski Super-G) with Open Freeride sections built from varied flow -> tuck lull -> big moment.
    this.cursorS = 40; // next free meter for set generation
    this.setIndex = 0;
    this.forkIndex = 0;
    this.betweenIndex = 0;
    this.nextId = 1;

    // Active streaming entities (pruned behind player, spawned ahead of player)
    this.forks = []; // 3-feature strategic choice clusters
    this.features = []; // flat list of individual features for fast physics queries
    this.chasmLaunchers = []; // thermal launchers & sky ring corridors across chasms
    this.zoneGates = []; // towering Riders Republic-style sport zone transition arches
    this.obstacles = []; // rocks, pines, canyon boulders (fair, well-spaced!)
    this.pickups = []; // golden APEX shards / floating stars
    this.slalomGates = []; // rhythmic glowing yellow-beam carving slalom chains
    this.miniKickers = []; // natural snow/dirt bonus rollers & mini-jumps between forks
    this.lulls = []; // open "tuck" runs where speed builds before the next big set
    this.generatedChasms = new Set();
    this.generatedZoneGates = new Set();
  }

  /** Advance procedural generation to cover at least upToS, and prune far behind minS */
  update(playerS) {
    const spawnHorizon = playerS + 460;
    const pruneBehind = playerS - 90;

    // 1. Spawn Zone Transition Arches & Chasm/Wingsuit Aerial Ring Corridors
    this._ensureZoneGates(playerS, spawnHorizon);
    this._ensureChasmSetpieces(playerS, spawnHorizon);

    // 2. Stream zone-tailored rhythm sets (exclusive sport legs + open freeride sets)
    while (this.cursorS < spawnHorizon) {
      this._spawnNextSet();
    }

    // 3. Prune behind camera/player
    this.forks = this.forks.filter((f) => f.sEnd > pruneBehind);
    this.features = this.features.filter((f) => f.sEnd > pruneBehind);
    this.chasmLaunchers = this.chasmLaunchers.filter((c) => c.sEnd > pruneBehind);
    this.zoneGates = this.zoneGates.filter((g) => g.s > pruneBehind);
    this.obstacles = this.obstacles.filter((o) => o.s > pruneBehind);
    this.pickups = this.pickups.filter((p) => p.s > pruneBehind && !p.collected);
    this.slalomGates = this.slalomGates.filter((g) => g.s > pruneBehind);
    this.miniKickers = this.miniKickers.filter((k) => k.s + k.length > pruneBehind);
    this.lulls = this.lulls.filter((l) => l.sEnd > pruneBehind);
  }

  /** Spawn towering Sport Transition Arches at the start of every Exclusive & Freeride Zone */
  _ensureZoneGates(playerS, horizonS) {
    const cycleLen = TRACK.biomeLength * BIOMES.length;
    const startCycle = Math.max(0, Math.floor((playerS - 80) / cycleLen));
    const endCycle = Math.floor((horizonS + 120) / cycleLen);

    for (let c = startCycle; c <= endCycle; c++) {
      for (let zi = 0; zi < ZONES.length; zi++) {
        const z = ZONES[zi];
        const gateS = c * cycleLen + z.startS;
        if (gateS < 60) continue; // don't spawn a gate right on top of spawn at s=0
        const key = `${c}_${zi}`;
        if (this.generatedZoneGates.has(key)) continue;
        if (gateS <= horizonS + 40 && gateS >= playerS - 40) {
          this.generatedZoneGates.add(key);
          this.zoneGates.push({
            id: this.nextId++,
            s: gateS,
            zoneId: z.id,
            name: z.name,
            subtitle: z.subtitle,
            exclusive: z.exclusive,
            color: z.color,
          });
        }
      }
    }
  }

  /** True while the player is on an open tuck run (speed-build lull) */
  isInLull(s) {
    for (const l of this.lulls) {
      if (s >= l.s && s <= l.sEnd) return true;
    }
    return false;
  }

  /** True if [s, s+len] touches a Sky-Chasm gap or its approach/exit apron */
  _blocked(s, len) {
    for (let x = s; x <= s + len; x += 8) {
      const c = this.terrain.getChasmInfo(x);
      if (c.inChasm) return true;
      if (c.upcomingDist !== null && c.upcomingDist < 34) return true;
    }
    const exit = this.terrain.getChasmInfo(s - 24);
    return exit.inChasm;
  }

  /**
   * Phrase library — one entry per "set". Mix of dense and sparse sets so the run breathes:
   *  - groove : 2 varied flow features -> short tuck -> 3-feature fork
   *  - cruise : 1 flow feature -> long tuck with your chosen ride -> natural hero roller (NO swap)
   *  - build  : 3 varied flow features -> tuck (speed builds) -> HERO fork (biggest kicker)
   */
  _pickPhrase() {
    const cycle = ['groove', 'cruise', 'build', 'groove', 'build', 'cruise'];
    const name = cycle[this.setIndex % cycle.length];
    const j = this.rng();
    if (name === 'cruise') return { name, flow: 1, lull: 90 + j * 25, fork: false };
    if (name === 'build') return { name, flow: 3, lull: 70 + j * 25, fork: true, hero: true };
    return { name, flow: 2, lull: 55 + j * 20, fork: true };
  }

  _spawnNextSet() {
    // Intro set: one slalom right away, first fork lands ~2s into the run
    if (this.setIndex === 0) {
      this.setIndex++;
      this._spawnSlalom(this.cursorS, 1);
      this._spawnTripleFork(TRACK.firstForkS, false);
      this.cursorS = TRACK.firstForkS + 85;
      return;
    }

    const zInfo = this.terrain.getZoneInfo(this.cursorS);
    const zoneId = zInfo.zone.id;
    this.setIndex++;
    let s = this.cursorS;

    // === EXCLUSIVE ZONE 1: WINGSUIT SKY CORRIDOR (varied aerial rings & soaring lines) ===
    if (zoneId === 'wing_corridor') {
      if (!this._blocked(s, 75)) {
        // Spawn a soaring mid-corridor aerial ring arc over the glacial ridge between chasms
        const feat = this._createFeature('rings', s, (this.rng() > 0.5 ? 1 : -1) * 4.5, 1, 'chasm', true);
        this.features.push(feat);
        s += 95;
      } else {
        s += 38;
      }
      this.cursorS = s;
      return;
    }

    // === EXCLUSIVE ZONE 2: SKI SUPER-G SLALOM (fast 4-gate yellow-beam giant slalom + speed rollers) ===
    if (zoneId === 'ski_slalom') {
      if (!this._blocked(s, 110)) {
        this._spawnSlalom(s, this.betweenIndex % 2 === 0 ? 1 : -1, 4);
        this.betweenIndex++;
        s += 108;
      }
      const lullLen = 62;
      if (!this._blocked(s, lullLen)) {
        this.lulls.push({ id: this.nextId++, s: s + 6, sEnd: s + lullLen });
        this._spawnTuckTrail(s + 12, lullLen - 18);
      }
      s += lullLen;
      if (!this._blocked(s - 20, 80)) {
        this._spawnTripleFork(s, true);
        s += 90;
      } else {
        s += 30;
      }
      this.cursorS = s;
      return;
    }

    // === EXCLUSIVE ZONE 3: SNOWBOARD FREESTYLE PARK (standalone park rail/pipe + tuck + hero park fork) ===
    if (zoneId === 'board_park') {
      if (!this._blocked(s, 56)) {
        const laneIdx = this.betweenIndex % 2 === 0 ? 0 : 2;
        const parkType = this.betweenIndex % 2 === 0 ? 'rail' : 'pipe';
        const feat = this._createFeature(parkType, s, TRACK.laneX[laneIdx], laneIdx, 'alpine', true);
        this.features.push(feat);
        this.betweenIndex++;
        s += 62;
      }
      const lullLen = 58;
      if (!this._blocked(s, lullLen)) {
        this.lulls.push({ id: this.nextId++, s: s + 6, sEnd: s + lullLen });
        this._spawnTuckTrail(s + 12, lullLen - 16);
      }
      s += lullLen;
      if (!this._blocked(s - 20, 80)) {
        this._spawnTripleFork(s, true);
        s += 92;
      } else {
        s += 30;
      }
      this.cursorS = s;
      return;
    }

    // === EXCLUSIVE ZONE 4: MTB RED ROCK DOWNHILL (smash crate gauntlet + dirt roller + canyon fork) ===
    if (zoneId === 'bike_downhill') {
      if (!this._blocked(s, 56)) {
        const laneIdx = this.betweenIndex % 2 === 0 ? 1 : this.rng() > 0.5 ? 0 : 2;
        const feat = this._createFeature('smash', s, TRACK.laneX[laneIdx], laneIdx, 'canyon', false);
        this.features.push(feat);
        this.betweenIndex++;
        s += 64;
      }
      const lullLen = 60;
      if (!this._blocked(s, lullLen)) {
        this.lulls.push({ id: this.nextId++, s: s + 6, sEnd: s + lullLen });
        this._spawnTuckTrail(s + 12, lullLen - 16);
      }
      s += lullLen;
      if (!this._blocked(s - 20, 80)) {
        this._spawnTripleFork(s, false);
        s += 85;
      } else {
        s += 30;
      }
      this.cursorS = s;
      return;
    }

    // === OPEN FREERIDE ZONES (any vehicle shines! Varied flow -> open tuck lull -> big fork/roller) ===
    const phrase = this._pickPhrase();

    // A. Varied flow features (never the same type twice in a row, never a kicker right after a landing)
    let lastKind = 'kicker';
    for (let i = 0; i < phrase.flow; i++) {
      let kind;
      if (lastKind === 'kicker') kind = this.rng() < 0.6 ? 'slalom' : 'carve';
      else if (lastKind === 'slalom') kind = this.rng() < 0.65 ? 'kicker' : 'carve';
      else kind = this.rng() < 0.6 ? 'kicker' : 'slalom';

      const len = kind === 'kicker' ? 68 : kind === 'slalom' ? 76 : 48;
      if (!this._blocked(s, len)) {
        if (kind === 'kicker') this._spawnMiniKicker(s, false);
        else if (kind === 'slalom') this._spawnSlalom(s, this.betweenIndex % 2 === 0 ? 1 : -1);
        else this._spawnCarveLine(s);
        this.betweenIndex++;
      }
      lastKind = kind;
      s += len;
    }

    // B. Open tuck lull — clean snow, a guiding shard line, and a speed build so the next hit is BIG
    const lullLen = Math.round(phrase.lull);
    if (!this._blocked(s, lullLen)) {
      this.lulls.push({ id: this.nextId++, s: s + 8, sEnd: s + lullLen });
      this._spawnTuckTrail(s + 14, lullLen - 20);
    }
    s += lullLen;

    // C. The big moment
    if (phrase.fork && !this._blocked(s - 20, 80)) {
      this._spawnTripleFork(s, !!phrase.hero);
      s += phrase.hero ? 95 : 85; // landing runout — nothing spawns inside a big-air landing zone
    } else if (!phrase.fork && !this._blocked(s, 70)) {
      this._spawnMiniKicker(s, true); // hero roller: same ride, pure flow, no swap prompt
      s += 72;
    } else {
      s += 30;
    }
    this.cursorS = s;
  }

  _nearAnyFork(s, padBefore, padAfter) {
    for (const f of this.forks) {
      if (s >= f.s - padBefore && s <= f.sEnd + padAfter) return true;
    }
    return false;
  }

  _ensureChasmSetpieces(playerS, horizonS) {
    const cycleLen = TRACK.biomeLength * 4;
    const startCycle = Math.max(0, Math.floor((playerS - 100) / cycleLen));
    const endCycle = Math.floor((horizonS + 200) / cycleLen);

    for (let c = startCycle; c <= endCycle; c++) {
      const chasmBiomeBase = c * cycleLen + TRACK.biomeLength * 2; // biome index 2 = chasm
      const gapDefs = [
        { idx: 0, start: chasmBiomeBase + 125, end: chasmBiomeBase + 235 },
        { idx: 1, start: chasmBiomeBase + 315, end: chasmBiomeBase + 425 },
      ];
      for (const g of gapDefs) {
        const key = `${c}_${g.idx}`;
        if (this.generatedChasms.has(key)) continue;
        if (g.start <= horizonS + 40 && g.end >= playerS - 40) {
          this.generatedChasms.add(key);
          this._spawnChasmCorridor(g.start, g.end, c * 2 + g.idx);
        }
      }
    }
  }

  /**
   * Varied 3D Wingsuit Aerial Ring Corridors across Sky-Chasms!
   * Cycles between 3 dynamic 5-ring spatial courses so flying never feels repetitive:
   *  0) Dive-to-Flare Valley : high entry -> deep dive ring -> soaring flare climb ring -> weave -> exit
   *  1) Aerial Slalom Corkscrew : wide left/right/up/down weaving ring slalom across the abyss
   *  2) High-Arc Summit : ascending staircase into heroic peak ring, then swooping dive exit
   */
  _spawnChasmCorridor(gapStart, gapEnd, patternIdx = 0) {
    const rings = [];
    const pat = patternIdx % 3;
    const flip = this.rng() > 0.5 ? 1 : -1;
    let uPattern;
    let hPattern;

    if (pat === 0) {
      // Dive-to-Flare Valley (teaches & rewards diving low then flaring high!)
      uPattern = [0, -4.8 * flip, 3.6 * flip, -3.2 * flip, 0];
      hPattern = [12.0, 5.8, 13.8, 9.6, 10.5];
    } else if (pat === 1) {
      // Aerial Slalom Corkscrew (wide 3D banking S-turns!)
      uPattern = [-5.4 * flip, 5.8 * flip, -6.0 * flip, 5.2 * flip, 0];
      hPattern = [10.8, 14.2, 8.2, 13.4, 9.2];
    } else {
      // High-Arc Summit (ascending thermal climb -> heroic dive exit)
      uPattern = [0, 4.4 * flip, 0, -4.8 * flip, 0];
      hPattern = [9.5, 13.2, 16.0, 10.6, 7.6];
    }

    const count = uPattern.length;
    for (let i = 0; i < count; i++) {
      const t = (i + 0.45) / (count + 0.1);
      const rs = gapStart + t * (gapEnd - gapStart);
      rings.push({
        id: this.nextId++,
        s: rs,
        u: uPattern[i],
        h: hPattern[i],
        radius: 5.0,
        collected: false,
      });
    }
    // Wide thermal launch deck spanning right before the chasm edge!
    const launcher = {
      id: this.nextId++,
      s: gapStart - 16,
      sLip: gapStart - 1,
      sEnd: gapEnd + 8,
      gapStart,
      gapEnd,
      rings,
      launched: false,
    };
    this.chasmLaunchers.push(launcher);
  }

  /**
   * Core strategic centerpiece:
   * Spawns 3 side-by-side features (Left, Center, Right) so the player ALWAYS has
   * 3 distinct tactical options:
   *   1) FLOW RAIL (Cyan) — safe combo extension, boost refill, switch-up chain
   *   2) MEGA KICKER (Gold) — massive over-the-top airtime, huge trick points & APEX charge
   *   3) WILD TACTICAL FEATURE — rotates between:
   *      - SKY RINGS (Emerald) — thermal launcher + 3 aerial multiplier rings (optimal: Wingsuit)
   *      - SMASH LANE (Blaze Coral) — destructible crates + turbo pads for Nitro & Shield repair (optimal: MTB Bike)
   *      - STAR WALL (Hot Pink) — banked quarter-pipe wall with floating Multiplier Stars (optimal: Board/Ski)
   */
  _spawnTripleFork(s, hero = false) {
    const biomeInfo = this.terrain.getBiomeInfo(s);
    const biomeId = biomeInfo.biome.id;
    this.forkIndex++;

    // Pick the 3rd wild tactical feature based on biome synergy + rotation
    let wildType;
    if (biomeId === 'canyon') {
      wildType = this.forkIndex % 3 === 0 ? 'rings' : 'smash';
    } else if (biomeId === 'chasm') {
      wildType = this.forkIndex % 3 === 0 ? 'pipe' : 'rings';
    } else if (biomeId === 'sunset') {
      const cycle = ['pipe', 'rings', 'smash'];
      wildType = cycle[this.forkIndex % 3];
    } else {
      // Bluebird Snowpark: cycle cleanly through all 3 wild archetypes!
      const cycle = ['rings', 'smash', 'pipe'];
      wildType = cycle[(this.forkIndex - 1) % 3];
    }

    // Shuffle lane assignments [0, 1, 2] deterministically so player reads & carves tactically!
    const types = ['rail', 'kicker', wildType];
    const order = [0, 1, 2];
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }

    const lanes = [null, null, null];
    let maxEnd = s + 36;

    for (let idx = 0; idx < 3; idx++) {
      const laneIdx = order[idx];
      const type = types[idx];
      const u = TRACK.laneX[laneIdx];
      const feat = this._createFeature(type, s, u, laneIdx, biomeId, hero);
      lanes[laneIdx] = feat;
      this.features.push(feat);
      if (feat.sEnd > maxEnd) maxEnd = feat.sEnd;
    }

    this.forks.push({
      id: this.nextId++,
      index: this.forkIndex,
      s,
      sEnd: maxEnd,
      biomeId,
      hero: !!hero,
      lanes, // [leftFeature, centerFeature, rightFeature]
      entered: false,
    });
  }

  _createFeature(type, s, u, laneIdx, biomeId, hero = false) {
    const meta = FEATURE_TYPES[type];
    const base = {
      id: this.nextId++,
      type,
      label: meta.label,
      short: meta.short,
      tag: meta.tag,
      color: meta.color,
      optimal: meta.optimal,
      laneIdx,
      s,
      u,
      biomeId,
      triggered: false,
    };

    if (type === 'rail') {
      return {
        ...base,
        length: 36,
        sEnd: s + 36,
        width: 3.6, // generous magnetic capture width
        height: 1.55,
        kinkU: laneIdx === 0 ? 1.2 : laneIdx === 2 ? -1.2 : (this.rng() > 0.5 ? 1.3 : -1.3),
      };
    }

    if (type === 'kicker') {
      return {
        ...base,
        length: 17,
        sEnd: s + 17,
        width: hero ? 6.4 : 5.8,
        lipHeight: hero ? 4.6 : 4.0,
        launchVy: hero ? 21.5 : 19.5, // punchy big air calibrated to stronger gravity
        hero: !!hero,
      };
    }

    if (type === 'rings') {
      const rings = [];
      for (let i = 0; i < 3; i++) {
        rings.push({
          id: this.nextId++,
          s: s + 24 + i * 20,
          u: u + (i === 1 ? (laneIdx === 0 ? 1.5 : laneIdx === 2 ? -1.5 : 0) : 0),
          h: 9.2 + (i === 1 ? 1.8 : 0),
          radius: 4.3,
          collected: false,
        });
      }
      return {
        ...base,
        length: 13,
        sEnd: s + 68,
        width: 5.4,
        lipHeight: 2.8,
        launchVy: 18.8,
        rings,
      };
    }

    if (type === 'smash') {
      const crates = [];
      for (let i = 0; i < 4; i++) {
        crates.push({
          id: this.nextId++,
          s: s + 7 + i * 8.5,
          u: u + (i % 2 === 0 ? -0.4 : 0.4),
          smashed: false,
          isRepairShard: i === 3, // final crate in gauntlet carries a Shield Repair Shard!
        });
      }
      return {
        ...base,
        length: 38,
        sEnd: s + 38,
        width: 5.2,
        crates,
      };
    }

    // type === 'pipe' (Star Quarter-Wall)
    const stars = [];
    for (let i = 0; i < 3; i++) {
      stars.push({
        id: this.nextId++,
        s: s + 8 + i * 10,
        u: u + (laneIdx === 0 ? -1.2 : laneIdx === 2 ? 1.2 : 0),
        h: 3.1 + (i === 1 ? 0.7 : 0),
        collected: false,
      });
    }
    return {
      ...base,
      length: 34,
      sEnd: s + 34,
      width: 5.6,
      wallSide: laneIdx === 0 ? -1 : 1,
      stars,
    };
  }

  _spawnHazard(s, u, biomeId) {
    if (this.terrain.getChasmInfo(s).inChasm || this._nearAnyFork(s, 14, 14)) return;
    const kind =
      biomeId === 'canyon'
        ? this.rng() < 0.6 ? 'hoodoo' : 'crate'
        : biomeId === 'chasm'
          ? 'icePillar'
          : this.rng() < 0.55 ? 'pine' : 'rock';
    this.obstacles.push({
      id: this.nextId++,
      kind,
      s,
      u,
      radius: kind === 'pine' ? 1.35 : 1.55,
      height: kind === 'pine' ? 6.5 : 2.3,
      destructible: kind === 'crate' || kind === 'icePillar',
      smashed: false,
      nearMissed: false,
    });
  }

  _spawnSlalom(s, parity = 1, count = 3) {
    const biomeId = this.terrain.getBiomeInfo(s).biome.id;
    const gateUs = [-4.2 * parity, 4.2 * parity, -3.8 * parity, 3.8 * parity];
    let spawnedCount = 0;

    for (let i = 0; i < count; i++) {
      const gs = s + i * 26;
      const gu = gateUs[i % gateUs.length];
      if (this.terrain.getChasmInfo(gs).inChasm || this._nearAnyFork(gs, 12, 12)) continue;
      this.slalomGates.push({
        id: this.nextId++,
        s: gs,
        u: gu,
        width: 7.0,
        passed: false,
        color: '#ffd43b',
      });
      this.pickups.push({
        id: this.nextId++,
        kind: 'shard',
        s: gs,
        u: gu,
        h: 1.05,
        collected: false,
      });
      spawnedCount++;
    }

    if (spawnedCount > 0) {
      this._spawnHazard(s + 13, parity > 0 ? 9.6 : -9.6, biomeId);
    }
  }

  _spawnMiniKicker(s, hero = false) {
    const biomeId = this.terrain.getBiomeInfo(s).biome.id;
    // Hard guard: never spawn a kicker right after a fork or another kicker
    if (this._nearAnyFork(s, 24, 70)) return;
    for (const mk of this.miniKickers) {
      if (Math.abs(mk.s - s) < 65) return;
    }

    const kickerLanes = [-7.2, 0, 7.2];
    const ku = hero ? 0 : kickerLanes[Math.floor(this.rng() * kickerLanes.length)];

    this.miniKickers.push({
      id: this.nextId++,
      s,
      u: ku,
      width: hero ? 7.0 : 5.4,
      length: hero ? 11.0 : 9.5,
      lipHeight: hero ? 2.8 : 2.1,
      launchVy: hero ? 17.0 : 14.8,
      hero: !!hero,
      triggered: false,
    });

    // Arcing flow shards floating off the lip to reward stylish pops
    const arcHeights = hero ? [3.2, 4.4, 3.0] : [2.5, 3.4, 2.3];
    for (let i = 0; i < 3; i++) {
      const ps = s + (hero ? 13 : 11) + i * 5.2;
      if (this.terrain.getChasmInfo(ps).inChasm) continue;
      this.pickups.push({
        id: this.nextId++,
        kind: 'shard',
        s: ps,
        u: ku,
        h: arcHeights[i],
        collected: false,
      });
    }

    // One fair hazard well away from the kicker line (skip on hero rollers for clean landing)
    if (!hero) {
      let hu = (this.rng() * 2 - 1) * 11.5;
      if (Math.abs(hu - ku) < 5.4) {
        hu = ku >= 0 ? -8.5 : 8.5;
      }
      this._spawnHazard(s + 6, hu, biomeId);
    }
  }

  _spawnCarveLine(s) {
    const biomeId = this.terrain.getBiomeInfo(s).biome.id;
    const dir = this.rng() > 0.5 ? 1 : -1;
    for (let i = 0; i < 6; i++) {
      const ps = s + i * 8;
      if (this.terrain.getChasmInfo(ps).inChasm) continue;
      const pu = Math.sin((i / 5) * Math.PI * 1.4) * 7.0 * dir;
      this.pickups.push({
        id: this.nextId++,
        kind: 'shard',
        s: ps,
        u: pu,
        h: 1.0,
        collected: false,
      });
    }
    // Single outer hazard to frame the carve line without crowding it
    this._spawnHazard(s + 16, -8.8 * dir, biomeId);
  }

  _spawnTuckTrail(s, len) {
    if (len < 24) return;
    const phase = this.rng() * Math.PI * 2;
    for (let offset = 0; offset <= len; offset += 14) {
      const ps = s + offset;
      if (this.terrain.getChasmInfo(ps).inChasm) continue;
      const pu = Math.sin(phase + offset * 0.04) * 3.0;
      this.pickups.push({
        id: this.nextId++,
        kind: 'shard',
        s: ps,
        u: pu,
        h: 0.95,
        collected: false,
      });
    }
  }


  /** Return the nearest upcoming 3-feature fork ahead of `playerS` (for HUD 3-Lane Radar!) */
  getUpcomingFork(playerS) {
    let best = null;
    for (const f of this.forks) {
      const dist = f.s - playerS;
      if (dist > -12 && dist < 175) {
        if (!best || dist < best.dist) {
          best = { fork: f, dist };
        }
      }
    }
    return best;
  }
}
