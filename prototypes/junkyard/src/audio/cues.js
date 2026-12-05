// The timing cues' sounds and haptics (v2-circles2 plan 2.2, stage A1): pure, no AudioContext, so the pitches and
// levels are testable (tests/cues.test.mjs). Every sound is ours, synthesised from the music's own scale (A minor
// pentatonic: A C D E G) so a cue never clashes with the arpeggio. PEAK lives high and airy (sine, nothing under
// 2 kHz on a hit); LAND a fourth to an octave lower with weight under it. The three landing ticks climb D, E, G and a
// STOMP lands on A: the ear expects that note and only a hit plays it. Not tapping makes no sound at all.
//
// The controller (src/ui/timingBar.js createBarController) names the cues: 'peak-open', 'tick1..3', 'land-open',
// 'hit:peak:perfect', 'hit:peak:good', 'hit:land:perfect', 'hit:land:good', 'miss'. createCuePlayer plays them.
import { CUES, HITFX } from '../config.js';

/** Note names to Hz (equal temperament, A4 440). */
export const NOTE = { D5: 587.33, G5: 783.99, D6: 1174.66, E6: 1318.51, G6: 1567.98, A6: 1760.0, C7: 2093.0, E7: 2637.02, G7: 3135.96 };

// A voice is a list of partials: a tone { wave, hz, to (Hz, a glide), d (s), peak, at (s after the cue) } or a noise
// burst { noise: filter type, hz, q, d, peak, at }. Levels are peaks before the cue bus (CUES.LEVEL).
export const CUE_VOICES = {
  landtick1: [{ wave: 'triangle', hz: NOTE.D6, d: 0.045, peak: CUES.TICK[0] }],
  landtick2: [{ wave: 'triangle', hz: NOTE.E6, d: 0.045, peak: CUES.TICK[1] }],
  landtick3: [{ wave: 'triangle', hz: NOTE.G6, d: 0.045, peak: CUES.TICK[2] }],
  peaktick: [{ wave: 'sine', hz: NOTE.E6, d: 0.04, peak: CUES.PEAK_OPEN }, { wave: 'sine', hz: NOTE.E6 * 2, d: 0.04, peak: CUES.PEAK_OPEN * 0.3 }],
  // two notes rising, C7 then E7, a triangle G7 under the second
  peakperfect: [
    { wave: 'sine', hz: NOTE.C7, d: 0.16, peak: CUES.PERFECT_PEAK[0] },
    { wave: 'sine', hz: NOTE.E7, d: 0.2, peak: CUES.PERFECT_PEAK[1], at: 0.045 },
    { wave: 'triangle', hz: NOTE.G7, d: 0.2, peak: CUES.PERFECT_PEAK[1] * 0.4, at: 0.045 },
  ],
  // struck together: A6 and E7 (the stomp thump follows at the touchdown, unchanged)
  landperfect: [{ wave: 'triangle', hz: NOTE.A6, d: 0.28, peak: CUES.PERFECT_LAND[0] }, { wave: 'sine', hz: NOTE.E7, d: 0.4, peak: CUES.PERFECT_LAND[1] }],
  // a dull click: a short low note and a band-passed tick
  goodpeak: [{ wave: 'triangle', hz: NOTE.G5, d: 0.035, peak: CUES.GOOD[0] }, { noise: 'bandpass', hz: 1800, q: 2, d: 0.025, peak: CUES.GOOD[1] }],
  goodland: [{ wave: 'triangle', hz: NOTE.D5, d: 0.035, peak: CUES.GOOD[0] }, { noise: 'bandpass', hz: 1800, q: 2, d: 0.025, peak: CUES.GOOD[1] }],
  // a soft thud, no edge
  miss: [{ wave: 'sine', hz: 110, to: 70, d: 0.09, peak: CUES.MISS[0] }, { noise: 'lowpass', hz: 300, q: 0.7, d: 0.05, peak: CUES.MISS[1] }],
};

const SOUND = {
  tick1: 'landtick1', tick2: 'landtick2', tick3: 'landtick3', 'peak-open': 'peaktick',
  'hit:peak:perfect': 'peakperfect', 'hit:peak:good': 'goodpeak', 'hit:land:perfect': 'landperfect', 'hit:land:good': 'goodland', miss: 'miss',
};
/** The voice a cue plays (a key of CUE_VOICES), or null ('land-open' is felt, not heard: the third tick marks it). */
export const cueSound = (cue) => SOUND[cue] || null;

/** The haptic pattern a cue gives (navigator.vibrate), or null. The STOMP's buzz stays at the touchdown (LANDFX.HAPTIC). */
export function cueHaptic(cue) {
  const H = CUES.HAPTIC;
  if (cue === 'peak-open' || cue === 'land-open') return H.open;
  if (cue === 'hit:peak:perfect') return H.peakPerfect;
  if (cue === 'hit:peak:good' || cue === 'hit:land:good') return H.good;
  if (cue === 'miss') return H.miss;
  return null;
}

/**
 * Plays the controller's cues. sfx: { play(name, opts) } (src/audio/sfx.js: play('cue', { voice })); haptics:
 * { pulse(pattern) }; settings: { cues, buzz } (read each call, so a toggle takes effect at once). play(cues, now):
 * now in s on any steady clock; a cue never repeats within CUES.MIN_GAP of itself. Returns what it played.
 */
export function createCuePlayer({ sfx = null, haptics = null, settings = { cues: true, buzz: true } } = {}) {
  const last = new Map();
  return {
    play(cues, now) {
      const out = [];
      for (const c of cues || []) {
        if (now - (last.get(c) ?? -Infinity) < CUES.MIN_GAP) continue;
        last.set(c, now);
        const v = cueSound(c), h = cueHaptic(c);
        if (v && settings.cues !== false && sfx) sfx.play('cue', { voice: v });
        if (h && settings.buzz !== false && haptics) haptics.pulse(h);
        out.push({ cue: c, voice: settings.cues !== false ? v : null, haptic: settings.buzz !== false ? h : null });
      }
      return out;
    },
  };
}

/** The one-shot form: plays `cues` through a fresh player (no MIN_GAP memory). */
export const playCues = (cues, opts) => createCuePlayer(opts).play(cues, 0);

// ---- collisions stage C7 (FABLE-OBJECT-COLLISION-PLAN.md 3): a hit on an object, by its material (the collider's
// `mat`). Same partial format as CUE_VOICES; peaks are at full strength and hitVoice scales them by k.
export const HIT_VOICES = {
  wood: [{ wave: 'sine', hz: 150, to: 70, d: 0.1, peak: 0.3 }, { noise: 'bandpass', hz: 900, q: 1.5, d: 0.05, peak: 0.25 }],
  metal: [{ wave: 'triangle', hz: 310, d: 0.35, peak: 0.18 }, { wave: 'sine', hz: 823, d: 0.25, peak: 0.1 }, { noise: 'highpass', hz: 3500, d: 0.03, peak: 0.3 }],
  rock: [{ wave: 'sine', hz: 95, to: 55, d: 0.09, peak: 0.4 }, { noise: 'lowpass', hz: 500, d: 0.07, peak: 0.35 }],
  net: [{ noise: 'bandpass', hz: 2200, q: 0.7, d: 0.18, peak: 0.25 }],
  // (a snow bank or a padded object: a muffled thump)
  soft: [{ wave: 'sine', hz: 80, to: 50, d: 0.08, peak: 0.25 }, { noise: 'lowpass', hz: 350, d: 0.08, peak: 0.25 }],
};
// a gate pole folding (no k: always this level), and the knockback's low thud on top of the material
export const FLEX_VOICE = [{ wave: 'triangle', hz: 520, to: 260, d: 0.06, peak: 0.1 }, { noise: 'highpass', hz: 5000, d: 0.02, peak: 0.12 }];
export const KNOCK_VOICE = [{ wave: 'sine', hz: 60, to: 38, d: 0.2, peak: 0.5 }];

/** The hit's gain from its impulse I (m/s): clamp(I / SOUND_I, SOUND_K_MIN, 1). */
export const hitGain = (I) => Math.max(HITFX.SOUND_K_MIN, Math.min(1, (I || 0) / HITFX.SOUND_I));
/** The partials a hit plays: the material's (rock for an unknown one) at hitGain(I), plus KNOCK_VOICE on a knockback. */
export function hitVoice(mat, I, { knockback = false } = {}) {
  const k = hitGain(I);
  const v = (HIT_VOICES[mat] || HIT_VOICES.rock).map((p) => ({ ...p, peak: p.peak * k }));
  return knockback ? v.concat(KNOCK_VOICE) : v;
}
