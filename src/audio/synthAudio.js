// APEX DROP — Zero-Asset Procedural Web Audio Synth & Adaptive High-Octane Music Engine

import { rushOf, rushWind } from '../render/rush.js';

export class SynthAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.started = false;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;

    // Continuous surface/wind foley
    this.noiseBuffer = null;
    this.windNode = null;
    this.windFilter = null;
    this.windGain = null;
    this.grindGain = null;
    this.grindOsc = null;
    this.manualOsc = null;
    this.manualFilter = null;
    this.manualGain = null;

    // Adaptive sequencer state
    this.stepIdx = 0;
    this.stepTimer = 0;
    this.isPlaying = false;
    this.apexMode = false;
    this.comboLevel = 1;
    this.musicTier = 1;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.55;
      this.master.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.26;
      this.musicGain.connect(this.master);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.54;
      this.sfxGain.connect(this.master);

      this._initContinuousFoley();
      this.started = true;
    } catch (_) {
      /* ignore headless audio failures */
    }
  }

  _initContinuousFoley() {
    if (!this.ctx) return;
    // White noise buffer for crisp alpine wind / snow carve / dirt gravel & foley bursts!
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buf;

    this.windNode = this.ctx.createBufferSource();
    this.windNode.buffer = buf;
    this.windNode.loop = true;

    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 600;
    this.windFilter.Q.value = 1.2;

    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.001;

    this.windNode.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.sfxGain);
    this.windNode.start();

    // Metallic rail grind shimmer
    this.grindOsc = this.ctx.createOscillator();
    this.grindOsc.type = 'sawtooth';
    this.grindOsc.frequency.value = 185;
    const gFilter = this.ctx.createBiquadFilter();
    gFilter.type = 'bandpass';
    gFilter.frequency.value = 1400;
    gFilter.Q.value = 3.5;
    this.grindGain = this.ctx.createGain();
    this.grindGain.gain.value = 0.0001;
    this.grindOsc.connect(gFilter);
    gFilter.connect(this.grindGain);
    this.grindGain.connect(this.sfxGain);
    this.grindOsc.start();

    // Vehicle-distinct manual/butter/wheelie resonance & wingsuit proximity adrenaline layer
    this.manualOsc = this.ctx.createOscillator();
    this.manualOsc.type = 'sawtooth';
    this.manualOsc.frequency.value = 220;
    this.manualFilter = this.ctx.createBiquadFilter();
    this.manualFilter.type = 'bandpass';
    this.manualFilter.frequency.value = 1200;
    this.manualFilter.Q.value = 2.6;
    this.manualGain = this.ctx.createGain();
    this.manualGain.gain.value = 0.0001;
    this.manualOsc.connect(this.manualFilter);
    this.manualFilter.connect(this.manualGain);
    this.manualGain.connect(this.sfxGain);
    this.manualOsc.start();
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.55, this.ctx.currentTime, 0.04);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  update(game, dt, activeRun) {
    if (!this.ctx || !this.started) return;
    const now = this.ctx.currentTime;
    this.isPlaying = activeRun && !game.over;
    this.apexMode = game.apexActiveT > 0;
    this.comboLevel = game.comboMult || 1;
    this.musicTier = this.apexMode
      ? 4
      : this.comboLevel >= 8
        ? 3
        : this.comboLevel >= 4
          ? 2
          : 1;

    // Dynamic speed wind / wingsuit pitch roar / carve hiss / manual butter / rail grind volume
    const manualing = !!game.manualing;
    const isWingAir = game.vehicle === 'wing' && game.mode === 'air';
    const isBike = game.vehicle === 'bike';

    if (this.windGain && this.windFilter) {
      let targetGain = 0.015;
      let surfaceFreq = 600;
      let targetQ = 1.2;

      if (this.isPlaying) {
        if (isWingAir) {
          // Wingsuit pitch-reactive wind roar: dive = deep & intense, flare = crisp & airy, proximity = adrenaline rush!
          const wp =
            typeof game.wingPitch === 'number'
              ? Math.max(-1, Math.min(1, game.wingPitch))
              : Math.max(-1, Math.min(1, (game.vy || 0) / 10));
          const diveAmt = Math.max(0, -wp);
          const flareAmt = Math.max(0, wp);
          const proxActive = !!game.proximityActive;
          const proxHeat = proxActive ? Math.max(1, game.proximityHeat || 1) : 0;

          targetGain = Math.min(
            0.34,
            0.07 +
              (game.speed / 85) * 0.14 +
              diveAmt * 0.095 +
              flareAmt * 0.03 +
              (proxActive ? 0.055 + proxHeat * 0.015 : 0)
          );
          surfaceFreq =
            980 +
            game.speed * 11 -
            diveAmt * 520 +
            flareAmt * 680 +
            (proxActive ? 220 + proxHeat * 65 : 0);
          targetQ = 1.05 - diveAmt * 0.25 + flareAmt * 0.55 + (proxActive ? 0.35 : 0);
          // flight: loudness and pitch read RUSH, not the forward pace (FEEL 4.2 A)
          const rush = rushOf(game);
          if (rush !== null) {
            const w = rushWind(rush);
            targetGain = Math.min(0.36, w.gain + diveAmt * 0.04 + (proxActive ? 0.04 : 0));
            surfaceFreq = w.hz - diveAmt * 300 + flareAmt * 400;
          }
        } else {
          const isDirt = game.getBiomeInfo().biome.surface === 'dirt';
          const v2 = game.handling === 2;
          const tucking = v2 && !!game.tucking;
          targetGain = Math.min(
            v2 ? 0.3 : 0.28,
            0.03 +
              (game.speed / 85) * 0.14 +
              (game.carveIntensity || 0) * 0.08 +
              (manualing ? (isBike ? 0.065 : 0.075) : 0) +
              (tucking ? 0.06 : 0)
          );
          surfaceFreq =
            game.mode === 'air'
              ? 950 + game.speed * 14
              : isBike
                ? 360 + game.speed * 6 + (manualing ? 150 : 0)
                : isDirt
                  ? 380 + game.speed * 6 + (manualing ? 260 : 0)
                  : 680 +
                    game.speed * 10 +
                    (game.carveIntensity || 0) * 500 +
                    (manualing ? 560 : 0);
          // v2: skis hiss higher & tighter, the board scrapes lower & broader, tuck roars
          if (v2 && game.mode === 'ground' && !isDirt && !isBike) {
            if (game.vehicle === 'ski') surfaceFreq += tucking ? -250 : 650;
            else if (game.vehicle === 'board') surfaceFreq -= 260;
          }
          targetQ = manualing ? (isBike ? 1.85 : 2.65) : v2 && game.vehicle === 'ski' && game.mode === 'ground' ? 1.9 : 1.2;
          // flight float (your own gear in the air): the wind reads RUSH too
          if (game.fl && rushOf(game) !== null) {
            const w = rushWind(rushOf(game));
            targetGain = w.gain;
            surfaceFreq = w.hz;
            // (inside the stream the wind roars)
            const sk = game.fl.streamK || 0;
            if (sk > 0) { targetGain *= 1 + 5 * sk; surfaceFreq *= 1 - 1.5 * sk; }
          }

          // v2 MTB freewheel ratchet: soft ticks that speed up with speed while rolling
          if (v2 && isBike && game.mode === 'ground' && !game.boosting) {
            this._ratchetT = (this._ratchetT || 0) - dt;
            if (this._ratchetT <= 0) {
              this._ratchetT = 1 / (8 + game.speed * 0.3);
              this._tone(2600, 2400, 0.012, 'square', 0.025);
            }
          }
        }
      }

      this.windGain.gain.setTargetAtTime(targetGain, now, 0.055);
      this.windFilter.frequency.setTargetAtTime(Math.max(120, surfaceFreq), now, 0.055);
      this.windFilter.Q.setTargetAtTime(Math.max(0.5, targetQ), now, 0.06);
    }

    if (this.manualGain && this.manualOsc && this.manualFilter) {
      if (this.isPlaying && manualing) {
        if (isBike) {
          // Gritty knobby tire hum on MTB Bike wheelie/manual
          this.manualOsc.frequency.setTargetAtTime(88 + game.speed * 1.45, now, 0.04);
          this.manualFilter.frequency.setTargetAtTime(320 + game.speed * 5.5, now, 0.05);
          this.manualFilter.Q.setTargetAtTime(2.2, now, 0.05);
          this.manualGain.gain.setTargetAtTime(0.075, now, 0.035);
        } else {
          // Crisp resonant edge-scrape shimmer on Snowboard / Skis butter
          this.manualOsc.frequency.setTargetAtTime(
            480 + game.speed * 5.2 + (game.carveIntensity || 0) * 90,
            now,
            0.04
          );
          this.manualFilter.frequency.setTargetAtTime(1950 + game.speed * 18, now, 0.05);
          this.manualFilter.Q.setTargetAtTime(4.2, now, 0.05);
          this.manualGain.gain.setTargetAtTime(0.055, now, 0.035);
        }
      } else if (this.isPlaying && isWingAir && game.proximityActive) {
        // High-adrenaline proximity-skimming air rush harmonic
        const heat = Math.max(1, game.proximityHeat || 1);
        this.manualOsc.frequency.setTargetAtTime(210 + game.speed * 2.2 + heat * 36, now, 0.04);
        this.manualFilter.frequency.setTargetAtTime(1450 + heat * 260, now, 0.05);
        this.manualFilter.Q.setTargetAtTime(3.2, now, 0.05);
        this.manualGain.gain.setTargetAtTime(Math.min(0.085, 0.032 + heat * 0.013), now, 0.04);
      } else {
        this.manualGain.gain.setTargetAtTime(0.0001, now, 0.04);
      }
    }

    if (this.grindGain && this.grindOsc) {
      const grinding = this.isPlaying && game.mode === 'rail';
      this.grindGain.gain.setTargetAtTime(grinding ? 0.14 : 0.0001, now, 0.03);
      if (grinding) {
        this.grindOsc.frequency.setTargetAtTime(175 + game.speed * 2.5, now, 0.05);
      }
    }

    // 4-Tier Adaptive High-Octane Breakbeat / Synth-Rock Engine!
    // Tier 1 (Cruise): 136 BPM | Tier 2 (4x+): 140 BPM | Tier 3 (8x+): 144 BPM | Tier 4 (APEX): 154 BPM!
    if (!this.isPlaying || this.muted) return;
    const bpm =
      this.musicTier === 4 ? 154 : this.musicTier === 3 ? 144 : this.musicTier === 2 ? 140 : 136;
    const sixteenth = 60 / bpm / 4;
    this.stepTimer += Math.min(dt, 0.12);
    if (this.stepTimer > sixteenth * 4) {
      this.stepTimer = 0;
    }
    while (this.stepTimer >= sixteenth) {
      this.stepTimer -= sixteenth;
      this._playMusicStep(this.stepIdx++);
    }
  }

  _playMusicStep(step) {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const s16 = step % 16;
    const bar = Math.floor(step / 16) % 4;
    const tier = this.musicTier;

    // F minor / Ab major uplifting extreme-sports progression (F2, Eb2, Db2, G2)
    const roots = [87.31, 77.78, 69.3, 98.0];
    const root = roots[bar];

    // ---------- TIER 1 (Cruise): Tight Breakbeat + Driving Bass ----------
    if (s16 === 0 || s16 === 6 || s16 === 10 || (tier >= 4 && s16 === 14)) {
      this._kick(now, tier >= 4 ? 0.62 : 0.55);
    }
    if (s16 === 4 || s16 === 12) {
      this._snare(now);
    }
    // Crisp hats: 8ths in Tiers 1-3, blazing double-time 16ths in Tier 4 (APEX Overdrive)!
    if (tier >= 4) {
      const openAccent = s16 === 14;
      this._hat(now, openAccent ? 0.24 : s16 % 2 === 1 ? 0.13 : 0.08, openAccent ? 0.075 : 0.025);
    } else if (s16 % 2 === 0 || (tier >= 3 && s16 === 15)) {
      this._hat(now, s16 % 4 === 2 ? 0.16 : 0.075, 0.026);
    }

    // Bassline: driving 8ths in Tiers 1-3, blazing 16th-note octave bass in Tier 4 (APEX)!
    if (tier >= 4) {
      const octave = s16 % 2 === 1 ? 2 : s16 === 6 || s16 === 14 ? 2 : 1;
      this._bass(now, root * octave, 0.085, true);
    } else if (s16 % 2 === 0) {
      const octave = s16 === 2 || s16 === 10 || s16 === 14 ? 2 : 1;
      this._bass(now, root * octave, 0.11, tier >= 3);
    }

    // ---------- TIER 2 (Combo >= 4x): Bright Syncopated Synth Stabs ----------
    if (tier >= 2 && (s16 === 3 || s16 === 6 || s16 === 11 || s16 === 14)) {
      // Minor/power chord intervals over bar root (bar 1 & 2 are major-flavored Eb/Db)
      const third = bar === 1 || bar === 2 ? 1.2599 : 1.1892;
      const chord = [root * 4, root * 4 * third, root * 4 * 1.4983];
      this._synthStab(now, chord, tier >= 4 ? 0.11 : 0.095, tier >= 4 ? 0.14 : 0.11);
    }

    // ---------- TIER 3 (Combo >= 8x): Soaring Euphoric Lead Melody ----------
    if (tier >= 3) {
      // 4-bar anthemic SSX-style soaring melody in F minor / Ab major (ratios over F4 = 349.23Hz)
      // 0 = rest; values are Hz directly for crystal-clear pitch across chord changes
      const f4 = 349.23;
      const leadBars = [
        [f4 * 2, 0, f4 * 1.782, 0, f4 * 1.498, 0, f4 * 1.782, 0, f4 * 2, 0, f4 * 2.378, 0, f4 * 2, 0, f4 * 1.782, 0],
        [f4 * 1.782, 0, f4 * 1.498, 0, f4 * 1.335, 0, f4 * 1.498, 0, f4 * 1.782, 0, f4 * 2, 0, f4 * 1.782, 0, 0, 0],
        [f4 * 1.587, 0, f4 * 1.782, 0, f4 * 2, 0, f4 * 2.378, 0, f4 * 2.67, 0, f4 * 2.378, 0, f4 * 2, 0, f4 * 1.782, 0],
        [f4 * 2, 0, f4 * 2.245, 0, f4 * 2.378, 0, f4 * 2.67, 0, f4 * 3.0, 0, 0, f4 * 2.67, f4 * 2.378, 0, f4 * 2, 0],
      ];
      const leadNote = leadBars[bar][s16];
      if (leadNote > 0) {
        this._lead(now, leadNote, tier >= 4 ? 0.15 : 0.18, tier >= 4 ? 0.15 : 0.13);
      }
    }

    // ---------- TIER 4 (APEX Overdrive): Full Euphoric 16th-Note Arps ----------
    if (tier >= 4) {
      const pent = [1, 1.1892, 1.3348, 1.4983, 1.7818, 2.0, 2.3784, 2.6697];
      const note = root * 4 * pent[(step + bar * 2) % pent.length];
      this._arp(now, note, 0.155, 0.095);
    } else if (tier >= 2 && s16 % 4 === 2) {
      // Subtle sparkling offbeat arp accent in Tiers 2-3
      const pent = [1, 1.1892, 1.4983, 1.7818, 2.0];
      const note = root * 4 * pent[(step + bar) % pent.length];
      this._arp(now, note, 0.08, 0.11);
    }
  }

  _kick(t, vol = 0.55) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(40, t + 0.11);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.135);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + 0.145);
  }

  _snare(t) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(245, t);
    osc.frequency.exponentialRampToValueAtTime(108, t + 0.08);
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + 0.1);

    // Crisp snare wire noise snap
    this._noise(0.075, 2200, 1400, 'highpass', 0.9, 0.16, 0, this.musicGain);
  }

  _hat(t, vol, dur = 0.025) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(6400 + Math.random() * 1400, t);
    g.gain.setValueAtTime(vol * 0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + dur + 0.008);
  }

  _bass(t, freq, dur, bright = false) {
    const osc = this.ctx.createOscillator();
    const f = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t);
    f.type = 'lowpass';
    f.frequency.setValueAtTime(bright ? 1150 : 520, t);
    f.frequency.exponentialRampToValueAtTime(bright ? 420 : 220, t + dur);
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(f);
    f.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + dur + 0.012);
  }

  _synthStab(t, freqs, dur, vol) {
    const f = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    f.type = 'lowpass';
    f.Q.value = 2.4;
    f.frequency.setValueAtTime(3400, t);
    f.frequency.exponentialRampToValueAtTime(620, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    f.connect(g);
    g.connect(this.musicGain);

    for (let i = 0; i < freqs.length; i++) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freqs[i], t);
      osc.connect(f);
      osc.start(t);
      osc.stop(t + dur + 0.015);
    }
  }

  _lead(t, freq, dur, vol) {
    const f = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    f.type = 'lowpass';
    f.Q.value = 1.6;
    f.frequency.setValueAtTime(2800, t);
    f.frequency.exponentialRampToValueAtTime(1100, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    f.connect(g);
    g.connect(this.musicGain);

    // Slight detuned dual-oscillator soaring lead
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(freq, t);
    const osc2 = this.ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 1.0045, t);
    osc1.connect(f);
    osc2.connect(f);
    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + dur + 0.015);
    osc2.stop(t + dur + 0.015);
  }

  _arp(t, freq, vol, dur = 0.12) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + dur + 0.012);
  }

  // ---------- Tactile Arcade SFX Primitives ----------
  _tone(freq, endFreq, dur, type = 'triangle', vol = 0.28, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _noise(
    dur,
    freqStart,
    freqEnd,
    filterType = 'bandpass',
    q = 1.5,
    vol = 0.24,
    delay = 0,
    dest = null
  ) {
    if (!this.ctx || this.muted || !this.noiseBuffer) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = filterType;
    f.Q.value = q;
    f.frequency.setValueAtTime(Math.max(30, freqStart), t);
    if (freqEnd !== freqStart) {
      f.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t + dur);
    }
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(dest || this.sfxGain);
    src.start(t, Math.random() * 0.8, dur + 0.02);
  }

  _brassNote(freq, dur, vol = 0.22, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const f = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    f.type = 'lowpass';
    f.Q.value = 1.8;
    f.frequency.setValueAtTime(650, t);
    f.frequency.exponentialRampToValueAtTime(3400, t + Math.min(0.045, dur * 0.3));
    f.frequency.exponentialRampToValueAtTime(1250, t + dur);

    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);

    f.connect(g);
    g.connect(this.sfxGain);

    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(freq, t);
    const osc2 = this.ctx.createOscillator();
    osc2.type = 'sawtooth';
    osc2.frequency.setValueAtTime(freq * 1.006, t);
    osc1.connect(f);
    osc2.connect(f);
    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + dur + 0.02);
    osc2.stop(t + dur + 0.02);
  }

  // ---------- Core Gameplay & High-Dopamine Arcade SFX ----------
  playPop(perfect = false) {
    this._tone(180, perfect ? 640 : 420, 0.14, 'triangle', 0.32);
    if (perfect) this._tone(520, 980, 0.2, 'sine', 0.25, 0.04);
  }

  /** A balloon pop (FEEL 5.2): a sharp crack and a rubber snap, each pop in a row a note higher;
   * `quiet` for a rival's, further off. */
  playBalloonPop(run = 1, quiet = false) {
    const v = quiet ? 0.35 : 1;
    const step = Math.pow(2, (Math.min(6, Math.max(1, run)) - 1) * 2 / 12); // a whole tone up each time
    this._noise(0.05, 5200, 2400, 'highpass', 0.7, 0.5 * v);
    this._noise(0.09, 1800 * step, 700 * step, 'bandpass', 2.5, 0.3 * v, 0.005);
    this._tone(620 * step, 180 * step, 0.11, 'square', 0.12 * v, 0.008);
    if (!quiet) this._tone(980 * step, 1320 * step, 0.12, 'sine', 0.14, 0.03);
  }

  playLand(clean = true, stomped = false) {
    if (stomped) {
      this._tone(130, 38, 0.26, 'sawtooth', 0.45);
      this._tone(440, 880, 0.16, 'triangle', 0.22, 0.03);
    } else if (clean) {
      this._tone(160, 72, 0.12, 'triangle', 0.28);
    } else {
      this._tone(120, 55, 0.18, 'sawtooth', 0.22);
    }
  }

  playTrick(mult = 1) {
    const scale = [523, 587, 659, 784, 880, 1046, 1175];
    const f = scale[Math.min(scale.length - 1, Math.max(0, mult - 1))];
    this._tone(f, f * 1.25, 0.16, 'triangle', 0.26);
    this._tone(f * 1.5, f * 1.5, 0.18, 'sine', 0.18, 0.04);
  }

  // Air tricks v2: a whoosh-tick per completed 180 / flip (the only rotation cue on iPhone, which has no haptics)
  playTrickUnit(units = 1) {
    const f = 620 + Math.min(8, units) * 70;
    this._noise(0.07, 2400, 900, 'bandpass', 2.2, 0.12, 0);
    this._tone(f, f * 1.18, 0.07, 'triangle', 0.16, 0.01);
  }

  // Air tricks v2: the rotation has stopped and the rider is spotting the landing
  playTrickSpotted() {
    this._tone(880, 1320, 0.09, 'sine', 0.14, 0);
  }

  // Air tricks v2: PERFECT landing sting
  playLandPerfect(chain = 1) {
    const f = 660 * Math.pow(1.06, Math.min(5, chain));
    this._tone(f, f * 1.5, 0.18, 'triangle', 0.24, 0.02);
    this._tone(f * 1.5, f * 2, 0.22, 'sine', 0.18, 0.07);
  }

  playSwap(perfect = false) {
    this._tone(320, 640, 0.14, 'sawtooth', 0.24);
    if (perfect) {
      this._tone(523, 523, 0.18, 'triangle', 0.26, 0.03);
      this._tone(659, 659, 0.2, 'triangle', 0.26, 0.08);
      this._tone(1046, 1046, 0.26, 'sine', 0.28, 0.13);
    }
  }

  playRing() {
    this._tone(587, 1174, 0.18, 'sine', 0.3);
    this._tone(880, 1760, 0.22, 'triangle', 0.22, 0.05);
  }

  playSmash() {
    this._tone(180, 48, 0.18, 'sawtooth', 0.42);
    this._tone(420, 160, 0.12, 'square', 0.22);
  }

  playShard() {
    this._tone(880, 1320, 0.09, 'sine', 0.16);
  }

  playApexIgnite() {
    const notes = [349, 440, 523, 698, 1046];
    notes.forEach((n, i) => this._tone(n, n * 1.08, 0.28, 'sawtooth', 0.22, i * 0.045));
  }

  playUber() {
    this._tone(440, 1320, 0.35, 'sawtooth', 0.28);
    this._tone(660, 1760, 0.35, 'triangle', 0.24, 0.06);
  }

  // ---------- Boss jumps (plans/boss-jumps) ----------
  /** Windup: a rising whoosh and a low horn swelling into the lip. */
  playBossRiser(dur = 2.6) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const swell = (type, f0, f1, vol) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f0, t);
      osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(0.001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.92);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.12);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + dur + 0.15);
    };
    swell('sawtooth', 55, 110, 0.16);
    swell('sawtooth', 82.5, 165, 0.1);
    swell('sine', 220, 880, 0.08);
    this._noise(dur, 300, 5200, 'bandpass', 0.9, 0.12);
    [0, 0.9, 1.8].forEach((d) => this._brassNote(110, 0.5, 0.12, d));
  }

  /** Take-off: a sub boom and a brass chord. */
  playBossLaunch() {
    this._tone(90, 32, 0.9, 'sine', 0.55);
    this._noise(0.7, 2400, 260, 'lowpass', 0.7, 0.22);
    [220, 277, 330, 440].forEach((f, i) => this._brassNote(f, 1.1, 0.13, i * 0.02));
  }

  /** Touchdown: a hit that grows with the tier. */
  playBossLand(tier) {
    const rank = { ROOKIE: 0, PRO: 1, LEGEND: 2, APEX: 3 }[tier];
    if (rank === undefined) {
      this._tone(160, 40, 0.6, 'sawtooth', 0.4);
      return;
    }
    this._tone(110, 40, 0.5, 'sine', 0.5);
    const chord = [[262, 330, 392], [294, 370, 440, 587], [330, 415, 494, 659, 988], [349, 440, 523, 698, 1046, 1397]][rank];
    chord.forEach((f, i) => this._brassNote(f, 0.9 + rank * 0.25, 0.12, i * 0.05));
  }

  /** A flight hit (impact plan 1): a heavy body thud and a crack of rock or wood. */
  playFlightHit() {
    this._tone(95, 32, 0.32, 'sawtooth', 0.5);
    this._noise(0.16, 2600, 500, 'lowpass', 1.2, 0.45, 0);
    this._tone(220, 60, 0.2, 'square', 0.22, 0.02);
  }

  /** Grinding along a wall: a short rasp, played every few hundredths of a second while in contact. */
  playGrind() {
    this._noise(0.07, 3400, 1600, 'bandpass', 3, 0.16, 0);
  }

  playWipeout() {
    this._tone(210, 45, 0.38, 'sawtooth', 0.42);
    this._tone(150, 38, 0.42, 'square', 0.26, 0.05);
  }

  playBank() {
    this._tone(523, 659, 0.12, 'triangle', 0.22);
    this._tone(784, 1046, 0.2, 'sine', 0.24, 0.07);
  }

  /** A fly-by: air tearing past something close (a spire, an arch, a drift's crest), a doppler
   * whoosh falling in pitch; `k` 0..1 is how close (louder, brighter). */
  playFlyby(k = 0.5) {
    const c = Math.max(0, Math.min(1, k));
    this._noise(0.32, 3200 + 1800 * c, 420, 'bandpass', 1.6, 0.16 + 0.22 * c, 0);
    this._noise(0.18, 900, 260, 'lowpass', 1.0, 0.1 + 0.12 * c, 0.03);
  }

  // Doppler air-whoosh + crisp bright uplifting synth ping!
  playOvertake() {
    this._noise(0.24, 2400, 320, 'bandpass', 2.2, 0.34, 0);
    this._tone(880, 1320, 0.14, 'triangle', 0.24, 0.03);
    this._tone(1320, 1760, 0.18, 'sine', 0.2, 0.07);
  }

  // Heavy sub-bass crunch + aggressive rising power-chord hit!
  playTakedown() {
    this._tone(128, 34, 0.3, 'sawtooth', 0.48, 0);
    this._noise(0.2, 950, 160, 'lowpass', 1.4, 0.4, 0);
    // Rising aggressive power-chord slam (F3 + C4 + F4)
    this._brassNote(174.61, 0.24, 0.24, 0.03);
    this._brassNote(261.63, 0.26, 0.22, 0.045);
    this._brassNote(349.23, 0.3, 0.22, 0.06);
  }

  // Rising pentatonic bell arpeggio/chime that climbs with each consecutive gate!
  playSlalomGate(streak = 1) {
    const pent = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98, 1760.0];
    const idx = Math.min(pent.length - 1, Math.max(0, Math.floor(streak) - 1));
    const base = pent[idx];
    this._tone(base, base * 1.01, 0.18, 'triangle', 0.28, 0);
    this._tone(base * 1.5, base * 1.5, 0.2, 'sine', 0.2, 0.04);
    if (streak >= 4) {
      this._tone(base * 2.0, base * 2.02, 0.22, 'sine', 0.16, 0.08);
    }
  }

  // Celebratory SSX-style 4-note brassy synth fanfare!
  playLiveCallComplete() {
    const motif = [
      { f: 349.23, d: 0.13, t: 0.0 }, // F4
      { f: 415.3, d: 0.13, t: 0.085 }, // Ab4
      { f: 523.25, d: 0.14, t: 0.17 }, // C5
      { f: 698.46, d: 0.38, t: 0.255 }, // F5 triumphant hold!
    ];
    motif.forEach((n) => this._brassNote(n.f, n.d, 0.24, n.t));
    // Bright octave sparkle on the final hit
    this._tone(1046.5, 1396.91, 0.34, 'triangle', 0.18, 0.26);
  }

  // Euphoric shimmering triumphant major-9th arpeggio / chord burst!
  playRecordBreak() {
    // Fmaj9 upward glistening cascade: F4, A4, C5, E5, G5, C6, F6
    const notes = [349.23, 440.0, 523.25, 659.25, 783.99, 1046.5, 1396.91];
    notes.forEach((n, i) => {
      this._tone(n, n * 1.005, 0.34, i % 2 === 0 ? 'triangle' : 'sine', 0.22, i * 0.042);
    });
    this._brassNote(523.25, 0.42, 0.18, 0.24);
    this._brassNote(783.99, 0.44, 0.16, 0.26);
  }

  // Subtle crisp edge-butter slide swoosh on Manual / Butter / Wheelie entry!
  playManualStart() {
    this._noise(0.11, 1100, 1900, 'bandpass', 2.4, 0.16, 0);
    this._tone(270, 410, 0.085, 'triangle', 0.12, 0);
  }

  // Subtle rhythmic ski/board butter slide hiss during sustained Manual/Butter!
  /** v2: edge-to-edge transition click (board = soft low "chk", skis = crisp high click) */
  playEdgeClick(vehicle = 'board', speed = 40) {
    const s = Math.min(1, Math.max(0, (speed - 25) / 50));
    if (vehicle === 'ski') {
      this._noise(0.035, 2600 + s * 600, 1900, 'bandpass', 3.2, 0.11, 0);
      this._tone(3200, 2800, 0.018, 'triangle', 0.05);
    } else {
      this._noise(0.06, 760 + s * 200, 380, 'bandpass', 1.8, 0.14, 0);
    }
  }

  /** v2: ski tuck whoosh */
  playTuck(on = true) {
    if (on) this._noise(0.28, 420, 1800, 'lowpass', 0.9, 0.12, 0);
  }

  playManualTick() {
    this._noise(0.065, 1650, 1250, 'bandpass', 2.8, 0.1, 0);
  }

  // Punchy metallic suspension-compress + chain-sprint click SFX on MTB Bike Pump Boost!
  playBikePump() {
    // Pneumatic fork/shock compression thump + tight air-shock hiss
    this._tone(148, 62, 0.11, 'triangle', 0.36, 0);
    this._noise(0.085, 1350, 520, 'bandpass', 2.1, 0.24, 0);
    // Crisp metallic chain/freehub sprint double-click
    this._tone(1880, 2480, 0.034, 'square', 0.14, 0.032);
    this._tone(2420, 3150, 0.042, 'triangle', 0.17, 0.072);
    // Snappy upward cadence boost chirp
    this._tone(310, 620, 0.125, 'triangle', 0.21, 0.045);
  }

  // Bright triumphant reward chime!
  playMissionComplete() {
    this._tone(523.25, 523.25, 0.16, 'triangle', 0.25, 0.0); // C5
    this._tone(659.25, 659.25, 0.18, 'triangle', 0.25, 0.07); // E5
    this._tone(783.99, 783.99, 0.2, 'triangle', 0.26, 0.14); // G5
    this._tone(1046.5, 1046.5, 0.34, 'sine', 0.28, 0.21); // C6 sparkle
  }
}
