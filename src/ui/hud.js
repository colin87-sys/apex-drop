// APEX DROP — AAA Broadcast Sports HUD (Riders Republic + SSX Tricky Hybrid), 3-Feature Radar, Vehicle Dock & Overlays

import { rushOf, rushVignette } from '../render/rush.js';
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

const ICON_LOCK = `<svg viewBox="0 0 16 16" width="10" height="10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="7" width="10" height="7" rx="1.5"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/></svg>`;

function formatShortPts(val) {
  const n = Math.round(Number(val) || 0);
  if (n >= 1000) {
    const k = n / 1000;
    return `${Number.isInteger(k) ? k : k.toFixed(1)}K`;
  }
  return String(n);
}

function formatMissionRatio(m) {
  const cur = Math.max(0, Math.floor(Number(m.current) || 0));
  const tgt = Math.max(1, Math.floor(Number(m.target) || 1));
  if (m.type === 'score') return `${formatShortPts(cur)} / ${formatShortPts(tgt)}`;
  if (m.type === 'distance') return `${cur.toLocaleString()}m / ${tgt.toLocaleString()}m`;
  if (m.type === 'comboMult') return `${cur}× / ${tgt}×`;
  return `${cur} / ${tgt}`;
}

function formatRaceClock(t) {
  if (!Number.isFinite(t)) return '--:--.-';
  const m = Math.floor(t / 60);
  const sec = t - m * 60;
  return `${m}:${sec < 10 ? '0' : ''}${sec.toFixed(1)}`;
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function formatOrdinal(n) {
  const num = Math.max(1, Math.floor(Number(n) || 1));
  const mod100 = num % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${num}TH`;
  const mod10 = num % 10;
  if (mod10 === 1) return `${num}ST`;
  if (mod10 === 2) return `${num}ND`;
  if (mod10 === 3) return `${num}RD`;
  return `${num}TH`;
}

export class ApexHud {
  constructor(root, callbacks) {
    this.root = root;
    this.cb = callbacks || {};
    this.selectedStartVehicle = 'board';
    this.selectedMode = 'mass32'; // 'mass32' | 'mass64' | 'solo'
    this.toastTimer = 0;
    this.biomeBannerTimer = 0;

    // Meta-progression state
    this.progression = null;
    this.bestDist = 0;
    this._liveCallFlashT = 0;
    this._liveCallFlashText = '';
    this._liveCallFlashReward = '';
    this._lastCompletedCallId = null;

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
            <span id="apx-race-pos" class="apx-race-pos hidden">POS 24 / 32</span>
            <span id="apx-dist" class="apx-dist-pill">0 m</span>
            <span id="apx-pb-pace" class="apx-pb-pace hidden">0m TO PB</span>
            <div id="apx-shields" class="apx-shields" title="Flow Shields">
              <span class="apx-shield on"></span>
              <span class="apx-shield on"></span>
              <span class="apx-shield on"></span>
            </div>
            <span id="apx-shards" class="apx-shard-pill" title="Smash 3 repair crates to restore a Shield">REPAIR 0/3</span>
          </div>

          <!-- RACE PROGRESS (finish-line races): you, the named rivals and the leader -->
          <div id="apx-race-bar" class="apx-race-bar hidden">
            <div class="apx-race-track"><div id="apx-race-fill" class="apx-race-fill"></div></div>
            <div id="apx-race-dots" class="apx-race-dots"></div>
            <span id="apx-race-label" class="apx-race-label">10.1 KM</span>
          </div>

          <!-- SSX + RIDERS REPUBLIC LIVE COMBO PILL -->
          <div id="apx-combo" class="apx-combo hidden">
            <div class="apx-combo-top">
              <span id="apx-combo-pts" class="apx-combo-pts">2,400</span>
              <span id="apx-combo-mult" class="apx-combo-mult">×4</span>
              <span id="apx-manual-tag" class="apx-manual-tag hidden">NOSE BUTTER</span>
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

        <!-- TOP RIGHT: Audio & Pause controls + Live Lobby Trick Scoreboard -->
        <div class="apx-top-right">
          <div class="apx-top-right-btns">
            <button id="apx-btn-mute" class="apx-icon-btn" title="Mute / Unmute [M]">${ICON_SOUND_ON}</button>
            <button id="apx-btn-pause" class="apx-icon-btn" title="Pause [Esc]">${ICON_PAUSE}</button>
          </div>
          <div id="apx-live-board" class="apx-live-board hidden">
            <div class="apx-lb-head"><span>👑 TRICK KING</span><span id="apx-lb-zone" class="apx-lb-zone"></span></div>
            <div id="apx-lb-rows" class="apx-lb-rows"></div>
            <div id="apx-lb-nemesis" class="apx-lb-nemesis hidden">⚔ NEMESIS</div>
          </div>
        </div>

        <!-- 1-TAP MOBILE QUICK EMOTE DOCK (Zero Typing — Rides Beside Right Thumb!) -->
        <div id="apx-emote-dock" class="apx-emote-dock hidden">
          <div id="apx-emote-tray" class="apx-emote-tray hidden">
            <button type="button" class="apx-emote-opt" data-emote="🔥">🔥</button>
            <button type="button" class="apx-emote-opt" data-emote="⚡">⚡</button>
            <button type="button" class="apx-emote-opt" data-emote="👑">👑</button>
            <button type="button" class="apx-emote-opt" data-emote="GG">GG</button>
          </div>
          <button type="button" id="apx-emote-btn" class="apx-emote-btn" title="Send Quick Emote">🔥</button>
        </div>

        <!-- LIVE CALL MICRO-OBJECTIVE CHIP -->
        <div id="apx-live-call" class="apx-live-call hidden" aria-live="polite">
          <span id="apx-lc-badge" class="apx-lc-badge">CALL</span>
          <span id="apx-lc-text" class="apx-lc-text">LAND 540°+ SPIN (0/1)</span>
          <span id="apx-lc-reward" class="apx-lc-reward">+3.5K</span>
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
        <!-- BOSS JUMP: cinematic letterbox and title card (plans/boss-jumps) -->
        <div id="apx-boss-bars" class="apx-boss-bars" aria-hidden="true"><i></i><i></i></div>
        <div id="apx-boss-card" class="apx-boss-card hidden" aria-live="polite">
          <div id="apx-boss-kicker" class="apx-boss-kicker">BOSS JUMP 1 / 9</div>
          <div id="apx-boss-name" class="apx-boss-name">LIFT GAP</div>
          <div class="apx-boss-tiers"><span class="t-pro">PRO +2,500</span><span class="t-legend">LEGEND +5,000 · BOOST</span></div>
        </div>
        <div id="apx-boss-result" class="apx-boss-result hidden"></div>
        <div id="apx-biome-banner" class="apx-biome-banner hidden">
          <div id="apx-bb-title" class="apx-bb-title">RED ROCK CANYON</div>
          <div id="apx-bb-sub" class="apx-bb-sub">OPTIMAL: DOWNHILL MTB [Q]</div>
        </div>

        <!-- BOTTOM LEFT: Mobile Quick-Swap Pill + 4-Vehicle Multi-Sport Dock + Optimal Swap Prompt -->
        <div class="apx-bottom-left">
          <div id="apx-swap-hint" class="apx-swap-hint hidden">
            <span class="apx-swap-key">Q</span>
            <span id="apx-swap-text">OPTIMAL: BIKE</span>
          </div>
          <div id="apx-veh-passive" class="apx-veh-passive hidden">
            <div class="apx-vp-head">
              <span id="apx-vp-label" class="apx-vp-label">CARVE FLOW</span>
              <span id="apx-vp-val" class="apx-vp-val">0/3</span>
            </div>
            <div class="apx-vp-track"><div id="apx-vp-bar" class="apx-vp-bar"></div></div>
          </div>
          <button id="apx-quick-swap" class="apx-quick-swap" title="Tap to Smart-Swap or Swipe to Cycle Ride">
            <span id="apx-qs-ico" class="apx-qs-ico">${VEHICLE_ICONS.ski}</span>
            <span id="apx-qs-lbl" class="apx-qs-lbl">SWAP</span>
          </button>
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

        <!-- BOTTOM RIGHT: Riders Republic Italic KM/H Speedometer + Nitro Boost -->
        <div class="apx-bottom-right">
          <div class="apx-speed-wrap">
            <div class="apx-speed-unit">KM/H</div>
            <div id="apx-speed" class="apx-speed-val">112</div>
          </div>
          <div id="apx-band" class="apx-band hidden" title="Jump speed: hit the green band for the sweet spot">
            <span class="apx-band-tag">JUMP SPEED</span>
            <div class="apx-band-track"><div id="apx-band-zone" class="apx-band-zone"></div><div id="apx-band-tiers" class="apx-band-tiers"></div><div id="apx-band-mark" class="apx-band-mark"></div></div>
            <span id="apx-band-state" class="apx-band-state">OK</span>
          </div>
          <div class="apx-action-row">
            <button id="apx-jump-btn" class="apx-jump-btn" title="Press or Hold [SPACE] to Jump / Grab">
              <span>JUMP</span>
              <small>GRAB</small>
            </button>
            <button id="apx-boost-wrap" class="apx-boost-wrap" title="Hold [SHIFT] or 2nd Finger Anywhere for NITRO BOOST">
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
          <div class="apx-hero-badges">
            <div id="apx-title-rank" class="apx-rank-pill hidden">
              <div class="apx-rank-top">
                <span id="apx-rank-badge" class="apx-rank-badge">R1</span>
                <span id="apx-rank-title" class="apx-rank-title">ROOKIE</span>
                <span id="apx-rank-xp" class="apx-rank-xp">0 / 650 XP</span>
              </div>
              <div class="apx-rank-track"><div id="apx-rank-bar" class="apx-rank-bar"></div></div>
            </div>
            <div id="apx-best-pill" class="apx-best-pill">BEST: 0 PTS</div>
          </div>
        </div>

        <div class="apx-title-card">
          <div class="apx-deck-head">
            <div class="apx-picker-label">SELECT STARTING RIDE <span class="apx-picker-sub">· SWAP ANYTIME WITH 1–4 OR Q</span></div>
            <div class="apx-deck-tools">
              <label class="apx-name-wrap" title="Rider Gamertag (3–15 chars, letters/numbers/_/-)">
                <span class="apx-livery-lbl">TAG</span>
                <input
                  id="apx-name-input"
                  class="apx-name-input"
                  type="text"
                  maxlength="15"
                  autocomplete="off"
                  spellcheck="false"
                  placeholder="RIDER TAG"
                />
              </label>
              <div id="apx-livery-wrap" class="apx-livery-wrap hidden">
                <span class="apx-livery-lbl">SUIT</span>
                <div id="apx-livery-row" class="apx-livery-row"></div>
              </div>
            </div>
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

          <!-- COMPACT 3-MISSION PREVIEW STRIP -->
          <div id="apx-missions-strip" class="apx-missions-strip hidden">
            <span class="apx-ms-tag">MISSIONS</span>
            <div id="apx-missions-list" class="apx-missions-list"></div>
          </div>

          <div class="apx-deck-footer">
            <div class="apx-controls-bar apx-controls-desktop">
              <span><kbd>A/D</kbd> Carve &amp; Spin</span>
              <span><kbd>W/S</kbd> Flip / Wing Pitch</span>
              <span><kbd>Hold S</kbd> Butter/Wheelie</span>
              <span><kbd>Space</kbd> Jump/Grab</span>
              <span><kbd>Shift</kbd> Nitro</span>
              <span><kbd>Q</kbd> Smart Swap</span>
              <span><kbd>F</kbd> APEX</span>
            </div>
            <div class="apx-controls-bar apx-controls-mobile">
              <span><strong>1 Finger</strong> Steer &amp; Pitch</span>
              <span><strong>2nd Finger</strong> Auto-Nitro / Tap Jump</span>
              <span><strong>Swap</strong> Pill · Slide Dock · Tap Radar</span>
            </div>

            <div class="apx-title-actions">
              <div class="apx-mode-toggle" id="apx-mode-toggle" role="group" aria-label="Race Mode">
                <button type="button" class="apx-mode-btn selected" data-mode="live" title="Live 32-Player Multiplayer Lobby (Auto-Scales Rooms + Bot Backfill)">LIVE</button>
                <button type="button" class="apx-mode-btn" data-mode="mass32" title="32-Rider Mass Drop (Offline Bots)">BOTS 32</button>
                <button type="button" class="apx-mode-btn" data-mode="mass64" title="64-Rider Mega Mass Drop">MEGA 64</button>
                <button type="button" class="apx-mode-btn" data-mode="solo" title="Classic 4-Rival Freeride">SOLO</button>
              </div>
              <button type="button" id="apx-mp-chip" class="apx-mp-chip hidden" title="Click to copy invite link for friends">
                <span class="apx-mp-dot"></span>
                <span id="apx-mp-text">LIVE LOBBY</span>
              </button>
              <button type="button" id="apx-btn-locker" class="apx-locker-btn" title="Customize Rider Archetype, Wacky Headgear, Colourway & Vehicle">
                <span class="apx-locker-ico">✦</span>
                <span>LOCKER / CUSTOMIZE</span>
              </button>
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

          <!-- ANIMATED RANK & XP PROGRESSION CARD -->
          <div id="apx-res-prog" class="apx-res-prog hidden">
            <div class="apx-rp-head">
              <div class="apx-rp-rank">
                <span id="apx-res-rank-badge" class="apx-rank-badge">R1</span>
                <span id="apx-res-rank-title" class="apx-rp-title">ROOKIE</span>
                <span id="apx-res-rankup" class="apx-rankup-badge hidden">★ RANK UP!</span>
              </div>
              <span id="apx-res-xp-gain" class="apx-xp-gain">+450 XP</span>
            </div>
            <div class="apx-rp-track"><div id="apx-res-xp-bar" class="apx-rp-bar"></div></div>
            <div class="apx-rp-foot">
              <span id="apx-res-xp-text" class="apx-rp-xp">450 / 650 XP</span>
              <span id="apx-res-unlock" class="apx-rp-unlock hidden"></span>
            </div>
          </div>

          <!-- RACE RESULT (finish-line races): place, time, gaps, rivals, Drop Points, next goal -->
          <div id="apx-res-race" class="apx-res-race hidden">
            <div class="apx-rr-head">
              <span id="apx-rr-place" class="apx-rr-place">1ST</span>
              <span id="apx-rr-time" class="apx-rr-time">1:58.2</span>
              <span id="apx-rr-margin" class="apx-rr-margin">CLEAN WIN</span>
              <span id="apx-rr-dp" class="apx-rr-dp">+100 DP</span>
            </div>
            <ol id="apx-rr-standings" class="apx-rr-standings"></ol>
            <div id="apx-rr-rivals" class="apx-rr-rivals"></div>
            <div id="apx-rr-next" class="apx-rr-next">NEXT</div>
          </div>

          <!-- COMPLETED MISSIONS CHECKMARKS -->
          <div id="apx-res-missions" class="apx-res-missions hidden"></div>

          <div class="apx-res-grid">
            <div class="apx-stat"><span>DISTANCE</span><strong id="apx-res-dist">1,420 m</strong></div>
            <div class="apx-stat"><span>BEST COMBO</span><strong id="apx-res-combo">24,800</strong></div>
            <div class="apx-stat"><span>BEST TRICK</span><strong id="apx-res-trick">CORK 720</strong></div>
            <div class="apx-stat"><span>PERFECT SWAPS</span><strong id="apx-res-swaps">4</strong></div>
            <div class="apx-stat"><span>SKY RINGS</span><strong id="apx-res-rings">7</strong></div>
            <div class="apx-stat"><span>CRATES SMASHED</span><strong id="apx-res-crates">12</strong></div>
            <div class="apx-stat"><span>OVERTAKES</span><strong id="apx-res-overtakes">0</strong></div>
            <div class="apx-stat"><span>LIVE CALLS</span><strong id="apx-res-calls">0</strong></div>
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
      racePos: this.layer.querySelector('#apx-race-pos'),
      raceBar: this.layer.querySelector('#apx-race-bar'),
      raceFill: this.layer.querySelector('#apx-race-fill'),
      raceDots: this.layer.querySelector('#apx-race-dots'),
      raceLabel: this.layer.querySelector('#apx-race-label'),
      resRace: this.layer.querySelector('#apx-res-race'),
      dist: this.layer.querySelector('#apx-dist'),
      pbPace: this.layer.querySelector('#apx-pb-pace'),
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
      manualTag: this.layer.querySelector('#apx-manual-tag'),
      comboTrick: this.layer.querySelector('#apx-combo-trick'),
      comboBar: this.layer.querySelector('#apx-combo-bar'),
      liveCall: this.layer.querySelector('#apx-live-call'),
      lcBadge: this.layer.querySelector('#apx-lc-badge'),
      lcText: this.layer.querySelector('#apx-lc-text'),
      lcReward: this.layer.querySelector('#apx-lc-reward'),
      apexMeter: this.layer.querySelector('#apx-apex-meter'),
      apexLabel: this.layer.querySelector('#apx-apex-label'),
      apexRungs: Array.from(this.layer.querySelectorAll('.apx-rung')),
      trickFeed: this.layer.querySelector('#apx-trick-feed'),
      toast: this.layer.querySelector('#apx-toast'),
      bossBars: this.layer.querySelector('#apx-boss-bars'),
      bossCard: this.layer.querySelector('#apx-boss-card'),
      bossKicker: this.layer.querySelector('#apx-boss-kicker'),
      bossName: this.layer.querySelector('#apx-boss-name'),
      bossResult: this.layer.querySelector('#apx-boss-result'),
      biomeBanner: this.layer.querySelector('#apx-biome-banner'),
      bbTitle: this.layer.querySelector('#apx-bb-title'),
      bbSub: this.layer.querySelector('#apx-bb-sub'),
      swapHint: this.layer.querySelector('#apx-swap-hint'),
      swapText: this.layer.querySelector('#apx-swap-text'),
      vehPassive: this.layer.querySelector('#apx-veh-passive'),
      vpLabel: this.layer.querySelector('#apx-vp-label'),
      vpVal: this.layer.querySelector('#apx-vp-val'),
      vpBar: this.layer.querySelector('#apx-vp-bar'),
      vehBtns: Array.from(this.layer.querySelectorAll('.apx-veh-btn')),
      vehDock: this.layer.querySelector('#apx-vehicle-dock'),
      speed: this.layer.querySelector('#apx-speed'),
      band: this.layer.querySelector('#apx-band'),
      bandZone: this.layer.querySelector('#apx-band-zone'),
      bandMark: this.layer.querySelector('#apx-band-mark'),
      bandState: this.layer.querySelector('#apx-band-state'),
      bandTag: this.layer.querySelector('#apx-band .apx-band-tag'),
      bandTiers: this.layer.querySelector('#apx-band-tiers'),
      boostBar: this.layer.querySelector('#apx-boost-bar'),
      boostWrap: this.layer.querySelector('#apx-boost-wrap'),
      jumpBtn: this.layer.querySelector('#apx-jump-btn'),
      quickSwap: this.layer.querySelector('#apx-quick-swap'),
      qsIco: this.layer.querySelector('#apx-qs-ico'),
      qsLbl: this.layer.querySelector('#apx-qs-lbl'),
      liveHint: this.layer.querySelector('#apx-live-hint'),
      speedVignette: this.layer.querySelector('#apx-speed-vignette'),
      bestPill: this.layer.querySelector('#apx-best-pill'),
      titleRank: this.layer.querySelector('#apx-title-rank'),
      rankBadge: this.layer.querySelector('#apx-rank-badge'),
      rankTitle: this.layer.querySelector('#apx-rank-title'),
      rankXp: this.layer.querySelector('#apx-rank-xp'),
      rankBar: this.layer.querySelector('#apx-rank-bar'),
      liveryWrap: this.layer.querySelector('#apx-livery-wrap'),
      liveryRow: this.layer.querySelector('#apx-livery-row'),
      missionsStrip: this.layer.querySelector('#apx-missions-strip'),
      missionsList: this.layer.querySelector('#apx-missions-list'),
      resProg: this.layer.querySelector('#apx-res-prog'),
      resRankBadge: this.layer.querySelector('#apx-res-rank-badge'),
      resRankTitle: this.layer.querySelector('#apx-res-rank-title'),
      resRankup: this.layer.querySelector('#apx-res-rankup'),
      resXpGain: this.layer.querySelector('#apx-res-xp-gain'),
      resXpBar: this.layer.querySelector('#apx-res-xp-bar'),
      resXpText: this.layer.querySelector('#apx-res-xp-text'),
      resUnlock: this.layer.querySelector('#apx-res-unlock'),
      resMissions: this.layer.querySelector('#apx-res-missions'),
      mpChip: this.layer.querySelector('#apx-mp-chip'),
      mpText: this.layer.querySelector('#apx-mp-text'),
      nameInput: this.layer.querySelector('#apx-name-input'),
      liveBoard: this.layer.querySelector('#apx-live-board'),
      lbZone: this.layer.querySelector('#apx-lb-zone'),
      lbRows: this.layer.querySelector('#apx-lb-rows'),
      lbNemesis: this.layer.querySelector('#apx-lb-nemesis'),
      emoteDock: this.layer.querySelector('#apx-emote-dock'),
      emoteTray: this.layer.querySelector('#apx-emote-tray'),
      emoteBtn: this.layer.querySelector('#apx-emote-btn'),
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

    this.layer.querySelectorAll('.apx-mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.mode || 'mass32';
        this.selectedMode = mode;
        this.layer.querySelectorAll('.apx-mode-btn').forEach((b) => b.classList.toggle('selected', b === btn));
        if (this.cb.onSelectMode) this.cb.onSelectMode(mode);
      });
    });

    if (this.el.mpChip) {
      this.el.mpChip.addEventListener('click', () => {
        if (this.cb.onCopyInvite) this.cb.onCopyInvite();
      });
    }

    if (this.el.nameInput) {
      const cleanTag = (v) => String(v || '').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 15);
      this.el.nameInput.addEventListener('keydown', (e) => {
        // Prevent Space/1-4/WASD game shortcuts while typing gamertag!
        e.stopPropagation();
        if (e.key === 'Enter') {
          this.el.nameInput.blur();
        }
      });
      this.el.nameInput.addEventListener('input', () => {
        const cleaned = cleanTag(this.el.nameInput.value);
        if (this.el.nameInput.value !== cleaned) {
          this.el.nameInput.value = cleaned;
        }
      });
      this.el.nameInput.addEventListener('change', () => {
        const cleaned = cleanTag(this.el.nameInput.value);
        this.el.nameInput.value = cleaned;
        if (this.cb.onChangePlayerName) this.cb.onChangePlayerName(cleaned);
      });
    }

    const lockerBtn = this.layer.querySelector('#apx-btn-locker');
    if (lockerBtn) {
      lockerBtn.addEventListener('click', () => {
        if (this.cb.onOpenLobby) this.cb.onOpenLobby();
      });
    }

    if (this.el.emoteBtn && this.el.emoteTray) {
      this.el.emoteBtn.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        this.el.emoteTray.classList.toggle('hidden');
      });
      this.el.emoteTray.querySelectorAll('.apx-emote-opt').forEach((btn) => {
        btn.addEventListener('pointerdown', (e) => {
          e.stopPropagation();
          const icon = btn.dataset.emote || '🔥';
          this.el.emoteBtn.textContent = icon;
          this.el.emoteTray.classList.add('hidden');
          if (this.cb.onSendEmote) this.cb.onSendEmote(icon);
        });
      });
    }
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

    // Slide-to-Swap across the 4-vehicle dock (drag thumb horizontally to scrub/swap without pinpoint taps!)
    const dock = this.el.vehDock;
    if (dock) {
      let dockPtrId = null;
      let lastDockVeh = null;
      const pickVehAtX = (clientX) => {
        const rect = dock.getBoundingClientRect();
        if (rect.width <= 0) return null;
        const t = Math.max(0, Math.min(0.999, (clientX - rect.left) / rect.width));
        const idx = Math.floor(t * VEHICLE_ORDER.length);
        return VEHICLE_ORDER[idx] || null;
      };
      dock.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        dockPtrId = e.pointerId;
        if (dock.setPointerCapture) {
          try {
            dock.setPointerCapture(e.pointerId);
          } catch {}
        }
        const veh = pickVehAtX(e.clientX);
        if (veh) {
          lastDockVeh = veh;
          this.cb.onSwapVehicle(veh);
        }
      });
      dock.addEventListener('pointermove', (e) => {
        if (dockPtrId === null || e.pointerId !== dockPtrId) return;
        e.stopPropagation();
        const veh = pickVehAtX(e.clientX);
        if (veh && veh !== lastDockVeh) {
          lastDockVeh = veh;
          this.cb.onSwapVehicle(veh);
        }
      });
      const endDock = (e) => {
        if (dockPtrId === null || e.pointerId !== dockPtrId) return;
        dockPtrId = null;
        lastDockVeh = null;
      };
      dock.addEventListener('pointerup', endDock);
      dock.addEventListener('pointercancel', endDock);
    }

    // Tappable Tactical Line Radar lanes -> instant swap to that lane's optimal ride!
    this.el.lanes.forEach((laneEl) => {
      if (!laneEl) return;
      laneEl.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        const opt = laneEl.dataset.optimalVeh;
        if (opt && this.cb.onSwapVehicle) {
          this.cb.onSwapVehicle(opt);
        }
      });
    });

    // Sleek Mobile Quick-Swap Pill (Tap = Smart Swap, Horizontal Swipe = Cycle Previous/Next Ride!)
    const qs = this.el.quickSwap;
    if (qs) {
      let qsPtrId = null;
      let qsStartX = 0;
      let qsSwiped = false;
      qs.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        qsPtrId = e.pointerId;
        qsStartX = e.clientX;
        qsSwiped = false;
      });
      qs.addEventListener('pointermove', (e) => {
        if (qsPtrId === null || e.pointerId !== qsPtrId || qsSwiped) return;
        const dx = e.clientX - qsStartX;
        if (Math.abs(dx) >= 24) {
          qsSwiped = true;
          const curIdx = VEHICLE_ORDER.indexOf(this._lastVehicle || 'board');
          const dir = dx > 0 ? 1 : -1;
          const nextVeh = VEHICLE_ORDER[(curIdx + dir + VEHICLE_ORDER.length) % VEHICLE_ORDER.length];
          if (this.cb.onSwapVehicle) this.cb.onSwapVehicle(nextVeh);
        }
      });
      const endQs = (e) => {
        if (qsPtrId === null || e.pointerId !== qsPtrId) return;
        qsPtrId = null;
        if (!qsSwiped) {
          if (this.cb.onSmartSwap) this.cb.onSmartSwap();
        }
      };
      qs.addEventListener('pointerup', endQs);
      qs.addEventListener('pointercancel', () => {
        qsPtrId = null;
      });
    }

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

  setSelectedStartVehicle(vehId) {
    this.selectedStartVehicle = vehId || 'board';
    this.layer.querySelectorAll('.apx-pick-card').forEach((b) => {
      b.classList.toggle('selected', b.dataset.pick === this.selectedStartVehicle);
    });
  }

  setSelectedMode(mode) {
    this.selectedMode = mode || 'mass32';
    this.layer.querySelectorAll('.apx-mode-btn').forEach((b) => {
      b.classList.toggle('selected', b.dataset.mode === this.selectedMode);
    });
  }

  setPlayerName(name) {
    if (this.el.nameInput) {
      this.el.nameInput.value = String(name || '').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 15);
    }
  }

  setMultiplayerStatus(info) {
    if (!this.el.mpChip || !this.el.mpText) return;
    if (!info || info.hidden) {
      this.el.mpChip.classList.add('hidden');
      return;
    }
    this.el.mpChip.classList.remove('hidden', 'connected', 'warn');
    if (info.status === 'connected') {
      this.el.mpChip.classList.add('connected');
      this.el.mpText.textContent = `${info.roomId} · ${info.humans}/${info.maxHumans} LIVE · COPY LINK`;
    } else if (info.status === 'connecting') {
      this.el.mpText.textContent = 'JOINING LIVE LOBBY…';
    } else if (info.status === 'copied') {
      this.el.mpChip.classList.add('connected');
      this.el.mpText.textContent = '✓ INVITE LINK COPIED!';
    } else {
      this.el.mpChip.classList.add('warn');
      this.el.mpText.textContent = 'WAKING SERVER · BOT PACK READY';
    }
  }

  updateLiveBoard(mp, game, isLiveMode) {
    if (!this.el.liveBoard || !this.el.emoteDock) return;
    const connected = Boolean(isLiveMode && mp && mp.status === 'connected');
    this.el.emoteDock.classList.toggle('hidden', !connected);
    if (!connected || !mp.topScores || mp.topScores.length === 0) {
      this.el.liveBoard.classList.add('hidden');
      return;
    }

    this.el.liveBoard.classList.remove('hidden');
    const zone = game && game.getZoneInfo ? game.getZoneInfo().zone : null;
    const zKing = zone && mp.zoneKings ? mp.zoneKings[zone.id] : null;
    if (this.el.lbZone) {
      this.el.lbZone.textContent = zKing ? `★ ${zKing.name}` : '';
    }

    const html = mp.topScores
      .slice(0, 3)
      .map((row, idx) => {
        const cls = row.isSelf ? 'apx-lb-row self' : 'apx-lb-row';
        const crown = idx === 0 && row.score >= 1000 ? '👑 ' : `${idx + 1}. `;
        return `<div class="${cls}"><span>${crown}${row.name}</span><b>${formatShortPts(row.score)}</b></div>`;
      })
      .join('');
    if (this._lastLbHtml !== html) {
      this._lastLbHtml = html;
      this.el.lbRows.innerHTML = html;
    }

    if (this.el.lbNemesis) {
      if (mp.nemesisName) {
        this.el.lbNemesis.classList.remove('hidden');
        this.el.lbNemesis.textContent = `⚔ NEMESIS: ${mp.nemesisName}`;
      } else {
        this.el.lbNemesis.classList.add('hidden');
      }
    }
  }

  setProgression(prog) {
    this.progression = prog || null;
    if (!prog) return;
    this.bestDist = Number(prog.bestDist) || 0;
    if (prog.bestScore > 0) {
      this.setBestScore(prog.bestScore);
    }
    this._renderTitleProgression();
  }

  _renderTitleProgression() {
    const prog = this.progression;
    if (!prog) return;

    // 1. Top Header Rank + XP Pill
    const info = prog.getRankInfo();
    this.el.titleRank.classList.remove('hidden');
    this.el.rankBadge.textContent = `R${info.rankNum}`;
    this.el.rankTitle.textContent = info.title;
    this.el.rankXp.textContent = info.isMax
      ? `${info.xp.toLocaleString()} XP · MAX`
      : `${info.xp.toLocaleString()} / ${info.nextXp.toLocaleString()} XP`;
    this.el.rankBar.style.width = `${Math.round(info.progress * 100)}%`;

    // 2. 4-Swatch Suit Livery Selector
    if (typeof prog.getLiveriesWithStatus === 'function') {
      const liveries = prog.getLiveriesWithStatus();
      this.el.liveryWrap.classList.remove('hidden');
      this.el.liveryRow.innerHTML = liveries
        .map((liv) => {
          const lockedCls = liv.unlocked ? '' : ' locked';
          const selCls = liv.selected ? ' selected' : '';
          const title = liv.unlocked ? liv.name : `${liv.name} (Unlocks at Rank ${liv.unlockRank})`;
          const jacket = liv.jacket || liv.jacketHex || '#ef3b24';
          const accent = liv.accent || liv.accentHex || '#ffffff';
          return `
            <button
              class="apx-livery-btn${lockedCls}${selCls}"
              data-livery="${liv.id}"
              title="${title}"
              style="--liv-a:${jacket};--liv-b:${accent}"
            >
              <span class="apx-liv-swatch"></span>
              ${liv.unlocked ? '' : `<span class="apx-liv-lock">${ICON_LOCK}<em>R${liv.unlockRank}</em></span>`}
            </button>
          `;
        })
        .join('');

      this.el.liveryRow.querySelectorAll('.apx-livery-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.livery;
          if (btn.classList.contains('locked')) {
            btn.classList.remove('shake');
            void btn.offsetWidth;
            btn.classList.add('shake');
            return;
          }
          const chosen = prog.selectLivery(id);
          if (chosen) {
            this._renderTitleProgression();
            if (this.cb.onSelectLivery) this.cb.onSelectLivery(chosen);
          }
        });
      });
    }

    // 3. Compact 3 Active Missions Preview Strip
    const missions = typeof prog.getActiveMissions === 'function' ? prog.getActiveMissions() : prog.activeMissions || [];
    if (missions.length > 0) {
      this.el.missionsStrip.classList.remove('hidden');
      this.el.missionsList.innerHTML = missions
        .slice(0, 3)
        .map(
          (m) => `
            <div class="apx-ms-chip" title="${m.label}">
              <span class="apx-ms-dot"></span>
              <span class="apx-ms-txt">${m.short || m.label}</span>
              <span class="apx-ms-xp">+${m.xpReward}</span>
            </div>
          `
        )
        .join('');
    }
  }

  flashLiveCallComplete(label = 'LIVE CALL COMPLETE!', reward = 0) {
    this._liveCallFlashT = 1.9;
    this._liveCallFlashText = String(label || 'LIVE CALL COMPLETE!').toUpperCase();
    this._liveCallFlashReward = reward > 0 ? `+${formatShortPts(reward)}` : 'DONE!';
  }

  _clearTrickFeed() {
    this.trickFeedItems = [];
    this._recentFeedNames = [];
    this._prevComboPts = 0;
    this._prevComboMult = 1;
    this._prevLastTrick = '';
    this._prevTricksLanded = 0;
    this._lastRadarFork = null;
    this._liveCallFlashT = 0;
    this._lastCompletedCallId = null;
    if (this.el.trickFeed) {
      this.el.trickFeed.innerHTML = '';
    }
    if (this.el.liveCall) {
      this.el.liveCall.classList.add('hidden');
      this.el.liveCall.classList.remove('done');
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
    this.trickFeedItems.push({ el: pill, ttl: isUber ? 2.8 : 2.0, fading: false });

    // Stack up to 2 recent trick pills cleanly (decluttered)
    while (this.trickFeedItems.length > 2) {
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

  setState(state, summary = null, isNewBest = false, progResult = null) {
    this.el.title.classList.toggle('hidden', state !== 'title');
    this.el.hud.classList.toggle('hidden', state !== 'play');
    this.el.pause.classList.toggle('hidden', state !== 'pause');
    this.el.results.classList.toggle('hidden', state !== 'results');

    if (state === 'results' || state === 'title') {
      this.toastTimer = 0;
      this.biomeBannerTimer = 0;
      if (this.el.toast) {
        this.el.toast.classList.add('hidden');
        this.el.toast.classList.remove('pop', 'big');
        this.el.toast.textContent = '';
      }
      if (this.el.biomeBanner) {
        this.el.biomeBanner.classList.add('hidden');
        this.el.biomeBanner.classList.remove('show', 'fade-out');
      }
    }

    if (state === 'play' || state === 'title' || state === 'results') {
      this._clearTrickFeed();
    }

    if (state === 'title' && this.progression) {
      this.bestDist = Number(this.progression.bestDist) || 0;
      this._renderTitleProgression();
    }

    if (state === 'results' && summary) {
      const posTag = summary.massDrop || summary.race
        ? ` · ${formatOrdinal(summary.racePos)} / ${summary.totalRiders}`
        : '';
      this.layer.querySelector('#apx-res-medal').textContent = summary.race
        ? `${summary.race.place === 1 ? 'RACE WON' : 'RACE'}${posTag}`
        : `${summary.medal} RUN${posTag}`;
      this._renderRaceResult(summary.race || null);
      this.layer.querySelector('#apx-res-score').textContent = summary.score.toLocaleString();
      this.layer.querySelector('#apx-res-newbest').classList.toggle('hidden', !isNewBest);
      this.layer.querySelector('#apx-res-dist').textContent = `${summary.distance.toLocaleString()} m`;
      this.layer.querySelector('#apx-res-combo').textContent = summary.bestCombo.toLocaleString();
      this.layer.querySelector('#apx-res-trick').textContent = summary.bestTrickName;
      this.layer.querySelector('#apx-res-swaps').textContent = String(summary.perfectSwaps);
      this.layer.querySelector('#apx-res-rings').textContent = String(summary.ringsPassed);
      this.layer.querySelector('#apx-res-crates').textContent = String(summary.cratesSmashed);

      const overtakes = summary.rivalsOvertaken ?? summary.overtakes ?? 0;
      const calls = summary.liveCallsCompleted ?? summary.liveCalls ?? 0;
      const ovEl = this.layer.querySelector('#apx-res-overtakes');
      const lcEl = this.layer.querySelector('#apx-res-calls');
      if (ovEl) ovEl.textContent = String(overtakes);
      if (lcEl) lcEl.textContent = String(calls);

      // Animated Rank & XP progression + Active Missions Progress
      if (progResult) {
        this._renderResultsProgression(progResult, summary);
      } else if (this.progression) {
        const info = this.progression.getRankInfo();
        const missionProgress =
          typeof this.progression.evaluateActiveMissions === 'function'
            ? this.progression.evaluateActiveMissions(summary)
            : [];
        this._renderResultsProgression(
          {
            xpGained: 0,
            prevRank: info,
            newRank: info,
            rankedUp: false,
            completedMissions: [],
            missionProgress,
            newlyUnlockedLiveries: [],
          },
          summary
        );
      } else {
        this.el.resProg.classList.add('hidden');
        this.el.resMissions.classList.add('hidden');
      }
    }
  }

  _renderRaceResult(race) {
    const el = this.el.resRace;
    if (!el) return;
    el.classList.toggle('hidden', !race);
    if (!race) return;
    const q = (id) => el.querySelector(id);
    q('#apx-rr-place').textContent = `${formatOrdinal(race.place)} / ${race.total}`;
    q('#apx-rr-time').textContent = formatRaceClock(race.time);
    let margin = race.marginLabel;
    if (race.place === 1 && race.gapBehind !== null) margin += ` · +${race.gapBehind.toFixed(1)} s`;
    else if (race.place > 1 && race.gapAhead !== null) margin += ` · ${race.gapAhead.toFixed(1)} s to ${race.aheadName}`;
    q('#apx-rr-margin').textContent = margin;
    q('#apx-rr-margin').classList.toggle('win', race.place === 1);
    q('#apx-rr-dp').textContent = `+${race.dropPoints} DP`;
    q('#apx-rr-dp').title = `${race.placementPts} placement + ${race.stylePts} style`;
    const winT = race.standings[0] ? race.standings[0].time : race.time;
    const rows = race.standings.slice();
    if (!rows.some((r) => r.isPlayer)) rows.push({ pos: race.place, name: 'YOU', isPlayer: true, time: race.time });
    q('#apx-rr-standings').innerHTML = rows
      .map((r) => {
        const cls = r.isPlayer ? 'you' : r.rivalId ? 'rival' : '';
        const t = r.pos === 1 ? formatRaceClock(r.time) : `+${(r.time - winT).toFixed(1)}`;
        return `<li class="${cls}"><span class="p">${r.pos}</span><span class="n">${escapeHtml(r.name)}</span><span class="t">${t}${r.finished === false ? '*' : ''}</span></li>`;
      })
      .join('');
    q('#apx-rr-rivals').innerHTML = race.rivals
      .map((r) => `<span class="${r.beat ? 'beat' : 'lost'}">${r.beat ? '✓' : '✗'} ${escapeHtml(r.name)}</span>`)
      .join('');
    q('#apx-rr-next').textContent = race.nextGoal;
  }

  _updateRaceBar(game) {
    const bar = this.el.raceBar;
    if (!bar) return;
    const on = Boolean(game.finishS) && !game.over;
    bar.classList.toggle('hidden', !on);
    if (!on) return;
    const pct = (s) => `${Math.max(0, Math.min(100, (100 * s) / game.finishS)).toFixed(2)}%`;
    this.el.raceFill.style.width = pct(game.s);
    // Dots: leader (gold) + named rivals, rebuilt only when the field changes
    const named = game.rivals.filter((r) => r.botTier === 'rival');
    let leader = null;
    for (const r of game.rivals) if (!leader || r.s > leader.s) leader = r;
    const key = `${named.map((r) => r.name).join(',')}|${game.seed}`;
    if (this._raceDotsKey !== key) {
      this._raceDotsKey = key;
      this.el.raceDots.innerHTML =
        '<span class="apx-race-dot lead" title="LEADER"></span>' +
        named.map((r) => `<span class="apx-race-dot rival" style="--c:${r.color}" title="${escapeHtml(r.name)}">${escapeHtml(r.name[0])}</span>`).join('') +
        '<span class="apx-race-dot you" title="YOU"></span>';
    }
    const dots = this.el.raceDots.children;
    if (dots.length >= named.length + 2) {
      const leadAhead = leader && leader.s > game.s;
      dots[0].style.left = pct(leader ? leader.s : 0);
      dots[0].style.display = leadAhead ? '' : 'none';
      named.forEach((r, i) => (dots[i + 1].style.left = pct(r.s)));
      dots[dots.length - 1].style.left = pct(game.s);
    }
    const left = Math.max(0, game.finishS - game.s);
    this.el.raceLabel.textContent = game.finished
      ? 'FINISHED'
      : game.finalStretch
        ? `FINAL STRETCH · ${(left / 1000).toFixed(1)} KM`
        : `${(left / 1000).toFixed(1)} KM TO GO`;
    bar.classList.toggle('final', Boolean(game.finalStretch));
  }

  _renderResultsProgression(res, summary = null) {
    const newRank = res.newRank;
    const prevRank = res.prevRank || newRank;
    if (!newRank) {
      this.el.resProg.classList.add('hidden');
      this.el.resMissions.classList.add('hidden');
      return;
    }

    this.el.resProg.classList.remove('hidden');
    this.el.resRankBadge.textContent = `R${newRank.rankNum}`;
    this.el.resRankTitle.textContent = newRank.title;
    this.el.resRankup.classList.toggle('hidden', !res.rankedUp);
    this.el.resProg.classList.toggle('ranked-up', Boolean(res.rankedUp));
    this.el.resXpGain.textContent = res.xpGained > 0 ? `+${Math.round(res.xpGained).toLocaleString()} XP` : 'RANK PROGRESS';
    this.el.resXpText.textContent = newRank.isMax
      ? `${newRank.xp.toLocaleString()} XP · MAX RANK`
      : `${newRank.xp.toLocaleString()} / ${newRank.nextXp.toLocaleString()} XP`;

    // Newly unlocked livery callout
    const unlocked = Array.isArray(res.newlyUnlockedLiveries) ? res.newlyUnlockedLiveries : [];
    if (unlocked.length > 0) {
      this.el.resUnlock.textContent = `★ UNLOCKED SUIT: ${unlocked.map((l) => l.name).join(', ')}`;
      this.el.resUnlock.classList.remove('hidden');
    } else {
      this.el.resUnlock.classList.add('hidden');
    }

    // Smooth animated XP bar fill
    const startPct = res.rankedUp ? 0 : Math.round((prevRank.progress || 0) * 100);
    const endPct = Math.round((newRank.progress || 0) * 100);
    this.el.resXpBar.style.transition = 'none';
    this.el.resXpBar.style.width = `${startPct}%`;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        this.el.resXpBar.style.transition = 'width 0.85s cubic-bezier(0.22, 1, 0.36, 1)';
        this.el.resXpBar.style.width = `${endPct}%`;
      });
    });

    // Active Missions Progress (both newly completed with +XP AND ongoing with progress bars!)
    let missions = Array.isArray(res.missionProgress) && res.missionProgress.length > 0 ? res.missionProgress : null;
    if (!missions && this.progression && typeof this.progression.evaluateActiveMissions === 'function') {
      const done = Array.isArray(res.completedMissions)
        ? res.completedMissions.map((m) => ({ ...m, current: m.target, progress: 1, completed: true }))
        : [];
      const ongoing = this.progression.evaluateActiveMissions(summary || {}).filter((m) => !done.some((d) => d.id === m.id));
      missions = [...done, ...ongoing].slice(0, 3);
    } else if (!missions && Array.isArray(res.completedMissions) && res.completedMissions.length > 0) {
      missions = res.completedMissions.map((m) => ({ ...m, current: m.target, progress: 1, completed: true }));
    }

    if (missions && missions.length > 0) {
      this.el.resMissions.classList.remove('hidden');
      this.el.resMissions.innerHTML = missions
        .slice(0, 3)
        .map((m) => {
          const isDone = Boolean(m.completed);
          const pct = isDone ? 100 : Math.round(Math.max(0, Math.min(1, Number(m.progress) || 0)) * 100);
          const nearCls = !isDone && pct >= 50 ? ' near' : '';
          const rightText = isDone ? `+${m.xpReward} XP!` : formatMissionRatio(m);
          return `
            <div class="apx-rm-item${isDone ? ' done' : ' ongoing'}${nearCls}">
              <div class="apx-rm-row">
                <span class="apx-rm-check">${isDone ? '✓' : '◎'}</span>
                <span class="apx-rm-label">${m.label}</span>
                <span class="apx-rm-xp">${rightText}</span>
              </div>
              <div class="apx-rm-track"><div class="apx-rm-bar" style="width:${pct}%"></div></div>
            </div>
          `;
        })
        .join('');
    } else {
      this.el.resMissions.classList.add('hidden');
      this.el.resMissions.innerHTML = '';
    }
  }

  showToast(text, accent = '#ffb800', big = false) {
    // Minimal HUD: no centre callout bar. Minor events (gates, shards, overtakes, pumps...) are already
    // conveyed by the combo pill, audio & particles; headline moments (big) become a small note in the
    // trick feed at the bottom right instead of a bar across the screen.
    if (!big || !text) return;
    this.pushFeedNote(text, accent);
  }

  /** A small event note in the trick feed (bottom right), styled apart from trick pills. */
  pushFeedNote(text, accent = '#ffb800') {
    if (!this.el.trickFeed) return;
    const upper = String(text).toUpperCase();
    if (this.trickFeedItems.some((it) => it.text === upper)) return;
    const pill = document.createElement('div');
    pill.className = 'apx-trick-pill note';
    pill.style.setProperty('--note-col', accent);
    const span = document.createElement('span');
    span.className = 'apx-tp-name';
    span.textContent = upper;
    pill.appendChild(span);
    this.el.trickFeed.appendChild(pill);
    this.trickFeedItems.push({ el: pill, ttl: 2.0, fading: false, text: upper });
    while (this.trickFeedItems.length > 2) {
      const oldest = this.trickFeedItems.shift();
      if (oldest && oldest.el && oldest.el.parentNode) oldest.el.parentNode.removeChild(oldest.el);
    }
  }

  /** Boss jump title card on the windup: number, name, what PRO and LEGEND pay. */
  showBossCard(ev) {
    const el = this.el;
    if (!el.bossCard) return;
    el.bossKicker.textContent = ev.finale ? 'FINALE · BOSS JUMP' : `BOSS JUMP ${ev.order} / ${ev.total}`;
    el.bossName.textContent = ev.name;
    el.bossCard.classList.toggle('finale', !!ev.finale);
    el.bossCard.classList.remove('hidden', 'show');
    void el.bossCard.offsetWidth;
    el.bossCard.classList.add('show');
    this.bossCardTimer = 2.6;
  }

  /** Big tier call on landing: ROOKIE / PRO! / LEGEND!! / APEX!!! or INTO THE CANYON. */
  showBossResult(ev) {
    const el = this.el;
    if (!el.bossResult) return;
    const label = ev.fell ? ev.failText || 'INTO THE CANYON' : ev.tier ? { ROOKIE: 'ROOKIE', PRO: 'PRO!', LEGEND: 'LEGEND!!', APEX: 'APEX!!!' }[ev.tier] : 'TOO SHORT';
    const sub = ev.points ? `+${ev.points.toLocaleString()}${ev.boost ? ' · SPEED BOOST' : ''}` : ev.tier === 'ROOKIE' ? 'MADE IT' : '';
    el.bossResult.innerHTML = `<b>${label}</b>${sub ? `<span>${sub}</span>` : ''}`;
    el.bossResult.dataset.tier = ev.fell || !ev.tier ? 'fail' : ev.tier.toLowerCase();
    el.bossResult.classList.remove('hidden', 'show');
    void el.bossResult.offsetWidth;
    el.bossResult.classList.add('show');
    this.bossResultTimer = 2.2;
  }

  /**
   * Boss windup gauge (plans/boss-jumps): your speed against your own cruise, with the ROOKIE,
   * PRO and LEGEND bands (and APEX on the finale). LEGEND and APEX also need a perfect pop.
   */
  _updateBossBand(boss) {
    const el = this.el;
    el.band.classList.toggle('boss', !!boss);
    if (!boss) {
      if (this._bossBandN) {
        el.bandTiers.innerHTML = '';
        el.bandTag.textContent = 'JUMP SPEED';
        el.bandZone.style.display = '';
        this._bossBandN = 0;
      }
      return;
    }
    // (the flight's landing gauge, FEEL 6.2, brings its own scale: the landing meter, 0 to 1)
    const min = boss.min ?? 0.85;
    const max = boss.max ?? 1.27;
    const pct = (r) => Math.max(0, Math.min(100, ((r - min) / (max - min)) * 100));
    if (this._bossBandN !== boss.n) {
      this._bossBandN = boss.n;
      el.band.classList.remove('hidden');
      el.bandZone.style.display = 'none';
      el.bandTag.textContent = boss.name;
      el.bandTiers.innerHTML = boss.bands
        .map((b, i) => {
          const end = i + 1 < boss.bands.length ? boss.bands[i + 1].at : max;
          return `<div class="apx-band-tier t-${b.tier.toLowerCase()}" style="left:${pct(b.at)}%;width:${pct(end) - pct(b.at)}%"></div>`;
        })
        .join('');
    }
    el.bandMark.style.left = `${pct(boss.ratio)}%`;
    el.band.dataset.state = boss.tier ? boss.tier.toLowerCase() : 'slow';
    el.bandState.textContent = boss.latched ? `${boss.tier} LINE` : !boss.tier ? 'PUSH' : boss.needsPop ? `${boss.tier} · POP!` : boss.tier;
  }

  showBiomeBanner(name, optimalId, customSub = null) {
    const veh = VEHICLES[optimalId];
    this.el.bbTitle.textContent = name;
    this.el.bbSub.textContent = customSub || `OPTIMAL RIDE: ${veh ? veh.name : 'ANY'} [Q]`;
    this.el.biomeBanner.classList.remove('hidden', 'show', 'fade-out');
    void this.el.biomeBanner.offsetWidth;
    this.el.biomeBanner.classList.add('show');
    this.biomeBannerTimer = 1.6;
  }

  update(game, dt) {
    // flight: the DEPLOY prompt (from 0.8 s after the apex until the suit opens)
    const showFlare = !!(game.fl && game.fl.phase === 'wing' && game.fl.flarePrompt && game.fl.flared == null);
    const showDeploy = !!(game.fl && game.fl.phase === 'float' && game.fl.prompt) || showFlare;
    if (showDeploy || this._deployEl) {
      if (!this._deployEl) {
        const d = document.createElement('div');
        d.className = 'apx-flight-deploy';
        d.textContent = 'TAP TO DEPLOY';
        d.style.cssText = 'position:absolute;left:50%;top:38%;transform:translate(-50%,-50%);font:900 clamp(22px,5vw,40px)/1 system-ui,sans-serif;letter-spacing:.08em;color:#fff36b;text-shadow:0 2px 0 #000,0 0 18px rgba(255,243,107,.8);pointer-events:none;transition:opacity .15s;opacity:0;z-index:30';
        this.layer.appendChild(d);
        this._deployEl = d;
      }
      if (showDeploy) this._deployEl.textContent = showFlare ? 'TAP TO FLARE' : 'TAP TO DEPLOY';
      this._deployEl.style.opacity = showDeploy ? '1' : '0';
    }
    if (this.el.bossBars) {
      this.el.bossBars.classList.toggle('on', !!(game.bossGauge || (game.bossAir && game.mode === 'air')));
      if (this.bossCardTimer > 0) {
        this.bossCardTimer -= dt;
        if (this.bossCardTimer <= 0) this.el.bossCard.classList.add('hidden');
      }
      if (this.bossResultTimer > 0) {
        this.bossResultTimer -= dt;
        if (this.bossResultTimer <= 0) this.el.bossResult.classList.add('hidden');
      }
    }
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.el.toast.classList.add('hidden');
    }

    // Live 3-Feature Strategic Fork Radar visibility check first so hints/banners never collide
    const up = game.course.getUpcomingFork(game.s);
    const radarVisible = Boolean(up && up.dist > -4 && up.dist < 110);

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

    // Score, Mass Drop Position, Distance, PB Pace, Shields, Shards
    this.el.score.textContent = Math.round(game.score).toLocaleString();
    if (this.el.racePos) {
      if (game.massDrop || game.finishS) {
        this.el.racePos.classList.remove('hidden');
        const pos = game.racePos || game.totalRiders;
        const tot = game.totalRiders || 32;
        this.el.racePos.textContent = `${formatOrdinal(pos)} / ${tot}`;
        this.el.racePos.classList.toggle('podium', pos <= 3);
        this.el.racePos.classList.toggle('leader', pos === 1);
      } else {
        this.el.racePos.classList.add('hidden');
      }
    }
    this.el.dist.textContent = `${Math.floor(game.s).toLocaleString()} m`;
    this._updateRaceBar(game);

    const bestDist = this.progression ? Number(this.progression.bestDist) || 0 : this.bestDist;
    if (this.el.pbPace) {
      const rem = Math.ceil(bestDist - game.s);
      const nearRecord = bestDist > 0 && (rem <= 250 && rem > -150);
      if (nearRecord) {
        this.el.pbPace.classList.remove('hidden');
        if (rem <= 0) {
          this.el.pbPace.textContent = '★ NEW RECORD!';
          this.el.pbPace.classList.add('record');
        } else {
          this.el.pbPace.textContent = `${Math.max(1, rem).toLocaleString()}m TO PB`;
          this.el.pbPace.classList.remove('record');
        }
      } else {
        this.el.pbPace.classList.add('hidden');
      }
    }

    this.el.shards.textContent = `REPAIR ${game.repairShards}/${PHYSICS.shardsForShield}`;
    this.el.shards.classList.toggle('hidden', game.shields >= 3 && game.repairShards === 0);
    const shieldEls = this.el.shields.children;
    for (let i = 0; i < shieldEls.length; i++) {
      shieldEls[i].classList.toggle('on', i < game.shields);
    }

    // Live Call Micro-Objective Pill
    if (this._liveCallFlashT > 0) {
      this._liveCallFlashT = Math.max(0, this._liveCallFlashT - dt);
    }
    const lc = game.liveCall || game.activeLiveCall || null;
    if (lc && (lc.completed || lc.done)) {
      const cid = lc.id || lc.title || lc.label || 'done';
      if (this._lastCompletedCallId !== cid) {
        this._lastCompletedCallId = cid;
        this.flashLiveCallComplete(lc.title || lc.label || 'LIVE CALL', lc.reward || lc.bonus || 0);
      }
    }
    if (this.el.liveCall) {
      if (this._liveCallFlashT > 0) {
        this.el.liveCall.classList.remove('hidden');
        this.el.liveCall.classList.add('done');
        this.el.lcBadge.textContent = '✓ DONE';
        this.el.lcText.textContent = this._liveCallFlashText;
        this.el.lcReward.textContent = this._liveCallFlashReward;
      } else if (lc && !lc.completed && !lc.done) {
        this.el.liveCall.classList.remove('hidden', 'done');
        const label = String(lc.title || lc.label || lc.text || 'LIVE CHALLENGE').toUpperCase();
        const progVal = lc.progress ?? lc.current;
        const targetVal = lc.target ?? lc.goal;
        const progStr =
          typeof progVal === 'number' && typeof targetVal === 'number' && targetVal > 0
            ? ` (${Math.min(Math.floor(progVal), targetVal)}/${targetVal})`
            : '';
        const rew = lc.reward ?? lc.bonus ?? 0;
        this.el.lcBadge.textContent = 'CALL';
        this.el.lcText.textContent = `${label}${progStr}`;
        this.el.lcReward.textContent = rew > 0 ? `+${formatShortPts(rew)}` : '';
      } else {
        this.el.liveCall.classList.add('hidden');
        this.el.liveCall.classList.remove('done');
      }
    }

    // Biome progress
    const bInfo = game.getBiomeInfo();
    this.el.biomeName.textContent = bInfo.biome.name;
    this.el.tierTag.textContent = `TIER ${bInfo.tier}`;
    this.el.biomeBar.style.width = `${Math.min(100, (bInfo.localS / (bInfo.length || TRACK.biomeLength)) * 100)}%`;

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
          laneEl.dataset.optimalVeh = feat.optimal || '';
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

    // (in the flight the race is the headline: the points pill and score sit smaller and quieter,
    // flight feel plan step 5)
    const inFlight = Boolean(game.fl && game.fl.phase === 'wing');
    if (inFlight !== this._ptsSmall) {
      this._ptsSmall = inFlight;
      for (const el of [this.el.combo, this.el.score]) {
        if (!el) continue;
        el.style.scale = inFlight ? '0.7' : '';
        el.style.opacity = inFlight ? '0.75' : '';
      }
    }
    // Live SSX Combo Pill + Manual / Butter / Wheelie Highlight
    const isManualing = Boolean(game.manualing);
    if (game.comboPts > 0 || isManualing) {
      this.el.combo.classList.remove('hidden');
      this.el.combo.classList.toggle('manualing', isManualing);
      if (this.el.manualTag) {
        this.el.manualTag.classList.toggle('hidden', !isManualing);
        if (isManualing) {
          const defaultMan =
            game.vehicle === 'bike' ? 'WHEELIE' : game.vehicle === 'ski' ? 'TAIL PRESS' : 'NOSE BUTTER';
          this.el.manualTag.textContent = String(game.manualName || defaultMan).toUpperCase();
        }
      }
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
            : isManualing
              ? `${this.el.manualTag ? this.el.manualTag.textContent : 'MANUAL'} CHAIN`
              : game.comboTricks[game.comboTricks.length - 1] || 'FLOW CHAIN';
      this.el.comboTrick.textContent = latestTrick;
      this.el.comboBar.style.width = `${Math.max(0, Math.min(100, (game.comboClock / PHYSICS.comboWindow) * 100))}%`;
    } else {
      this.el.combo.classList.add('hidden');
      this.el.combo.classList.remove('manualing');
      if (this.el.manualTag) this.el.manualTag.classList.add('hidden');
      this._prevComboMult = 1;
    }

    // SSX Tricky Vertical Glowing APEX Coil Meter
    const litRungs = Math.round(game.apex * 12);
    const isApexFull = game.apex >= 0.99;
    const isApexOn = game.apexActiveT > 0;
    this.el.apexMeter.classList.toggle('ready', isApexFull && !isApexOn);
    this.el.apexMeter.classList.toggle('active', isApexOn);
    this.el.apexLabel.textContent = isApexOn ? '2× PTS' : isApexFull ? '2× READY' : 'APEX';

    for (const rung of this.el.apexRungs) {
      const idx = Number(rung.dataset.idx);
      rung.classList.toggle('lit', idx < litRungs || isApexOn);
    }

    // 4-Vehicle Dock + Optimal Smart Swap Cue + Sleek Mobile Quick-Swap Pill
    this._lastVehicle = game.vehicle;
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

    if (this.el.quickSwap) {
      const targetId = showSwapPrompt
        ? rec
        : VEHICLE_ORDER[(VEHICLE_ORDER.indexOf(game.vehicle) + 1) % VEHICLE_ORDER.length];
      const tv = VEHICLES[targetId] || VEHICLES.board;
      this.el.quickSwap.classList.toggle('urgent', !!showSwapPrompt);
      this.el.quickSwap.style.setProperty('--qs-col', tv.color);
      if (this._lastQsTarget !== targetId) {
        this._lastQsTarget = targetId;
        this.el.qsIco.innerHTML = VEHICLE_ICONS[targetId] || '';
      }
      this.el.qsLbl.textContent = showSwapPrompt ? tv.short : `⇄ ${tv.short}`;
    }

    // Live Vehicle Signature Micro-Gauge (driven by game.getVehiclePassiveHud?.())
    if (this.el.vehPassive) {
      let vp = null;
      if (typeof game.getVehiclePassiveHud === 'function') {
        vp = game.getVehiclePassiveHud();
      } else {
        const vDef = VEHICLES[game.vehicle] || VEHICLES.board;
        if (game.vehicle === 'ski') {
          const cf = Math.max(0, Math.min(3, Math.floor(game.carveFlow || 0)));
          vp = { label: `CARVE FLOW ${cf}/3`, progress: cf / 3, color: vDef.color, active: cf > 0 };
        } else if (game.vehicle === 'bike') {
          const ramp = Math.max(0, Math.floor(game.smashRampage || game.cratesSmashed || 0));
          vp = {
            label: ramp > 0 ? `SMASH RAMPAGE ×${ramp}` : 'SMASH RAMPAGE',
            progress: Math.min(1, ramp / 4),
            color: vDef.color,
            active: ramp > 0,
          };
        } else if (game.vehicle === 'wing') {
          const flare = Math.max(0, Math.min(1, Number(game.diveFlareCharge ?? game.diveEnergy ?? 0)));
          vp = {
            label: `DIVE FLARE ${Math.round(flare * 100)}%`,
            progress: flare,
            color: vDef.color,
            active: flare > 0.05 || game.mode === 'air',
          };
        } else {
          const man = Boolean(game.manualing);
          const cf = Math.max(0, Math.min(3, Math.floor(game.carveFlow || 0)));
          vp = man
            ? { label: String(game.manualName || 'NOSE BUTTER').toUpperCase(), progress: 1, color: '#00e5ff', active: true }
            : { label: `CARVE FLOW ${cf}/3`, progress: cf / 3, color: vDef.color, active: cf > 0 };
        }
      }

      if (vp && vp.hidden !== true && (vp.label || vp.name || vp.title)) {
        const vDef = VEHICLES[game.vehicle] || VEHICLES.board;
        const rawLabel = String(vp.label || vp.name || vp.title).toUpperCase();
        const rawVal = vp.value ?? vp.valueText ?? vp.sub ?? vp.tag ?? '';
        let pct = Number(vp.progress ?? vp.fill ?? vp.ratio ?? vp.pct ?? 0);
        if (!Number.isFinite(pct)) pct = 0;
        if (pct > 1) pct = pct / 100;
        pct = Math.max(0, Math.min(1, pct));
        const col = vp.color || vp.accent || vDef.color || '#00e5ff';
        const isHot = Boolean(vp.active || vp.hot || vp.charged || vp.ready || pct >= 0.99);
        const relevant = isHot || pct > 0.02;

        this.el.vehPassive.classList.toggle('hidden', !relevant);
        this.el.vehPassive.classList.toggle('hot', isHot);
        this.el.vehPassive.style.setProperty('--vp-col', col);
        this.el.vpLabel.textContent = rawLabel;
        if (rawVal) {
          this.el.vpVal.textContent = String(rawVal).toUpperCase();
          this.el.vpVal.classList.remove('hidden');
        } else {
          this.el.vpVal.textContent = '';
          this.el.vpVal.classList.add('hidden');
        }
        this.el.vpBar.style.width = `${Math.round(pct * 100)}%`;
      } else {
        this.el.vehPassive.classList.add('hidden');
      }
    }

    for (const btn of this.el.vehBtns) {
      const id = btn.dataset.veh;
      btn.classList.toggle('active', id === game.vehicle);
      btn.classList.toggle('recommended', showSwapPrompt && id === rec);
    }

    // Riders Republic Speedometer + Nitro Boost Bar
    const kmh = Math.round((game.fl && game.fl.real ? game.fl.real : game.speed) * 2.75); // flight: real speed along the path
    this.el.speed.textContent = String(kmh);
    this.el.speed.classList.toggle('overdrive', game.boosting || isApexOn || kmh >= 160);
    this.el.boostBar.style.width = `${Math.round(game.boost * 100)}%`;
    this.el.boostWrap.classList.toggle('boosting', game.boosting || isApexOn);

    // Speed-check gauge on the windup before a big jump: where the speed sits against the band
    // the kicker is designed for (in the band = the speed-solved lip lands you on the sweet spot)
    const check = game.mode === 'ground' && game.course.speedCheckAt ? game.course.speedCheckAt(game.s) : null;
    const boss = game.bossGauge || game.flightGauge;
    if (this.el.band) this._updateBossBand(boss);
    if (this.el.band && !boss) {
      this.el.band.classList.toggle('hidden', !check);
      if (check) {
        const [lo, hi] = check.band;
        const min = lo - 14;
        const max = hi + 14;
        const pct = (v) => Math.max(0, Math.min(100, ((v - min) / (max - min)) * 100));
        this.el.bandZone.style.left = `${pct(lo)}%`;
        this.el.bandZone.style.width = `${pct(hi) - pct(lo)}%`;
        this.el.bandMark.style.left = `${pct(game.speed)}%`;
        const state = game.speed < lo ? 'slow' : game.speed > hi ? 'fast' : 'ok';
        this.el.band.dataset.state = state;
        this.el.bandState.textContent = state === 'slow' ? 'PUSH' : state === 'fast' ? 'CHECK' : 'LOCKED';
      }
    }

    // High-speed kinetic radial vignette
    const fastK = Math.max(0, Math.min(1, (game.speed - 45) / 38)) + (isApexOn ? 0.35 : 0);
    // (flight: the vignette reads RUSH, never the forward pace, FEEL 4.2 A)
    const rush = rushOf(game);
    this.el.speedVignette.style.opacity = String(rush !== null ? rushVignette(rush) + (isApexOn ? 0.1 : 0) : Math.min(0.85, fastK * 0.65));
    this.el.speedVignette.classList.toggle('apex', isApexOn);
  }
}
