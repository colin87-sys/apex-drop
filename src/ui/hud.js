// APEX DROP — AAA Broadcast Sports HUD (Riders Republic + SSX Tricky Hybrid), 3-Feature Radar, Vehicle Dock & Overlays

import { PHYSICS, TRACK, VEHICLE_ORDER, VEHICLES } from '../sim/constants.js';

const VEHICLE_ICONS = {
  board: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><rect x="9" y="3" width="10" height="22" rx="5"/><line x1="10" y1="10" x2="18" y2="10"/><line x1="10" y1="18" x2="18" y2="18"/></svg>`,
  ski: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M10 4v19M18 4v19M8 7l2-3 2 3M16 7l2-3 2 3"/></svg>`,
  bike: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="7" cy="19" r="4.5"/><circle cx="21" cy="19" r="4.5"/><path d="M7 19l5-8h6l3 8M12 11l-2-3h3M18 11l1-4h3"/></svg>`,
  wing: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 5l11 9-5 9-6-4-6 4-5-9 11-9z"/><path d="M14 5v14"/></svg>`,
};

const VEHICLE_STATS = {
  board: { speed: 72, air: 84, rail: 100, smash: 48 },
  ski: { speed: 80, air: 96, rail: 82, smash: 48 },
  bike: { speed: 88, air: 70, rail: 60, smash: 100 },
  wing: { speed: 100, air: 100, rail: 35, smash: 55 },
};

const FEATURE_ICONS = {
  rail: `<svg class="apx-f-ico" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M2 12L16 6M5 11v4M13 7.5V15"/></svg>`,
  kicker: `<svg class="apx-f-ico" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 14Q10 14 15 4v10H2z"/></svg>`,
  rings: `<svg class="apx-f-ico" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="9" cy="9" r="6"/><circle cx="9" cy="9" r="2.2"/></svg>`,
  smash: `<svg class="apx-f-ico" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M9 2l2 4.5L16 6l-3.5 3.5L15 15l-6-2.5L3 15l2.5-5.5L2 6l5 .5z"/></svg>`,
  pipe: `<svg class="apx-f-ico" viewBox="0 0 18 18" fill="currentColor"><path d="M9 1.5l2.3 4.8 5.2.7-3.8 3.6.9 5.2L9 13.3 4.4 15.8l.9-5.2L1.5 7l5.2-.7z"/></svg>`,
};

const ICON_SOUND_ON = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>`;
const ICON_SOUND_OFF = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`;
const ICON_PAUSE = `<svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>`;

function renderStatRow(label, pct) {
  return `
    <div class="apx-stat-row">
      <span class="apx-stat-lbl">${label}</span>
      <div class="apx-stat-track"><div class="apx-stat-fill" style="width:${pct}%"></div></div>
    </div>
  `;
}

export class ApexHud {
  constructor(root, callbacks) {
    this.root = root;
    this.cb = callbacks;
    this.selectedStartVehicle = 'board';
    this.toastTimer = 0;
    this.biomeBannerTimer = 0;

    // Trick feed & reactive HUD telemetry state
    this.trickFeedItems = [];
    this._recentFeedNames = [];
    this._prevComboPts = 0;
    this._prevComboMult = 1;
    this._prevLastTrick = '';
    this._prevTricksLanded = 0;
    this._lastRadarFork = null;

    this._buildDom();
  }

  _buildDom() {
    this.layer = document.createElement('div');
    this.layer.className = 'apx-hud-root';
    this.layer.innerHTML = `
      <!-- LIVE IN-GAME HUD -->
      <div id="apx-hud" class="apx-hud hidden">
        <!-- Speed lines radial overlay -->
        <div id="apx-speed-vignette" class="apx-speed-vignette"></div>

        <!-- TOP LEFT: Riders Republic Broadcast Score, Distance & 3 Flow Shields -->
        <div class="apx-top-left">
          <div class="apx-score-block">
            <div class="apx-label">SCORE</div>
            <div class="apx-score-line">
              <div id="apx-score" class="apx-score-val">0</div>
              <span class="apx-score-unit">PTS</span>
            </div>
          </div>
          <div class="apx-meta-row">
            <span id="apx-dist" class="apx-dist-pill">0 m</span>
            <div id="apx-shields" class="apx-shields" title="Flow Shields">
              <span class="apx-shield on"></span>
              <span class="apx-shield on"></span>
              <span class="apx-shield on"></span>
            </div>
            <span id="apx-shards" class="apx-shard-pill" title="Smash 3 repair crates to restore a Shield">REPAIR 0/3</span>
          </div>

          <!-- SSX + RIDERS REPUBLIC LIVE COMBO PILL -->
          <div id="apx-combo" class="apx-combo hidden">
            <div class="apx-combo-top">
              <span id="apx-combo-pts" class="apx-combo-pts">2,400</span>
              <span id="apx-combo-mult" class="apx-combo-mult">×4</span>
            </div>
            <div id="apx-combo-trick" class="apx-combo-trick">BACKFLIP + INDY GRAB</div>
            <div class="apx-combo-timer"><div id="apx-combo-bar" class="apx-combo-bar"></div></div>
          </div>
        </div>

        <!-- TOP CENTER: Biome Strip + Live 3-Feature Strategic Fork Radar -->
        <div class="apx-top-center">
          <div class="apx-biome-strip">
            <span id="apx-biome-name" class="apx-biome-name">BLUEBIRD SNOWPARK</span>
            <span id="apx-tier-tag" class="apx-tier-tag">TIER 1</span>
            <div class="apx-biome-progress"><div id="apx-biome-bar" class="apx-biome-bar"></div></div>
          </div>

          <!-- 3-FEATURE STRATEGIC CHOICE RADAR -->
          <div id="apx-radar" class="apx-radar hidden">
            <div class="apx-radar-head">
              <span class="apx-radar-title"><span class="apx-radar-dot"></span>TACTICAL LINE RADAR</span>
              <span id="apx-radar-dist" class="apx-radar-dist">95m</span>
            </div>
            <div class="apx-radar-lanes">
              <div id="apx-lane-0" class="apx-radar-lane"></div>
              <div id="apx-lane-1" class="apx-radar-lane"></div>
              <div id="apx-lane-2" class="apx-radar-lane"></div>
            </div>
          </div>
        </div>

        <!-- TOP RIGHT: Audio & Pause controls -->
        <div class="apx-top-right">
          <button id="apx-btn-mute" class="apx-icon-btn" title="Mute / Unmute [M]">${ICON_SOUND_ON}</button>
          <button id="apx-btn-pause" class="apx-icon-btn" title="Pause [Esc]">${ICON_PAUSE}</button>
        </div>

        <!-- RIGHT EDGE: Iconic SSX Tricky Vertical Glowing APEX Coil Meter -->
        <button id="apx-apex-meter" class="apx-apex-meter" title="Press [F] or Click when full for APEX OVERDRIVE!">
          <div id="apx-apex-core" class="apx-apex-core"></div>
          <div id="apx-apex-label" class="apx-apex-label">APEX</div>
          <div id="apx-apex-rungs" class="apx-apex-rungs">
            ${Array.from({ length: 12 }, (_, i) => `<div class="apx-rung" data-idx="${11 - i}"></div>`).join('')}
          </div>
          <div id="apx-apex-key" class="apx-apex-key">[F]</div>
        </button>

        <!-- RIDERS REPUBLIC STACKED GOLDEN TRICK FEED PILLS -->
        <div id="apx-trick-feed" class="apx-trick-feed" aria-live="polite"></div>

        <!-- CENTER-BOTTOM ANNOUNCER CALLOUT TOAST & NON-OVERLAPPING BIOME TRANSITION -->
        <div id="apx-toast" class="apx-toast hidden"></div>
        <div id="apx-biome-banner" class="apx-biome-banner hidden">
          <div id="apx-bb-title" class="apx-bb-title">RED ROCK CANYON</div>
          <div id="apx-bb-sub" class="apx-bb-sub">OPTIMAL: DOWNHILL MTB [Q]</div>
        </div>

        <!-- BOTTOM LEFT: 4-Vehicle Multi-Sport Dock + Optimal Swap Prompt -->
        <div class="apx-bottom-left">
          <div id="apx-swap-hint" class="apx-swap-hint hidden">
            <span class="apx-swap-key">Q</span>
            <span id="apx-swap-text">OPTIMAL: BIKE</span>
          </div>
          <div class="apx-vehicle-dock" id="apx-vehicle-dock">
            ${VEHICLE_ORDER.map((id) => {
              const v = VEHICLES[id];
              return `
                <button class="apx-veh-btn" data-veh="${id}" style="--veh-col:${v.color}">
                  <span class="apx-veh-key">${v.key}</span>
                  <span class="apx-veh-ico">${VEHICLE_ICONS[id]}</span>
                  <span class="apx-veh-name">${v.short}</span>
                </button>
              `;
            }).join('')}
          </div>
        </div>

        <!-- FIRST-SECONDS QUICK CONTROL HINT (auto-fades once riding) -->
        <div id="apx-live-hint" class="apx-live-hint">
          <span>SLIDE / <kbd>A</kbd><kbd>D</kbd> CARVE</span>
          <span>SWIPE UP / <kbd>SPACE</kbd> JUMP &amp; GRAB</span>
          <span><kbd>Q</kbd> SMART SWAP</span>
        </div>

        <!-- BOTTOM RIGHT: Riders Republic Italic KM/H Speedometer + Jump/Trick & Nitro Boost Pads -->
        <div class="apx-bottom-right">
          <div class="apx-speed-wrap">
            <div class="apx-speed-unit">KM/H</div>
            <div id="apx-speed" class="apx-speed-val">112</div>
          </div>
          <div class="apx-action-row">
            <button id="apx-jump-btn" class="apx-jump-btn" title="Press or Hold [SPACE] to Jump / Grab">
              <span>JUMP</span>
              <small>GRAB</small>
            </button>
            <button id="apx-boost-wrap" class="apx-boost-wrap" title="Hold [SHIFT] or Press for NITRO BOOST">
              <span class="apx-boost-tag">NITRO <kbd>SHIFT</kbd></span>
              <div class="apx-boost-track"><div id="apx-boost-bar" class="apx-boost-bar"></div></div>
            </button>
          </div>
        </div>
      </div>

      <!-- TITLE SCREEN OVERLAY (Asymmetrical AAA Broadcast Layout — Sunlit 3D Rider & Peaks Unobstructed!) -->
      <div id="apx-title" class="apx-overlay apx-title-screen">
        <div class="apx-title-hero">
          <div class="apx-title-brand">
            <div class="apx-kicker-tag">ENDLESS MULTI-SPORT MOUNTAIN ARCADE</div>
            <h1 class="apx-logo"><span class="apx-logo-apex">APEX</span><span class="apx-logo-drop">DROP</span></h1>
            <p class="apx-tagline">
              Carve sunlit peaks, pick your line at <strong>3-feature tactical forks</strong>, and morph mid-run between Snowboard, Skis, MTB &amp; Rocket Wingsuit.
            </p>
          </div>
          <div id="apx-best-pill" class="apx-best-pill">BEST: 0 PTS</div>
        </div>

        <div class="apx-title-card">
          <div class="apx-deck-head">
            <div class="apx-picker-label">SELECT STARTING RIDE <span class="apx-picker-sub">· SWAP ANYTIME WITH 1–4 OR Q</span></div>
          </div>

          <div class="apx-veh-picker" id="apx-title-picker">
            ${VEHICLE_ORDER.map((id) => {
              const v = VEHICLES[id];
              const st = VEHICLE_STATS[id];
              return `
                <button class="apx-pick-card ${id === 'board' ? 'selected' : ''}" data-pick="${id}" style="--veh-col:${v.color}">
                  <div class="apx-pick-top">
                    <span class="apx-pick-key">${v.key}</span>
                    <div class="apx-pick-ico">${VEHICLE_ICONS[id]}</div>
                    <div class="apx-pick-meta">
                      <div class="apx-pick-name">${v.name}</div>
                      <div class="apx-pick-desc">${v.tagline}</div>
                    </div>
                  </div>
                  <div class="apx-stat-bars">
                    ${renderStatRow('SPEED', st.speed)}
                    ${renderStatRow('AIR', st.air)}
                    ${renderStatRow('RAIL', st.rail)}
                    ${renderStatRow('SMASH', st.smash)}
                  </div>
                </button>
              `;
            }).join('')}
          </div>

          <div class="apx-deck-footer">
            <div class="apx-controls-bar">
              <span><kbd>A/D</kbd> Carve</span>
              <span><kbd>W/S</kbd> Flip</span>
              <span><kbd>SPACE</kbd> Jump &amp; Grab</span>
              <span><kbd>SHIFT</kbd> Nitro</span>
              <span><kbd>Q</kbd> Smart Swap</span>
              <span><kbd>F</kbd> ÜBER</span>
            </div>

            <div class="apx-title-actions">
              <button id="apx-btn-play" class="apx-primary-btn">DROP IN &nbsp;▸</button>
            </div>
          </div>
        </div>
      </div>

      <!-- PAUSE OVERLAY -->
      <div id="apx-pause" class="apx-overlay hidden">
        <div class="apx-modal">
          <h2>RUN PAUSED</h2>
          <p class="apx-modal-sub">Catch your breath — the summit isn't going anywhere.</p>
          <div class="apx-modal-btns">
            <button id="apx-btn-resume" class="apx-primary-btn">RESUME</button>
            <button id="apx-btn-restart-pause" class="apx-secondary-btn">RESTART</button>
          </div>
        </div>
      </div>

      <!-- RESULTS SUMMARY OVERLAY -->
      <div id="apx-results" class="apx-overlay hidden">
        <div class="apx-modal apx-results-modal">
          <div id="apx-res-medal" class="apx-medal">GOLD RUN</div>
          <h2 id="apx-res-score" class="apx-res-score">84,250</h2>
          <div id="apx-res-newbest" class="apx-newbest hidden">★ NEW PERSONAL BEST!</div>
          <div class="apx-res-grid">
            <div class="apx-stat"><span>DISTANCE</span><strong id="apx-res-dist">1,420 m</strong></div>
            <div class="apx-stat"><span>BEST COMBO</span><strong id="apx-res-combo">24,800</strong></div>
            <div class="apx-stat"><span>BEST TRICK</span><strong id="apx-res-trick">CORK 720</strong></div>
            <div class="apx-stat"><span>PERFECT SWAPS</span><strong id="apx-res-swaps">4</strong></div>
            <div class="apx-stat"><span>SKY RINGS</span><strong id="apx-res-rings">7</strong></div>
            <div class="apx-stat"><span>CRATES SMASHED</span><strong id="apx-res-crates">12</strong></div>
          </div>
          <div class="apx-modal-btns">
            <button id="apx-btn-retry" class="apx-primary-btn">DROP AGAIN [SPACE]</button>
            <button id="apx-btn-menu" class="apx-secondary-btn">CHANGE RIDE</button>
          </div>
        </div>
      </div>
    `;
    this.root.appendChild(this.layer);

    // Cache fast HUD elements
    this.el = {
      hud: this.layer.querySelector('#apx-hud'),
      title: this.layer.querySelector('#apx-title'),
      pause: this.layer.querySelector('#apx-pause'),
      results: this.layer.querySelector('#apx-results'),
      score: this.layer.querySelector('#apx-score'),
      dist: this.layer.querySelector('#apx-dist'),
      shields: this.layer.querySelector('#apx-shields'),
      shards: this.layer.querySelector('#apx-shards'),
      biomeName: this.layer.querySelector('#apx-biome-name'),
      tierTag: this.layer.querySelector('#apx-tier-tag'),
      biomeBar: this.layer.querySelector('#apx-biome-bar'),
      radar: this.layer.querySelector('#apx-radar'),
      radarDist: this.layer.querySelector('#apx-radar-dist'),
      lanes: [
        this.layer.querySelector('#apx-lane-0'),
        this.layer.querySelector('#apx-lane-1'),
        this.layer.querySelector('#apx-lane-2'),
      ],
      combo: this.layer.querySelector('#apx-combo'),
      comboPts: this.layer.querySelector('#apx-combo-pts'),
      comboMult: this.layer.querySelector('#apx-combo-mult'),
      comboTrick: this.layer.querySelector('#apx-combo-trick'),
      comboBar: this.layer.querySelector('#apx-combo-bar'),
      apexMeter: this.layer.querySelector('#apx-apex-meter'),
      apexLabel: this.layer.querySelector('#apx-apex-label'),
      apexRungs: Array.from(this.layer.querySelectorAll('.apx-rung')),
      trickFeed: this.layer.querySelector('#apx-trick-feed'),
      toast: this.layer.querySelector('#apx-toast'),
      biomeBanner: this.layer.querySelector('#apx-biome-banner'),
      bbTitle: this.layer.querySelector('#apx-bb-title'),
      bbSub: this.layer.querySelector('#apx-bb-sub'),
      swapHint: this.layer.querySelector('#apx-swap-hint'),
      swapText: this.layer.querySelector('#apx-swap-text'),
      vehBtns: Array.from(this.layer.querySelectorAll('.apx-veh-btn')),
      speed: this.layer.querySelector('#apx-speed'),
      boostBar: this.layer.querySelector('#apx-boost-bar'),
      boostWrap: this.layer.querySelector('#apx-boost-wrap'),
      jumpBtn: this.layer.querySelector('#apx-jump-btn'),
      liveHint: this.layer.querySelector('#apx-live-hint'),
      speedVignette: this.layer.querySelector('#apx-speed-vignette'),
      bestPill: this.layer.querySelector('#apx-best-pill'),
      btnMute: this.layer.querySelector('#apx-btn-mute'),
    };

    this._bindButtons();
  }

  _bindButtons() {
    // Title vehicle picker
    this.layer.querySelectorAll('.apx-pick-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.pick;
        this.selectedStartVehicle = id;
        this.layer.querySelectorAll('.apx-pick-card').forEach((b) => b.classList.toggle('selected', b === btn));
        if (this.cb.onSelectStartVehicle) this.cb.onSelectStartVehicle(id);
      });
    });

    this.layer.querySelector('#apx-btn-play').addEventListener('click', () => this.cb.onPlay(this.selectedStartVehicle));
    this.layer.querySelector('#apx-btn-pause').addEventListener('click', () => this.cb.onPause());
    this.layer.querySelector('#apx-btn-resume').addEventListener('click', () => this.cb.onResume());
    this.layer.querySelector('#apx-btn-restart-pause').addEventListener('click', () => this.cb.onRestart());
    this.layer.querySelector('#apx-btn-retry').addEventListener('click', () => this.cb.onRestart());
    this.layer.querySelector('#apx-btn-menu').addEventListener('click', () => this.cb.onShowTitle());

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

  _clearTrickFeed() {
    this.trickFeedItems = [];
    this._recentFeedNames = [];
    this._prevComboPts = 0;
    this._prevComboMult = 1;
    this._prevLastTrick = '';
    this._prevTricksLanded = 0;
    this._lastRadarFork = null;
    if (this.el.trickFeed) {
      this.el.trickFeed.innerHTML = '';
    }
  }

  pushTrickFeed(name, pts, isFresh = false, isUber = false) {
    if (!this.el.trickFeed || !name) return;

    const pill = document.createElement('div');
    pill.className = `apx-trick-pill${isUber ? ' uber' : ''}`;

    if (isUber) {
      const badge = document.createElement('span');
      badge.className = 'apx-tp-badge uber';
      badge.textContent = 'ÜBER!';
      pill.appendChild(badge);
    } else if (isFresh) {
      const badge = document.createElement('span');
      badge.className = 'apx-tp-badge fresh';
      badge.textContent = 'FRESH!';
      pill.appendChild(badge);
    }

    const titleSpan = document.createElement('span');
    titleSpan.className = 'apx-tp-name';
    titleSpan.textContent = String(name).toUpperCase();
    pill.appendChild(titleSpan);

    if (pts > 0) {
      const ptsSpan = document.createElement('span');
      ptsSpan.className = 'apx-tp-pts';
      ptsSpan.textContent = `+${Math.round(pts).toLocaleString()}`;
      pill.appendChild(ptsSpan);
    }

    this.el.trickFeed.appendChild(pill);
    this.trickFeedItems.push({ el: pill, ttl: isUber ? 3.2 : 2.6, fading: false });

    // Stack up to 3 recent trick pills cleanly
    while (this.trickFeedItems.length > 3) {
      const oldest = this.trickFeedItems.shift();
      if (oldest && oldest.el && oldest.el.parentNode) {
        oldest.el.parentNode.removeChild(oldest.el);
      }
    }
  }

  _tickTrickFeed(dt) {
    for (let i = this.trickFeedItems.length - 1; i >= 0; i--) {
      const item = this.trickFeedItems[i];
      item.ttl -= dt;
      if (item.ttl <= 0.45 && !item.fading) {
        item.fading = true;
        item.el.classList.add('fade-out');
      }
      if (item.ttl <= 0) {
        if (item.el.parentNode) item.el.parentNode.removeChild(item.el);
        this.trickFeedItems.splice(i, 1);
      }
    }
  }

  setState(state, summary = null, isNewBest = false) {
    this.el.title.classList.toggle('hidden', state !== 'title');
    this.el.hud.classList.toggle('hidden', state === 'title');
    this.el.pause.classList.toggle('hidden', state !== 'pause');
    this.el.results.classList.toggle('hidden', state !== 'results');

    if (state === 'play' || state === 'title') {
      this._clearTrickFeed();
    }

    if (state === 'results' && summary) {
      this.layer.querySelector('#apx-res-medal').textContent = `${summary.medal} RUN`;
      this.layer.querySelector('#apx-res-score').textContent = summary.score.toLocaleString();
      this.layer.querySelector('#apx-res-newbest').classList.toggle('hidden', !isNewBest);
      this.layer.querySelector('#apx-res-dist').textContent = `${summary.distance.toLocaleString()} m`;
      this.layer.querySelector('#apx-res-combo').textContent = summary.bestCombo.toLocaleString();
      this.layer.querySelector('#apx-res-trick').textContent = summary.bestTrickName;
      this.layer.querySelector('#apx-res-swaps').textContent = String(summary.perfectSwaps);
      this.layer.querySelector('#apx-res-rings').textContent = String(summary.ringsPassed);
      this.layer.querySelector('#apx-res-crates').textContent = String(summary.cratesSmashed);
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
    this.el.biomeBanner.classList.remove('hidden', 'show', 'fade-out');
    void this.el.biomeBanner.offsetWidth;
    this.el.biomeBanner.classList.add('show');
    this.biomeBannerTimer = 1.6;
  }

  update(game, dt) {
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.el.toast.classList.add('hidden');
    }

    // Live 3-Feature Strategic Fork Radar visibility check first so hints/banners never collide
    const up = game.course.getUpcomingFork(game.s);
    const radarVisible = Boolean(up && up.dist > -6 && up.dist < 165);

    if (this.biomeBannerTimer > 0) {
      this.biomeBannerTimer -= dt;
      if (this.biomeBannerTimer <= 0 || this.toastTimer > 0 || radarVisible) {
        this.biomeBannerTimer = 0;
        this.el.biomeBanner.classList.add('hidden');
        this.el.biomeBanner.classList.remove('fade-out');
      } else if (this.biomeBannerTimer <= 0.4) {
        this.el.biomeBanner.classList.add('fade-out');
      }
    }

    if (this.el.liveHint) {
      this.el.liveHint.classList.toggle('hidden', game.time > 3.2 || radarVisible);
    }

    // Tick Riders Republic stacked trick feed timers
    this._tickTrickFeed(dt);

    // Auto-detect newly landed tricks from sim combo stream for the Stacked Trick Feed
    const latestTrickName = game.comboTricks.length > 0 ? game.comboTricks[game.comboTricks.length - 1] : '';
    const comboDelta = Math.round(game.comboPts - this._prevComboPts);
    const trickCountIncreased = game.tricksLanded > this._prevTricksLanded;
    if (
      game.comboPts > 0 &&
      latestTrickName &&
      comboDelta >= 180 &&
      (latestTrickName !== this._prevLastTrick || trickCountIncreased)
    ) {
      const upper = latestTrickName.toUpperCase();
      const isUber =
        upper.includes('ÜBER') ||
        upper.includes('SUPERMAN') ||
        upper.includes('HELI-CORK') ||
        upper.includes('SEAT-GRAB') ||
        upper.includes('JET BARREL');
      const isFresh = !this._recentFeedNames.includes(upper);
      this._recentFeedNames.push(upper);
      if (this._recentFeedNames.length > 4) this._recentFeedNames.shift();
      this.pushTrickFeed(latestTrickName, comboDelta, isFresh, isUber);
    }
    this._prevComboPts = game.comboPts;
    this._prevLastTrick = latestTrickName;
    this._prevTricksLanded = game.tricksLanded;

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

    // Live 3-Feature Strategic Fork Radar
    if (radarVisible) {
      this.el.radar.classList.remove('hidden');
      this.el.radarDist.textContent = up.dist > 0 ? `${Math.round(up.dist)}m` : 'NOW!';
      this.el.radar.classList.toggle('imminent', up.dist <= 38);

      // Determine which of the 3 lanes rider is currently closest to
      let activeLane = 1;
      let bestDu = Infinity;
      for (let i = 0; i < 3; i++) {
        const du = Math.abs(game.u - TRACK.laneX[i]);
        if (du < bestDu) {
          bestDu = du;
          activeLane = i;
        }
      }

      const forkChanged = this._lastRadarFork !== up.fork;
      if (forkChanged) {
        this._lastRadarFork = up.fork;
      }

      for (let i = 0; i < 3; i++) {
        const feat = up.fork.lanes[i];
        const laneEl = this.el.lanes[i];
        laneEl.classList.toggle('aligned', i === activeLane);
        if (forkChanged) {
          laneEl.style.setProperty('--lane-col', feat.color);
          const optVeh = VEHICLES[feat.optimal];
          laneEl.innerHTML = `
            <div class="apx-rl-glow"></div>
            <div class="apx-rl-top">${FEATURE_ICONS[feat.type]} <span>${feat.short}</span></div>
            <div class="apx-rl-sub">${feat.tag}</div>
            <div class="apx-rl-veh">${optVeh ? optVeh.short : ''}</div>
          `;
        }
      }
    } else {
      this.el.radar.classList.add('hidden');
      this._lastRadarFork = null;
    }

    // Live SSX Combo Pill
    if (game.comboPts > 0) {
      this.el.combo.classList.remove('hidden');
      this.el.comboPts.textContent = Math.round(game.comboPts).toLocaleString();
      this.el.comboMult.textContent = `×${game.comboMult}`;
      if (game.comboMult > this._prevComboMult) {
        this.el.comboMult.classList.remove('bump');
        void this.el.comboMult.offsetWidth;
        this.el.comboMult.classList.add('bump');
      }
      this._prevComboMult = game.comboMult;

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
      this._prevComboMult = 1;
    }

    // SSX Tricky Vertical Glowing APEX Coil Meter
    const litRungs = Math.round(game.apex * 12);
    const isApexFull = game.apex >= 0.99;
    const isApexOn = game.apexActiveT > 0;
    this.el.apexMeter.classList.toggle('ready', isApexFull && !isApexOn);
    this.el.apexMeter.classList.toggle('active', isApexOn);
    this.el.apexLabel.textContent = isApexOn ? 'ÜBER!' : isApexFull ? 'ÜBER READY' : 'APEX';

    for (const rung of this.el.apexRungs) {
      const idx = Number(rung.dataset.idx);
      rung.classList.toggle('lit', idx < litRungs || isApexOn);
    }

    // 4-Vehicle Dock + Optimal Smart Swap Cue
    const rec = game.recommendedVehicle;
    const showSwapPrompt = rec && rec !== game.vehicle;
    this.el.swapHint.classList.toggle('hidden', !showSwapPrompt);
    if (showSwapPrompt) {
      const rv = VEHICLES[rec];
      const rawReason = (game.recommendedReason || '').toUpperCase();
      const shortReasons = {
        'MEGA KICKER': 'BIG AIR',
        'FLOW RAIL': 'RAIL',
        'SKY RINGS': 'RINGS',
        'SMASH LANE': 'SMASH',
        'STAR WALL': 'PIPE',
        'BLUEBIRD SNOWPARK': 'SNOW',
        'RED ROCK CANYON': 'CANYON',
        'GLACIER SKY-CHASM': 'CHASM',
        'SUNSET SUMMIT STADIUM': 'SUNSET',
      };
      const shortReason = shortReasons[rawReason] || rawReason;
      this.el.swapText.textContent = `SWAP → ${rv.short}${shortReason ? ` · ${shortReason}` : ''}`;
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
    this.el.speed.classList.toggle('overdrive', game.boosting || isApexOn || kmh >= 160);
    this.el.boostBar.style.width = `${Math.round(game.boost * 100)}%`;
    this.el.boostWrap.classList.toggle('boosting', game.boosting || isApexOn);

    // High-speed kinetic radial vignette
    const fastK = Math.max(0, Math.min(1, (game.speed - 45) / 38)) + (isApexOn ? 0.35 : 0);
    this.el.speedVignette.style.opacity = String(Math.min(0.85, fastK * 0.65));
    this.el.speedVignette.classList.toggle('apex', isApexOn);
  }
}
