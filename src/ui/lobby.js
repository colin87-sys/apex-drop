// APEX DROP — AAA Glassmorphic 3D 4-Slot Modular Character Customization Lobby UI
// Inspired by Riders Republic, Fortnite & Shopify BFCM Skate (10×10×10×10 × 8 × 4 = 320,000 combos).

import {
  BOTTOMS as BASE_BOTTOMS,
  COLOURWAYS,
  FEET as BASE_FEET,
  HEADGEAR as BASE_HEADGEAR,
  OUTFIT_SETS as BASE_OUTFIT_SETS,
  TOPS as BASE_TOPS,
  findMatchingOutfitSet as baseFindMatchingOutfitSet,
  getBottom as baseGetBottom,
  getColourway,
  getFeet as baseGetFeet,
  getHeadgear as baseGetHeadgear,
  getOutfitSet as baseGetOutfitSet,
  getTop as baseGetTop,
  normalizeOutfit,
  randomWackyOutfit,
  saveOutfit,
} from '../meta/customization.js';
import { toyLabel, toyRidersEnabled } from '../render/toy/catalog.js';

// Toy riders rename some sets and pieces (same ids); everything the lobby shows goes through this.
const TOY_ON = toyRidersEnabled();
const L = (x) => toyLabel(x, TOY_ON);
const OUTFIT_SETS = BASE_OUTFIT_SETS.map(L);
const HEADGEAR = BASE_HEADGEAR.map(L);
const TOPS = BASE_TOPS.map(L);
const BOTTOMS = BASE_BOTTOMS.map(L);
const FEET = BASE_FEET.map(L);
const findMatchingOutfitSet = (o) => L(baseFindMatchingOutfitSet(o));
const getOutfitSet = (id) => L(baseGetOutfitSet(id));
const getHeadgear = (id) => L(baseGetHeadgear(id));
const getTop = (id) => L(baseGetTop(id));
const getBottom = (id) => L(baseGetBottom(id));
const getFeet = (id) => L(baseGetFeet(id));
import { VEHICLE_ORDER, VEHICLES } from '../sim/constants.js';

const VEHICLE_ICONS = {
  board: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><rect x="9" y="3" width="10" height="22" rx="5"/><line x1="10" y1="10" x2="18" y2="10"/><line x1="10" y1="18" x2="18" y2="18"/></svg>`,
  ski: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M10 4v19M18 4v19M8 7l2-3 2 3M16 7l2-3 2 3"/></svg>`,
  bike: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="7" cy="19" r="4.5"/><circle cx="21" cy="19" r="4.5"/><path d="M7 19l5-8h6l3 8M12 11l-2-3h3M18 11l1-4h3"/></svg>`,
  wing: `<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 5l11 9-5 9-6-4-6 4-5-9 11-9z"/><path d="M14 5v14"/></svg>`,
};

const HEADGEAR_ICONS = {
  head_pro_helmet: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 13a8 8 0 0 1 16 0v3a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-3z"/><path d="M6 12h12v3H6z"/></svg>`,
  head_bear_beanie: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="7" r="2.5"/><path d="M5 14a7 7 0 0 1 14 0v4H5v-4z"/><line x1="4" y1="18" x2="20" y2="18"/></svg>`,
  head_marshmello: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="5" y="4" width="14" height="16" rx="2"/><path d="M2 10v4m20-4v4M8 12h1l1-2 2 5 2-6 1 3h1"/></svg>`,
  head_shark: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l3 5h4a2 2 0 0 1 2 2v5l-3 4H6l-3-4v-5a2 2 0 0 1 2-2h4l3-5z"/><path d="M7 14l2 2 2-2 2 2 2-2 2 2"/></svg>`,
  head_cat_cyber: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 10V4l4.5 3.5h5L19 4v6a7 7 0 0 1-14 0z"/><path d="M7 13h10"/></svg>`,
  head_crt_tv: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M9 3l3 4 3-4"/><rect x="6" y="10" width="9" height="7" rx="1"/><circle cx="18" cy="12" r="1"/></svg>`,
  head_yeti_horned: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 14a6 6 0 0 1 12 0v4H6v-4z"/><path d="M6 10c-2-2-2.5-5-1-7 1 2 2.5 3 4 3.5M18 10c2-2 2.5-5 1-7-1 2-2.5 3-4 3.5"/><path d="M9 14h2M13 14h2"/></svg>`,
  head_viking: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 15a6 6 0 0 1 12 0v3H6v-3z"/><path d="M6 12C3 11 2 8 3 5c1 2 2.5 3 4.5 3.5M18 12c3-1 4-4 3-7-1 2-2.5 3-4.5 3.5"/></svg>`,
  head_oni_samurai: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 14a7 7 0 0 1 14 0l2 3-3 2H6l-3-2 2-3z"/><path d="M12 3l-2 4h4l-2-4z"/><path d="M9 14h6"/></svg>`,
  head_crown_flame: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 18l1.5-10 4.5 4 2-6 2 6 4.5-4L20 18H4z"/><line x1="5" y1="20" x2="19" y2="20"/></svg>`,
};

const SLOT_ICONS = {
  top: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4l4 2 4-2 5 4-2.5 4-2.5-1.5V20H8v-9.5L5.5 12 3 8l5-4z"/></svg>`,
  bottom: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4h12l1 16h-5l-2-9-2 9H5L6 4z"/><line x1="6" y1="8" x2="18" y2="8"/></svg>`,
  feet: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 6h5v7l7 2a3 3 0 0 1 2 2.8V19H5V6z"/><line x1="5" y1="16" x2="19" y2="16"/></svg>`,
};

const SET_CATEGORY_ICONS = {
  HUMAN: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="7" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>`,
  CYBER: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="7" width="14" height="12" rx="2"/><path d="M12 3v4M9 12h.01M15 12h.01M9 16h6"/></svg>`,
  WACKY: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l2.6 5.4L20.5 8l-4.2 4.1 1 5.9L12 15.2 6.7 18l1-5.9L3.5 8l5.9-.6L12 2z"/></svg>`,
};

const TABS = [
  { id: 'sets', label: 'SETS', count: OUTFIT_SETS.length },
  { id: 'head', label: 'HEAD', count: HEADGEAR.length },
  { id: 'top', label: 'TOP', count: TOPS.length },
  { id: 'bottom', label: 'BOTTOM', count: BOTTOMS.length },
  { id: 'feet', label: 'FEET', count: FEET.length },
  { id: 'style', label: 'STYLE', count: COLOURWAYS.length },
  { id: 'vehicle', label: 'VEHICLE', count: VEHICLE_ORDER.length },
];

const LEGACY_TAB_MAP = {
  archetype: 'sets',
  headgear: 'head',
  colourway: 'style',
};

export class CharacterLobbyUI {
  constructor(root, options = {}) {
    this.root = root;
    this.cb = options.callbacks || options || {};
    this.outfit = normalizeOutfit(options.outfit);
    this.vehicle = options.vehicle || 'board';
    this.activeTab = 'sets';
    this.visible = false;

    this._buildDom();
    this._renderAll();
  }

  _buildDom() {
    this.el = document.createElement('div');
    this.el.id = 'apx-lobby';
    this.el.className = 'apx-lobby hidden';
    this.el.innerHTML = `
      <!-- TOP-LEFT: Back Button + Live Character Showcase Nameplate -->
      <div class="apx-lobby-stage-hud">
        <button type="button" id="apx-lobby-back" class="apx-lobby-back">
          <span class="apx-lobby-back-arr">←</span>
          <span>TITLE</span>
        </button>

        <div class="apx-lobby-nameplate" id="apx-lobby-nameplate">
          <div class="apx-lobby-np-badges">
            <span id="apx-lobby-cat-badge" class="apx-lobby-badge">HUMAN</span>
            <span id="apx-lobby-cw-badge" class="apx-lobby-badge subtle">ALPINE RED</span>
          </div>
          <div id="apx-lobby-arch-name" class="apx-lobby-np-title">ALPINE PRO</div>
          <div id="apx-lobby-sub-line" class="apx-lobby-np-sub">SUMMIT GOGGLES · ALPINE SHELL</div>
          <div id="apx-lobby-mix-line" class="apx-lobby-np-mix">ALPINE PANTS · SNOW BOOTS · SNOWBOARD</div>
        </div>
      </div>

      <!-- BOTTOM-LEFT: Subtle 360 Orbit Hint -->
      <div class="apx-lobby-orbit-hint">
        <span class="apx-orbit-ico">⟲</span>
        <span>DRAG STAGE TO ROTATE 360°</span>
      </div>

      <!-- RIGHT-SIDE AAA GLASSMORPHIC CUSTOMIZATION PANEL -->
      <aside class="apx-lobby-panel" id="apx-lobby-panel" aria-label="Rider Customization Locker">
        <div class="apx-lobby-header">
          <div class="apx-lobby-title-wrap">
            <span class="apx-lobby-kicker">RIDER LOCKER · 320K COMBOS</span>
            <h2 class="apx-lobby-heading">CUSTOMIZE</h2>
          </div>
          <button type="button" id="apx-lobby-wacky" class="apx-lobby-wacky-btn" title="Mix & match random Head, Top, Bottom, Feet & Style!">
            <span class="apx-wacky-dice">🎲</span>
            <span>GO WACKY</span>
          </button>
        </div>

        <div class="apx-lobby-tabs" id="apx-lobby-tabs" role="tablist">
          ${TABS.map(
            (t) => `
              <button
                type="button"
                role="tab"
                class="apx-lobby-tab${t.id === this.activeTab ? ' active' : ''}"
                data-tab="${t.id}"
                aria-selected="${t.id === this.activeTab ? 'true' : 'false'}"
              ><span class="apx-tab-lbl">${t.label}</span><span class="apx-tab-cnt">${t.count}</span></button>
            `
          ).join('')}
        </div>

        <div class="apx-lobby-body" id="apx-lobby-body"></div>

        <div class="apx-lobby-footer">
          <div class="apx-lobby-summary" id="apx-lobby-summary"></div>
          <button type="button" id="apx-lobby-dropin" class="apx-primary-btn apx-lobby-dropin-btn">
            DROP IN &nbsp;▶
          </button>
        </div>
      </aside>
    `;

    this.root.appendChild(this.el);

    this.refs = {
      backBtn: this.el.querySelector('#apx-lobby-back'),
      wackyBtn: this.el.querySelector('#apx-lobby-wacky'),
      dropInBtn: this.el.querySelector('#apx-lobby-dropin'),
      tabsWrap: this.el.querySelector('#apx-lobby-tabs'),
      body: this.el.querySelector('#apx-lobby-body'),
      summary: this.el.querySelector('#apx-lobby-summary'),
      catBadge: this.el.querySelector('#apx-lobby-cat-badge'),
      cwBadge: this.el.querySelector('#apx-lobby-cw-badge'),
      archName: this.el.querySelector('#apx-lobby-arch-name'),
      subLine: this.el.querySelector('#apx-lobby-sub-line'),
      mixLine: this.el.querySelector('#apx-lobby-mix-line'),
    };

    this._bindEvents();
  }

  _bindEvents() {
    this.refs.backBtn.addEventListener('click', () => {
      if (this.cb.onClose) this.cb.onClose();
    });

    this.refs.dropInBtn.addEventListener('click', () => {
      if (this.cb.onDropIn) this.cb.onDropIn(this.vehicle);
    });

    this.refs.wackyBtn.addEventListener('click', () => {
      const next = randomWackyOutfit();
      this.outfit = saveOutfit(next);
      this._renderAll();
      if (this.cb.onOutfitChange) this.cb.onOutfitChange({ ...this.outfit }, true);
    });

    this.refs.tabsWrap.addEventListener('click', (e) => {
      const btn = e.target.closest('.apx-lobby-tab');
      if (!btn) return;
      const tab = btn.dataset.tab;
      if (tab && tab !== this.activeTab) {
        this.activeTab = tab;
        this._renderTabs();
        this._renderGrid();
      }
    });

    this.refs.body.addEventListener('click', (e) => {
      const card = e.target.closest('[data-item-id]');
      if (!card) return;
      const itemId = card.dataset.itemId;
      const kind = card.dataset.itemKind;

      if (kind === 'set') {
        const set = getOutfitSet(itemId);
        this.outfit = saveOutfit({
          ...this.outfit,
          head: set.head,
          headgear: set.head,
          top: set.top,
          bottom: set.bottom,
          feet: set.feet,
          colourway: set.colourway,
        });
        this._renderAll();
        if (this.cb.onOutfitChange) this.cb.onOutfitChange({ ...this.outfit }, false);
      } else if (kind === 'head') {
        this.outfit = saveOutfit({ ...this.outfit, head: itemId, headgear: itemId });
        this._renderAll();
        if (this.cb.onOutfitChange) this.cb.onOutfitChange({ ...this.outfit }, false);
      } else if (kind === 'top') {
        this.outfit = saveOutfit({ ...this.outfit, top: itemId });
        this._renderAll();
        if (this.cb.onOutfitChange) this.cb.onOutfitChange({ ...this.outfit }, false);
      } else if (kind === 'bottom') {
        this.outfit = saveOutfit({ ...this.outfit, bottom: itemId });
        this._renderAll();
        if (this.cb.onOutfitChange) this.cb.onOutfitChange({ ...this.outfit }, false);
      } else if (kind === 'feet') {
        this.outfit = saveOutfit({ ...this.outfit, feet: itemId });
        this._renderAll();
        if (this.cb.onOutfitChange) this.cb.onOutfitChange({ ...this.outfit }, false);
      } else if (kind === 'style') {
        this.outfit = saveOutfit({ ...this.outfit, colourway: itemId });
        this._renderAll();
        if (this.cb.onOutfitChange) this.cb.onOutfitChange({ ...this.outfit }, false);
      } else if (kind === 'vehicle') {
        this.vehicle = itemId;
        this._renderAll();
        if (this.cb.onVehicleChange) this.cb.onVehicleChange(itemId);
      }
    });
  }

  setVisible(visible) {
    this.visible = Boolean(visible);
    this.el.classList.toggle('hidden', !this.visible);
    if (this.visible) {
      this._renderAll();
    }
  }

  setState(outfit, vehicle) {
    if (outfit) this.outfit = normalizeOutfit(outfit);
    if (vehicle) this.vehicle = vehicle;
    this._renderAll();
  }

  setTab(tabId) {
    const resolved = LEGACY_TAB_MAP[tabId] || tabId;
    if (TABS.some((t) => t.id === resolved)) {
      this.activeTab = resolved;
      this._renderTabs();
      this._renderGrid();
    }
  }

  _renderAll() {
    this._renderNameplate();
    this._renderTabs();
    this._renderGrid();
    this._renderSummary();
  }

  _renderNameplate() {
    const matchedSet = findMatchingOutfitSet(this.outfit);
    const head = getHeadgear(this.outfit.head);
    const top = getTop(this.outfit.top);
    const bottom = getBottom(this.outfit.bottom);
    const feet = getFeet(this.outfit.feet);
    const cw = getColourway(this.outfit.colourway);
    const veh = VEHICLES[this.vehicle] || VEHICLES.board;

    if (matchedSet) {
      this.refs.catBadge.textContent = matchedSet.category;
      this.refs.catBadge.className = `apx-lobby-badge cat-${matchedSet.category.toLowerCase()}`;
      this.refs.archName.textContent = matchedSet.name;
    } else {
      this.refs.catBadge.textContent = 'CUSTOM MIX';
      this.refs.catBadge.className = 'apx-lobby-badge cat-custom';
      this.refs.archName.textContent = 'CUSTOM MIX';
    }

    this.refs.cwBadge.textContent = cw.name;
    this.refs.cwBadge.style.setProperty('--cw-dot', cw.primary);
    this.refs.subLine.textContent = `${head.name} · ${top.name}`;
    this.refs.mixLine.textContent = `${bottom.name} · ${feet.name} · ${veh.name.toUpperCase()}`;
  }

  _renderTabs() {
    this.refs.tabsWrap.querySelectorAll('.apx-lobby-tab').forEach((btn) => {
      const isActive = btn.dataset.tab === this.activeTab;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });
  }

  _renderSlotHeader(label, activeIndex, total, activeName) {
    const idxDisplay = activeIndex >= 0 ? `${activeIndex + 1} / ${total}` : `MIX · ${total}`;
    return `
      <div class="apx-lobby-slot-bar">
        <span class="apx-slot-bar-lbl">${label}</span>
        <span class="apx-slot-bar-val">${activeName}</span>
        <span class="apx-slot-bar-cnt">${idxDisplay}</span>
      </div>
    `;
  }

  _renderWearableGrid(kind, items, activeId, iconFn) {
    const activeIdx = items.findIndex((x) => x.id === activeId);
    const activeItem = items[activeIdx] || items[0];
    const headerHtml = this._renderSlotHeader(kind.toUpperCase(), activeIdx, items.length, activeItem.name);

    return `
      ${headerHtml}
      <div class="apx-lobby-grid cols-2">
        ${items
          .map((item) => {
            const sel = activeId === item.id;
            const kindClass = item.wacky ? 'cat-wacky' : 'cat-human';
            const kindLabel = item.wacky ? 'WACKY' : 'PRO';
            return `
              <button
                type="button"
                class="apx-lobby-card${sel ? ' selected' : ''}"
                data-item-kind="${kind}"
                data-item-id="${item.id}"
                style="--card-accent:${item.wacky ? '#ff2e93' : '#00e5ff'}"
              >
                <div class="apx-lc-top">
                  <span class="apx-lc-pill ${kindClass}">${kindLabel}</span>
                  ${sel ? '<span class="apx-lc-check">✓</span>' : ''}
                </div>
                <div class="apx-lc-ico-row">
                  <span class="apx-lc-ico">${iconFn(item)}</span>
                  <div class="apx-lc-text">
                    <div class="apx-lc-name">${item.name}</div>
                    <div class="apx-lc-tag">${item.tag}</div>
                  </div>
                </div>
              </button>
            `;
          })
          .join('')}
      </div>
    `;
  }

  _renderGrid() {
    const tab = this.activeTab;

    if (tab === 'sets') {
      const matchedSet = findMatchingOutfitSet(this.outfit);
      const matchedIdx = matchedSet ? OUTFIT_SETS.findIndex((s) => s.id === matchedSet.id) : -1;
      const headerHtml = this._renderSlotHeader(
        'FULL SETS',
        matchedIdx,
        OUTFIT_SETS.length,
        matchedSet ? matchedSet.name : 'CUSTOM MIX'
      );

      const groups = ['HUMAN', 'CYBER', 'WACKY'];
      this.refs.body.innerHTML =
        headerHtml +
        groups
          .map((cat) => {
            const items = OUTFIT_SETS.filter((s) => s.category === cat);
            if (items.length === 0) return '';
            return `
              <div class="apx-lobby-group">
                <div class="apx-lobby-group-hdr">
                  <span class="apx-lobby-group-pill cat-${cat.toLowerCase()}">${cat}</span>
                </div>
                <div class="apx-lobby-grid cols-2">
                  ${items
                    .map((s) => {
                      const sel = matchedSet?.id === s.id;
                      const defCw = getColourway(s.colourway);
                      return `
                        <button
                          type="button"
                          class="apx-lobby-card${sel ? ' selected' : ''}"
                          data-item-kind="set"
                          data-item-id="${s.id}"
                          style="--card-accent:${s.swatch || defCw.primary}"
                        >
                          <div class="apx-lc-top">
                            <span class="apx-lc-pill cat-${s.category.toLowerCase()}">${s.category}</span>
                            ${sel ? '<span class="apx-lc-check">✓</span>' : ''}
                          </div>
                          <div class="apx-lc-ico-row">
                            <span class="apx-lc-ico">${HEADGEAR_ICONS[s.head] || SET_CATEGORY_ICONS[s.category] || ''}</span>
                            <div class="apx-lc-text">
                              <div class="apx-lc-name">${s.name}</div>
                              <div class="apx-lc-tag">${s.tag}</div>
                            </div>
                          </div>
                        </button>
                      `;
                    })
                    .join('')}
                </div>
              </div>
            `;
          })
          .join('');
      return;
    }

    if (tab === 'head') {
      this.refs.body.innerHTML = this._renderWearableGrid(
        'head',
        HEADGEAR,
        this.outfit.head,
        (h) => HEADGEAR_ICONS[h.id] || ''
      );
      return;
    }

    if (tab === 'top') {
      this.refs.body.innerHTML = this._renderWearableGrid(
        'top',
        TOPS,
        this.outfit.top,
        () => SLOT_ICONS.top
      );
      return;
    }

    if (tab === 'bottom') {
      this.refs.body.innerHTML = this._renderWearableGrid(
        'bottom',
        BOTTOMS,
        this.outfit.bottom,
        () => SLOT_ICONS.bottom
      );
      return;
    }

    if (tab === 'feet') {
      this.refs.body.innerHTML = this._renderWearableGrid(
        'feet',
        FEET,
        this.outfit.feet,
        () => SLOT_ICONS.feet
      );
      return;
    }

    if (tab === 'style') {
      const cwIdx = COLOURWAYS.findIndex((c) => c.id === this.outfit.colourway);
      const activeCw = COLOURWAYS[cwIdx] || COLOURWAYS[0];
      const headerHtml = this._renderSlotHeader('COLOURWAY', cwIdx, COLOURWAYS.length, activeCw.name);

      this.refs.body.innerHTML = `
        ${headerHtml}
        <div class="apx-lobby-grid cols-2">
          ${[...COLOURWAYS].sort((a, b) => Number(Boolean(b.signature)) - Number(Boolean(a.signature))).map((c) => {
            const sel = this.outfit.colourway === c.id;
            return `
              <button
                type="button"
                class="apx-lobby-card apx-swatch-card${sel ? ' selected' : ''}"
                data-item-kind="style"
                data-item-id="${c.id}"
                style="--card-accent:${c.primary};--sw-a:${c.primary};--sw-b:${c.secondary};--sw-c:${c.accent};--sw-e:${c.emissive}"
              >
                <div class="apx-swatch-bar">
                  <span class="apx-sw-seg a"></span>
                  <span class="apx-sw-seg b"></span>
                  <span class="apx-sw-seg c"></span>
                  <span class="apx-sw-glow" title="Emissive Glow"></span>
                </div>
                <div class="apx-lc-row">
                  <span class="apx-lc-name">${c.name}</span>
                  ${sel ? '<span class="apx-lc-check">✓</span>' : ''}
                </div>
              </button>
            `;
          }).join('')}
        </div>
      `;
      return;
    }

    if (tab === 'vehicle') {
      const vIdx = VEHICLE_ORDER.indexOf(this.vehicle);
      const activeVeh = VEHICLES[this.vehicle] || VEHICLES.board;
      const headerHtml = this._renderSlotHeader('VEHICLE', vIdx, VEHICLE_ORDER.length, activeVeh.name.toUpperCase());

      this.refs.body.innerHTML = `
        ${headerHtml}
        <div class="apx-lobby-grid cols-1">
          ${VEHICLE_ORDER.map((id) => {
            const v = VEHICLES[id];
            const sel = this.vehicle === id;
            return `
              <button
                type="button"
                class="apx-lobby-card apx-veh-lobby-card${sel ? ' selected' : ''}"
                data-item-kind="vehicle"
                data-item-id="${id}"
                style="--card-accent:${v.color}"
              >
                <div class="apx-vl-ico">${VEHICLE_ICONS[id]}</div>
                <div class="apx-vl-meta">
                  <div class="apx-lc-name">${v.name.toUpperCase()}</div>
                  <div class="apx-lc-tag">${v.tagline}</div>
                </div>
                ${sel ? '<span class="apx-lc-check">✓</span>' : `<span class="apx-vl-key">${v.key}</span>`}
              </button>
            `;
          }).join('')}
        </div>
      `;
    }
  }

  _renderSummary() {
    const cw = getColourway(this.outfit.colourway);
    const head = getHeadgear(this.outfit.head);
    const top = getTop(this.outfit.top);
    this.refs.summary.innerHTML = `
      <span class="apx-sum-dot" style="background:${cw.primary};box-shadow:0 0 10px ${cw.emissive}"></span>
      <span class="apx-sum-txt">${head.name} · ${top.name} · ${cw.name}</span>
    `;
  }
}
