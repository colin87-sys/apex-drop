// Zone themes Z2 (junkyard-proto/v2-zones/FABLE-ZONE-THEMES-PLAN.md 5.3): the zone's look, sound and name card.
// Every frame it reads the zone blend at the rider (zones.js zoneBlend, identity.js grades) and eases the shared
// snow colours (uSnowShadow, uSnowAway), the fog density and the flurry toward it; on a zone change it switches the
// sound bed and shows the name card (name, sub-line, icon). Uniform changes only: no triangles, no draw calls (the
// flurry is effects.js's one Points). The grade follows the rider, so a far zone is drawn in the rider's grade; the
// identity cards keep the shifts small so that this does not show.
import * as THREE from 'three';
import { SHARED } from './shaderLib.js';
import { LOOK as PROFILE } from './look.js';
import { DEFAULT_GRADE } from '../park/layout/identity.js';
import { ZONE_IDENTITY } from '../park/layout.js';
import { zoneBlend } from '../park/zones.js';
import { FEATURE_CARDS } from '../park/layout.js';

export const LOOK = {
  EASE: 0.35, // s: the time constant of the ease toward the blended grade (about 1 s to settle)
  BLEND: 12, // m: the grade blends over the last BLEND m on each side of a boundary (zoneBlend's window is 40 m)
  CARD_MS: 2000, // the name card shows this long
  CARD_REPEAT: 20, // s: not again for the same zone within this
  BANNER_GAP: 2, // s: no card within this of a lane banner (the card waits)
};

const C = (hex) => new THREE.Color(hex);
const BASE = PROFILE?.zoneBase ? { s: C(PROFILE.zoneBase.snowShadow), a: C(PROFILE.zoneBase.snowAway), d0s: C(DEFAULT_GRADE.snowShadow), d0a: C(DEFAULT_GRADE.snowAway) } : null;
/** A grade's snow colours as drawn: the grade itself, or with a look profile's zoneBase the zone's tint as an offset around that base. */
export function gradeColours(g, out = { shadow: new THREE.Color(), away: new THREE.Color() }) {
  out.shadow.set(g.snowShadow); out.away.set(g.snowAway);
  if (BASE) { out.shadow.sub(BASE.d0s).add(BASE.s); out.away.sub(BASE.d0a).add(BASE.a); }
  return out;
}
const gradeOf = (z) => (z && z.grade) || DEFAULT_GRADE;

/** The look to draw at (px, pz): the blend of the zone the point is in and its nearest neighbour. Pure. */
export function lookAt(px, pz, out = { shadow: new THREE.Color(), away: new THREE.Color(), fog: 0, flurry: 0, zone: null }) {
  const { a, b, w } = zoneBlend(px, pz);
  // zoneBlend's weight is 0.5 at the boundary and 0 at 40 m; narrow it to BLEND m so a zone's grade is reached soon
  // after entry and stays continuous across the line
  const k = Math.max(0, Math.min(0.5, 0.5 - (0.5 - w) * (40 / LOOK.BLEND)));
  const ga = gradeOf(a), gb = gradeOf(b || a);
  out.shadow.set(ga.snowShadow).lerp(C(gb.snowShadow), k);
  out.away.set(ga.snowAway).lerp(C(gb.snowAway), k);
  if (BASE) { out.shadow.sub(BASE.d0s).add(BASE.s); out.away.sub(BASE.d0a).add(BASE.a); } // a look profile's base (look.js zoneBase): the zone's tint kept as an offset
  out.fog = ga.fog + (gb.fog - ga.fog) * k;
  out.flurry = (ga.flurry || 0) + ((gb.flurry || 0) - (ga.flurry || 0)) * k;
  out.zone = a || null;
  return out;
}

/**
 * The live look. `scene` (its FogExp2), `fx` (effects.js: flurry), `sfx` (sfx.js: setBed), `hud` (hud.js: zone);
 * any may be null (tests). `fogLock` keeps the fog as set (?fog= comparison stills).
 */
export function createZoneLook({ scene = null, fx = null, sfx = null, hud = null, fogLock = false, features = FEATURE_CARDS } = {}) {
  const want = lookAt(0, 0);
  const cur = { shadow: want.shadow.clone(), away: want.away.clone(), fog: want.fog, flurry: want.flurry };
  const st = { zone: null, shown: {}, card: null, feature: null, bannerAt: -1e9, cardAt: -1e9, first: true, entered: null };
  // one card at a time: a card waits for a lane banner to clear (BANNER_GAP) and for the card before it (CARD_MS)
  const clear = (now) => now - st.bannerAt >= LOOK.BANNER_GAP && now - st.cardAt >= LOOK.CARD_MS / 1000;
  const show = (c, now) => {
    st.shown[c.name] = now;
    st.cardAt = now;
    if (hud && hud.zone) hud.zone(c.name, c.sub || '', c.icon || '', LOOK.CARD_MS);
    if (look.onCard) look.onCard(c, now);
  };

  function apply() {
    SHARED.uSnowShadow.value.copy(cur.shadow);
    SHARED.uSnowAway.value.copy(cur.away);
    if (scene && scene.fog && !fogLock) scene.fog.density = cur.fog;
    if (fx && fx.flurry) fx.flurry(cur.flurry);
  }

  const look = {
    cur, state: st,
    /** A lane banner showed at rider time `now`: the name card keeps BANNER_GAP s away from it. */
    banner(now) { st.bannerAt = now; },
    /** Every frame: `r` the rider (park axes, r.time the sim clock); `dt` the sim time since the last update (from
     *  r.time when left out); `snap` jumps to the target and `quiet` shows no card. */
    update(r, dt = null, { snap = false, quiet = false } = {}) {
      if (dt === null) dt = st.t === undefined ? 0 : (r.time ?? 0) - st.t;
      st.t = r.time ?? 0;
      lookAt(r.x, r.z, want);
      // a jump of more than 30 m in one update is a respawn or a restart: snap to the new place's grade
      const jumped = st.x !== undefined && Math.hypot(r.x - st.x, r.z - st.z) > 30;
      st.x = r.x; st.z = r.z;
      const k = snap || jumped || st.first ? 1 : 1 - Math.exp(-Math.max(0, dt) / LOOK.EASE);
      st.first = false;
      cur.shadow.lerp(want.shadow, k);
      cur.away.lerp(want.away, k);
      cur.fog += (want.fog - cur.fog) * k;
      cur.flurry += (want.flurry - cur.flurry) * k;
      apply();
      const z = want.zone, now = r.time ?? 0;
      if (z && z.name !== st.zone) {
        st.zone = z.name;
        st.entered = now;
        if (sfx && sfx.setBed) sfx.setBed((z.audio && z.audio.bed) || 'none', (z.audio && z.audio.gain) ?? 0.5);
        const seen = now - (st.shown[z.name] ?? -1e9) < LOOK.CARD_REPEAT;
        st.card = quiet || seen ? null : z;
      }
      // the card waits for a lane banner to clear, and is dropped if the rider has left the zone by then
      if (st.card && st.card.name === st.zone && clear(now)) {
        const c = st.card;
        st.card = null;
        show(c, now);
      } else if (st.card && st.card.name !== st.zone) st.card = null;
      // round 2 N5 (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN 6.4 item 4): a feature's name card (layout FEATURE_CARDS)
      // when the rider comes within its radius, once per CARD_REPEAT; it waits as the zone card does (the zone card
      // first), and is dropped once the rider is twice its radius away
      if (!quiet) for (const f of features) {
        if (st.feature === f || now - (st.shown[f.name] ?? -1e9) < LOOK.CARD_REPEAT) continue;
        if (Math.hypot(r.x - f.at[0], r.z - f.at[1]) <= f.r) st.feature = f;
      }
      const f = st.feature;
      if (f && Math.hypot(r.x - f.at[0], r.z - f.at[1]) > 2 * f.r) st.feature = null;
      else if (f && !st.card && clear(now)) { st.feature = null; show(f, now); }
    },
  };
  return look;
}
