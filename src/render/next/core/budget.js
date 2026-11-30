// APEX DROP next — per-category draw counters and the ?debug=budget overlay.
//
// Every renderable (or an ancestor group) carries userData.budget = '<category>' with a key
// from budgets.json categories_high. The counters wrap onBeforeRender / onBeforeShadow on
// visible meshes, so they report main-pass and shadow-pass draws per category. GL-level totals
// (all passes, post included) come from the harness hook in tools/visual/lib/harness.mjs.

export const CATEGORIES = [
  'sky',
  'vista',
  'terrainShell',
  'track',
  'scenery',
  'course',
  'localRider',
  'remoteRiders',
  'fx',
  'post',
  'legacyCourse',
  'legacyRiders',
  'legacyFx',
  'untagged',
];

export function tag(obj, category) {
  obj.userData.budget = category;
  return obj;
}

function categoryOf(obj) {
  let o = obj;
  while (o) {
    if (o.userData && o.userData.budget) return o.userData.budget;
    o = o.parent;
  }
  return 'untagged';
}

export class BudgetCounters {
  constructor() {
    this.main = {};
    this.shadow = {};
    this.trisMain = {};
    this.untaggedNames = new Set();
    this.reset();
  }

  reset() {
    for (const c of CATEGORIES) {
      this.main[c] = 0;
      this.shadow[c] = 0;
      this.trisMain[c] = 0;
    }
  }

  /** Attach counters to every renderable under root (idempotent). Debug/harness only. */
  instrument(root) {
    const self = this;
    root.traverse((o) => {
      if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return;
      if (o.userData.__budgetHooked) return;
      o.userData.__budgetHooked = true;
      const prevR = o.onBeforeRender;
      const prevS = o.onBeforeShadow;
      o.onBeforeRender = function (r, sc, cam, geo, mat, grp) {
        const c = categoryOf(this);
        self.main[c] = (self.main[c] || 0) + 1;
        if (c === 'untagged') self.untaggedNames.add(this.name || this.type);
        const full = geo.index ? geo.index.count : geo.attributes.position ? geo.attributes.position.count : 0;
        const idx = Math.min(full, geo.drawRange.count); // merged layers draw a sub-range (WS4)
        const inst = this.isInstancedMesh ? this.count : 1;
        self.trisMain[c] = (self.trisMain[c] || 0) + (idx / 3) * inst;
        if (prevR) prevR.call(this, r, sc, cam, geo, mat, grp);
      };
      o.onBeforeShadow = function (...a) {
        const c = categoryOf(this);
        self.shadow[c] = (self.shadow[c] || 0) + 1;
        if (prevS) prevS.apply(this, a);
      };
    });
  }

  snapshot() {
    const out = {};
    for (const c of CATEGORIES) {
      if (this.main[c] || this.shadow[c]) {
        out[c] = { main: this.main[c], shadow: this.shadow[c], tris: Math.round(this.trisMain[c]) };
      }
    }
    return out;
  }
}

/** Small fixed overlay listing per-category draws, enabled with ?debug=budget. */
export function createBudgetOverlay() {
  const el = document.createElement('pre');
  el.style.cssText =
    'position:fixed;left:8px;top:8px;z-index:99999;margin:0;padding:6px 8px;background:rgba(0,0,0,.7);' +
    'color:#9ff;font:11px/1.3 monospace;pointer-events:none;white-space:pre';
  document.body.appendChild(el);
  return {
    show(snapshot, info, extra = '') {
      const lines = Object.entries(snapshot).map(
        ([k, v]) => `${k.padEnd(13)} ${String(v.main).padStart(4)} ${String(v.shadow).padStart(4)} ${String(Math.round(v.tris / 1000)).padStart(5)}k`
      );
      el.textContent =
        `category      main shdw  tris\n${lines.join('\n')}\n` +
        `renderer.info calls ${info.render.calls} tris ${info.render.triangles} progs ${info.programs ? info.programs.length : '?'}\n${extra}`;
    },
  };
}
