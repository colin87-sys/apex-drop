// The timing bar's layout (FABLE-ACTIVE-RELOAD-AND-ANIMATION-PLAN 1.5): pure, shared by the HUD's drawer
// (src/ui/timingBar.js) and the simulation's rules. One bar per air: it appears at `show`, a marker crosses it at a
// constant speed and reaches the right end at the end of the late window (T + AFTER). On it: a lime GRAB block around
// the top of the air, the grab cut-off, a pale GOOD block and the bright gold LAND block (the STOMP window).
// All times in s from the take-off, lengths in CSS px.
import { BAR, AIRFLOW, LANDING, grabLastOf } from '../config.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/**
 * The layout for an air of T s whose top is at `top` s, with the STOMP window W (s). Options: armK (the GOOD block
 * starts armK W before the touchdown), d (the difficulty factor on W, 1 for a plain air), wFloor (the bright block
 * before the touchdown is never shorter), topMin (the top's clamp, a share of T), portrait, mode ('full' | 'land').
 * Returns null under BAR.MIN_AIR, else { T, show, S, end, L, speed (px/s), cut, grab: [a, b] | null,
 * land: { good: [a, b], bright: [a, b] }, px(t) }.
 */
export function barLayout(T, top, W, { armK = LANDING.ARM_K, d = 1, wFloor = 0.10, topMin = AIRFLOW.TOP_MIN, portrait = false, mode = BAR.MODE } = {}) {
  if (!(T >= BAR.MIN_AIR)) return null;
  const end = T + BAR.AFTER;
  const bright = [T - Math.max(wFloor, W * d), end];
  const good = [Math.max(0, T - armK * W), bright[0]];
  const Lmax = portrait ? BAR.L_MAX_PORTRAIT : BAR.L_MAX;
  let show = mode === 'land' ? T - clamp(BAR.LAND_LEAD_K * T, BAR.LAND_LEAD_MIN, BAR.LAND_LEAD_MAX) : clamp(BAR.SHOW_K * T, BAR.SHOW_MIN, BAR.SHOW_MAX);
  let S = end - show;
  let L = clamp(BAR.PX_PER_S * S, BAR.L_MIN, Lmax);
  // guarantee 4: the gold block at least MIN_PX wide; on a long air the bar starts later (the marker slows down less)
  const goldS = end - bright[0];
  if ((L / S) * goldS < BAR.MIN_PX) { S = (L * goldS) / BAR.MIN_PX; show = end - S; }
  const cut = T - grabLastOf(T); // (two-thumb bot test: scaled on short airs)
  let grab = null;
  if (mode !== 'land' && T >= BAR.GRAB_MIN_T - 1e-9) {
    const c = clamp(top, topMin * T, AIRFLOW.TOP_MAX * T);
    const p = clamp(AIRFLOW.PEAK_BASE + AIRFLOW.PEAK_PER_S * T, AIRFLOW.PEAK_MIN, AIRFLOW.PEAK_MAX);
    const a = Math.max(c - p, show + BAR.GRAB_LEAD), b = Math.min(c + p, cut, good[0] - BAR.GAP);
    if (b - a >= BAR.GRAB_MIN - 1e-9 && ((b - a) * L) / S >= BAR.MIN_PX) grab = [a, b];
  }
  const speed = L / S;
  return { T, show, S, end, L, speed, cut, grab, land: { good, bright }, px: (t) => clamp((t - show) * speed, 0, L) };
}

/** Where the marker is on the layout at `t`: 'grab' | 'good' | 'land' | null (outside the blocks or the bar). */
export function barZone(lay, t) {
  if (!lay || t < lay.show) return null;
  if (lay.grab && t >= lay.grab[0] && t <= lay.grab[1]) return 'grab';
  if (t >= lay.land.bright[0] && t <= lay.land.bright[1]) return 'land';
  if (t >= lay.land.good[0] && t < lay.land.bright[0]) return 'good';
  return null;
}
