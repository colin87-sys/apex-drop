// APEX DROP — Zero-Asset Procedural Web Audio Synth & Adaptive High-Octane Music Engine

export class SynthAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.started = false;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;

    // Continuous surface/wind foley
    this.windNode = null;
    this.windFilter = null;
    this.windGain = null;
    this.grindGain = null;
    this.grindOsc = null;

    // Adaptive sequencer state
    this.stepIdx = 0;
    this.stepTimer = 0;
    this.isPlaying = false;
    this.apexMode = false;
    this.comboLevel = 1;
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
      this.sfxGain.gain.value = 0.52;
      this.sfxGain.connect(this.master);

      this._initContinuousFoley();
      this.started = true;
    } catch (_) {
      /* ignore headless audio failures */
    }
  }

  _initContinuousFoley() {
    if (!this.ctx) return;
    // White noise buffer for crisp alpine wind / snow carve / dirt gravel!
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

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
    this.comboLevel = game.comboMult;

    // Dynamic speed wind / carve hiss / rail grind volume
    if (this.windGain && this.windFilter) {
      const targetGain = this.isPlaying
        ? Math.min(0.24, 0.03 + (game.speed / 85) * 0.14 + game.carveIntensity * 0.08)
        : 0.015;
      const surfaceFreq =
        game.mode === 'air'
          ? 950 + game.speed * 14
          : game.getBiomeInfo().biome.surface === 'dirt'
            ? 380 + game.speed * 6
            : 680 + game.speed * 10 + game.carveIntensity * 500;
      this.windGain.gain.setTargetAtTime(targetGain, now, 0.06);
      this.windFilter.frequency.setTargetAtTime(surfaceFreq, now, 0.06);
    }

    if (this.grindGain && this.grindOsc) {
      const grinding = this.isPlaying && game.mode === 'rail';
      this.grindGain.gain.setTargetAtTime(grinding ? 0.14 : 0.0001, now, 0.03);
      if (grinding) {
        this.grindOsc.frequency.setTargetAtTime(175 + game.speed * 2.5, now, 0.05);
      }
    }

    // Driving adaptive arcade breakbeat / synth-rock groove! (136 BPM -> 150 BPM in APEX!)
    if (!this.isPlaying || this.muted) return;
    const bpm = this.apexMode ? 150 : 136;
    const sixteenth = 60 / bpm / 4;
    this.stepTimer += dt;
    while (this.stepTimer >= sixteenth) {
      this.stepTimer -= sixteenth;
      this._playMusicStep(this.stepIdx++);
    }
  }

  _playMusicStep(step) {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const s16 = step % 16;

    // Punchy breakbeat kick (SSX Tricky / extreme sports groove!)
    if (s16 === 0 || s16 === 6 || s16 === 10 || (this.apexMode && s16 === 14)) {
      this._kick(now);
    }
    // Crisp snappy snare on 4 & 12
    if (s16 === 4 || s16 === 12) {
      this._snare(now);
    }
    // High-energy hi-hat pulse
    if (s16 % 2 === 0 || this.apexMode) {
      this._hat(now, s16 % 4 === 2 ? 0.16 : 0.07);
    }

    // Driving synth bassline (F minor / D# / C# uplifting extreme-sports progression!)
    const bar = Math.floor(step / 16) % 4;
    const roots = [87.31, 77.78, 69.3, 98.0]; // F2, Eb2, Db2, G2
    const root = roots[bar];
    if (s16 % 2 === 0) {
      const octave = s16 === 2 || s16 === 10 || s16 === 14 ? 2 : 1;
      this._bass(now, root * octave, 0.11);
    }

    // Bright euphoric lead arp kicks in when combo >= 3x OR in APEX Overdrive!
    if ((this.apexMode || this.comboLevel >= 3) && s16 % 2 === 0) {
      const pent = [1, 1.189, 1.335, 1.498, 1.782, 2.0];
      const note = root * 4 * pent[(step + bar * 2) % pent.length];
      this._arp(now, note, this.apexMode ? 0.16 : 0.09);
    }
  }

  _kick(t) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.frequency.setValueAtTime(145, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.11);
    g.gain.setValueAtTime(0.55, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + 0.14);
  }

  _snare(t) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.exponentialRampToValueAtTime(110, t + 0.08);
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  _hat(t, vol) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(6400 + Math.random() * 1400, t);
    g.gain.setValueAtTime(vol * 0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.025);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + 0.03);
  }

  _bass(t, freq, dur) {
    const osc = this.ctx.createOscillator();
    const f = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t);
    f.type = 'lowpass';
    f.frequency.setValueAtTime(this.apexMode ? 900 : 480, t);
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(f);
    f.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + dur + 0.01);
  }

  _arp(t, freq, vol) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + 0.13);
  }

  // ---------- Tactile Arcade SFX ----------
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

  playPop(perfect = false) {
    this._tone(180, perfect ? 640 : 420, 0.14, 'triangle', 0.32);
    if (perfect) this._tone(520, 980, 0.2, 'sine', 0.25, 0.04);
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

  playWipeout() {
    this._tone(210, 45, 0.38, 'sawtooth', 0.42);
    this._tone(150, 38, 0.42, 'square', 0.26, 0.05);
  }

  playBank() {
    this._tone(523, 659, 0.12, 'triangle', 0.22);
    this._tone(784, 1046, 0.2, 'sine', 0.24, 0.07);
  }
}
