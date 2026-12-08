// The missed-input log's on-screen line (?inputlog=1): the last verdict for 2 s under the HUD, a pops-against-drops
// counter, and a COPY button that puts the last 50 verdicts on the clipboard as JSON. It reads the log and never feeds
// back; a phone with it off never loads a pixel of it.
export function createInputLogView(ilog, { doc = document, raf = requestAnimationFrame, nav = navigator } = {}) {
  const box = doc.createElement('div');
  box.style.cssText = 'position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 54px);transform:translateX(-50%);z-index:30;font:600 12px/1.3 ui-monospace,monospace;color:#fff;text-align:center;pointer-events:none;text-shadow:0 1px 3px #000';
  const line = doc.createElement('div'), count = doc.createElement('div');
  const btn = doc.createElement('button');
  btn.textContent = 'COPY LOG';
  btn.style.cssText = 'pointer-events:auto;margin-top:4px;font:inherit;padding:3px 8px;border-radius:6px;border:1px solid #fff8;background:#0008;color:#fff';
  btn.addEventListener('pointerdown', (e) => e.stopPropagation());
  btn.addEventListener('click', async () => {
    const text = ilog.json();
    try { await nav.clipboard.writeText(text); btn.textContent = 'COPIED'; } catch {
      const ta = doc.createElement('textarea'); ta.value = text; doc.body.appendChild(ta); ta.select();
      try { doc.execCommand('copy'); btn.textContent = 'COPIED'; } catch { btn.textContent = 'COPY FAILED'; }
      ta.remove();
    }
    setTimeout(() => { btn.textContent = 'COPY LOG'; }, 1500);
  });
  box.append(line, count, btn);
  doc.body.appendChild(box);
  const tick = () => {
    const l = ilog.last, show = l && performance.now() - l.at < 2000;
    line.textContent = show ? l.text : '';
    line.style.color = show && l.bad ? '#ff7a6a' : '#9fffa8';
    count.textContent = `pops ${ilog.counts.pop} / dropped ${ilog.counts.dropped}`;
    raf(tick);
  };
  tick();
  return { box };
}
