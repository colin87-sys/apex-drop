// PEAK PARK AAA overhaul (PLAN.md 3.7 step 4; owner WP5a): fragment shader cost per compiled program, weighted by how much of the screen it shades.
//
//   node tools/peakpark/shadercost.mjs [--only P01,P05,P07,P10] [--q "look=old"] [--port 5343] [--lod 0] [--out file.json] [--all]
//
// Per program (renderer.info.programs after a settled still): the fragment source three compiled, run through a small preprocessor (#define,
// #if/#ifdef/#elif/#else, defined()) so only the live branch counts, then split into functions. Counts are static and inclusive (a call counts its
// callee's taps, once per call site; a loop body counts once, and loops are flagged):
//   taps   texture/texture2D/textureLod/texelFetch/textureGrad calls reachable from main()
//   noise  calls of noise/hash/fbm-like helpers (names matching /noise|hash|fbm|rand|jjNoise/i) reachable from main(), each counted once
//          (a helper's own inner hashes are not counted again)
//   deriv  dFdx/dFdy/fwidth; pow, exp, exp2, log; branches (`if`) on uniforms are not resolved (both sides count)
// Coverage: each opaque object's fragment output replaced by its program's id (its own vertex shader and discards kept), the frame rendered,
// the ids counted: the share of pixels each program finally shows. Transparent objects (blended, so every layer costs): fragments per pixel
// drawn alone (overdraw.mjs). weighted = coverage x taps: the frame's mean taps per pixel from that program; the sum over programs is the frame's.
// --lod n: SHARED.uLod (the governor's look steps) set to n for the coverage frame (taps are static: the step's uniform branches still count).
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');

// ---- static analysis (Node) ----
export function preprocess(src) {
  const defs = new Map(), out = [], stack = []; // stack of { active, taken }
  const active = () => stack.every((s) => s.active);
  const evalIf = (expr) => {
    let e = expr.replace(/defined\s*\(\s*(\w+)\s*\)|defined\s+(\w+)/g, (_, a, b) => (defs.has(a || b) ? '1' : '0'));
    for (let k = 0; k < 4; k++) e = e.replace(/\b[A-Za-z_]\w*\b/g, (n) => (defs.has(n) ? `(${defs.get(n) || '1'})` : '0'));
    e = e.replace(/(\d+\.?\d*)[uUfF]\b/g, '$1');
    if (!/^[\s\d.+\-*/%()<>=!&|?:]*$/.test(e)) return false;
    try { return !!Function(`return (${e});`)(); } catch { return false; }
  };
  for (const raw of src.split('\n')) {
    const line = raw.trim(), m = /^#\s*(\w+)\s*(.*)$/.exec(line);
    if (!m) { if (active()) out.push(raw); continue; }
    const [, d, rest] = m;
    if (d === 'ifdef') stack.push({ active: active() && defs.has(rest.trim()), taken: defs.has(rest.trim()) });
    else if (d === 'ifndef') stack.push({ active: active() && !defs.has(rest.trim()), taken: !defs.has(rest.trim()) });
    else if (d === 'if') { const v = evalIf(rest); stack.push({ active: v, taken: v }); }
    else if (d === 'elif') { const s = stack[stack.length - 1]; const v = !s.taken && evalIf(rest); s.active = v; s.taken = s.taken || v; }
    else if (d === 'else') { const s = stack[stack.length - 1]; s.active = !s.taken; s.taken = true; }
    else if (d === 'endif') stack.pop();
    else if (!active()) continue;
    else if (d === 'define') { const dm = /^(\w+)(\([^)]*\))?\s*(.*)$/.exec(rest); if (dm) defs.set(dm[1], dm[2] ? '1' : dm[3].replace(/\/\/.*$/, '').trim()); out.push(raw); }
    else if (d === 'undef') defs.delete(rest.trim());
    else out.push(raw);
  }
  return out.join('\n');
}
const TAP = /\b(texture|texture2D|textureLod|texture2DLodEXT|textureGrad|texelFetch|textureProj|textureCube|textureLodEXT)\s*\(/g;
const NOISE = /noise|hash|fbm|rand|jjNoise/i;
export function analyse(src) {
  const s = preprocess(src).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  // top-level functions: `type name(args) {` ... matching brace
  const fns = new Map(), re = /(?:^|[;}\n])\s*(?:(?:highp|mediump|lowp|inline)\s+)?([A-Za-z_]\w*)\s+([A-Za-z_]\w*)\s*\(([^()]*)\)\s*\{/g;
  let m;
  while ((m = re.exec(s))) {
    if (['if', 'for', 'while', 'switch', 'return', 'else'].includes(m[1]) || ['if', 'for', 'while', 'switch'].includes(m[2])) continue;
    let depth = 1, i = re.lastIndex;
    for (; i < s.length && depth; i++) { if (s[i] === '{') depth++; else if (s[i] === '}') depth--; }
    fns.set(m[2], s.slice(re.lastIndex, i - 1));
    re.lastIndex = i;
  }
  const memo = new Map();
  const cost = (name, seen = new Set()) => {
    if (memo.has(name)) return memo.get(name);
    const body = fns.get(name) || '', c = { taps: (body.match(TAP) || []).length, noise: 0, deriv: (body.match(/\b(dFdx|dFdy|fwidth)\s*\(/g) || []).length,
      transc: (body.match(/\b(pow|exp|exp2|log|log2|sin|cos|atan|acos|asin)\s*\(/g) || []).length, loops: (body.match(/\bfor\s*\(|\bwhile\s*\(/g) || []).length, ifs: (body.match(/\bif\s*\(/g) || []).length };
    seen.add(name);
    for (const [f] of fns) {
      if (f === name || seen.has(f)) continue;
      const n = (body.match(new RegExp(`\\b${f}\\s*\\(`, 'g')) || []).length;
      if (!n) continue;
      const k = cost(f, new Set(seen));
      // a noise helper counts once per call (its own inner hashes are its cost, not more calls)
      c.taps += n * k.taps; c.noise += NOISE.test(f) ? n : n * k.noise; c.deriv += n * k.deriv; c.transc += n * k.transc; c.loops += n * k.loops; c.ifs += n * k.ifs;
    }
    memo.set(name, c);
    return c;
  };
  return { ...cost('main'), functions: fns.size, lines: s.split('\n').filter((l) => l.trim()).length };
}

async function main() {
  const arg = (k, d) => (process.argv.includes(`--${k}`) ? process.argv[process.argv.indexOf(`--${k}`) + 1] : d);
  const port = Number(arg('port', 5343)), only = arg('only', 'P01,P05,P07,P10').split(','), lod = Number(arg('lod', 0));
  process.env.JJ_MAP = 'peakpark';
  const L = await import(path.join(root, 'src/park/layout.js'));
  const { peakShots } = await import(path.join(here, 'cams.mjs'));
  const { startServer, launch } = await import(path.join(here, 'lib.mjs'));
  const { openShot, pageHelpers, exposeThree } = await import(path.join(here, 'overdraw.mjs'));
  let { shots } = peakShots(L);
  shots = shots.filter((s) => only.some((o) => s.name.startsWith(o)) && !s.q.includes('t=LAND'));
  const server = await startServer(root, port), browser = await launch();
  const report = { query: arg('q', ''), lod, shots: [] };
  try {
    for (const s of shots) {
      const { ctx, page, errors } = await openShot(browser, port, s, arg('q', ''));
      await exposeThree(page); await page.evaluate(pageHelpers);
      // the programs and their fragment sources, before anything is swapped
      const progs = await page.evaluate(() => {
        const R = window.__R, gl = R.getContext();
        return R.info.programs.map((p, i) => { const sh = gl.getAttachedShaders(p.program); const fs = sh.map((x) => ({ type: gl.getShaderParameter(x, gl.SHADER_TYPE), src: gl.getShaderSource(x) })).find((x) => x.type === gl.FRAGMENT_SHADER);
          return { i, name: p.name, cacheKey: String(p.cacheKey).slice(0, 40), usedTimes: p.usedTimes, src: fs ? fs.src : '' }; });
      });
      await page.evaluate(async (lod) => { const { SHARED } = await import('/src/render/shaderLib.js'); SHARED.uLod.value = lod; }, lod);
      // coverage: opaque objects show their program's id; transparent ones are measured alone (fragments per pixel)
      const cov = await page.evaluate((lod) => {
        const R = window.__R, T = window.__THREE, scene = window.__scene, cam = window.__camera, M = window.__peakMeasure;
        const P = R.info.programs, idOf = new Map(P.map((p, i) => [p, i]));
        const objs = M.select('all'), opaque = [], trans = new Map(), progOf = new Map(), names = {};
        for (const o of objs) {
          const m = Array.isArray(o.material) ? o.material[0] : o.material, pr = R.properties.get(m).currentProgram, id = pr ? idOf.get(pr) : undefined;
          if (id === undefined) continue;
          progOf.set(o, id); (names[id] ||= new Set()).add(m.name || o.name || o.type);
          if (m.transparent || m.blending !== T.NormalBlending && m.blending !== T.NoBlending) { if (!trans.has(id)) trans.set(id, []); trans.get(id).push(o); } else opaque.push(o);
        }
        const out = { pixels: 0, opaque: {}, transparent: {} };
        for (const [id, list] of trans) out.transparent[id] = M.overdraw(list).mean;
        // the id frame
        const size = R.getDrawingBufferSize(new T.Vector2()), W = size.x, H = size.y;
        const rt = new T.WebGLRenderTarget(W, H);
        const hidden = []; scene.traverse((o) => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.visible && !opaque.includes(o)) { o.visible = false; hidden.push(o); } });
        const done = new Set();
        for (const o of opaque) for (const m of (Array.isArray(o.material) ? o.material : [o.material])) {
          if (done.has(m)) continue; done.add(m); const id = progOf.get(o) + 1;
          M.inject(m, `gl_FragColor = vec4(${(id & 255) / 255}, ${((id >> 8) & 255) / 255}, 0.0, 1.0);`, 'id' + id); m.blending = T.NoBlending;
        }
        const bg = scene.background; scene.background = null;
        R.setRenderTarget(rt); R.setClearColor(0x000000, 0); R.clear(); R.render(scene, cam); R.setRenderTarget(null);
        scene.background = bg;
        const px = new Uint8Array(W * H * 4); R.readRenderTargetPixels(rt, 0, 0, W, H, px); rt.dispose();
        for (let i = 0; i < W * H; i++) { const id = px[i * 4] + (px[i * 4 + 1] << 8); if (!id) continue; out.opaque[id - 1] = (out.opaque[id - 1] || 0) + 1; }
        for (const k in out.opaque) out.opaque[k] = +(out.opaque[k] / (W * H)).toFixed(4);
        out.pixels = W * H; out.names = Object.fromEntries(Object.entries(names).map(([k, v]) => [k, [...v].slice(0, 3).join(',')]));
        for (const o of hidden) o.visible = true;
        return out;
      }, lod);
      const rows = progs.map((p) => {
        const a = analyse(p.src), c = cov.opaque[p.i] || 0, t = cov.transparent[p.i] || 0, shade = c + t;
        return { program: `${p.name}${cov.names[p.i] && cov.names[p.i] !== p.name ? ' ' + cov.names[p.i] : ''}`, i: p.i, coverage: c, layers: t, taps: a.taps, noise: a.noise, deriv: a.deriv, transc: a.transc, loops: a.loops, lines: a.lines,
          weightedTaps: +(shade * a.taps).toFixed(3), weightedNoise: +(shade * a.noise).toFixed(3) };
      }).sort((x, y) => (y.coverage + y.layers) - (x.coverage + x.layers));
      const tot = (k) => +rows.reduce((a, r) => a + r[k], 0).toFixed(3);
      const sum = { shot: s.name, programs: rows.length, tapsPerPixel: tot('weightedTaps'), noisePerPixel: tot('weightedNoise'), opaqueCovered: +Object.values(cov.opaque).reduce((a, b) => a + b, 0).toFixed(3), errors };
      report.shots.push({ ...sum, rows });
      console.log(`\n${s.name}: ${rows.length} programs, frame mean ${sum.tapsPerPixel} taps / pixel, ${sum.noisePerPixel} noise calls / pixel (opaque covered ${sum.opaqueCovered})`);
      console.log('program'.padEnd(34) + 'cover'.padStart(7) + 'layers'.padStart(7) + 'taps'.padStart(6) + 'noise'.padStart(6) + 'deriv'.padStart(6) + 'trans'.padStart(6) + 'loops'.padStart(6) + 'w.taps'.padStart(8) + 'w.noise'.padStart(8));
      for (const r of rows) if (flagAll() || r.coverage + r.layers > 0.001) console.log(String(r.program).slice(0, 33).padEnd(34) + r.coverage.toFixed(3).padStart(7) + r.layers.toFixed(2).padStart(7) + String(r.taps).padStart(6) + String(r.noise).padStart(6) + String(r.deriv).padStart(6) + String(r.transc).padStart(6) + String(r.loops).padStart(6) + r.weightedTaps.toFixed(2).padStart(8) + r.weightedNoise.toFixed(2).padStart(8));
      await ctx.close();
    }
  } finally { await browser.close(); await server.close(); }
  const outFile = arg('out', null);
  if (outFile) { fs.mkdirSync(path.dirname(path.resolve(outFile)), { recursive: true }); fs.writeFileSync(outFile, JSON.stringify(report, null, 1)); }
}
const flagAll = () => process.argv.includes('--all');

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(e); process.exit(1); });
