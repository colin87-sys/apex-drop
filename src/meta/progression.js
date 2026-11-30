// APEX DROP — Persistent Meta-Progression, Rider Ranks, Rotating Missions & Unlockable Suit Liveries

export const STORAGE_KEY = 'apexdrop.prog.v1';

export const LIVERIES = [
  {
    id: 'alpine',
    name: 'ALPINE RED',
    jacket: '#ef3b24',
    accent: '#ffffff',
    jacketHex: '#ef3b24',
    accentHex: '#ffffff',
    unlockRank: 1,
  },
  {
    id: 'cyber',
    name: 'CYBER CYAN',
    jacket: '#00c8ff',
    accent: '#0f172a',
    jacketHex: '#00c8ff',
    accentHex: '#0f172a',
    unlockRank: 2,
  },
  {
    id: 'solar',
    name: 'SOLAR GOLD',
    jacket: '#ffaa00',
    accent: '#1a1105',
    jacketHex: '#ffaa00',
    accentHex: '#1a1105',
    unlockRank: 4,
  },
  {
    id: 'phantom',
    name: 'PHANTOM CARBON',
    jacket: '#1e293b',
    accent: '#10e88a',
    jacketHex: '#1e293b',
    accentHex: '#10e88a',
    unlockRank: 6,
  },
];

export const RANKS = [
  { rankNum: 1, title: 'ROOKIE', minXp: 0 },
  { rankNum: 2, title: 'CARVER', minXp: 650 },
  { rankNum: 3, title: 'FREESTYLER', minXp: 1600 },
  { rankNum: 4, title: 'SHREDDER', minXp: 3000 },
  { rankNum: 5, title: 'PRO', minXp: 4800 },
  { rankNum: 6, title: 'ALL-STAR', minXp: 7000 },
  { rankNum: 7, title: 'CHAMPION', minXp: 9600 },
  { rankNum: 8, title: 'ICON', minXp: 12400 },
  { rankNum: 9, title: 'MYTHIC', minXp: 15200 },
  { rankNum: 10, title: 'APEX LEGEND', minXp: 18000 },
];

export const MISSION_POOL = [
  // Tier 1 (fast early dopamine hooks)
  { id: 'score_25k', type: 'score', tier: 1, target: 25000, label: 'Score 25,000+ in one run', short: 'SCORE 25K+', xpReward: 350 },
  { id: 'swaps_2', type: 'swaps', tier: 1, target: 2, label: 'Nail 2 Perfect Swaps', short: '2 PERFECT SWAPS', xpReward: 400 },
  { id: 'combo_5', type: 'comboMult', tier: 1, target: 5, label: 'Reach 5× Combo', short: '5× COMBO', xpReward: 350 },
  { id: 'overtake_2', type: 'overtakes', tier: 1, target: 2, label: 'Overtake 2 Rivals', short: 'OVERTAKE 2 RIVALS', xpReward: 400 },
  { id: 'call_1', type: 'liveCalls', tier: 1, target: 1, label: 'Complete 1 Live Call', short: '1 LIVE CALL', xpReward: 450 },
  { id: 'crates_4', type: 'crates', tier: 1, target: 4, label: 'Smash 4 Crates', short: 'SMASH 4 CRATES', xpReward: 350 },
  { id: 'rings_3', type: 'rings', tier: 1, target: 3, label: 'Thread 3 Sky Rings', short: '3 SKY RINGS', xpReward: 350 },
  { id: 'dist_900', type: 'distance', tier: 1, target: 900, label: 'Ride 900m in one run', short: 'RIDE 900m', xpReward: 350 },

  // Tier 2 (mid-run mastery)
  { id: 'score_45k', type: 'score', tier: 2, target: 45000, label: 'Score 45,000+ in one run', short: 'SCORE 45K+', xpReward: 500 },
  { id: 'swaps_4', type: 'swaps', tier: 2, target: 4, label: 'Nail 4 Perfect Swaps', short: '4 PERFECT SWAPS', xpReward: 550 },
  { id: 'combo_8', type: 'comboMult', tier: 2, target: 8, label: 'Reach 8× Combo', short: '8× COMBO', xpReward: 550 },
  { id: 'overtake_3', type: 'overtakes', tier: 2, target: 3, label: 'Overtake 3 Rivals', short: 'OVERTAKE 3 RIVALS', xpReward: 550 },
  { id: 'call_2', type: 'liveCalls', tier: 2, target: 2, label: 'Complete 2 Live Calls', short: '2 LIVE CALLS', xpReward: 650 },
  { id: 'crates_7', type: 'crates', tier: 2, target: 7, label: 'Smash 7 Crates', short: 'SMASH 7 CRATES', xpReward: 500 },
  { id: 'rings_6', type: 'rings', tier: 2, target: 6, label: 'Thread 6 Sky Rings', short: '6 SKY RINGS', xpReward: 550 },
  { id: 'dist_1400', type: 'distance', tier: 2, target: 1400, label: 'Ride 1,400m in one run', short: 'RIDE 1,400m', xpReward: 550 },

  // Tier 3 (pro shredder goals)
  { id: 'score_90k', type: 'score', tier: 3, target: 90000, label: 'Score 90,000+ in one run', short: 'SCORE 90K+', xpReward: 800 },
  { id: 'combo_12', type: 'comboMult', tier: 3, target: 12, label: 'Reach 12× Combo', short: '12× COMBO', xpReward: 800 },
  { id: 'overtake_6', type: 'overtakes', tier: 3, target: 6, label: 'Overtake 6 Rivals', short: 'OVERTAKE 6 RIVALS', xpReward: 800 },
  { id: 'dist_2200', type: 'distance', tier: 3, target: 2200, label: 'Ride 2,200m in one run', short: 'RIDE 2,200m', xpReward: 800 },
  { id: 'tricks_14', type: 'tricks', tier: 3, target: 14, label: 'Land 14 Tricks in one run', short: 'LAND 14 TRICKS', xpReward: 750 },
];

function getStorage() {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch (_) {
    /* ignore */
  }
  return null;
}

function getMissionMetric(mission, summary) {
  const score = Number(summary.score) || 0;
  const distance = Number(summary.distance) || 0;
  const swaps = Number(summary.perfectSwaps) || 0;
  const crates = Number(summary.cratesSmashed) || 0;
  const rings = Number(summary.ringsPassed) || 0;
  const tricks = Number(summary.tricksLanded) || 0;
  const overtakes = Number(summary.rivalsOvertaken ?? summary.overtakes ?? 0) || 0;
  const liveCalls = Number(summary.liveCallsCompleted ?? summary.liveCalls ?? 0) || 0;
  const bestCombo = Number(summary.bestCombo) || 0;
  const maxMult =
    Number(summary.maxComboMult ?? summary.maxMult ?? 0) ||
    (bestCombo >= 30000 ? 12 : bestCombo >= 16000 ? 8 : bestCombo >= 7000 ? 5 : bestCombo > 0 ? 2 : 1);

  switch (mission.type) {
    case 'score':
      return score;
    case 'distance':
      return distance;
    case 'swaps':
      return swaps;
    case 'crates':
      return crates;
    case 'rings':
      return rings;
    case 'tricks':
      return tricks;
    case 'overtakes':
      return overtakes;
    case 'liveCalls':
      return liveCalls;
    case 'comboMult':
      return maxMult;
    default:
      return 0;
  }
}

export class ProgressionStore {
  constructor(storageKey = STORAGE_KEY) {
    this.storageKey = storageKey;
    this.xp = 0;
    this.bestScore = 0;
    this.bestDist = 0;
    this.runsPlayed = 0;
    this.selectedLivery = LIVERIES[0].id;
    this.activeMissions = [];
    this.completedIds = [];

    this.load();
    this._ensureThreeMissions();
  }

  load() {
    const store = getStorage();
    if (!store) return;
    try {
      const raw = store.getItem(this.storageKey);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return;
      this.xp = Math.max(0, Number(data.xp) || 0);
      this.bestScore = Math.max(0, Number(data.bestScore) || 0);
      this.bestDist = Math.max(0, Number(data.bestDist) || 0);
      this.runsPlayed = Math.max(0, Number(data.runsPlayed) || 0);
      if (Array.isArray(data.completedIds)) {
        this.completedIds = data.completedIds.filter((id) => typeof id === 'string');
      }
      if (Array.isArray(data.activeMissions)) {
        // Hydrate from MISSION_POOL so labels/targets stay up to date
        const byId = new Map(MISSION_POOL.map((m) => [m.id, m]));
        this.activeMissions = data.activeMissions
          .map((m) => byId.get(typeof m === 'string' ? m : m?.id))
          .filter(Boolean)
          .slice(0, 3);
      }
      if (typeof data.selectedLivery === 'string' && this.isLiveryUnlocked(data.selectedLivery)) {
        this.selectedLivery = data.selectedLivery;
      } else {
        this.selectedLivery = LIVERIES[0].id;
      }
    } catch (_) {
      /* ignore corrupt storage */
    }
  }

  save() {
    const store = getStorage();
    if (!store) return;
    try {
      const payload = {
        xp: Math.round(this.xp),
        bestScore: Math.round(this.bestScore),
        bestDist: Math.round(this.bestDist),
        runsPlayed: this.runsPlayed,
        selectedLivery: this.selectedLivery,
        activeMissions: this.activeMissions.map((m) => m.id),
        completedIds: this.completedIds.slice(-30),
      };
      store.setItem(this.storageKey, JSON.stringify(payload));
    } catch (_) {
      /* ignore quota errors */
    }
  }

  getRankInfo(xpVal = this.xp) {
    const xp = Math.max(0, Math.round(Number(xpVal) || 0));
    let idx = 0;
    for (let i = RANKS.length - 1; i >= 0; i--) {
      if (xp >= RANKS[i].minXp) {
        idx = i;
        break;
      }
    }
    const cur = RANKS[idx];
    const next = RANKS[idx + 1] || null;
    const isMax = !next;
    const nextXp = next ? next.minXp : cur.minXp;
    const progress = isMax ? 1 : Math.max(0, Math.min(1, (xp - cur.minXp) / Math.max(1, next.minXp - cur.minXp)));
    return {
      rankNum: cur.rankNum,
      title: cur.title,
      xp,
      minXp: cur.minXp,
      nextXp,
      progress,
      isMax,
    };
  }

  isLiveryUnlocked(id) {
    const liv = LIVERIES.find((l) => l.id === id);
    if (!liv) return false;
    return this.getRankInfo().rankNum >= liv.unlockRank;
  }

  getSelectedLivery() {
    const found = LIVERIES.find((l) => l.id === this.selectedLivery);
    if (found && this.isLiveryUnlocked(found.id)) return found;
    return LIVERIES[0];
  }

  getLiveriesWithStatus() {
    const rankNum = this.getRankInfo().rankNum;
    const activeId = this.getSelectedLivery().id;
    return LIVERIES.map((l) => ({
      ...l,
      unlocked: rankNum >= l.unlockRank,
      selected: l.id === activeId,
    }));
  }

  selectLivery(id) {
    if (!this.isLiveryUnlocked(id)) return null;
    this.selectedLivery = id;
    this.save();
    return this.getSelectedLivery();
  }

  getActiveMissions() {
    this._ensureThreeMissions();
    return this.activeMissions.map((m) => ({ ...m }));
  }

  _pickFreshMission(excludeIds, excludeTypes, preferredMinTier = 1) {
    // 1. Prefer uncompleted mission of a different type at or above preferredMinTier
    const candidates = MISSION_POOL.filter(
      (m) => !excludeIds.has(m.id) && !excludeTypes.has(m.type) && !this.completedIds.includes(m.id)
    );
    const tiered = candidates.filter((m) => m.tier >= preferredMinTier);
    if (tiered.length > 0) {
      tiered.sort((a, b) => a.tier - b.tier);
      return tiered[0];
    }
    if (candidates.length > 0) {
      candidates.sort((a, b) => a.tier - b.tier);
      return candidates[0];
    }
    // 2. Cycle back through pool if player completed everything!
    const fallback = MISSION_POOL.filter((m) => !excludeIds.has(m.id) && !excludeTypes.has(m.type));
    if (fallback.length > 0) {
      return fallback[Math.floor(Math.random() * fallback.length)];
    }
    const anyLeft = MISSION_POOL.filter((m) => !excludeIds.has(m.id));
    return anyLeft[0] || MISSION_POOL[0];
  }

  _ensureThreeMissions() {
    const rankNum = this.getRankInfo().rankNum;
    const minTier = rankNum >= 6 ? 2 : 1;
    const usedIds = new Set(this.activeMissions.map((m) => m.id));
    const usedTypes = new Set(this.activeMissions.map((m) => m.type));

    while (this.activeMissions.length < 3) {
      const next = this._pickFreshMission(usedIds, usedTypes, minTier);
      this.activeMissions.push(next);
      usedIds.add(next.id);
      usedTypes.add(next.type);
    }
  }

  evaluateActiveMissions(summary = {}) {
    this._ensureThreeMissions();
    return this.activeMissions.map((m) => {
      const rawVal = Math.max(0, Number(getMissionMetric(m, summary)) || 0);
      const current = Math.min(Math.floor(rawVal), m.target);
      const progress = m.target > 0 ? Math.max(0, Math.min(1, rawVal / m.target)) : 0;
      const completed = rawVal >= m.target;
      return {
        ...m,
        current,
        progress,
        completed,
      };
    });
  }

  recordRun(summary = {}) {
    this._ensureThreeMissions();

    const score = Math.max(0, Math.round(Number(summary.score) || 0));
    const distance = Math.max(0, Math.round(Number(summary.distance) || 0));
    const tricks = Math.max(0, Number(summary.tricksLanded) || 0);
    const swaps = Math.max(0, Number(summary.perfectSwaps) || 0);
    const rings = Math.max(0, Number(summary.ringsPassed) || 0);
    const crates = Math.max(0, Number(summary.cratesSmashed) || 0);
    const overtakes = Math.max(0, Number(summary.rivalsOvertaken ?? summary.overtakes ?? 0) || 0);
    const liveCalls = Math.max(0, Number(summary.liveCallsCompleted ?? summary.liveCalls ?? 0) || 0);
    // Finish-line races: Drop Points (placement + style) count towards XP, so racing well levels you up
    const dropPoints = Math.max(0, Number(summary.race?.dropPoints) || 0);

    // Calculate addictive run XP from all expressive play actions
    const runXp = Math.max(
      60,
      Math.round(
        score * 0.0085 +
          distance * 0.14 +
          tricks * 22 +
          swaps * 75 +
          rings * 35 +
          crates * 20 +
          overtakes * 65 +
          liveCalls * 180 +
          dropPoints * 4
      )
    );

    // Evaluate all 3 active missions (capturing progress for both completed & ongoing!)
    const completedMissions = [];
    const remainingMissions = [];
    const missionProgress = [];
    for (const m of this.activeMissions) {
      const val = Math.max(0, Number(getMissionMetric(m, summary)) || 0);
      const current = Math.min(Math.floor(val), m.target);
      const progress = m.target > 0 ? Math.max(0, Math.min(1, val / m.target)) : 0;
      const completed = val >= m.target;
      const entry = { ...m, current, progress, completed };
      missionProgress.push(entry);
      if (completed) {
        completedMissions.push(entry);
        if (!this.completedIds.includes(m.id)) {
          this.completedIds.push(m.id);
        }
      } else {
        remainingMissions.push(m);
      }
    }
    // Sort completed first, then highest completion % so "SO CLOSE!" hooks stand out
    missionProgress.sort((a, b) => Number(b.completed) - Number(a.completed) || b.progress - a.progress);

    const missionXp = completedMissions.reduce((acc, m) => acc + m.xpReward, 0);
    const xpGained = runXp + missionXp;

    const prevRank = this.getRankInfo(this.xp);
    this.xp += xpGained;
    const newRank = this.getRankInfo(this.xp);
    const rankedUp = newRank.rankNum > prevRank.rankNum;

    const newlyUnlockedLiveries = LIVERIES.filter(
      (l) => l.unlockRank > prevRank.rankNum && l.unlockRank <= newRank.rankNum
    );

    // Replace completed missions with fresh higher-tier ones
    const excludeIds = new Set([...remainingMissions.map((m) => m.id), ...completedMissions.map((m) => m.id)]);
    const excludeTypes = new Set(remainingMissions.map((m) => m.type));
    const minTier = newRank.rankNum >= 5 ? 2 : 1;
    this.activeMissions = [...remainingMissions];
    while (this.activeMissions.length < 3) {
      const fresh = this._pickFreshMission(excludeIds, excludeTypes, minTier);
      this.activeMissions.push(fresh);
      excludeIds.add(fresh.id);
      excludeTypes.add(fresh.type);
    }

    // Personal bests
    const isNewBestScore = score > this.bestScore;
    if (isNewBestScore) this.bestScore = score;
    const isNewBestDist = distance > this.bestDist;
    if (isNewBestDist) this.bestDist = distance;

    this.runsPlayed += 1;
    this.save();

    return {
      xpGained,
      runXp,
      missionXp,
      prevRank,
      newRank,
      rankedUp,
      completedMissions,
      missionProgress,
      newlyUnlockedLiveries,
      isNewBestScore,
      isNewBestDist,
    };
  }
}
