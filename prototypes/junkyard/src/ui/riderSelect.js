// The rider select: the screen before the first ride (and from the title's RIDER chip). A turntable of the rider
// (src/render/riderPreview.js, drawn by the game's renderer in place of the world while this is open), the name, a
// one-line story, the rider's colour, the roster as face chips, and RIDE, which saves the pick and drops in.
//
//   swipe the stage left or right (or the arrows, the chips, the arrow keys): the next rider
//   drag slowly: turn the rider; Enter or Space: RIDE; Escape: back to the title
//
// Built on open and removed on close: no DOM nodes, models or frames while riding.
import * as THREE from 'three';
import { RIDERS, riderById, stepRider } from './riders.js';
import { createRiderPreview } from '../render/riderPreview.js';
import { INK, mixHex } from '../render/skins.js';

const CSS = `
body.riders-on #hud, body.riders-on > canvas:not(#game), body.riders-on #fps { visibility: hidden; }
#ridersel { position: fixed; inset: 0; z-index: 26; color: #fff; font-family: system-ui, sans-serif; touch-action: none; user-select: none; -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent; --c: #FF5A1F; display: grid; grid-template-rows: auto 1fr auto; }
#ridersel .glow { position: absolute; inset: 0; pointer-events: none; background: radial-gradient(ellipse 60% 45% at 50% 42%, color-mix(in srgb, var(--c) 38%, transparent), transparent 70%); transition: background 0.3s; }
#ridersel header { position: relative; display: flex; align-items: center; gap: 10px; padding: calc(env(safe-area-inset-top) + 12px) 14px 0; }
#ridersel h2 { margin: 0; flex: 1; font: 26px/1 "JJ Spray", system-ui, sans-serif; color: #FFC21A; letter-spacing: 1px; -webkit-text-stroke: 1.5px ${INK}; paint-order: stroke fill; text-shadow: 0 3px 0 ${INK}; }
#ridersel button { font-family: inherit; border: 0; cursor: pointer; touch-action: manipulation; color: inherit; }
#ridersel .back { font: 800 13px/1 system-ui, sans-serif; letter-spacing: 1px; background: #fff; color: ${INK}; padding: 10px 14px; transform: skewX(-8deg); }
#ridersel .count { font: 800 12px/1 system-ui, sans-serif; letter-spacing: 1.5px; color: #C9D2F0; }
#ridersel .stage { position: relative; min-height: 0; }
#ridersel .arrow { position: absolute; top: 50%; transform: translateY(-50%); width: 48px; height: 64px; font: 34px/1 "JJ Spray", system-ui, sans-serif; color: #fff; background: rgba(27,31,59,0.55); }
#ridersel .arrow.l { left: 8px; } #ridersel .arrow.r { right: 8px; }
#ridersel .loading { position: absolute; left: 50%; top: 46%; transform: translate(-50%, -50%); font: 800 12px/1 system-ui, sans-serif; letter-spacing: 2px; color: #C9D2F0; opacity: 0; transition: opacity 0.2s; pointer-events: none; }
#ridersel .loading.on { opacity: 1; }
#ridersel .card { position: relative; background: ${INK}; border-top: 4px solid var(--c); padding: 12px 14px calc(env(safe-area-inset-bottom) + 14px); display: flex; flex-direction: column; gap: 8px; }
#ridersel .tag { align-self: flex-start; font: 800 11px/1 system-ui, sans-serif; letter-spacing: 1.5px; color: ${INK}; background: var(--c); padding: 4px 7px; transform: skewX(-8deg); }
#ridersel .name { margin: 0; font: 44px/0.95 "JJ Sedgwick", "JJ Spray", system-ui, sans-serif; color: #fff; -webkit-text-stroke: 1px ${INK}; text-shadow: 0 4px 0 color-mix(in srgb, var(--c) 70%, ${INK}); }
#ridersel .line { margin: 0; font: 600 14px/1.35 system-ui, sans-serif; color: #E4E8FA; min-height: 2.7em; }
#ridersel .swatch { display: flex; gap: 5px; align-items: center; font: 700 10.5px/1.2 system-ui, sans-serif; color: #8E94B8; }
#ridersel .swatch i { width: 16px; height: 16px; border: 2px solid #fff; display: inline-block; }
#ridersel .swatch span { margin-left: 6px; }
#ridersel .roster { display: flex; gap: 8px; justify-content: space-between; }
#ridersel .chip { flex: 1; max-width: 70px; aspect-ratio: 1; padding: 0; background: #2A3060 center/cover no-repeat; border-bottom: 4px solid var(--rc); opacity: 0.55; transform: skewX(-6deg); transition: opacity 0.15s, transform 0.15s; }
#ridersel .chip.on { opacity: 1; transform: skewX(-6deg) translateY(-4px); box-shadow: 0 0 0 3px #fff, 0 0 0 5px var(--rc); }
#ridersel .ride { font: 30px/1 "JJ Spray", system-ui, sans-serif; letter-spacing: 1px; color: ${INK}; background: var(--c); padding: 14px 18px 11px; transform: skewX(-8deg); box-shadow: 0 5px 0 rgba(0,0,0,0.4); }
#ridersel .ride:active { transform: skewX(-8deg) translateY(3px); box-shadow: 0 2px 0 rgba(0,0,0,0.4); }
@media (orientation: landscape) {
  #ridersel { grid-template-columns: 1fr minmax(300px, 38%); grid-template-rows: auto 1fr; }
  #ridersel header { grid-column: 1 / -1; }
  #ridersel .glow { background: radial-gradient(ellipse 34% 55% at 31% 52%, color-mix(in srgb, var(--c) 38%, transparent), transparent 70%); }
  #ridersel .card { border-top: 0; border-left: 4px solid var(--c); margin: 8px calc(env(safe-area-inset-right) + 12px) calc(env(safe-area-inset-bottom) + 12px) 0; justify-content: flex-end; padding-bottom: 14px; }
  #ridersel .name { font-size: 50px; }
}
`;

/**
 * createRiderSelect({ scene, current, onRide(id), onBack() }): scene is the game's scene (its userData.overlay is set while
 * open, for main.js to draw the turntable instead of the world).
 */
export function createRiderSelect({ scene, current = RIDERS[0].id, onRide = () => {}, onBack = () => {} } = {}) {
  let style = null, root = null, preview = null, sel = current, onKeyCap = null, onResize = null;
  const bg = new THREE.Color();
  let last = 0;

  function paint() {
    const r = riderById(sel);
    root.style.setProperty('--c', r.accent);
    root.querySelector('.tag').textContent = r.tag;
    root.querySelector('.name').textContent = r.name;
    root.querySelector('.line').textContent = r.line;
    root.querySelector('.count').textContent = `${RIDERS.indexOf(r) + 1} / ${RIDERS.length}`;
    const c = r.colours;
    root.querySelector('.swatch').innerHTML = `<i style="background:${c.primary}"></i><i style="background:${c.secondary}"></i><i style="background:${c.accent}"></i>`
      + `<span>${r.model ? 'RIDER COLOURS: PAINT TRAIL, STREAK AND HUD' : `IN THE RUN: CLASSIC RIDER IN ${r.name.split(' ')[0]}'S COLOURS (3D RIDER COMING)`}</span>`;
    for (const ch of root.querySelectorAll('.chip')) ch.classList.toggle('on', ch.dataset.id === sel);
    bg.set(mixHex(r.accent, INK, 0.82));
    const i = RIDERS.indexOf(r);
    preview.show(r, [RIDERS[(i + 1) % RIDERS.length], RIDERS[(i + RIDERS.length - 1) % RIDERS.length]]);
  }
  const go = (step) => { sel = stepRider(sel, step); paint(); };
  const tap = (el, fn) => el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); fn(e); });

  const api = {
    get isOpen() { return !!root; },
    get selected() { return sel; },
    open(id = sel) {
      if (root) return;
      sel = riderById(id) ? id : sel;
      style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
      root = document.createElement('div');
      root.id = 'ridersel';
      root.innerHTML = `<div class="glow"></div>
        <header><button class="back">&#9666; TITLE</button><h2>CHOOSE YOUR RIDER</h2><span class="count"></span></header>
        <div class="stage"><button class="arrow l" aria-label="previous rider">&#8249;</button><button class="arrow r" aria-label="next rider">&#8250;</button><div class="loading">LOADING</div></div>
        <div class="card"><span class="tag"></span><h1 class="name"></h1><p class="line"></p><div class="swatch"></div>
          <div class="roster">${RIDERS.map((r) => `<button class="chip" data-id="${r.id}" aria-label="${r.name}" style="--rc:${r.accent};background-image:url('${r.face}')"></button>`).join('')}</div>
          <button class="ride">RIDE &#9656;</button></div>`;
      document.body.appendChild(root);
      document.body.classList.add('riders-on');
      preview = createRiderPreview();
      tap(root.querySelector('.back'), () => api.close('back'));
      tap(root.querySelector('.arrow.l'), () => go(-1));
      tap(root.querySelector('.arrow.r'), () => go(1));
      tap(root.querySelector('.ride'), () => api.ride());
      for (const ch of root.querySelectorAll('.chip')) tap(ch, () => { sel = ch.dataset.id; paint(); });
      // the stage: a quick swipe changes rider, a slow drag turns the model
      const stage = root.querySelector('.stage');
      let d = null;
      stage.addEventListener('pointerdown', (e) => { if (e.target !== stage) return; d = { x: e.clientX, x0: e.clientX, t: e.timeStamp, id: e.pointerId }; stage.setPointerCapture?.(e.pointerId); preview.setDragging(true); e.preventDefault(); });
      stage.addEventListener('pointermove', (e) => { if (!d || e.pointerId !== d.id) return; preview.drag(e.clientX - d.x); d.x = e.clientX; });
      const end = (e) => {
        if (!d || e.pointerId !== d.id) return;
        const dx = e.clientX - d.x0, dt = e.timeStamp - d.t;
        preview.setDragging(false);
        if (Math.abs(dx) > 60 && dt < 380) go(dx < 0 ? 1 : -1);
        d = null;
      };
      stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
      // keys: handled here and kept from the game (its keys would start the ride)
      onKeyCap = (e) => {
        if (!root) return;
        const k = e.key;
        e.stopPropagation();
        if (e.type !== 'keydown') return;
        if (k === 'ArrowLeft' || k === 'a' || k === 'A') go(-1);
        else if (k === 'ArrowRight' || k === 'd' || k === 'D') go(1);
        else if (k === 'Enter' || k === ' ') api.ride();
        else if (k === 'Escape') api.close('back');
      };
      window.addEventListener('keydown', onKeyCap, true);
      window.addEventListener('keyup', onKeyCap, true);
      onResize = () => preview.resize(window.innerWidth, window.innerHeight);
      window.addEventListener('resize', onResize); onResize();
      last = performance.now();
      const loadingEl = root.querySelector('.loading');
      scene.userData.overlay = {
        render(renderer) {
          const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
          preview.update(dt);
          loadingEl.classList.toggle('on', preview.loading);
          preview.render(renderer, bg);
        },
      };
      paint();
      window.__riderSelect = api;
    },
    ride() { const id = sel; api.close('ride'); onRide(id); },
    close(why = 'back') {
      if (!root) return;
      window.removeEventListener('keydown', onKeyCap, true);
      window.removeEventListener('keyup', onKeyCap, true);
      window.removeEventListener('resize', onResize);
      document.body.classList.remove('riders-on');
      root.remove(); style.remove(); root = null; style = null;
      scene.userData.overlay = null;
      preview.dispose(); preview = null;
      if (why === 'back') onBack();
    },
    preview: () => preview,
  };
  return api;
}
