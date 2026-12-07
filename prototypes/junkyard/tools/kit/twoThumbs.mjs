// Two-thumb driver for the built game (copied from the playtest's lib.mjs, DIST made relative): a static server over
// dist/, multi-touch hands (every CDP touch event lists all fingers still down), and the gesture and trace recorders.
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
export const { chromium } = require('playwright');
export const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../dist'); // the built game (npm run build)
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.ttf': 'font/ttf', '.png': 'image/png', '.svg': 'image/svg+xml' };
export function serve() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      let file = path.join(DIST, decodeURIComponent(new URL(req.url, 'http://x').pathname));
      if (!file.startsWith(DIST)) { res.writeHead(403); res.end(); return; }
      if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
      if (!fs.existsSync(file)) { res.writeHead(404); res.end('missing'); return; }
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => resolve(srv));
  });
}
const DEG = Math.PI / 180;
// Multi-touch hands: every CDP event lists all fingers still down; a finger missing from a touchMove is lifted.
export function hands(page, cdp) {
  let nid = 1; const down = new Map();
  const pts = () => [...down.values()].map((f) => ({ x: f.x, y: f.y, id: f.id, radiusX: 8, radiusY: 8, force: 1 }));
  const H = {
    async run(ms) {
      const n = Math.floor(ms / (1000 / 60) + 1e-6), rest = ms - n * (1000 / 60);
      await page.evaluate(({ n, rest }) => { if (n > 0) window.__tick(n, { dt: 1 / 60, render: false }); if (rest > 0.05) window.__tick(1, { dt: rest / 1000, render: false }); }, { n, rest });
    },
    async down(x, y) {
      const f = { id: nid++, x, y };
      down.set(f.id, f);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts() });
      f.move = async (nx, ny) => { f.x = nx; f.y = ny; await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pts() }); };
      f.up = async () => { down.delete(f.id); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ x: f.x, y: f.y, id: f.id }] }); };
      // glide to (nx, ny) over ms in steps
      f.glide = async (nx, ny, ms = 200, steps = 6) => { const x0 = f.x, y0 = f.y; for (let i = 1; i <= steps; i++) { const s = i / steps; await f.move(x0 + (nx - x0) * s, y0 + (ny - y0) * s); await H.run(ms / steps); } };
      // a flick from where the finger is: deg, len px over ms, finger stays down
      f.flick = async (deg, len = 72, ms = 95, steps = 5, bow = 4) => {
        const ux = Math.cos(deg * DEG), uy = Math.sin(deg * DEG), x0 = f.x, y0 = f.y;
        for (let i = 1; i <= steps; i++) { const s = i / steps, e = s * s * (3 - 2 * s) * 0.4 + s * 0.6, b = bow * Math.sin(Math.PI * s); await f.move(x0 + ux * len * e - uy * b, y0 + uy * len * e + ux * b); await H.run(ms / steps); }
      };
      return f;
    },
    async tap(x, y, ms = 70) { const f = await H.down(x, y); await H.run(ms / 2); await f.move(x + 1.5, y - 1); await H.run(ms / 2); await f.up(); },
    async flick(deg, { at = [610, 215], len = 72, ms = 95, hold = 0 } = {}) { const f = await H.down(at[0], at[1]); await H.run(14); await f.flick(deg, len, ms); if (hold) await H.run(hold); await f.up(); },
    get count() { return down.size; },
    async liftAll() { for (const f of [...down.values()]) await f.up(); },
  };
  return H;
}
export const INSTRUMENT = () => {
  const g = window.__game;
  window.__gest = [];
  const d = g.gestures.drain.bind(g.gestures);
  g.gestures.drain = () => { const ev = d(); for (const e of ev) window.__gest.push({ type: e.type, id: e.id, dir: e.dir, t: +g.rider.time.toFixed(3), mode: g.rider.mode }); return ev; };
  window.__trace = [];
  const fr = g.frame;
  g.frame = (dt, portrait) => {
    fr(dt, portrait);
    const r = g.rider, st = r.tricks.state, a = st.active;
    const hud = [...document.querySelectorAll('#hud .show, #hud .pop, #hud .trickname.on, #hud .grabhint.on, #hud .note.on, #hud .stamp.on')].map((e) => e.textContent.trim()).filter(Boolean);
    window.__trace.push({ t: +r.time.toFixed(3), mode: r.mode, kmh: Math.round((r.speedNow ?? r.speed) * 3.6), active: a ? a.kind : null, grab: st.grab, blend: +st.grabBlend.toFixed(2), hold: g.gestures.holding(), place: g.gestures.grabPlace && g.gestures.grabPlace(), style: r.grind ? r.grind.style : null, press: r.jib && r.jib.ground ? r.jib.ground.end : null, hud: [...new Set(hud)] });
  };
};
export async function collect(page) {
  return page.evaluate(() => ({
    events: window.__events.slice(window.__ev0).map((e) => {
      const o = { type: e.type };
      for (const k of ['kind', 'dir', 'name', 'grade', 'style', 'mult', 'from', 'airTime', 'perfect', 'rail', 'how', 'id', 'pop', 'time', 'tier', 'check', 'end', 'halves', 'charge', 'stomp', 'why', 'late', 'mul', 'points', 'peaked', 'count']) if (e[k] !== undefined) o[k] = typeof e[k] === 'number' ? +e[k].toFixed(2) : e[k];
      if (Number.isFinite(e.t)) o.t = +e.t.toFixed(2);
      if (e.tricks) o.tricks = e.tricks.map((t) => t.name);
      return o;
    }),
    gestures: window.__gest.slice(), trace: window.__trace.slice(),
  }));
}
