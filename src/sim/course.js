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
    this.pads = []; // glowing ground Butter Pads (cyan) & Turbo Speed Pads (gold/orange)
    this.skyEvents = []; // Wingsuit Thermals, Twin-Spire Sky Needles & Floating Sky-Target Orbs
    this.obstacles = []; // rocks, pines, canyon boulders (fair, well-spaced!)
    this.pickups = []; // golden APEX shards / floating stars
    this.slalomGates = []; // rhythmic glowing yellow-beam carving slalom chains
    this.miniKickers = []; // natural snow/dirt bonus rollers & mini-jumps between forks
    this.lulls = []; // open "tuck" runs where speed builds before the next big set
    this.generatedChasms = new Set();
    this.generatedZoneGates = new Set();
    this._lastPoolPick = {};
  }

  /** Advance procedural generation to cover at least upToS, and prune far behind minS */
  update(playerS) {
    const spawnHorizon = playerS + 460;
    const pruneBehind = playerS - 90;

    // 1. Spawn Zone Transition Arches & Chasm/Wingsuit Aerial Corridors
    this._ensureZoneGates(playerS, spawnHorizon);
    this._ensureChasmSetpieces(playerS, spawnHorizon);

    // 2. Stream zone-tailored linked activity sets (5-move randomized pools per exclusive sport!)
    while (this.cursorS < spawnHorizon) {
      this._spawnNextSet();
    }

    // 3. Prune behind camera/player
    this.forks = this.forks.filter((f) => f.sEnd > pruneBehind);
    this.features = this.features.filter((f) => f.sEnd > pruneBehind);
    this.chasmLaunchers = this.chasmLaunchers.filter((c) => c.sEnd > pruneBehind);
    this.zoneGates = this.zoneGates.filter((g) => g.s > pruneBehind);
    this.pads = this.pads.filter((p) => p.s + p.length > pruneBehind);
    this.skyEvents = this.skyEvents.filter((e) => e.s > pruneBehind);
    this.obstacles = this.obstacles.filter((o) => o.s > pruneBehind);
    this.pickups = this.pickups.filter((p) => p.s > pruneBehind && !p.collected);
    this.slalomGates = this.slalomGates.filter((g) => g.s > pruneBehind);
    this.miniKickers = this.miniKickers.filter((k) => k.s + k.length > pruneBehind);
    this.lulls = this.lulls.filter((l) => l.sEnd > pruneBehind);
  }

  /** Pick a random activity from a 5-move sport pool without repeating the previous pick */
  _pickFromPool(zoneId, pool) {
    const prev = this._lastPoolPick[zoneId];
    const choices = pool.filter((item) => item !== prev);
    const pick = choices[Math.floor(this.rng() * choices.length)] || pool[0];
    this._lastPoolPick[zoneId] = pick;
    return pick;
  }

  /** Spawn a glowing ground Butter Pad (cyan) or Turbo Speed Pad (gold/orange) */
  _spawnPad(kind, s, u, length = 30, width = 9.0) {
    if (this._blocked(s, length)) return;
    this.pads.push({
      id: this.nextId++,
      kind, // 'butter' | 'turbo'
      s,
      u,
      length,
      width,
      triggered: false,
      butterAwarded: false,
    });
  }

  /** Spawn a Wingsuit Sky Event: 'thermal' (updraft), 'needle' (twin spires), or 'target' (hovering orb) */
  _spawnSkyEvent(kind, s, u, h, extra = {}) {
    this.skyEvents.push({
      id: this.nextId++,
      kind, // 'thermal' | 'needle' | 'target'
      s,
      u,
      h,
      radius: kind === 'thermal' ? 5.8 : kind === 'target' ? 4.6 : 5.2,
      gapWidth: extra.gapWidth || 9.8,
      triggered: false,
    });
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
   * Phrase library for Open Freeride zones — varied density so the run breathes:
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
      this._spawnSkyEvent('target', 76, 0, 11.2);
      this._spawnTripleFork(TRACK.firstForkS, false);
      this.cursorS = TRACK.firstForkS + 85;
      return;
    }

    const zInfo = this.terrain.getZoneInfo(this.cursorS);
    const zoneId = zInfo.zone.id;
    this.setIndex++;
    let s = this.cursorS;

    // =========================================================================
    // 1. SNOWBOARD FREESTYLE PARK — 5-move linkable combo pool!
    // =========================================================================
    if (zoneId === 'board_park') {
      const act = this._pickFromPool('board_park', [
        'jumpToRail',
        'railToButter',
        'doubleRail',
        'pipeToKicker',
        'parkFork',
      ]);
      const sideLane = this.betweenIndex % 2 === 0 ? 0 : 2;
      const sideU = TRACK.laneX[sideLane];
      this.betweenIndex++;

      if (act === 'jumpToRail' && !this._blocked(s, 100)) {
        // Jump -> land cleanly on aligned Flow Rail -> pop straight onto glowing Butter Pad!
        this._spawnMiniKicker(s, false, sideU);
        const rail = this._createFeature('rail', s + 32, sideU, sideLane, 'alpine', true);
        this.features.push(rail);
        this._spawnPad('butter', s + 76, sideU * 0.72, 34, 10.5);
        s += 128;
      } else if (act === 'railToButter' && !this._blocked(s, 95)) {
        // Long Flow Rail -> pop straight onto a wide glowing Butter Pad right off the exit!
        const rail = this._createFeature('rail', s, sideU, sideLane, 'alpine', true);
        this.features.push(rail);
        this._spawnPad('butter', s + 42, sideU * 0.78, 36, 10.5);
        this._spawnTuckTrail(s + 46, 30);
        s += 102;
      } else if (act === 'doubleRail' && !this._blocked(s, 100)) {
        // Clean Step-Down Twin Rail Transfer: short 6m gap & ~3.2m lateral hop so transfers lock on effortlessly!
        const r1 = this._createFeature('rail', s, sideU, sideLane, 'alpine', true);
        const r2 = this._createFeature('rail', s + 42, sideU * 0.56, 1, 'alpine', true);
        this.features.push(r1, r2);
        s += 100;
      } else if (act === 'pipeToKicker' && !this._blocked(s, 115)) {
        // Banked Star Quarter-Pipe -> clean setup into Hero Center Kicker!
        const pipe = this._createFeature('pipe', s, sideU, sideLane, 'alpine', true);
        this.features.push(pipe);
        this._spawnMiniKicker(s + 60, true, 0);
        s += 132;
      } else if (!this._blocked(s - 15, 110)) {
        // Short speed-build tuck -> Hero 3-Lane Freestyle Park Fork!
        this.lulls.push({ id: this.nextId++, s: s + 4, sEnd: s + 42 });
        this._spawnTuckTrail(s + 8, 30);
        this._spawnTripleFork(s + 46, true);
        s += 142;
      } else {
        s += 36;
      }
      this.cursorS = s;
      return;
    }

    // =========================================================================
    // 2. MTB RED ROCK DOWNHILL — 5-move linkable dirt/smash pool!
    // =========================================================================
    if (zoneId === 'bike_downhill') {
      const act = this._pickFromPool('bike_downhill', [
        'smashGauntlet',
        'pumpWhoops',
        'boulderBash',
        'canyonSlalom',
        'canyonFork',
      ]);
      const laneIdx = this.betweenIndex % 3;
      const laneU = TRACK.laneX[laneIdx];
      this.betweenIndex++;

      if (act === 'smashGauntlet' && !this._blocked(s, 90)) {
        // 4-crate Smash Lane -> Turbo Dirt Pad launch!
        const smash = this._createFeature('smash', s, laneU, laneIdx, 'canyon', false);
        this.features.push(smash);
        this._spawnPad('turbo', s + 46, laneU * 0.5, 24, 9.5);
        s += 95;
      } else if (act === 'pumpWhoops' && !this._blocked(s, 138)) {
        // Two spaced natural dirt rollers to chain back-to-back MTB Pump Boosts!
        this._spawnMiniKicker(s, false, 0);
        this._spawnMiniKicker(s + 72, true, 0);
        s += 145;
      } else if (act === 'boulderBash' && !this._blocked(s, 95)) {
        // Staggered destructible canyon crates to plow through -> Turbo Pad!
        const dir = this.rng() > 0.5 ? 1 : -1;
        for (let i = 0; i < 4; i++) {
          this.obstacles.push({
            id: this.nextId++,
            kind: 'crate',
            s: s + 8 + i * 13,
            u: Math.sin(i * 1.1) * 4.5 * dir,
            radius: 1.65,
            height: 2.3,
            destructible: true,
            smashed: false,
            nearMissed: false,
          });
        }
        this._spawnPad('turbo', s + 64, 0, 24, 9.5);
        s += 105;
      } else if (act === 'canyonSlalom' && !this._blocked(s, 105)) {
        // Flowing 3-gate canyon berm slalom -> Turbo Pad exit!
        this._spawnSlalom(s, this.betweenIndex % 2 === 0 ? 1 : -1, 3);
        this._spawnPad('turbo', s + 82, 0, 24, 9.5);
        s += 120;
      } else if (!this._blocked(s - 15, 110)) {
        // Short tuck -> Canyon 3-Lane Fork!
        this.lulls.push({ id: this.nextId++, s: s + 4, sEnd: s + 40 });
        this._spawnTuckTrail(s + 8, 28);
        this._spawnTripleFork(s + 44, false);
        s += 132;
      } else {
        s += 36;
      }
      this.cursorS = s;
      return;
    }

    // =========================================================================
    // 3. WINGSUIT SKY CORRIDOR — 5-move spacious aerial pool (NEVER hectic!)
    // =========================================================================
    if (zoneId === 'wing_corridor') {
      if (!this._blocked(s, 95)) {
        const act = this._pickFromPool('wing_corridor', [
          'thermalVortex',
          'needleThread',
          'skyTargets',
          'calmRingArc',
          'diveFlareValley',
        ]);
        const dir = this.betweenIndex % 2 === 0 ? 1 : -1;
        this.betweenIndex++;

        if (act === 'thermalVortex') {
          // Rising Thermal Updraft Column -> 60m later a high soaring Sky-Target Orb!
          this._spawnSkyEvent('thermal', s + 18, dir * 3.5, 8.0);
          this._spawnSkyEvent('target', s + 76, -dir * 3.0, 14.5);
          s += 118;
        } else if (act === 'needleThread') {
          // Giant Twin-Spire Sky Needle to thread -> 60m later a bonus Thermal!
          this._spawnSkyEvent('needle', s + 24, dir * 2.5, 10.5, { gapWidth: 10.2 });
          this._spawnSkyEvent('thermal', s + 82, -dir * 3.0, 8.0);
          s += 120;
        } else if (act === 'skyTargets') {
          // 2 calm hovering Sky-Target Orbs spaced 54m apart (~1s between pops!)
          this._spawnSkyEvent('target', s + 18, -dir * 4.5, 11.0);
          this._spawnSkyEvent('target', s + 72, dir * 4.5, 13.0);
          s += 112;
        } else if (act === 'diveFlareValley') {
          // High entry target -> 56m later low proximity skim target -> flare exit!
          this._spawnSkyEvent('target', s + 16, 0, 13.5);
          this._spawnSkyEvent('target', s + 72, dir * 3.5, 4.8);
          s += 114;
        } else {
          // Spacious 2-ring soaring sky arc (55m apart!)
          const feat = this._createFeature('rings', s, dir * 3.5, 1, 'chasm', true);
          this.features.push(feat);
          s += 118;
        }
      } else {
        s += 42;
      }
      this.cursorS = s;
      return;
    }

    // =========================================================================
    // 4. SKI SUPER-G SLALOM — 5-move high-speed carving pool!
    // =========================================================================
    if (zoneId === 'ski_slalom') {
      const act = this._pickFromPool('ski_slalom', [
        'giantSlalom',
        'speedPadRun',
        'carveRibbon',
        'superGRoller',
        'superGFork',
      ]);
      const parity = this.betweenIndex % 2 === 0 ? 1 : -1;
      this.betweenIndex++;

      if (act === 'giantSlalom' && !this._blocked(s, 118)) {
        // 4 flowing yellow-beam Super-G gates -> blazing Ski speed & Carve Slingshots!
        this._spawnSlalom(s, parity, 4);
        s += 122;
      } else if (act === 'speedPadRun' && !this._blocked(s, 105)) {
        // Golden Turbo Speed Pad -> fast downhill Hero Roller!
        this._spawnPad('turbo', s + 6, 0, 26, 10.0);
        this._spawnMiniKicker(s + 44, true, 0);
        s += 118;
      } else if (act === 'carveRibbon' && !this._blocked(s, 105)) {
        // Sweeping S-curve golden shard ribbon + 2 fast slalom exit gates!
        this._spawnCarveLine(s);
        this._spawnSlalom(s + 52, parity, 2);
        s += 112;
      } else if (act === 'superGRoller' && !this._blocked(s, 115)) {
        // Tuck speed-build -> fast Super-G roller -> Turbo Pad exit!
        this.lulls.push({ id: this.nextId++, s: s + 4, sEnd: s + 42 });
        this._spawnTuckTrail(s + 8, 30);
        this._spawnMiniKicker(s + 46, true, 0);
        s += 120;
      } else if (!this._blocked(s - 15, 115)) {
        // Short tuck -> Hero High-Speed Fork!
        this.lulls.push({ id: this.nextId++, s: s + 4, sEnd: s + 44 });
        this._spawnTuckTrail(s + 8, 32);
        this._spawnTripleFork(s + 48, true);
        s += 140;
      } else {
        s += 36;
      }
      this.cursorS = s;
      return;
    }

    // =========================================================================
    // 5. OPEN FREERIDE ZONES — True Multi-Sport Playground where ALL 4 rides shine!
    //    - Ski: Yellow-beam slalom & carve lines   - Board: Butter Pad + kickers/rails
    //    - MTB Bike: Off-line smash crates + Turbo Pad + rollers
    //    - Wingsuit: Elevated overhead Thermal / Sky-Target Orb / Sky Needle (zero ground clutter!)
    // =========================================================================
    const phrase = this._pickPhrase();
    const freerideDir = this.betweenIndex % 2 === 0 ? 1 : -1;

    // A. Varied ground flow features (never the same type twice in a row, never a kicker right after landing)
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

    // B. Open Freeride breather — clean speed-build + dedicated optional lines for EVERY vehicle!
    const lullLen = Math.round(phrase.lull);
    if (!this._blocked(s, lullLen)) {
      this.lulls.push({ id: this.nextId++, s: s + 8, sEnd: s + lullLen });
      this._spawnTuckTrail(s + 14, lullLen - 20);

      // Snowboard line: glowing Butter Pad on left/right flank (doesn't block center tuck)
      this._spawnPad('butter', s + 16, -6.2 * freerideDir, 28, 7.2);

      // MTB Bike line: 2 off-line destructible smash crates on the opposite flank -> Smash Rampage!
      for (let c = 0; c < 2; c++) {
        this.obstacles.push({
          id: this.nextId++,
          kind: 'crate',
          s: s + 20 + c * 18,
          u: 7.4 * freerideDir,
          radius: 1.55,
          height: 2.2,
          destructible: true,
          smashed: false,
          nearMissed: false,
        });
      }

      // Wingsuit sky layer (high overhead at h=10-13m, zero clutter for ground riders!):
      // Alternates Thermal + Sky-Target Orb and Twin-Spire Sky Needle so flying through Freeride is a blast!
      if (this.setIndex % 2 === 0) {
        this._spawnSkyEvent('thermal', s + 16, 2.5 * freerideDir, 9.0);
        this._spawnSkyEvent('target', s + Math.min(lullLen - 8, 70), -3.2 * freerideDir, 13.0);
      } else {
        this._spawnSkyEvent('needle', s + Math.round(lullLen * 0.45), 0, 11.2, { gapWidth: 10.6 });
      }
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
        { idx: 0, start: chasmBiomeBase + 125, end: chasmBiomeBase + 315 },
        { idx: 1, start: chasmBiomeBase + 505, end: chasmBiomeBase + 695 },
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
   * Spacious, Unhurried 190m Wingsuit Sky-Chasm Corridors (~58m / ~1.0s between moves — NEVER hectic!)
   * Mixes aerial rings with Thermal Updrafts, Twin-Spire Sky Needles & Hovering Sky-Target Orbs!
   */
  _spawnChasmCorridor(gapStart, gapEnd, patternIdx = 0) {
    const rings = [];
    const pat = patternIdx % 3;
    const flip = this.rng() > 0.5 ? 1 : -1;
    const span = gapEnd - gapStart; // 190m!

    if (pat === 0) {
      // Pattern 0: Calm Ring -> Mid-Chasm Thermal Updraft -> High Exit Ring (58m spacing!)
      rings.push({ id: this.nextId++, s: gapStart + span * 0.2, u: 0, h: 11.2, radius: 5.2, collected: false });
      this._spawnSkyEvent('thermal', gapStart + span * 0.52, -4.2 * flip, 8.0);
      rings.push({ id: this.nextId++, s: gapStart + span * 0.82, u: 3.4 * flip, h: 14.2, radius: 5.2, collected: false });
    } else if (pat === 1) {
      // Pattern 1: Entry Ring -> Thread the Twin-Spire Sky Needle -> Floating Sky-Target Pop!
      rings.push({ id: this.nextId++, s: gapStart + span * 0.18, u: -3.2 * flip, h: 11.5, radius: 5.2, collected: false });
      this._spawnSkyEvent('needle', gapStart + span * 0.52, 2.8 * flip, 10.8, { gapWidth: 10.2 });
      this._spawnSkyEvent('target', gapStart + span * 0.82, -2.5 * flip, 12.2);
    } else {
      // Pattern 2: Dive-to-Flare Valley (High Entry Ring -> Low Dive Ring 60m later -> High Flare Target 60m later!)
      rings.push({ id: this.nextId++, s: gapStart + span * 0.18, u: 0, h: 13.5, radius: 5.2, collected: false });
      rings.push({ id: this.nextId++, s: gapStart + span * 0.5, u: -4.4 * flip, h: 5.6, radius: 5.4, collected: false });
      this._spawnSkyEvent('target', gapStart + span * 0.82, 3.6 * flip, 14.5);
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
    const lastFork = this.forks[this.forks.length - 1];
    if (lastFork && s - lastFork.s < 155) {
      return;
    }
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

  _spawnMiniKicker(s, hero = false, forcedU = null) {
    const biomeId = this.terrain.getBiomeInfo(s).biome.id;
    // Hard guard: never spawn a kicker right after a fork or another kicker
    if (this._nearAnyFork(s, 24, 70)) return;
    for (const mk of this.miniKickers) {
      if (Math.abs(mk.s - s) < 65) return;
    }

    const kickerLanes = [-7.2, 0, 7.2];
    const ku =
      typeof forcedU === 'number'
        ? forcedU
        : hero
          ? 0
          : kickerLanes[Math.floor(this.rng() * kickerLanes.length)];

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
