// Missed-input log (plan "make duck and pop never miss", PR 1). Off unless ?inputlog=1; it only listens: nothing in
// the recogniser, control or rider reads it back, so the game plays the same with it on or off.
//
// A crouch the player saw start gets one verdict: pop, pop-armed, late-pop, stood-up, or DROPPED with a reason code.
// The hooks are one-line calls at the places a pop can be dropped (`note`), a crouch starts (`crouch`) and the thumb
// leaves it (`lift`); the rider's own pop events close the crouch (`rider`). The last 3 s of the finger's samples ride
// along with a dropped crouch, so a miss on the phone replays in tests/popHarness.mjs as a fixture.
//
// Reason codes: airborne, too-short, not-oldest-finger, holding-finger, stroke-up-dropped, anchor-return, steer-guard,
// diagonal, cancelled, box-top, wall, one-pop-per-takeoff.

export const REASONS = ['airborne', 'too-short', 'not-oldest-finger', 'holding-finger', 'stroke-up-dropped', 'anchor-return',
  'steer-guard', 'diagonal', 'cancelled', 'box-top', 'wall', 'one-pop-per-takeoff'];

const KEEP = 50; // verdicts kept
const GRACE = 250; // ms after the lift before a crouch is judged
const SAMPLE_MS = 3000;
const KEY = 'junkyard.inputlog';

export function createInputLog({ storage = null, now = () => 0 } = {}) {
  const L = {
    on: false,
    verdicts: [], // newest last
    counts: { pop: 0, dropped: 0 },
    last: null, // { text, at } for the HUD line
    samples: new Map(), // finger id -> [[t, x, y]] (last SAMPLE_MS)
    open: null, // the crouch in progress: { t0, id, reasons: [], verdict: null }
    closing: null, // a lifted crouch waiting out GRACE for its pop
    enable(on = true) {
      L.on = !!on;
      if (on && storage) { try { L.verdicts = JSON.parse(storage.getItem(KEY) || '[]').slice(-KEEP); } catch { L.verdicts = []; } }
    },
    /** A pointer sample (browser coordinates, the recogniser's clock). */
    sample(id, t, x, y) {
      if (!L.on) return;
      let a = L.samples.get(id);
      if (!a) L.samples.set(id, (a = []));
      a.push([+t.toFixed(1), Math.round(x), Math.round(y)]);
      while (a.length > 2 && t - a[0][0] > SAMPLE_MS) a.shift();
    },
    forget(id) { L.samples.delete(id); },
    /** The recogniser started a crouch (pressDir 'down', or press-kick) for finger `id` at `t` ms. */
    crouch(id, t) {
      if (!L.on || L.open) return;
      if (L.closing) L.finish();
      L.open = { t0: t, id, reasons: [], verdict: null };
    },
    /** A drop point was hit (`code` in REASONS). `info` is small context for the line shown (ms in the air, ...). */
    note(code, info = null) {
      if (!L.on) return;
      const o = L.open || L.closing;
      if (o) o.reasons.push({ code, ...(info ? { info } : {}) });
    },
    /** An attempt that never became a crouch (a stroke down that was read as something else): open one so it gets its verdict. */
    attempt(id, t, code, info = null) {
      if (!L.on) return;
      if (!L.open) L.crouch(id, t);
      if (L.open && L.open.id === id) L.note(code, info);
    },
    /** The rider emitted an event: a pop closes the crouch (on the lift's step or just after: the late pop). */
    rider(e) {
      if (!L.on || !e || (e.type !== 'pop' && e.type !== 'pop-armed')) return;
      const o = L.open || L.closing;
      if (!o || o.verdict) return;
      o.verdict = e.type === 'pop-armed' ? 'pop-armed' : e.late ? 'late-pop' : 'pop';
    },
    /** The thumb left the crouch (finger `id` lifted or was cancelled, or the recogniser ended the crouch by itself). */
    lift(how, t, id = null) {
      if (!L.on || !L.open) return;
      if (id !== null && L.open.id !== id) return;
      const o = L.open;
      if (how === 'cancel') o.reasons.push({ code: 'cancelled' });
      if (how === 'silent') o.reasons.push({ code: 'anchor-return' });
      if (how === 'stood') o.verdict = o.verdict || 'stood-up'; // the slow slide back: no pop wanted
      o.lifted = t;
      L.open = null; L.closing = o;
    },
    /** Call every frame with the clock: a lifted crouch is judged GRACE ms after the lift (the late pop is still possible). */
    flush(t, force = false) {
      if (L.on && L.closing && (force || t - L.closing.lifted >= GRACE)) L.finish();
    },
    finish() {
      const o = L.closing;
      if (!o) return;
      L.closing = null;
      const dropped = !o.verdict;
      const why = o.reasons.length ? o.reasons[o.reasons.length - 1] : { code: 'unknown' };
      const verdict = dropped ? `DROPPED ${why.code}` : o.verdict;
      const entry = { at: Math.round(o.t0), ms: Math.round(o.lifted - o.t0), verdict,
        ...(dropped ? { reasons: o.reasons, samples: (L.samples.get(o.id) || []).slice() } : {}) };
      L.verdicts.push(entry);
      while (L.verdicts.length > KEEP) L.verdicts.shift();
      if (dropped) L.counts.dropped++; else if (verdict === 'stood-up') L.counts.stood = (L.counts.stood || 0) + 1; else L.counts.pop++;
      const info = why.info ? `, ${why.info}` : '';
      L.last = { text: dropped ? `MISSED POP: ${why.code}${info}` : verdict.toUpperCase(), at: now(), bad: dropped };
      if (storage) { try { storage.setItem(KEY, JSON.stringify(L.verdicts)); } catch { /* storage full */ } }
    },
    /** The text to put on the clipboard. */
    json() { return JSON.stringify({ counts: L.counts, verdicts: L.verdicts }, null, 1); },
  };
  return L;
}

/** The shared instance every hook calls. Off until enable(). */
export const ilog = createInputLog({
  storage: typeof localStorage !== 'undefined' ? localStorage : null,
  now: () => (typeof performance !== 'undefined' ? performance.now() : 0),
});
