// APEX DROP — Procedural 3-Feature Strategic Fork & Endless Course Generator

import { FEATURE_TYPES, TRACK } from './constants.js';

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

    this.nextForkS = TRACK.firstForkS;
    this.nextScatterS = 42;
    this.forkIndex = 0;
    this.betweenIndex = 0;
    this.nextId = 1;

    // Active streaming entities (pruned behind player, spawned ahead of player)
    this.forks = []; // 3-feature strategic choice clusters
    this.features = []; // flat list of individual features for fast physics queries
    this.chasmLaunchers = []; // thermal launchers & sky ring corridors across chasms
    this.obstacles = []; // rocks, pines, canyon boulders (fair, well-spaced!)
    this.pickups = []; // golden APEX shards / floating stars
    this.slalomGates = []; // rhythmic 3-gate glowing carving slalom chains between forks
    this.miniKickers = []; // natural snow/dirt bonus rollers & mini-jumps between forks
    this.generatedChasms = new Set();
  }

  /** Advance procedural generation to cover at least upToS, and prune far behind minS */
  update(playerS) {
    const spawnHorizon = playerS + 460;
    const pruneBehind = playerS - 90;

    // 1. Check and spawn Chasm Launchers + Aerial Ring Corridors for upcoming Glacier Sky-Chasms
    this._ensureChasmSetpieces(playerS, spawnHorizon);

    // 2. Spawn 3-Feature Tactical Forks with tightened zero-dead-air spacing
    const forkSpacing = Math.min(TRACK.forkSpacing, 114);
    while (this.nextForkS < spawnHorizon) {
      const s = this.nextForkS;
      const chasmStart = this.terrain.getChasmInfo(s);
      const chasmEnd = this.terrain.getChasmInfo(s + 52);
      const chasmPre = this.terrain.getChasmInfo(s - 18);

      if (!chasmStart.inChasm && !chasmEnd.inChasm && !chasmPre.inChasm) {
        this._spawnTripleFork(s);
      }
      this.nextForkS += forkSpacing;
    }

    // 3. Spawn rhythmic slalom chains, bonus mini-kickers, flow shards & fair obstacles between forks
    while (this.nextScatterS < spawnHorizon) {
      const s = this.nextScatterS;
      const chasm = this.terrain.getChasmInfo(s);
      if (!chasm.inChasm && !this._nearAnyFork(s, 22, 12)) {
        const advance = this._spawnBetweenFlow(s);
        this.nextScatterS += advance;
      } else {
        this.nextScatterS += 10;
      }
    }

    // 4. Prune behind camera/player
    this.forks = this.forks.filter((f) => f.sEnd > pruneBehind);
    this.features = this.features.filter((f) => f.sEnd > pruneBehind);
    this.chasmLaunchers = this.chasmLaunchers.filter((c) => c.sEnd > pruneBehind);
    this.obstacles = this.obstacles.filter((o) => o.s > pruneBehind);
    this.pickups = this.pickups.filter((p) => p.s > pruneBehind && !p.collected);
    this.slalomGates = this.slalomGates.filter((g) => g.s > pruneBehind);
    this.miniKickers = this.miniKickers.filter((k) => k.s + k.length > pruneBehind);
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
          this._spawnChasmCorridor(g.start, g.end);
        }
      }
    }
  }

  _spawnChasmCorridor(gapStart, gapEnd) {
    const rings = [];
    const count = 4;
    const uPattern = [0, (this.rng() > 0.5 ? 1 : -1) * 5.2, (this.rng() > 0.5 ? -1 : 1) * 4.5, 0];
    for (let i = 0; i < count; i++) {
      const t = (i + 0.6) / (count + 0.4);
      const rs = gapStart + t * (gapEnd - gapStart);
      const rh = 11.5 - t * 3.5; // soaring smooth glide arc across the chasm
      rings.push({
        id: this.nextId++,
        s: rs,
        u: uPattern[i],
        h: rh,
        radius: 4.8,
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
  _spawnTripleFork(s) {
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
      const feat = this._createFeature(type, s, u, laneIdx, biomeId);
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
      lanes, // [leftFeature, centerFeature, rightFeature]
      entered: false,
    });
  }

  _createFeature(type, s, u, laneIdx, biomeId) {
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
        width: 5.8,
        lipHeight: 4.1,
        launchVy: 20.2, // HEROIC SSX Tricky Big Air (~1.6–1.95s hangtime!)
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

  _spawnBetweenFlow(s) {
    const biome = this.terrain.getBiomeInfo(s).biome;
    const isSlalom = this.betweenIndex % 2 === 0;
    const chainParity = Math.floor(this.betweenIndex / 2) % 2 === 0 ? 1 : -1;
    this.betweenIndex++;

    if (isSlalom) {
      // Rhythmic 3-Gate Slalom Chain spaced 18m apart alternating Left/Right (-7 / +6 / -5)
      const gateUs = [-7 * chainParity, 6 * chainParity, -5 * chainParity];
      let spawnedCount = 0;

      for (let i = 0; i < 3; i++) {
        const gs = s + i * 18;
        const gu = gateUs[i];
        if (this.terrain.getChasmInfo(gs).inChasm || this._nearAnyFork(gs, 12, 10)) {
          continue;
        }
        this.slalomGates.push({
          id: this.nextId++,
          s: gs,
          u: gu,
          width: 6.2,
          passed: false,
          color: '#00e5ff',
        });
        // Guiding golden flow shard centered right inside each slalom gate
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

      // One fair hazard tucked well outside the slalom carving line
      if (spawnedCount > 0) {
        const hs = s + 9;
        if (!this.terrain.getChasmInfo(hs).inChasm && !this._nearAnyFork(hs, 14, 10)) {
          const hu = chainParity > 0 ? 9.2 : -9.2;
          const kind =
            biome.id === 'canyon'
              ? this.rng() < 0.6 ? 'hoodoo' : 'crate'
              : biome.id === 'chasm'
                ? 'icePillar'
                : this.rng() < 0.55 ? 'pine' : 'rock';
          this.obstacles.push({
            id: this.nextId++,
            kind,
            s: hs,
            u: hu,
            radius: kind === 'pine' ? 1.35 : 1.55,
            height: kind === 'pine' ? 6.5 : 2.3,
            destructible: kind === 'crate' || kind === 'icePillar',
            smashed: false,
            nearMissed: false,
          });
        }
      }

      return 46;
    }

    // Natural Bonus Mini-Kicker + arcing flow shards so players can pop quick tricks anywhere!
    const kickerLanes = [-7.2, 0, 7.2];
    const ku = kickerLanes[Math.floor(this.rng() * kickerLanes.length)];
    const canPlaceKicker =
      !this.terrain.getChasmInfo(s + 11).inChasm &&
      !this._nearAnyFork(s + 9.5, 10, 8);

    if (canPlaceKicker) {
      this.miniKickers.push({
        id: this.nextId++,
        s,
        u: ku,
        width: 5.4,
        length: 9.5,
        lipHeight: 2.1,
        launchVy: 14.8,
        triggered: false,
      });

      // Arcing flow shards floating off the mini-kicker lip to reward stylish pops
      const arcHeights = [2.5, 3.4, 2.3];
      for (let i = 0; i < 3; i++) {
        const ps = s + 11 + i * 5.2;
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
    } else {
      // Fallback: curving golden flow shards if space before fork/chasm is tight
      const curveDir = ku < 0 ? 1 : ku > 0 ? -1 : this.rng() > 0.5 ? 1 : -1;
      for (let i = 0; i < 3; i++) {
        const ps = s + i * 6.0;
        const pu = Math.max(-12, Math.min(12, ku + curveDir * i * 1.4));
        this.pickups.push({
          id: this.nextId++,
          kind: 'shard',
          s: ps,
          u: pu,
          h: 1.0,
          collected: false,
        });
      }
    }

    // Spawn 1-2 fair hazards AWAY from the mini-kicker / shard line
    const hazardCount = this.rng() < 0.65 ? 1 : 2;
    for (let k = 0; k < hazardCount; k++) {
      let hu = (this.rng() * 2 - 1) * 11.5;
      if (Math.abs(hu - ku) < 5.4) {
        hu = ku >= 0 ? -8.5 : 8.5;
      }
      const hs = s + 5 + k * 11;
      if (this.terrain.getChasmInfo(hs).inChasm || this._nearAnyFork(hs, 12, 8)) continue;
      const kind =
        biome.id === 'canyon'
          ? this.rng() < 0.6 ? 'hoodoo' : 'crate'
          : biome.id === 'chasm'
            ? 'icePillar'
            : this.rng() < 0.55 ? 'pine' : 'rock';
      this.obstacles.push({
        id: this.nextId++,
        kind,
        s: hs,
        u: hu,
        radius: kind === 'pine' ? 1.35 : 1.55,
        height: kind === 'pine' ? 6.5 : 2.3,
        destructible: kind === 'crate' || kind === 'icePillar',
        smashed: false,
        nearMissed: false,
      });
    }

    return 38;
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
