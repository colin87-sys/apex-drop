// APEX DROP — level previewer: timeline markers (no three.js, runs in node tests).
//
// A marker source turns course data into markers for the timeline and the 3D view. Sources are
// registered by id, so new plans can add their own without touching the previewer:
//
//   registerMarkerSource({
//     id: 'tricks', label: 'Air tricks', color: '#ff3b8d',
//     collect(ctx) { return [{ s: 1234, label: 'CORK 720', kind: 'trick' }]; },
//   });
//
// ctx = { terrain, s0, s1, plans, data } where plans are the lap plans touching [s0, s1] and
// data holds optional design files (data.bossJumps = plans/boss-jumps/boss-jumps.json).
// A marker is { s, s1?, u?, h?, kind, label, short?, color?, lane?, detail? }; the previewer fills
// in id, source and color. `lane` picks the timeline row: 'biome', 'feature' (default) or 'boss'.

import { BIOMES, TRACK } from '../sim/constants.js';
import { PACING, featureTiming } from '../sim/grammar.js';

const SOURCES = new Map();

export function registerMarkerSource(source) {
  if (!source || !source.id || typeof source.collect !== 'function') throw new Error('marker source needs id and collect()');
  SOURCES.set(source.id, { label: source.id, color: '#ffffff', ...source });
  return source;
}

export function markerSources() {
  return [...SOURCES.values()];
}

/** Collect every marker in [s0, s1] from every source (or only `ids`), sorted by s. */
export function collectMarkers(ctx, ids = null) {
  const out = [];
  for (const src of SOURCES.values()) {
    if (ids && !ids.includes(src.id)) continue;
    let list = [];
    try {
      list = src.collect(ctx) || [];
    } catch (err) {
      // one broken source never takes the previewer down
      if (typeof console !== 'undefined') console.warn(`[preview] marker source ${src.id} failed`, err);
      continue;
    }
    list.forEach((m, i) => {
      if (m.s1 != null ? m.s1 < ctx.s0 || m.s > ctx.s1 : m.s < ctx.s0 || m.s > ctx.s1) return;
      out.push({ lane: 'feature', color: src.color, ...m, id: m.id ?? `${src.id}:${i}:${Math.round(m.s)}`, source: src.id });
    });
  }
  return out.sort((a, b) => a.s - b.s);
}

// ---------------------------------------------------------------------------------------
// Built-in sources: read straight from the lap planner and the terrain
// ---------------------------------------------------------------------------------------

const BIOME_COLORS = { alpine: '#7fc8ff', canyon: '#e07a3f', chasm: '#58d6e8', sunset: '#ff8a5c' };
export { BIOME_COLORS };

registerMarkerSource({
  id: 'biomes',
  label: 'Biomes',
  color: '#ffffff',
  collect({ s0, s1, terrain }) {
    const out = [];
    const lay = terrain.layout;
    for (let k = 0; ; k++) {
      const lapI = Math.floor(k / BIOMES.length);
      const bi = k % BIOMES.length;
      const a = lay.biomeStart(lapI, bi);
      if (a >= s1) break;
      const e = a + lay.biomeLen(lapI, bi);
      if (e <= s0) continue;
      const b = BIOMES[bi];
      const lap = lapI + 1;
      out.push({
        s: a, s1: e, kind: 'biome', lane: 'biome', label: b.name, short: b.id.toUpperCase(),
        color: BIOME_COLORS[b.id], detail: `Lap ${lap} · ${b.subtitle}`, biomeId: b.id,
      });
    }
    return out;
  },
});

const JUMP_COLORS = { S: '#9be15d', M: '#ffd43b', L: '#ff9f1c', XL: '#ff4d6d' };
export { JUMP_COLORS };

registerMarkerSource({
  id: 'jumps',
  label: 'Designed jumps',
  color: '#ffb800',
  collect({ plans }) {
    const out = [];
    for (const p of plans) {
      for (const j of p.jumps) {
        out.push({
          id: `jump:${j.id}`, s: j.lipS, s1: j.landEnd, u: j.u, kind: 'jump', label: `${j.size} JUMP`, short: j.size,
          color: JUMP_COLORS[j.size] || '#ffb800',
          detail: `${featureTiming(j).rampT.toFixed(2)} s ramp · ${j.airTime.toFixed(1)} s air · ${Math.round(j.landS - j.lipS)} m to the knuckle · speed ${j.band[0]}–${j.band[1]} m/s`,
          jump: j,
        });
      }
    }
    return out;
  },
});

// Rails and boxes with their grind time at pace speed (plans/course-pacing 6.8)
registerMarkerSource({
  id: 'rails',
  label: 'Rails',
  color: '#7cf0ff',
  collect({ plans }) {
    const out = [];
    for (const p of plans) {
      for (const f of p.features) {
        if (f.type !== 'rail') continue;
        const t = featureTiming(f).grindT;
        const SHAPE = { straight: 'flat', arc: 'C', s: 'S', dfd: 'down-flat-down', fd: 'flat-down-flat', down: 'down', dogleg: 'kinked', rainbow: 'rainbow', kink: 'kink' };
        const kind = `${f.fork ? 'fork ' : ''}${f.box ? 'box' : `${SHAPE[f.shape] || f.shape} rail`}`;
        // a jib line's segment (round 3): its place in the line, the pop gap or step-down after it
        const seg = f.chainId !== undefined ? (f.stepTarget ? ' · step-down box' : ` · jib line ${f.chainIdx + 1}/${f.chainN}`) : '';
        const hop = f.hopTo !== undefined ? ` · ${f.stepDown ? 'step-down' : 'pop gap'} ${((f.hopTo - f.sEnd - (f.stepDown ? 0 : PACING.jib.snapLead)) / featureTiming(f).paceSpeed).toFixed(2)} s` : f.stepDown ? ' · step-down to kicker' : '';
        out.push({
          id: `rail:${f.id}`, s: f.s, s1: f.sEnd, u: f.u, kind: 'rail', label: kind.toUpperCase(), short: f.chainId !== undefined ? 'J' : 'R',
          color: '#7cf0ff', detail: `${t.toFixed(2)} s grind · ${Math.round(f.length)} m${seg}${hop}${f.alt ? ' · safe line' : ''}`,
        });
      }
    }
    return out;
  },
});

registerMarkerSource({
  id: 'forks',
  label: 'Forks',
  color: '#c77dff',
  collect({ plans }) {
    const out = [];
    for (const p of plans) {
      for (const f of p.forks) {
        out.push({
          id: `fork:${f.id}`, s: f.s, s1: f.sEnd, kind: 'fork', label: 'FORK', short: 'Y',
          detail: f.lanes.map((l) => l.short || l.label).join(' · '),
        });
      }
    }
    return out;
  },
});

registerMarkerSource({
  id: 'rift',
  label: 'The Rift',
  color: '#58d6e8',
  collect({ plans }) {
    const out = [];
    for (const p of plans) {
      const r = p.rift;
      if (!r) continue;
      if (r.flight) {
        out.push({ id: `flight:${p.lap}`, s: r.s0, s1: r.s1, kind: 'rift', label: 'THE EDGE', short: 'EDGE', detail: 'Wingsuit flight: lip to touchdown' });
        continue;
      }
      out.push({ id: `rift:${p.lap}`, s: r.s0, s1: r.s1, kind: 'rift', label: 'THE RIFT', short: 'RIFT', detail: 'Wingsuit canyon: Exit to Out' });
      if (r.arch) out.push({ id: `arch:${p.lap}`, s: r.arch.s0, kind: 'arch', label: 'ICE ARCH', short: 'ARCH', detail: 'Natural ice bridge over the Narrows' });
    }
    return out;
  },
});

// Boss jumps (plans/boss-jumps, PR #11): design markers, not sim geometry
const BOSS_ZONE_COLORS = { ROOKIE: '#5bd17a', PRO: '#4aa3ff', LEGEND: '#b56dff', APEX: '#ffd000' };
export { BOSS_ZONE_COLORS };

registerMarkerSource({
  id: 'boss',
  label: 'Boss jumps',
  color: '#ffd000',
  collect({ data }) {
    const doc = data && data.bossJumps;
    if (!doc || !Array.isArray(doc.jumps)) return [];
    return doc.jumps.map((b) => ({
      id: `boss:${b.id}`, s: b.lipS, s1: b.runoutEndS, kind: 'boss', lane: 'boss', label: b.name, short: `B${b.n}`,
      color: b.finale ? '#ffd000' : '#ff5ad1',
      detail: `${b.border.replace('>', ' → ')} · ${b.kind} · ${b.over}`,
      boss: b,
    }));
  },
});
