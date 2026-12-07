// The map menu: every map as a card on the left, the chosen map's spawn points on the right. Opened from the title's map
// chip and from the pause menu's EXIT TO MAPS.
//   - a tap on the map you are on lists its spawns; a tap on a spawn drops you in there (the run starts or restarts).
//   - a tap on another map shows RIDE <MAP>: that loads it (a page reload: every park module caches its map at load), and
//     the menu opens again there on its spawn list (game.js), when it has more than one.
// It lists whatever src/park/map.js MAPS holds and whatever spawns src/park/spawnList.js gives, so a new map needs no work here.
// Built on open and removed on close: no DOM nodes or frames while riding.
const CSS = `
#mapmenu { position: fixed; inset: 0; z-index: 25; background: rgba(27,31,59,0.72); display: flex; align-items: center; justify-content: center;
  font-family: system-ui, sans-serif; touch-action: none; -webkit-tap-highlight-color: transparent; user-select: none; -webkit-user-select: none; }
#mapmenu .mm { background: #1B1F3B; color: #fff; width: min(760px, 94vw); max-height: 92vh; box-sizing: border-box; padding: 12px 14px 14px; border-top: 4px solid #FFC21A;
  display: grid; grid-template-columns: minmax(170px, 0.9fr) 1.3fr; grid-template-rows: auto 1fr; gap: 10px 14px; }
#mapmenu header { grid-column: 1 / -1; display: flex; align-items: center; gap: 10px; }
#mapmenu h2 { margin: 0; flex: 1; font: 26px/1 "JJ Spray", system-ui, sans-serif; color: #FFC21A; letter-spacing: 1px; }
#mapmenu button { font-family: inherit; border: 0; cursor: pointer; touch-action: manipulation; color: inherit; }
#mapmenu .back { font: 800 13px/1 system-ui, sans-serif; letter-spacing: 1px; background: #fff; color: #1B1F3B; padding: 10px 14px; transform: skewX(-8deg); }
#mapmenu .maps, #mapmenu .spawns { display: flex; flex-direction: column; gap: 6px; min-height: 0; overflow-y: auto; overscroll-behavior: contain; touch-action: pan-y; }
#mapmenu .card { position: relative; text-align: left; background: #2A3060; padding: 10px 12px 9px 14px; border-left: 6px solid var(--c); min-height: 48px; }
#mapmenu .card b { display: block; font: 20px/1 "JJ Spray", system-ui, sans-serif; letter-spacing: 1px; color: #fff; }
#mapmenu .card small { display: block; margin-top: 3px; font: 600 11px/1.25 system-ui, sans-serif; color: #C9D2F0; }
#mapmenu .card em { position: absolute; right: 8px; top: 8px; font: 800 9px/1 system-ui, sans-serif; font-style: normal; letter-spacing: 1px; color: #1B1F3B; background: var(--c); padding: 3px 5px; }
#mapmenu .card.sel { background: #3A4180; box-shadow: inset 0 0 0 2px var(--c); }
#mapmenu .right { display: flex; flex-direction: column; gap: 8px; min-height: 0; }
#mapmenu h3 { margin: 0; font: 800 12px/1 system-ui, sans-serif; letter-spacing: 1.5px; color: #8E94B8; }
#mapmenu h3 b { color: var(--c); }
#mapmenu .spawns { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); align-content: start; }
#mapmenu .sp { text-align: left; background: #2A3060; padding: 9px 10px; min-height: 46px; font: 800 14px/1.15 system-ui, sans-serif; border-left: 4px solid transparent; }
#mapmenu .sp small { display: block; font: 600 10.5px/1.2 system-ui, sans-serif; color: #C9D2F0; }
#mapmenu .sp.on { border-left-color: #FFC21A; background: #3A4180; }
#mapmenu .sp.tog.on::after { content: none; }
#mapmenu .sp.on::after { content: 'CURRENT'; display: block; margin-top: 2px; font: 800 9px/1 system-ui, sans-serif; letter-spacing: 1px; color: #FFC21A; }
#mapmenu .sp.view { background: transparent; box-shadow: inset 0 0 0 2px #8E94B8; color: #C9D2F0; }
#mapmenu .go { align-self: flex-start; font: 24px/1 "JJ Spray", system-ui, sans-serif; letter-spacing: 1px; color: #1B1F3B; background: var(--c); padding: 12px 18px 10px; transform: skewX(-8deg); box-shadow: 0 4px 0 rgba(0,0,0,0.35); }
#mapmenu .note { margin: 0; font: 600 12px/1.35 system-ui, sans-serif; color: #C9D2F0; }
#mapmenu .loading { pointer-events: none; opacity: 0.6; }
@media (orientation: portrait) {
  #mapmenu .mm { grid-template-columns: 1fr; grid-template-rows: auto auto 1fr; }
  #mapmenu .maps { display: grid; grid-template-columns: 1fr 1fr; overflow: visible; }
  #mapmenu .card small { display: none; }
  #mapmenu .card em { top: auto; bottom: 5px; right: 5px; }
}
@media (max-height: 420px) { #mapmenu .mm { padding: 8px 12px 10px; max-height: 96vh; } #mapmenu h2 { font-size: 22px; } #mapmenu .card { padding: 8px 10px 7px 12px; } }
`;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/**
 * maps: [{ id, label, blurb, accent }]; current: the map loaded now; spawns: that map's spawn list (spawnList.js);
 * onSpawn(id): drop in at a spawn of the current map; onMap(id): load another map; onClose(): BACK;
 * onMapView: optional, a drawn map of the current map's spawns (the Glacier's).
 */
// toggle: optional { label, sub, get on, set on }: one switch drawn after the spawns (Frozen Wood's LINE ARROWS)
export function createMapMenu({ maps, current, spawns, onSpawn, onMap, onClose, onMapView = null, toggle = null }) {
  let root = null, sel = current, spawnId = spawns[0]?.id;

  function render() {
    const m = maps.find((q) => q.id === sel) || maps[0];
    const here = m.id === current;
    root.innerHTML = `<div class="mm" style="--c:${m.accent}"><header><h2>MAPS</h2><button class="back">BACK</button></header>
      <div class="maps">${maps.map((q) => `<button class="card${q.id === sel ? ' sel' : ''}" data-map="${q.id}" style="--c:${q.accent}"><b>${esc(q.label)}</b>${q.blurb ? `<small>${esc(q.blurb)}</small>` : ''}${q.id === current ? '<em>HERE</em>' : ''}</button>`).join('')}</div>
      <div class="right">${here
        ? `<h3>DROP IN AT <b>${esc(m.label)}</b></h3><div class="spawns">${spawns.map((s) => `<button class="sp${s.id === spawnId ? ' on' : ''}" data-sp="${s.id}">${esc(s.name)}${s.sub ? `<small>${esc(s.sub)}</small>` : ''}</button>`).join('')}${onMapView ? '<button class="sp view" data-view="1">SHOW ON MAP<small>the spawns drawn on the mountain</small></button>' : ''}${toggle ? `<button class="sp tog${toggle.on ? ' on' : ''}" data-tog="1">${esc(toggle.label)}: ${toggle.on ? 'ON' : 'OFF'}${toggle.sub ? `<small>${esc(toggle.sub)}</small>` : ''}</button>` : ''}</div>`
        : `<h3>RIDE <b>${esc(m.label)}</b></h3><p class="note">${esc(m.blurb || '')}${m.blurb ? '. ' : ''}Loading a map takes a few seconds; then pick where to drop in.</p><button class="go" data-go="${m.id}">RIDE ${esc(m.label)} &#9656;</button>`}</div></div>`;
  }

  function open(cur) {
    if (cur) spawnId = cur;
    sel = current;
    if (root) { render(); return; }
    if (!document.getElementById('mapmenu-css')) { const st = document.createElement('style'); st.id = 'mapmenu-css'; st.textContent = CSS; document.head.appendChild(st); }
    root = document.createElement('div'); root.id = 'mapmenu';
    render();
    document.body.appendChild(root);
    root.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      const b = e.target.closest('button');
      if (!b) { if (e.target === root) { e.preventDefault(); close(); onClose && onClose(); } return; }
      e.preventDefault();
      if (b.classList.contains('back')) { close(); onClose && onClose(); return; }
      if (b.dataset.map) { sel = b.dataset.map; render(); return; }
      if (b.dataset.view) { close(); onMapView(); return; }
      if (b.dataset.tog) { toggle.on = !toggle.on; render(); return; }
      if (b.dataset.sp) { spawnId = b.dataset.sp; close(); onSpawn && onSpawn(spawnId); return; }
      if (b.dataset.go) { b.classList.add('loading'); b.textContent = 'LOADING…'; onMap && onMap(b.dataset.go); }
    });
    // the game's gesture recogniser and keys never see the menu's touches; a list still scrolls
    for (const t of ['pointerup', 'pointermove', 'touchstart']) root.addEventListener(t, (e) => e.stopPropagation(), { passive: true });
    root.addEventListener('touchmove', (e) => { e.stopPropagation(); if (!e.target.closest('.maps, .spawns')) e.preventDefault(); }, { passive: false });
    window.addEventListener('keydown', onKey, true);
  }
  function onKey(e) { if (!root) return; e.stopPropagation(); if (e.key === 'Escape') { close(); onClose && onClose(); } } // (no game key while it is open)
  function close() { if (root) { root.remove(); root = null; window.removeEventListener('keydown', onKey, true); } }

  return { open, close, get visible() { return !!root; }, get spawnId() { return spawnId; }, set spawnId(v) { spawnId = v; } };
}
