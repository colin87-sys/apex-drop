// APEX DROP — visual harness core: dev server, headless Chromium with GL-level counters, shot
// capture. Used by shots.mjs, budget.mjs, contact.mjs.
//
// The container has no GPU: Chromium renders through SwiftShader, so frame TIME here means
// nothing. Draw calls, triangles, programs and memory are exact and are what the gate uses.

import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
export const PLAN_DIR = path.join(ROOT, 'plans/aaa-visual-overhaul');
export const VIEWPORT = { width: 1672, height: 941 };

export function arg(name, def) {
  const i = process.argv.indexOf(`--${name}`);
  if (i < 0) return def;
  const v = process.argv[i + 1];
  return v === undefined || v.startsWith('--') ? true : v;
}

export async function startServer() {
  const { createServer } = await import('vite');
  const server = await createServer({
    root: ROOT,
    configFile: path.join(ROOT, 'vite.config.js'),
    logLevel: 'error',
    server: { port: 0, host: '127.0.0.1', strictPort: false, hmr: false, watch: null },
  });
  await server.listen();
  const addr = server.httpServer.address();
  return { server, url: `http://127.0.0.1:${addr.port}/` };
}

const GL_HOOK = () => {
  window.__apexBudget = true;
  const S = (window.__gl = { calls: 0, tris: 0, multiDrawSubs: 0 });
  const P = WebGL2RenderingContext.prototype;
  const wrap = (name, fn) => {
    const orig = P[name];
    P[name] = function (...a) {
      fn(a);
      return orig.apply(this, a);
    };
  };
  const tri = (mode, count) => (mode === 4 ? count / 3 : mode === 5 || mode === 6 ? Math.max(0, count - 2) : 0);
  wrap('drawElements', (a) => { S.calls++; S.tris += tri(a[0], a[1]); });
  wrap('drawArrays', (a) => { S.calls++; S.tris += tri(a[0], a[2]); });
  wrap('drawElementsInstanced', (a) => { S.calls++; S.tris += tri(a[0], a[1]) * a[4]; });
  wrap('drawArraysInstanced', (a) => { S.calls++; S.tris += tri(a[0], a[2]) * a[3]; });
  const getExt = P.getExtension;
  P.getExtension = function (name) {
    const ext = getExt.call(this, name);
    if (ext && name === 'WEBGL_multi_draw' && !ext.__wrapped) {
      ext.__wrapped = true;
      const md = ext.multiDrawElementsWEBGL;
      ext.multiDrawElementsWEBGL = function (mode, counts, co, type, offsets, oo, n) {
        S.calls++;
        S.multiDrawSubs += n;
        for (let i = 0; i < n; i++) S.tris += tri(mode, counts[co + i]);
        return md.call(this, mode, counts, co, type, offsets, oo, n);
      };
      const mdi = ext.multiDrawElementsInstancedWEBGL;
      if (mdi) {
        ext.multiDrawElementsInstancedWEBGL = function (mode, counts, co, type, offsets, oo, inst, io, n) {
          S.calls++;
          S.multiDrawSubs += n;
          for (let i = 0; i < n; i++) S.tris += tri(mode, counts[co + i]) * inst[io + i];
          return mdi.call(this, mode, counts, co, type, offsets, oo, inst, io, n);
        };
      }
    }
    return ext;
  };
};

export async function launch({ multiDraw = true } = {}) {
  const { chromium } = require('playwright');
  const args = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
  const browser = await chromium.launch({ args });
  return browser;
}

/** Open the game on a page. opts: { url, gfx, tier, extra, multiDraw } */
export async function openGame(browser, { url, gfx = 'next', tier = 'high', extra = '', multiDraw = true }) {
  const page = await browser.newPage({ viewport: VIEWPORT, deviceScaleFactor: 1 });
  await page.addInitScript(GL_HOOK);
  if (!multiDraw) {
    await page.addInitScript(() => {
      const P = WebGL2RenderingContext.prototype;
      const getExt = P.getExtension;
      P.getExtension = function (n) {
        return n === 'WEBGL_multi_draw' ? null : getExt.call(this, n);
      };
      const sup = P.getSupportedExtensions;
      P.getSupportedExtensions = function () {
        return (sup.call(this) || []).filter((n) => n !== 'WEBGL_multi_draw');
      };
    });
  }
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    const t = m.text();
    if (/ERR_TUNNEL_CONNECTION_FAILED|ERR_NAME_NOT_RESOLVED|fonts\.(googleapis|gstatic)/.test(t)) return;
    if (/KHR_parallel_shader_compile/.test(t)) return;
    if (m.type() === 'error' || /THREE\.WebGLProgram|shader|Shader Error/i.test(t)) errors.push(`${m.type()}: ${t.slice(0, 400)}`);
  });
  // The graffiti key art is judged with the toy robot riders (PR #2, opt-in with ?toy=1). Shots of the
  // next renderer use them unless the caller passes toy=0 in extra. Legacy shots stay as they were.
  const toy = gfx === 'next' && !/(^|&)toy=/.test(extra) ? '&toy=1' : '';
  const q = `?gfx=${gfx}&tier=${tier}&shot=1&hud=0${toy}${extra ? '&' + extra : ''}`;
  await page.goto(url + q, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__apexDrop && window.__apexDrop.shot, null, { timeout: 120000 });
  await page.waitForTimeout(1500);
  return { page, errors };
}

/** Stage a shot, screenshot it, and measure one frame at the GL layer. */
export async function captureShot(page, id, file, overrides) {
  const meta = await page.evaluate(async ([id, overrides]) => window.__apexDrop.shot(id, overrides), [id, overrides || null]);
  const frame = await page.evaluate(() => {
    const g = window.__gl;
    // Worst-case frame: every shadow cascade redraws (the staggered schedule otherwise
    // hides shadow passes from the count, since staged shots never update lighting here).
    const gfx = window.__apexDrop.gfx;
    gfx.scene.traverse((o) => { if (o.isLight && o.castShadow && o.shadow) o.shadow.needsUpdate = true; });
    if (gfx.renderer.shadowMap) gfx.renderer.shadowMap.needsUpdate = true;
    g.calls = 0; g.tris = 0; g.multiDrawSubs = 0;
    gfx.render();
    const out = { calls: g.calls, tris: Math.round(g.tris), multiDrawSubs: g.multiDrawSubs };
    const st = window.__apexDrop.gfx.stats ? window.__apexDrop.gfx.stats() : {};
    return { ...out, stats: st };
  });
  if (file) await page.screenshot({ path: file, timeout: 240000 }); // live smoke shots (title, lobby) keep the main loop running
  return { ...meta, ...frame };
}
