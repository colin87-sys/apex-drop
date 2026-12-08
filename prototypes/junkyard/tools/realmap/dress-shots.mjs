// FROZEN WOOD dressing pass probe: node tools/realmap/dress-shots.mjs <out dir> <label> [--port 5301] [--spawns start,big-park,village-park,hotels]
// Serves dist/ (npm run build first), rides each spawn for ~3.5 s in headless Chromium (SwiftShader) and writes <out>/<label>_<spawn>.png plus <out>/<label>_stats.json
// (the page's own "fps / draw calls / k triangles" read-out). Needs playwright (the repo's node_modules).
// --close all|name,name: fixed-camera close-ups of the lettered objects (signs_<name>.png at deviceScaleFactor 2): the camera stands a few metres in front of the readable face of one record (see TARGETS).
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const require = createRequire(new URL('../x.mjs', import.meta.url));
const { chromium } = require('playwright');
const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d);
const out = process.argv[2] || 'shots', label = process.argv[3] || 'shot', port = Number(arg('--port', 5301));
const spawns = arg('--spawns', 'start,big-park,village-park,hotels').split(',');
fs.mkdirSync(out, { recursive: true });
const root = path.resolve(arg('--dist', new URL('../../dist', import.meta.url).pathname));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.txt': 'text/plain', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(root, p);
  if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(port);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });

// ---- close-ups: a fixed camera in front of one record's readable face
const TARGETS = {
  letters_frozen: { find: (R) => R.letters('FROZEN'), dist: 44, fov: 50 },
  letters_wood: { find: (R) => R.letters('WOOD'), dist: 40, fov: 50 },
  round_red: { find: (R) => R.byName(/^Sign_Round/, /Red/), dist: 3.2, fov: 40, at: (r) => r.hy - 0.3 },
  round_blue: { find: (R) => R.byName(/^Sign_Round/, /Blue/), dist: 3.2, fov: 40, at: (r) => r.hy - 0.3 },
  round_green: { find: (R) => R.byName(/^Sign_Round/, /Green/), dist: 3.2, fov: 40, at: (r) => r.hy - 0.3 },
  round_warning: { find: (R) => R.byName(/^Sign_Round/, /Signs_Damaged/), dist: 3.0, fov: 40, at: (r) => r.hy - 0.3 },
  check_yourself: { find: (R) => R.byName(/^Sign_Large/), dist: 7.5, fov: 50, at: (r) => r.hy - 1.65 },
  smart_board: { find: (R) => R.byName(/^Sign_2x4/), dist: 3.6, fov: 50, at: (r) => r.hy - 1.0 },
  gap: { find: (R) => R.byName(/^Sign_Square/), dist: 2.6, fov: 45, at: (r) => r.hy - 0.45 },
  feather_red: { find: (R) => R.byName(/^AdvertFlag/, /Flag_540_Mute/), dist: 8, fov: 50, at: (r) => r.hy - 2.4, off: 0.4 },
  kings_flag: { find: (R) => R.byName(/^AdvertFlag/, /Kings/), dist: 8, fov: 50, at: (r) => r.hy - 2.4, off: 0.4 },
  flag_gate: { find: (R) => R.byName(/^FlagGate$/), dist: 6, fov: 50, at: (r) => -r.hy + 3.9 },
  flagport: { find: (R) => R.byName(/^FlagportRed/), dist: 5, fov: 50, at: (r) => -r.hy + 1.6 },
  advert_net: { find: (R) => R.byName(/^AdvertNet$/), dist: 7.5, fov: 50 },
  closed_net: { find: (R) => R.byName(/^WarningNet/), dist: 7.5, fov: 50 },
  direction_net: { find: (R) => R.byName(/^SafetyNetDirections/), dist: 5, fov: 50 },
  party_tent: { find: (R) => R.byName(/^PartyTent/), dist: 14, fov: 55, at: (r) => -r.hy + 3.2, side: 'a0' },
  blimp: { find: (R) => R.byName(/^Blimp/), dist: 46, fov: 50, side: 'a1' },
  helipad: { find: (R) => R.byName(/^Helipad/), dist: 0, fov: 55, above: 16 },
  car: { find: (R) => R.byName(/^body$/, /Grey/), dist: 7.5, fov: 50, side: 'a1', oblique: 0.5 },
  snowcat: { find: (R) => R.byName(/^SnowcatLower/), dist: 16, fov: 50, side: 'a1', oblique: 0.5, at: (r) => r.hy + 0.6 },
  banner: { find: (R) => R.byName(/^Flag_LShape/), dist: 12, fov: 50, at: () => 0, banner: true },
  cube: { find: (R) => R.byName(/^AdvertCube/), dist: 12, fov: 50, side: 'a0' },
  tag_bmb: { find: (R) => R.byName(/^Tag_32/), dist: 4, fov: 50, like: 'WOOD' },
  tag_trex: { find: (R) => R.byName(/^Tag_31/), dist: 4, fov: 50, like: 'WOOD' },
};
async function closeCams(names) {
  process.env.JJ_MAP = 'frozenwood'; globalThis.location ||= { search: '' };
  const DR = await import('../../src/render/props/frozenwoodDress.js'), LT = await import('../../src/render/props/frozenwoodLetters.js'), T = await import('../../src/park/terrain.js'), THREE = await import('three');
  const rows = DR.visualRows();
  const R = {
    byName: (re, mre) => rows.find((r) => re.test(r.name) && (!mre || mre.test(`${r.mats} ${r.hint}`))),
    letters: (w) => LT.letterWords(rows).filter((l) => l.word === w),
  };
  const cams = [];
  for (const name of names) {
    const t = TARGETS[name]; if (!t) { console.log('no target', name); continue; }
    const found = t.find(R); if (!found) { console.log('not found', name); continue; }
    let c, n, up = new THREE.Vector3(0, 1, 0), dist = t.dist, lookY;
    if (Array.isArray(found)) { // a word: the centre of its letters, from the reader's side
      c = new THREE.Vector3(); for (const l of found) c.add(new THREE.Vector3(l.row.px, l.row.py, -l.row.pz)); c.multiplyScalar(1 / found.length); n = found[0].n.clone(); lookY = c.y;
    } else {
      const r = DR.placedRow(found, T.groundAt), F = DR.frameOf(r); c = new THREE.Vector3(r.px, r.py, -r.pz);
      const thinX = r.hx <= r.hz, nA = t.side === 'a0' ? F.a0 : t.side === 'a1' ? F.z : (thinX ? F.a0 : F.z);
      n = nA.clone().multiplyScalar(nA.z >= 0 ? 1 : -1);
      if (t.like) n = LT.letterWords(rows).find((l) => l.word === t.like).n.clone();
      if (t.oblique) n.applyAxisAngle(up, t.oblique);
      lookY = r.py + (t.at ? t.at(r) : 0);
      if (t.banner) { const near = rows.filter((q) => /^(Left|Right)PoleShape$/.test(q.name) && Math.hypot(q.px - r.px, q.pz - r.pz) < 9), poles = [near.find((q) => /^Left/.test(q.name)), near.find((q) => /^Right/.test(q.name))].filter(Boolean); if (poles.length === 2) { const A = new THREE.Vector3(poles[0].px, 0, -poles[0].pz), B = new THREE.Vector3(poles[1].px, 0, -poles[1].pz); n = new THREE.Vector3().crossVectors(B.clone().sub(A), up).normalize(); lookY = T.groundAt(r.px, r.pz) + 4.4; c.y = lookY; } }
      if (t.off) c.addScaledVector(new THREE.Vector3().crossVectors(up, n), t.off);
    }
    const cam = c.clone().addScaledVector(n, dist).setY(lookY + (t.above || 0.3)); if (t.above) { cam.copy(c).setY(c.y + (found.hy || 1) + t.above); cam.addScaledVector(n, 0.01); }
    const look = c.clone().setY(lookY - (t.above ? 0 : 0.0));
    const f = (v) => [v.x, v.y - T.groundAt(v.x, -v.z), -v.z].map((q) => q.toFixed(2)).join(','); // (the at: camera takes the height above the snow)
    cams.push({ name: `signs_${name}`, at: `${f(cam)},${f(look)},${t.fov}`, t });
  }
  return cams;
}
const stats = {}, errs = [];
if (arg('--close', '')) { // close-ups: --close all|name,name -> <out>/signs_<name>.png at deviceScaleFactor 2
  const want = arg('--close', 'all') === 'all' ? Object.keys(TARGETS) : arg('--close', '').split(',');
  for (const c of await closeCams(want)) {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
    await ctx.addInitScript(() => { try { localStorage.setItem('junkyard-jam-guide-seen', '1'); } catch (e) { /* */ } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(`${c.name}: PAGEERR ${e.message}`));
    p.on('console', (m) => { if (m.type() === 'error' && !/vibrate|favicon/.test(m.text())) errs.push(`${c.name}: ${m.text().slice(0, 160)}`); });
    await p.goto(`http://127.0.0.1:${port}/?map=frozenwood&hud=0&cam=${encodeURIComponent('at:' + c.at)}`);
    await p.waitForFunction(() => window.__shotReady || window.__ready, null, { timeout: 150000 }).catch(() => errs.push(c.name + ' not ready'));
    await p.waitForTimeout(Number(arg('--wait', 4000)));
    await p.evaluate(() => { const e = document.getElementById('fps'); if (e) e.style.display = 'none'; });
    await p.screenshot({ path: `${out}/${c.name}.png` }); console.log(c.name, c.at);
    await ctx.close();
  }
  await b.close(); srv.close(); if (errs.length) console.log('ERRORS', errs.slice(0, 8)); process.exit(0);
}
if (arg('--cams', '')) { // fixed cameras: --cams file.json = [{ name, at: 'x,h,z,lx,lh,lz,fov' }] in the map frame (frozen-shots.mjs style), no ride
  const cams = JSON.parse(fs.readFileSync(arg('--cams', ''), 'utf8'));
  for (const c of cams) {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
    await ctx.addInitScript(() => { try { localStorage.setItem('junkyard-jam-guide-seen', '1'); } catch (e) { /* */ } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(`${c.name}: PAGEERR ${e.message}`));
    await p.goto(`http://127.0.0.1:${port}/?map=frozenwood&hud=0&cam=${encodeURIComponent('at:' + c.at)}`);
    await p.waitForFunction(() => window.__shotReady || window.__ready, null, { timeout: 150000 }).catch(() => errs.push(c.name + ' not ready'));
    await p.waitForTimeout(5000);
    const reads = [];
    for (let i = 0; i < 5; i++) { reads.push(await p.evaluate(() => (document.getElementById('fps')?.textContent || '').trim())); await p.waitForTimeout(600); }
    stats[c.name] = reads.map((t) => { const m = /(\d+) fps\s+(\d+) dc\s+(\d+)k tri/.exec(t); return m ? { fps: +m[1], dc: +m[2], ktri: +m[3] } : { raw: t }; });
    await p.evaluate(() => { const e = document.getElementById('fps'); if (e) e.style.display = 'none'; });
    await p.screenshot({ path: `${out}/${label}_${c.name}.png` }); console.log(c.name, JSON.stringify(stats[c.name].slice(-1)));
    await ctx.close();
  }
  fs.writeFileSync(`${out}/${label}_stats.json`, JSON.stringify({ stats, errs }, null, 1));
  await b.close(); srv.close(); if (errs.length) console.log('ERRORS', errs.slice(0, 6)); process.exit(0);
}
for (const sp of spawns) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('junkyard-jam-guide-seen', '1'); } catch (e) { /* */ } });
  const p = await ctx.newPage();
  p.on('console', (m) => { if (m.type() === 'error' && !/vibrate|favicon/.test(m.text())) errs.push(`${sp}: ${m.text().slice(0, 200)}`); });
  p.on('pageerror', (e) => errs.push(`${sp}: PAGEERR ${e.message}`));
  await p.goto(`http://127.0.0.1:${port}/?map=frozenwood&spawn=${sp}`);
  await p.waitForTimeout(9000);
  await p.mouse.click(640, 360);
  await p.waitForTimeout(3500);
  const reads = [];
  for (let i = 0; i < 6; i++) { reads.push(await p.evaluate(() => (document.getElementById('fps')?.textContent || '').trim())); await p.waitForTimeout(700); }
  await p.screenshot({ path: `${out}/${label}_${sp}.png` });
  stats[sp] = reads.map((s) => { const m = /(\d+) fps\s+(\d+) dc\s+(\d+)k tri/.exec(s); return m ? { fps: +m[1], dc: +m[2], ktri: +m[3] } : { raw: s }; });
  console.log(sp, JSON.stringify(stats[sp].slice(-2)));
  await ctx.close();
}
fs.writeFileSync(`${out}/${label}_stats.json`, JSON.stringify({ stats, errs }, null, 1));
await b.close(); srv.close();
if (errs.length) console.log('ERRORS', errs.slice(0, 6));
