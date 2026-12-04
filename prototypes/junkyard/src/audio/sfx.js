// Synthesised sound (plan, "Sound"): every effect is built from oscillators and noise at run time, so nothing
// ships as an audio file. The context starts on the first touch or key (browsers require a gesture).
// Loops: carve hiss, grind ring, tow motor. One-shots: pop, landing thump (scaled by the drop), a clang per bonk
// target, the PERFECT chime, a sweep when a line banks, and a spray can (tag spots). Fun pass: wind roar, pump
// chimes, boost, chain ticks, and music in layers that build with the LINE multiplier and Flow.

import { FEEL } from '../config.js';
import { OBJECT_BY_ID } from '../park/objects.js';

const BONK_TONE = { B1: 310, B2: 360, B3: 95, B4: 720, B5: 280, B6: 520, H1: 120 };
// world objects (stage W2): a tap target's clang by its kind
const KIND_TONE = { lamp: 540, bell: 880, branch: 180, stump: 160, 'fence post': 210, 'cable drum': 140, 'rebar stake': 640, sapling: 240, rock: 110, 'log end': 150, 'road marker': 460 };
// the knock clatter by kind: [filter Hz, body tone Hz] (drum, wood, plastic)
const KNOCK_TONE = { barrel: [500, 150], pallet: [1200, 110], cone: [2200, 330], barrier: [1600, 260], aboard: [1800, 240], foam: [700, 90], tyres: [400, 80] };

export function createSfx() {
  let ac = null, master = null, noise = null;
  const loops = {};
  const state = { muted: false, unlocked: false };

  function noiseBuffer() {
    const len = ac.sampleRate * 2;
    const b = ac.createBuffer(1, len, ac.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  function noiseSrc() { const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; return s; }

  function makeLoops() {
    // carve: band-passed noise
    {
      const src = noiseSrc(), f = ac.createBiquadFilter(), g = ac.createGain();
      f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = 0.7; g.gain.value = 0;
      src.connect(f).connect(g).connect(master); src.start();
      loops.carve = { g, f };
    }
    // grind: a ringing metallic tone over high noise
    {
      const src = noiseSrc(), f = ac.createBiquadFilter(), g = ac.createGain();
      f.type = 'bandpass'; f.frequency.value = 5200; f.Q.value = 3;
      const o1 = ac.createOscillator(), o2 = ac.createOscillator(), og = ac.createGain();
      o1.type = 'triangle'; o1.frequency.value = 1180; o2.type = 'sine'; o2.frequency.value = 1777; og.gain.value = 0.25;
      o1.connect(og); o2.connect(og); og.connect(g);
      src.connect(f).connect(g); g.gain.value = 0; g.connect(master);
      src.start(); o1.start(); o2.start();
      loops.grind = { g, og, f };
    }
    // wind roar (fun pass 1a): low-passed noise whose level and pitch rise with speed, plus a band for the rush
    {
      const src = noiseSrc(), f = ac.createBiquadFilter(), f2 = ac.createBiquadFilter(), g = ac.createGain();
      f.type = 'lowpass'; f.frequency.value = FEEL.WIND_HZ[0]; f.Q.value = 0.9;
      f2.type = 'peaking'; f2.frequency.value = 900; f2.Q.value = 1.2; f2.gain.value = 6;
      g.gain.value = 0;
      src.connect(f).connect(f2).connect(g).connect(master); src.start();
      loops.wind = { g, f, f2 };
    }
    // tow motor: a low sawtooth through a low-pass, with a slow throb
    {
      const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
      o.type = 'sawtooth'; o.frequency.value = 52; f.type = 'lowpass'; f.frequency.value = 300; g.gain.value = 0;
      lfo.frequency.value = 6; lg.gain.value = 6; lfo.connect(lg).connect(o.frequency);
      o.connect(f).connect(g).connect(master); o.start(); lfo.start();
      loops.tow = { g };
    }
  }

  function unlock() {
    if (state.unlocked) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ac = new AC();
      master = ac.createGain();
      master.gain.value = 0.55;
      master.connect(ac.destination);
      noise = noiseBuffer();
      makeLoops();
      state.unlocked = true;
      if (ac.state === 'suspended') ac.resume();
    } catch (e) {
      console.warn('audio unavailable', e);
    }
  }
  const once = () => { unlock(); };
  addEventListener('pointerdown', once, { passive: true });
  addEventListener('touchstart', once, { passive: true });
  addEventListener('keydown', once);

  const now = () => ac.currentTime;
  function env(g, t, a, peak, d) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  function tone(freq, { type = 'sine', a = 0.005, d = 0.3, peak = 0.3, to = null, at = 0 } = {}) {
    const t = now() + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + a + d);
    env(g, t, a, peak, d);
    o.connect(g).connect(master); o.start(t); o.stop(t + a + d + 0.05);
  }
  function burst({ type = 'lowpass', freq = 800, q = 0.7, a = 0.003, d = 0.2, peak = 0.4, to = null, at = 0 } = {}) {
    const t = now() + at, s = noiseSrc(), f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + a + d);
    env(g, t, a, peak, d);
    s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + a + d + 0.05);
  }

  // ---- fun pass 1g: the music. A pad always (while riding), then drums, bass and an arpeggio as the LINE
  // multiplier climbs (FEEL.MUSIC_LAYERS) or Flow is on. Notes are scheduled a little ahead on the audio clock.
  const music = { next: 0, step: 0, layers: 0, bus: null, padOn: false };
  const SCALE = [0, 3, 5, 7, 10, 12, 15]; // minor pentatonic-ish, from A
  const BASS = [0, 0, 7, 0, 5, 5, 3, 10];
  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
  function note(f, t, { type = 'triangle', d = 0.15, peak = 0.1, dest } = {}) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(dest); o.start(t); o.stop(t + d + 0.05);
  }
  function hit(t, { freq = 4000, d = 0.04, peak = 0.1, type = 'highpass', dest } = {}) {
    const s = noiseSrc(), f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(f).connect(g).connect(dest); s.start(t); s.stop(t + d + 0.05);
  }
  function schedule(layers) {
    if (!music.bus) {
      music.bus = ac.createGain(); music.bus.gain.value = 0; music.bus.connect(master);
      // the pad: two detuned saws through a low-pass, always on under the rest
      const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700;
      const pg = ac.createGain(); pg.gain.value = 0.05;
      for (const [n, det] of [[57, -6], [64, 5], [60, 0]]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = midi(n); o.detune.value = det; o.connect(f); o.start(); }
      f.connect(pg).connect(music.bus);
      music.next = now() + 0.1;
    }
    const s16 = 60 / FEEL.MUSIC_BPM / 4;
    while (music.next < now() + 0.2) {
      const t = music.next, k = music.step % 16, bar = Math.floor(music.step / 16);
      if (layers >= 1) {
        if (k % 4 === 0) note(110, t, { type: 'sine', d: 0.18, peak: 0.5, dest: music.bus }); // kick
        if (k % 8 === 4) hit(t, { freq: 1800, d: 0.12, peak: 0.25, type: 'bandpass', dest: music.bus }); // snare
        if (k % 2 === 1) hit(t, { freq: 7000, d: 0.03, peak: 0.08, dest: music.bus }); // hat
      }
      if (layers >= 2 && k % 2 === 0) note(midi(33 + BASS[(k / 2 + bar * 2) % 8]), t, { type: 'sawtooth', d: s16 * 1.8, peak: 0.12, dest: music.bus });
      if (layers >= 3) note(midi(69 + SCALE[(k * 3 + bar) % SCALE.length]), t, { type: 'square', d: s16 * 0.9, peak: 0.035, dest: music.bus });
      music.next += s16; music.step++;
    }
  }

  const sfx = {
    state,
    music,
    /** Fun pass 1g: run the music at `layers` (0 pad only, 1 drums, 2 bass, 3 arpeggio); `on` false fades it out. */
    musicUpdate(layers, on = true) {
      if (!state.unlocked) return;
      schedule(layers);
      music.layers = layers;
      music.bus.gain.setTargetAtTime(on && !state.muted ? FEEL.MUSIC_LEVEL : 0, now(), 0.4);
    },
    unlock,
    play(name, o = {}) {
      if (!state.unlocked || state.muted) return;
      switch (name) {
        case 'pop': tone(190, { to: 95, d: 0.12, peak: 0.35 }); burst({ type: 'highpass', freq: 3000, d: 0.04, peak: 0.2 }); break;
        case 'land': {
          const k = Math.max(0.2, Math.min(1, (o.drop || 1) / 4));
          tone(80, { to: 45, d: 0.22, peak: 0.5 * k }); burst({ freq: 500, d: 0.18 + 0.12 * k, peak: 0.45 * k }); break;
        }
        case 'bonk': {
          const f = BONK_TONE[o.id] || KIND_TONE[o.kind] || 300;
          // inharmonic partials: a struck can or sign
          for (const [m, p, d] of [[1, 0.35, 0.5], [2.76, 0.18, 0.3], [5.4, 0.1, 0.18]]) tone(f * m, { type: o.id === 'B3' ? 'sine' : 'triangle', d, peak: p });
          if (o.id === 'B3' || o.id === 'H1') burst({ freq: 300, d: 0.15, peak: 0.4 });
          break;
        }
        // fun pass 1c: the PERFECT chime is a bright three-note rise over a whoomp, so it reads over the pop
        case 'perfect':
          tone(110, { to: 55, d: 0.3, peak: 0.4 }); burst({ type: 'bandpass', freq: 600, q: 0.6, d: 0.25, peak: 0.3, to: 2400 });
          tone(1046.5, { d: 0.25, peak: 0.16, type: 'triangle' }); tone(1318.5, { d: 0.35, peak: 0.18, at: 0.06 }); tone(1760, { d: 0.6, peak: 0.18, at: 0.12 });
          break;
        // fun pass 1b: a pump in time, a short rising two-note chime (higher each stroke in a row)
        case 'pump': { const f = 880 * Math.pow(2, Math.min(4, o.n || 0) / 12 * 2); tone(f, { d: 0.12, peak: 0.08, type: 'triangle' }); tone(f * 1.5, { d: 0.16, peak: 0.06, at: 0.05 }); break; }
        // fun pass 1d: the burst (a rising rush), the meter full (a ding), the chain rising (a tick, higher each step)
        case 'boost': burst({ type: 'bandpass', freq: 300, q: 0.8, a: 0.05, d: 0.9, peak: 0.45, to: 3200 }); tone(140, { to: 420, a: 0.02, d: 0.6, peak: 0.18, type: 'sawtooth' }); break;
        case 'ready': tone(1568, { d: 0.25, peak: 0.12 }); tone(2093, { d: 0.4, peak: 0.12, at: 0.08 }); break;
        case 'chain': tone(660 * Math.pow(2, (o.steps || 1) / 6), { d: 0.09, peak: 0.08, type: 'square' }); break;
        case 'bank': tone(420, { to: 1260, a: 0.02, d: 0.42, peak: 0.16, type: 'triangle' }); break;
        case 'slash': burst({ type: 'bandpass', freq: 1800, q: 0.8, d: 0.28, peak: 0.45, to: 900 }); break;
        case 'spray': {
          // a spray can: a rattle, then a hiss
          for (let i = 0; i < 3; i++) tone(900 + i * 40, { type: 'square', d: 0.03, peak: 0.05, at: i * 0.06 });
          burst({ type: 'highpass', freq: 4200, a: 0.04, d: 0.5, peak: 0.25, at: 0.2 });
          break;
        }
        // world objects (stage W2): one sound per verb, so the ear learns them
        case 'thread': // a low whoosh through a ring, a rising chime on top
          burst({ type: 'bandpass', freq: 220, q: 0.9, a: 0.02, d: 0.45, peak: 0.45, to: 900 });
          tone(523.3, { d: 0.25, peak: 0.12, type: 'triangle' }); tone(784, { d: 0.4, peak: 0.12, type: 'triangle', at: 0.07 });
          break;
        case 'rim': tone(120, { d: 0.3, peak: 0.3 }); burst({ freq: 300, d: 0.12, peak: 0.3 }); break;
        case 'close': burst({ type: 'bandpass', freq: 2600, q: 1.2, a: 0.01, d: 0.22, peak: 0.4, to: 700 }); break; // a wind rip
        case 'gate': tone(990 * Math.pow(2, Math.min(6, (o.n || 1) - 1) / 12), { d: 0.12, peak: 0.12, type: 'square' }); break; // a tick a semitone up through a set
        case 'knock': {
          const [ff, ft] = KNOCK_TONE[o.kind] || [900, 160];
          burst({ type: 'bandpass', freq: ff, q: 1.5, d: 0.18, peak: 0.4 }); tone(ft, { to: ft * 0.6, d: 0.2, peak: 0.25, type: 'triangle' });
          if (o.all) { tone(660, { d: 0.2, peak: 0.12, type: 'triangle', at: 0.1 }); tone(990, { d: 0.3, peak: 0.12, type: 'triangle', at: 0.18 }); }
          break;
        }
        case 'scrap': tone(1046.5 * Math.pow(2, [0, 2, 4, 7, 12][Math.min(4, (o.n || 1) - 1)] / 12), { d: 0.14, peak: 0.12, type: 'triangle' }); break; // a five-note run
        case 'limbo': burst({ type: 'lowpass', freq: 400, a: 0.02, d: 0.3, peak: 0.35, to: 1400 }); break;
        default: break;
      }
    },
    /** Every frame: loop levels from the rider. */
    update(r) {
      if (!state.unlocked) return;
      const t = now(), m = state.muted ? 0 : 1;
      const sp = r.speedNow || 0;
      const carve = r.mode === 'RIDE' ? Math.min(1, 0.15 + Math.abs(r.lean || 0) * 1.6) * Math.min(1, sp / 18) * 0.22 : 0;
      loops.carve.g.gain.setTargetAtTime(carve * m, t, 0.05);
      loops.carve.f.frequency.setTargetAtTime(1600 + sp * 80, t, 0.1);
      // (physics audit C4: a ceiling slide under a beam rings like a metal rail)
      const rail = (r.mode === 'GRIND' && r.grind && r.grind.kind === 'rail') || !!(r.mode === 'AIR' && r.contacts && r.contacts.slide);
      const concrete = rail && r.grind && r.grind.q.material === 'concrete';
      loops.grind.g.gain.setTargetAtTime(rail ? 0.16 * m : 0, t, 0.03);
      loops.grind.og.gain.setTargetAtTime(concrete ? 0.02 : 0.25, t, 0.05);
      loops.grind.f.frequency.setTargetAtTime(concrete ? 1400 : 5200, t, 0.05);
      // wind: from WIND_FROM to WIND_FULL m/s, the level and the filter rise together; louder in the air
      const wk = Math.max(0, Math.min(1, (sp - FEEL.WIND_FROM) / (FEEL.WIND_FULL - FEEL.WIND_FROM)));
      const wg = FEEL.WIND_GAIN * wk * wk * (r.mode === 'AIR' ? FEEL.WIND_AIR : 1);
      loops.wind.g.gain.setTargetAtTime(wg * m, t, 0.12);
      loops.wind.f.frequency.setTargetAtTime(FEEL.WIND_HZ[0] + (FEEL.WIND_HZ[1] - FEEL.WIND_HZ[0]) * wk, t, 0.15);
      loops.wind.f2.frequency.setTargetAtTime(600 + 1400 * wk, t, 0.15);
      const tow = r.mode === 'GRIND' && r.grind && r.grind.kind === 'tow';
      loops.tow.g.gain.setTargetAtTime(tow ? 0.12 * m : 0, t, 0.2);
    },
    /** Rider events to one-shots. */
    event(e) {
      if (e.type === 'pop') sfx.play('pop');
      if (e.type === 'pop' && e.perfect) sfx.play('perfect');
      if (e.type === 'land') sfx.play('land', { drop: e.drop || 0.5 });
      if (e.type === 'bonk') sfx.play('bonk', { id: e.id, kind: e.kind });
      if (e.type === 'hoop' && e.through) sfx.play(e.h1 === false ? 'thread' : 'bonk', { id: 'H1' });
      if (e.type === 'hoop' && !e.through && e.rim) sfx.play('rim');
      if (e.type === 'gate') sfx.play('gate', { n: e.n });
      if (e.type === 'knock') sfx.play('knock', { kind: OBJECT_BY_ID[e.id]?.kind, all: e.n === e.of });
      if (e.type === 'scrap') sfx.play('scrap', { n: e.n });
      if (e.type === 'under') sfx.play('limbo');
      if (e.type === 'spray') sfx.play('slash');
      if (e.type === 'graze' && (e.how === 'tap' || e.how === 'wire')) sfx.play('bonk', { id: e.id });
      if (e.type === 'smack') sfx.play('land', { drop: 3 });
      if (e.type === 'graze' && e.how === 'close') sfx.play(e.obj ? 'close' : 'slash'); // a whoosh past the object
      if (e.type === 'slash') sfx.play('slash');
      if (e.type === 'boost') sfx.play('boost');
      if (e.type === 'boost-ready') sfx.play('ready');
      if (e.type === 'chain' && !e.drop && !e.reset) sfx.play('chain', { steps: e.steps });
      if (e.type === 'pump') { state.pumpRun = e.t - (state.pumpAt ?? -9) < 1.2 ? (state.pumpRun || 0) + 1 : 0; state.pumpAt = e.t; sfx.play('pump', { n: state.pumpRun }); }
    },
  };
  return sfx;
}
