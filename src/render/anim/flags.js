// APEX DROP — rollout flag for the rider animation system (plan decision C5).
//   default  new animator, skeleton v2, wingsuit membrane, per-vehicle clips (brings the toy riders with it)
//   ?anim=1  opt out: today's procedural poses on the toy riders (remembered until ?anim=2)
//   ?toy=0   opt out of the toy riders, which also turns the new animator off
// A build can default back to the old animator: VITE_ANIM=1 npx vite build
//
// Only opt-outs are remembered, under keys new to this release. The older apexAnim / apexToyRiders keys stored
// '1' for "old animator" / '0' for "no toy riders" while those were the defaults, so they are dropped rather than
// read: otherwise anyone who once visited a ?anim=1 or ?toy=0 link would be pinned to the old rider.
export const ANIM_OPT_OUT_KEY = 'apexAnimOptOut';
export const TOY_OPT_OUT_KEY = 'apexToyOptOut';
const LEGACY_KEYS = ['apexAnim', 'apexToyRiders'];

/** Removes the pre-default flag keys (see above). Safe to call often. */
export function dropLegacyRiderFlags(storage = globalThis.localStorage) {
  try {
    for (const k of LEGACY_KEYS) storage?.removeItem(k);
  } catch {
    // storage blocked
  }
}

function remember(key, optedOut) {
  const s = globalThis.localStorage;
  if (!s) return;
  if (optedOut) s.setItem(key, '1');
  else s.removeItem(key);
}

export function animVersion() {
  dropLegacyRiderFlags();
  try {
    const q = new URLSearchParams(globalThis.location?.search || '');
    if (q.has('anim')) {
      const v = q.get('anim') === '1' ? 1 : 2;
      remember(ANIM_OPT_OUT_KEY, v === 1);
      return v;
    }
    // the new animator runs on the toy rig, so opting out of toy riders opts out of it too
    if (q.has('toy') && q.get('toy') === '0') return 1;
    const s = globalThis.localStorage;
    if (s?.getItem(ANIM_OPT_OUT_KEY) === '1') return 1;
    if (!q.has('toy') && s?.getItem(TOY_OPT_OUT_KEY) === '1') return 1;
  } catch {
    // storage blocked: fall through to the build default
  }
  return import.meta.env?.VITE_ANIM === '1' ? 1 : 2;
}

let _cached = null;
/** True when the new animator is on (cached for the page's lifetime). */
export function animV2Enabled() {
  if (_cached === null) _cached = animVersion() === 2;
  return _cached;
}
