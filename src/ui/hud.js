// APEX DROP — Riders Republic + SSX Tricky Hybrid HUD, 3-Feature Radar, Vehicle Dock & Overlays

import { FEATURE_TYPES, PHYSICS, TRACK, VEHICLE_ORDER, VEHICLES } from '../sim/constants.js';

const VEHICLE_ICONS = {
  board: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><rect x="9" y="3" width="10" height="22" rx="5"/><line x1="10" y1="10" x2="18" y2="10"/><line x1="10" y1="18" x2="18" y2="18"/></svg>`,
  ski: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M10 4v19M18 4v19M8 7l2-3 2 3M16 7l2-3 2 3"/></svg>`,
  bike: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="7" cy="19" r="4.5"/><circle cx="21" cy="19" r="4.5"/><path d="M7 19l5-8h6l3 8M12 11l-2-3h3M18 11l1-4h3"/></svg>`,
  wing: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 5l11 9-5 9-6-4-6 4-5-9 11-9z"/><path d="M14 5v14"/></svg>`,
};

const FEATURE_ICONS = {
  rail: `<svg class="ad-f-ico" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M2 12L16 6M5 11v4M13 7.5V15"/></svg>`,
  kicker: `<svg class="ad-f-ico" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 14Q10 14 15 4v10H2z"/></svg>`,
  rings: `<svg class="ad-f-ico" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="9" cy="9" r="6"/><circle cx="9" cy="9" r="2.2"/></svg>`,
  smash: `<svg class="ad-f-ico" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M9 2l2 4.5L16 6l-3.5 3.5L15 15l-6-2.5L3 15l2.5-5.5L2 6l5 .5z"/></svg>`,
  pipe: `<svg class="ad-f-ico" viewBox="0 0 18 18" fill="currentColor"><path d="M9 1.5l2.3 4.8 5.2.7-3.8 3.6.9 5.2L9 13.3 4.4 15.8l.9-5.2L1.5 7l5.2-.7z"/></svg>`,
};

const ICON_SOUND_ON = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>`;
const ICON_SOUND_OFF = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`;
const ICON_PAUSE = `<svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>`;

export class ApexHud {
  constructor(root, callbacks) {
    this.root = root;
    this.cb = callbacks;
    this.selectedStartVehicle = 'board';
    this.toastTimer = 0;
    this.biomeBannerTimer = 0;

    this._buildDom();
  }

  _buildDom() {
    this.layer = document.createElement('div');
    this.layer.className = 'ad-hud-root';
    this.layer.innerHTML = `
      <!-- LIVE IN-GAME HUD -->
      <div id="ad-hud" class="ad-hud hidden">
        <!-- Speed lines radial overlay -->
        <div id="ad-speed-vignette" class="ad-speed-vignette"></div>

        <!-- TOP LEFT: Score, Distance & 3 Flow Shields -->
        <div class="ad-top-left">
          <div class="ad-score-block">
            <div class="ad-label">SCORE</div>
            <div id="ad-score" class="ad-score-val">0</div>
          </div>
          <div class="ad-meta-row">
            <span id="ad-dist" class="ad-dist-pill">0 m</span>
            <div id="ad-shields" class="ad-shields" title="Flow Shields">
              <span class="ad-shield on"></span>
              <span class="ad-shield on"></span>
              <span class="ad-shield on"></span>
            </div>
            <span id="ad-shards" class="ad-shard-pill" title="Smash 3 repair crates to restore a Shield">REPAIR 0/3</span>
          </div>

          <!-- SSX + RIDERS REPUBLIC LIVE COMBO PILL (Cleanly anchored top-left under Score — never blocks the slope!) -->
          <div id="ad-combo" class="ad-combo hidden">
            <div class="ad-combo-top">
              <span id="ad-combo-pts" class="ad-combo-pts">2,400</span>
              <span id="ad-combo-mult" class="ad-combo-mult">×4</span>
            </div>
            <div id="ad-combo-trick" class="ad-combo-trick">BACKFLIP + INDY GRAB</div>
            <div class="ad-combo-timer"><div id="ad-combo-bar" class="ad-combo-bar"></div></div>
          </div>
        </div>

        <!-- TOP CENTER: Biome Strip + Live 3-Feature Strategic Fork Radar -->
        <div class="ad-top-center">
          <div class="ad-biome-strip">
            <span id="ad-biome-name" class="ad-biome-name">BLUEBIRD SNOWPARK</span>
            <span id="ad-tier-tag" class="ad-tier-tag">TIER 1</span>
            <div class="ad-biome-progress"><div id="ad-biome-bar" class="ad-biome-bar"></div></div>
          </div>

          <!-- 3-FEATURE STRATEGIC CHOICE RADAR -->
          <div id="ad-radar" class="ad-radar hidden">
            <div class="ad-radar-head">
              <span>CHOOSE YOUR LINE</span>
              <span id="ad-radar-dist" class="ad-radar-dist">95m</span>
            </div>
            <div class="ad-radar-lanes">
              <div id="ad-lane-0" class="ad-radar-lane"></div>
              <div id="ad-lane-1" class="ad-radar-lane"></div>
              <div id="ad-lane-2" class="ad-radar-lane"></div>
            </div>
          </div>
        </div>

        <!-- TOP RIGHT: Audio & Pause controls -->
        <div class="ad-top-right">
          <button id="ad-btn-mute" class="ad-icon-btn" title="Mute / Unmute [M]">${ICON_SOUND_ON}</button>
          <button id="ad-btn-pause" class="ad-icon-btn" title="Pause [Esc]">${ICON_PAUSE}</button>
        </div>

        <!-- RIGHT EDGE: Iconic SSX Tricky Vertical APEX Meter -->
        <button id="ad-apex-meter" class="ad-apex-meter" title="Press [F] or Click when full for APEX OVERDRIVE!">
          <div id="ad-apex-label" class="ad-apex-label">APEX</div>
          <div id="ad-apex-rungs" class="ad-apex-rungs">
            ${Array.from({ length: 12 }, (_, i) => `<div class="ad-rung" data-idx="${11 - i}"></div>`).join('')}
          </div>
          <div id="ad-apex-key" class="ad-apex-key">[F]</div>
        </button>

        <!-- CENTER-BOTTOM ANNOUNCER CALLOUT TOAST & NON-OVERLAPPING BIOME TRANSITION -->
        <div id="ad-toast" class="ad-toast hidden"></div>
        <div id="ad-biome-banner" class="ad-biome-banner hidden">
          <div id="ad-bb-title" class="ad-bb-title">RED ROCK CANYON</div>
          <div id="ad-bb-sub" class="ad-bb-sub">OPTIMAL: DOWNHILL MTB [Q]</div>
        </div>

        <!-- BOTTOM LEFT: 4-Vehicle Multi-Sport Dock + Optimal Swap Prompt -->
        <div class="ad-bottom-left">
          <div id="ad-swap-hint" class="ad-swap-hint hidden">
            <span class="ad-swap-key">Q</span>
            <span id="ad-swap-text">OPTIMAL: BIKE</span>
          </div>
          <div class="ad-vehicle-dock" id="ad-vehicle-dock">
            ${VEHICLE_ORDER.map((id) => {
              const v = VEHICLES[id];
              return `
                <button class="ad-veh-btn" data-veh="${id}" style="--veh-col:${v.color}">
                  <span class="ad-veh-key">${v.key}</span>
                  <span class="ad-veh-ico">${VEHICLE_ICONS[id]}</span>
                  <span class="ad-veh-name">${v.short}</span>
                </button>
              `;
            }).join('')}
          </div>
        </div>

        <!-- FIRST-SECONDS QUICK CONTROL HINT (auto-fades once riding) -->
        <div id="ad-live-hint" class="ad-live-hint">
          <span>SLIDE / <kbd>A</kbd><kbd>D</kbd> CARVE</span>
          <span>SWIPE UP / <kbd>SPACE</kbd> JUMP &amp; GRAB</span>
          <span><kbd>Q</kbd> SMART SWAP</span>
        </div>

        <!-- BOTTOM RIGHT: Riders Republic Italic KM/H Speedometer + Jump/Trick & Nitro Boost Pads -->
        <div class="ad-bottom-right">
          <div class="ad-speed-wrap">
            <div class="ad-speed-unit">KM/H</div>
            <div id="ad-speed" class="ad-speed-val">112</div>
          </div>
          <div class="ad-action-row">
            <button id="ad-jump-btn" class="ad-jump-btn" title="Press or Hold [SPACE] to Jump / Grab">
              <span>JUMP</span>
              <small>GRAB</small>
            </button>
            <button id="ad-boost-wrap" class="ad-boost-wrap" title="Hold [SHIFT] or Press for NITRO BOOST">
              <span class="ad-boost-tag">NITRO <kbd>SHIFT</kbd></span>
              <div class="ad-boost-track"><div id="ad-boost-bar" class="ad-boost-bar"></div></div>
            </button>
          </div>
        </div>
      </div>

      <!-- TITLE SCREEN OVERLAY (Sits cleanly over live animated 3D mountain!) -->
      <div id="ad-title" class="ad-overlay ad-title-screen">
        <div class="ad-title-card">
          <div class="ad-kicker-tag">ENDLESS MULTI-SPORT MOUNTAIN ARCADE</div>
          <h1 class="ad-logo"><span class="ad-logo-apex">APEX</span><span class="ad-logo-drop">DROP</span></h1>
          <p class="ad-tagline">
            Carve sunlit peaks, pick your line at <strong>3-feature tactical forks</strong>, and morph mid-run between Snowboard, Skis, Downhill MTB &amp; Rocket Wingsuit.
          </p>

          <div class="ad-picker-label">CHOOSE STARTING RIDE <span class="ad-picker-sub">(SWAP ANYTIME WITH 1–4 OR Q)</span></div>
          <div class="ad-veh-picker" id="ad-title-picker">
            ${VEHICLE_ORDER.map((id) => {
              const v = VEHICLES[id];
              return `
                <button class="ad-pick-card ${id === 'board' ? 'selected' : ''}" data-pick="${id}" style="--veh-col:${v.color}">
                  <div class="ad-pick-ico">${VEHICLE_ICONS[id]}</div>
                  <div class="ad-pick-name">${v.name}</div>
                  <div class="ad-pick-desc">${v.tagline}</div>
                </button>
              `;
            }).join('')}
          </div>

          <div class="ad-controls-bar">
            <span><kbd>A/D</kbd> or Drag: Carve &amp; Spin</span>
            <span><kbd>W/S</kbd> or Swipe: Flip &amp; Stomp</span>
            <span><kbd>SPACE</kbd> / Tap: Jump &amp; Grab</span>
            <span><kbd>SHIFT</kbd> Nitro</span>
            <span><kbd>1–4 / Q</kbd> Swap</span>
            <span><kbd>F</kbd> APEX ÜBER</span>
          </div>

          <div class="ad-title-actions">
            <button id="ad-btn-play" class="ad-primary-btn">DROP IN &nbsp;▸</button>
            <div id="ad-best-pill" class="ad-best-pill">BEST: 0 PTS</div>
          </div>
        </div>
      </div>

      <!-- PAUSE OVERLAY -->
      <div id="ad-pause" class="ad-overlay hidden">
        <div class="ad-modal">
          <h2>RUN PAUSED</h2>
          <p class="ad-modal-sub">Catch your breath — the summit isn't going anywhere.</p>
          <div class="ad-modal-btns">
            <button id="ad-btn-resume" class="ad-primary-btn">RESUME</button>
            <button id="ad-btn-restart-pause" class="ad-secondary-btn">RESTART</button>
          </div>
        </div>
      </div>

      <!-- RESULTS SUMMARY OVERLAY -->
      <div id="ad-results" class="ad-overlay hidden">
        <div class="ad-modal ad-results-modal">
          <div id="ad-res-medal" class="ad-medal">GOLD RUN</div>
          <h2 id="ad-res-score" class="ad-res-score">84,250</h2>
          <div id="ad-res-newbest" class="ad-newbest hidden">★ NEW PERSONAL BEST!</div>
          <div class="ad-res-grid">
            <div class="ad-stat"><span>DISTANCE</span><strong id="ad-res-dist">1,420 m</strong></div>
            <div class="ad-stat"><span>BEST COMBO</span><strong id="ad-res-combo">24,800</strong></div>
            <div class="ad-stat"><span>BEST TRICK</span><strong id="ad-res-trick">CORK 720</strong></div>
            <div class="ad-stat"><span>PERFECT SWAPS</span><strong id="ad-res-swaps">4</strong></div>
            <div class="ad-stat"><span>SKY RINGS</span><strong id="ad-res-rings">7</strong></div>
            <div class="ad-stat"><span>CRATES SMASHED</span><strong id="ad-res-crates">12</strong></div>
          </div>
          <div class="ad-modal-btns">
            <button id="ad-btn-retry" class="ad-primary-btn">DROP AGAIN [SPACE]</button>
            <button id="ad-btn-menu" class="ad-secondary-btn">CHANGE RIDE</button>
          </div>
        </div>
      </div>
    `;
    this.root.appendChild(this.layer);

    // Cache fast HUD elements
    this.el = {
      hud: this.layer.querySelector('#ad-hud'),
      title: this.layer.querySelector('#ad-title'),
      pause: this.layer.querySelector('#ad-pause'),
      results: this.layer.querySelector('#ad-results'),
      score: this.layer.querySelector('#ad-score'),
      dist: this.layer.querySelector('#ad-dist'),
      shields: this.layer.querySelector('#ad-shields'),
      shards: this.layer.querySelector('#ad-shards'),
      biomeName: this.layer.querySelector('#ad-biome-name'),
      tierTag: this.layer.querySelector('#ad-tier-tag'),
      biomeBar: this.layer.querySelector('#ad-biome-bar'),
      radar: this.layer.querySelector('#ad-radar'),
      radarDist: this.layer.querySelector('#ad-radar-dist'),
      lanes: [
        this.layer.querySelector('#ad-lane-0'),
        this.layer.querySelector('#ad-lane-1'),
        this.layer.querySelector('#ad-lane-2'),
      ],
      combo: this.layer.querySelector('#ad-combo'),
      comboPts: this.layer.querySelector('#ad-combo-pts'),
      comboMult: this.layer.querySelector('#ad-combo-mult'),
      comboTrick: this.layer.querySelector('#ad-combo-trick'),
      comboBar: this.layer.querySelector('#ad-combo-bar'),
      apexMeter: this.layer.querySelector('#ad-apex-meter'),
      apexLabel: this.layer.querySelector('#ad-apex-label'),
      apexRungs: Array.from(this.layer.querySelectorAll('.ad-rung')),
      toast: this.layer.querySelector('#ad-toast'),
      biomeBanner: this.layer.querySelector('#ad-biome-banner'),
      bbTitle: this.layer.querySelector('#ad-bb-title'),
      bbSub: this.layer.querySelector('#ad-bb-sub'),
      swapHint: this.layer.querySelector('#ad-swap-hint'),
      swapText: this.layer.querySelector('#ad-swap-text'),
      vehBtns: Array.from(this.layer.querySelectorAll('.ad-veh-btn')),
      speed: this.layer.querySelector('#ad-speed'),
      boostBar: this.layer.querySelector('#ad-boost-bar'),
      boostWrap: this.layer.querySelector('#ad-boost-wrap'),
      jumpBtn: this.layer.querySelector('#ad-jump-btn'),
      liveHint: this.layer.querySelector('#ad-live-hint'),
      speedVignette: this.layer.querySelector('#ad-speed-vignette'),
      bestPill: this.layer.querySelector('#ad-best-pill'),
      btnMute: this.layer.querySelector('#ad-btn-mute'),
    };

    this._bindButtons();
  }

  _bindButtons() {
    // Title vehicle picker
    this.layer.querySelectorAll('.ad-pick-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.pick;
        this.selectedStartVehicle = id;
        this.layer.querySelectorAll('.ad-pick-card').forEach((b) => b.classList.toggle('selected', b === btn));
        if (this.cb.onSelectStartVehicle) this.cb.onSelectStartVehicle(id);
      });
    });

    this.layer.querySelector('#ad-btn-play').addEventListener('click', () => this.cb.onPlay(this.selectedStartVehicle));
    this.layer.querySelector('#ad-btn-pause').addEventListener('click', () => this.cb.onPause());
    this.layer.querySelector('#ad-btn-resume').addEventListener('click', () => this.cb.onResume());
    this.layer.querySelector('#ad-btn-restart-pause').addEventListener('click', () => this.cb.onRestart());
    this.layer.querySelector('#ad-btn-retry').addEventListener('click', () => this.cb.onRestart());
    this.layer.querySelector('#ad-btn-menu').addEventListener('click', () => this.cb.onShowTitle());

    this.el.btnMute.addEventListener('click', () => {
      const muted = this.cb.onToggleMute();
      this.setMuted(muted);
    });

    this.el.apexMeter.addEventListener('click', () => this.cb.onApex());
    this.el.swapHint.addEventListener('click', () => this.cb.onSmartSwap());

    this.el.vehBtns.forEach((btn) => {
      btn.addEventListener('click', () => this.cb.onSwapVehicle(btn.dataset.veh));
    });

    // Touch / Click Jump & Grab button support
    const jb = this.el.jumpBtn;
    jb.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (this.cb.onJumpHold) this.cb.onJumpHold(true);
    });
    const endJump = () => {
      if (this.cb.onJumpHold) this.cb.onJumpHold(false);
    };
    jb.addEventListener('pointerup', endJump);
    jb.addEventListener('pointerleave', endJump);
    jb.addEventListener('pointercancel', endJump);

    // Touch / Click boost button support
    const bw = this.el.boostWrap;
    bw.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.cb.onBoostHold(true);
    });
    const endBoost = () => this.cb.onBoostHold(false);
    bw.addEventListener('pointerup', endBoost);
    bw.addEventListener('pointerleave', endBoost);
    bw.addEventListener('pointercancel', endBoost);
  }

  setMuted(muted) {
    this.el.btnMute.innerHTML = muted ? ICON_SOUND_OFF : ICON_SOUND_ON;
  }

  setBestScore(best) {
    this.el.bestPill.textContent = `BEST: ${Math.round(best).toLocaleString()} PTS`;
  }

  setState(state, summary = null, isNewBest = false) {
    this.el.title.classList.toggle('hidden', state !== 'title');
    this.el.hud.classList.toggle('hidden', state === 'title');
    this.el.pause.classList.toggle('hidden', state !== 'pause');
    this.el.results.classList.toggle('hidden', state !== 'results');

    if (state === 'results' && summary) {
      this.layer.querySelector('#ad-res-medal').textContent = `${summary.medal} RUN`;
      this.layer.querySelector('#ad-res-score').textContent = summary.score.toLocaleString();
      this.layer.querySelector('#ad-res-newbest').classList.toggle('hidden', !isNewBest);
      this.layer.querySelector('#ad-res-dist').textContent = `${summary.distance.toLocaleString()} m`;
      this.layer.querySelector('#ad-res-combo').textContent = summary.bestCombo.toLocaleString();
      this.layer.querySelector('#ad-res-trick').textContent = summary.bestTrickName;
      this.layer.querySelector('#ad-res-swaps').textContent = String(summary.perfectSwaps);
      this.layer.querySelector('#ad-res-rings').textContent = String(summary.ringsPassed);
      this.layer.querySelector('#ad-res-crates').textContent = String(summary.cratesSmashed);
    }
  }

  showToast(text, accent = '#ffb800', big = false) {
    this.el.toast.textContent = text;
    this.el.toast.style.setProperty('--toast-col', accent);
    this.el.toast.classList.remove('hidden', 'pop', 'big');
    void this.el.toast.offsetWidth;
    this.el.toast.classList.add('pop');
    if (big) this.el.toast.classList.add('big');
    this.toastTimer = big ? 1.7 : 1.2;
  }

  showBiomeBanner(name, optimalId) {
    const veh = VEHICLES[optimalId];
    this.el.bbTitle.textContent = name;
    this.el.bbSub.textContent = `OPTIMAL RIDE: ${veh ? veh.name : 'ANY'} [Q]`;
    this.el.biomeBanner.classList.remove('hidden', 'show');
    void this.el.biomeBanner.offsetWidth;
    this.el.biomeBanner.classList.add('show');
    this.biomeBannerTimer = 2.0;
  }

  update(game, dt) {
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.el.toast.classList.add('hidden');
    }
    if (this.biomeBannerTimer > 0) {
      this.biomeBannerTimer -= dt;
      if (this.biomeBannerTimer <= 0) this.el.biomeBanner.classList.add('hidden');
    }
    if (this.el.liveHint) {
      this.el.liveHint.classList.toggle('hidden', game.time > 5.5);
    }

    // Score, Distance, Shields, Shards
    this.el.score.textContent = Math.round(game.score).toLocaleString();
    this.el.dist.textContent = `${Math.floor(game.s).toLocaleString()} m`;
    this.el.shards.textContent = `REPAIR ${game.repairShards}/${PHYSICS.shardsForShield}`;
    const shieldEls = this.el.shields.children;
    for (let i = 0; i < shieldEls.length; i++) {
      shieldEls[i].classList.toggle('on', i < game.shields);
    }

    // Biome progress
    const bInfo = game.getBiomeInfo();
    this.el.biomeName.textContent = bInfo.biome.name;
    this.el.tierTag.textContent = `TIER ${bInfo.tier}`;
    this.el.biomeBar.style.width = `${Math.min(100, (bInfo.localS / TRACK.biomeLength) * 100)}%`;

    // Live 3-Feature Strategic Fork Radar!
    const up = game.course.getUpcomingFork(game.s);
    if (up && up.dist > -6 && up.dist < 165) {
      this.el.radar.classList.remove('hidden');
      this.el.radarDist.textContent = up.dist > 0 ? `${Math.round(up.dist)}m` : 'NOW!';

      // Determine which of the 3 lanes rider is currently closest to!
      let activeLane = 1;
      let bestDu = Infinity;
      for (let i = 0; i < 3; i++) {
        const du = Math.abs(game.u - TRACK.laneX[i]);
        if (du < bestDu) {
          bestDu = du;
          activeLane = i;
        }
      }

      for (let i = 0; i < 3; i++) {
        const feat = up.fork.lanes[i];
        const laneEl = this.el.lanes[i];
        laneEl.style.setProperty('--lane-col', feat.color);
        laneEl.classList.toggle('aligned', i === activeLane);
        const optVeh = VEHICLES[feat.optimal];
        laneEl.innerHTML = `
          <div class="ad-rl-top">${FEATURE_ICONS[feat.type]} ${feat.short}</div>
          <div class="ad-rl-sub">${feat.tag}</div>
          <div class="ad-rl-veh">${optVeh ? optVeh.short : ''}</div>
        `;
      }
    } else {
      this.el.radar.classList.add('hidden');
    }

    // Live SSX Combo Pill
    if (game.comboPts > 0) {
      this.el.combo.classList.remove('hidden');
      this.el.comboPts.textContent = Math.round(game.comboPts).toLocaleString();
      this.el.comboMult.textContent = `×${game.comboMult}`;
      const latestTrick =
        game.mode === 'air' && game.grabObj
          ? `${game.grabObj.name}${game.grabT > 0.45 ? ' (TWEAKED!)' : ''}`
          : game.proximityActive
            ? 'PROXIMITY SKIM!'
            : game.comboTricks[game.comboTricks.length - 1] || 'FLOW CHAIN';
      this.el.comboTrick.textContent = latestTrick;
      this.el.comboBar.style.width = `${Math.max(0, Math.min(100, (game.comboClock / PHYSICS.comboWindow) * 100))}%`;
    } else {
      this.el.combo.classList.add('hidden');
    }

    // SSX Vertical APEX Coil Meter
    const litRungs = Math.round(game.apex * 12);
    const isApexFull = game.apex >= 0.99;
    const isApexOn = game.apexActiveT > 0;
    this.el.apexMeter.classList.toggle('ready', isApexFull && !isApexOn);
    this.el.apexMeter.classList.toggle('active', isApexOn);
    this.el.apexLabel.textContent = isApexOn ? 'ÜBER!' : isApexFull ? 'READY' : 'APEX';

    for (const rung of this.el.apexRungs) {
      const idx = Number(rung.dataset.idx);
      rung.classList.toggle('lit', idx < litRungs || isApexOn);
    }

    // 4-Vehicle Dock + Optimal Smart Swap Cue!
    const rec = game.recommendedVehicle;
    const showSwapPrompt = rec && rec !== game.vehicle;
    this.el.swapHint.classList.toggle('hidden', !showSwapPrompt);
    if (showSwapPrompt) {
      const rv = VEHICLES[rec];
      this.el.swapText.textContent = `SWAP → ${rv.short} (${game.recommendedReason})`;
      this.el.swapHint.style.setProperty('--swap-col', rv.color);
    }

    for (const btn of this.el.vehBtns) {
      const id = btn.dataset.veh;
      btn.classList.toggle('active', id === game.vehicle);
      btn.classList.toggle('recommended', showSwapPrompt && id === rec);
    }

    // Riders Republic Speedometer + Nitro Boost Bar
    const kmh = Math.round(game.speed * 2.75);
    this.el.speed.textContent = String(kmh);
    this.el.boostBar.style.width = `${Math.round(game.boost * 100)}%`;
    this.el.boostWrap.classList.toggle('boosting', game.boosting || isApexOn);

    // High-speed kinetic radial vignette!
    const fastK = Math.max(0, Math.min(1, (game.speed - 45) / 38)) + (isApexOn ? 0.35 : 0);
    this.el.speedVignette.style.opacity = String(Math.min(0.85, fastK * 0.65));
    this.el.speedVignette.classList.toggle('apex', isApexOn);
  }
}
