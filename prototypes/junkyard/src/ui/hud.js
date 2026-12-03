// The basic display (step 5): speed readout, short words for pops and landings, and the start prompt.
// Plain DOM over the canvas, never in the way of a touch (pointer-events: none). Both orientations lay out with
// the safe-area insets.
const CSS = `
#hud { position: fixed; inset: 0; pointer-events: none; font-family: "JJ Spray", system-ui, sans-serif; color: #fff; }
#hud .speed { position: absolute; right: calc(env(safe-area-inset-right) + 18px); bottom: calc(env(safe-area-inset-bottom) + 12px);
  font: 800 34px/1 system-ui, -apple-system, sans-serif; letter-spacing: -0.5px; text-shadow: 0 2px 0 #1B1F3B, 0 0 8px rgba(27,31,59,0.35); }
#hud .speed small { font-size: 14px; font-weight: 700; margin-left: 3px; opacity: 0.9; }
#hud .word { position: absolute; left: 50%; top: 30%; transform: translate(-50%, -50%) scale(0.6); opacity: 0;
  font-size: 34px; letter-spacing: 1px; white-space: nowrap; color: #FFC21A;
  -webkit-text-stroke: 1.5px #1B1F3B; text-shadow: 0 3px 0 #1B1F3B; transition: transform 0.12s ease-out, opacity 0.12s; }
#hud .word.show { opacity: 1; transform: translate(-50%, -50%) scale(1); }
#hud .word.small { font-size: 20px; color: #fff; top: 38%; }
#hud .prompt { position: absolute; left: 50%; bottom: calc(env(safe-area-inset-bottom) + 22%); transform: translateX(-50%);
  text-align: center; font-size: 26px; color: #fff; -webkit-text-stroke: 1.2px #1B1F3B; text-shadow: 0 3px 0 #1B1F3B;
  animation: jjpulse 1.1s ease-in-out infinite; transition: opacity 0.25s; }
#hud .prompt small { display: block; font: 700 13px/1.6 system-ui, sans-serif; -webkit-text-stroke: 0; text-shadow: 0 1px 2px #1B1F3B; opacity: 0.95; }
#hud .prompt.gone { opacity: 0; animation: none; }
@keyframes jjpulse { 0%, 100% { transform: translateX(-50%) scale(1); } 50% { transform: translateX(-50%) scale(1.07); } }
@media (orientation: portrait) { #hud .word { top: 26%; font-size: 30px; } #hud .speed { font-size: 30px; } }
`;

export function createHud() {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const root = document.createElement('div');
  root.id = 'hud';
  root.innerHTML = '<div class="speed"><span>0</span><small>km/h</small></div><div class="word"></div><div class="word small"></div>'
    + '<div class="prompt">TAP TO RIDE<small>drag to steer &middot; tap to pop &middot; flick in the air</small></div>';
  document.body.appendChild(root);
  const speed = root.querySelector('.speed span');
  const [big, small] = root.querySelectorAll('.word');
  const prompt = root.querySelector('.prompt');
  const timers = new Map();
  const flash = (el, text, ms) => {
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(timers.get(el));
    timers.set(el, setTimeout(() => el.classList.remove('show'), ms));
  };
  let shown = -1;
  return {
    root,
    setSpeed(kmh) { const v = Math.round(kmh); if (v !== shown) { speed.textContent = String(v); shown = v; } },
    word(text, ms = 1200) { flash(big, text, ms); },
    note(text, ms = 700) { flash(small, text, ms); },
    hidePrompt() { prompt.classList.add('gone'); },
    get promptVisible() { return !prompt.classList.contains('gone'); },
  };
}
