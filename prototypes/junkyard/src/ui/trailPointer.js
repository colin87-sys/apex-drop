// TRAIL: the off-trail pointer's screen element (src/park/trail/pointer.js decides when and what). One small arrow at the screen edge in the line's colour with the distance to
// the next feature; moved at most 4 times a second and only while shown. It never intercepts a touch (pointer-events none) and sits under the HUD's own controls.
export function createTrailPointer(root) {
  const el = document.createElement('div');
  el.setAttribute('aria-hidden', 'true');
  el.style.cssText = 'position:absolute;left:0;top:0;width:64px;height:64px;margin:-32px 0 0 -32px;pointer-events:none;display:none;z-index:4;font:700 13px system-ui,sans-serif;color:#fff;text-align:center;transition:opacity .2s;opacity:0';
  el.innerHTML = '<svg width="64" height="64" viewBox="-32 -32 64 64" style="position:absolute;left:0;top:0;overflow:visible"><g class="a"><path d="M0 -26 L17 12 L0 3 L-17 12 Z" fill="#fff" stroke="#1b1f3b" stroke-width="3" stroke-linejoin="round"/></g></svg><div class="d" style="position:absolute;left:-10px;right:-10px;top:40px;text-shadow:0 1px 3px #1b1f3b,0 0 2px #1b1f3b"></div>';
  root.appendChild(el);
  const arrow = el.querySelector('.a'), path = el.querySelector('path'), label = el.querySelector('.d');
  let shown = false, last = '';
  return {
    el,
    /** s: the pointer's state; heading: the rider's heading (the camera looks along it). */
    set(s, heading, w = root.clientWidth || innerWidth, h = root.clientHeight || innerHeight) {
      if (!s.show) { if (shown) { shown = false; el.style.opacity = '0'; setTimeout(() => { if (!shown) el.style.display = 'none'; }, 220); } return; }
      const a = Math.atan2(Math.sin(s.bearing - heading), Math.cos(s.bearing - heading)); // 0 = straight ahead (up the screen), positive to the right
      const sx = Math.sin(a), sy = -Math.cos(a), k = Math.min((w * 0.42) / Math.max(1e-3, Math.abs(sx)), (h * 0.36) / Math.max(1e-3, Math.abs(sy)));
      const x = w / 2 + sx * k, y = h * 0.46 + sy * k * (sy > 0 ? 0.7 : 1);
      const key = `${x | 0},${y | 0},${s.toNext | 0},${s.hex}`; if (key === last && shown) return; last = key;
      el.style.display = 'block'; if (!shown) { shown = true; requestAnimationFrame(() => { el.style.opacity = '1'; }); }
      el.style.transform = `translate(${x}px,${y}px)`;
      arrow.setAttribute('transform', `rotate(${(a * 180) / Math.PI})`);
      path.setAttribute('fill', s.hex);
      label.textContent = `${s.kind === 'kicker' ? 'JUMP ' : s.kind === 'rail' ? 'RAIL ' : s.kind === 'finish' ? 'FINISH ' : ''}${Math.round(s.toNext)} m`;
    },
    hide() { shown = false; el.style.display = 'none'; el.style.opacity = '0'; },
  };
}
