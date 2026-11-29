// APEX DROP — rollout flag for the rider animation system (plan decision C5).
//   ?anim=2  new animator, skeleton v2, wingsuit membrane, per-vehicle clips (implies toy riders)
//   ?anim=1  today's procedural poses (the default)
// The choice is remembered like ?toy=. A preview build can default it on: VITE_ANIM=2 npx vite build
export function animVersion() {
  try {
    const q = new URLSearchParams(globalThis.location?.search || '');
    if (q.has('anim')) {
      const v = q.get('anim') === '2' ? 2 : 1;
      globalThis.localStorage?.setItem('apexAnim', String(v));
      return v;
    }
    const saved = globalThis.localStorage?.getItem('apexAnim');
    if (saved) return saved === '2' ? 2 : 1;
  } catch {
    // storage blocked: fall through to the build default
  }
  return import.meta.env?.VITE_ANIM === '2' ? 2 : 1;
}

let _cached = null;
/** True when the new animator is on (cached for the page's lifetime). */
export function animV2Enabled() {
  if (_cached === null) _cached = animVersion() === 2;
  return _cached;
}
