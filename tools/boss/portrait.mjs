// APEX DROP boss jumps: the portrait harness (plans/boss-jumps/overhaul/PLAN.md, "The readability
// contract"). Rides boss jumps in the real game at phone size (440 x 724, HUD on), at ROOKIE and
// LEGEND, and measures what the player can really see:
//
// - hero %: with time frozen and the camera shake zeroed, the 3D canvas is rendered, the hero
//   landmark (meshes tagged `userData.heroMesh`) is hidden, the canvas is rendered again, and the
//   pixels that changed inside the clear band (12 % to 82 % of the height) and outside every HUD
//   rectangle are counted, as a percentage of the screen. Anything in front of the landmark
//   (the ramp, other scenery, the HUD) lowers it.
// - zone %: the same for the landing zone of the tier being flown (meshes tagged `userData.zone`).
// - camera yaw against the course heading, roll, pitch; the rider's height on screen (% from top);
//   HUD elements inside the clear band other than the apex meter and the speed readout.
//
// It saves a frame at each --xs lip-relative distance, samples the flight every --dt seconds of
// real time, prints the contract (R1 to R5) per ride and writes report.json in --out.
//
// Rescore captured rides: node tools/boss/portrait.mjs --rescore dir
// Run: node tools/boss/portrait.mjs --out dir [--n 1,2,4,5,6,8,9,10,12] [--tiers ROOKIE,LEGEND]
//      [--xs -300,-220,...] [--dt 0.1] [--point 25,40;60,20] [--extra bullet=0] [--vehicle ski] [--w 440 --h 724]
// Arguments are `--name value` (`--name=value` is ignored). Capture with at most two of these
// running at once: SwiftShader slows down badly with more.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { launch, openGame, startServer, arg } from '../visual/lib/harness.mjs';

const out = path.resolve(arg('out', '/tmp/portrait'));
const jumps = String(arg('n', '1,2,4,5,6,8,9,10,12')).split(',').map(Number);
const tiers = String(arg('tiers', 'ROOKIE,LEGEND')).split(',');
const XS = String(arg('xs', '-300,-220,-160,-110,-70,-40,-15,8,25,45,70,100,135,175,225,290')).split(',').map(Number);
const DT = Number(arg('dt', 0.1));
const W = Number(arg('w', 440));
const H = Number(arg('h', 724));
const FROM = Number(arg('from', -345));
const POINT = arg('point', null) ? String(arg('point')).split(';').map((q) => q.split(',').map(Number)) : null; // x,y[;x,y...]
const VEH = { 1: 'board', 2: 'bike', 4: 'ski', 5: 'board', 6: 'bike', 8: 'ski', 9: 'board', 10: 'bike', 12: 'ski' };
const RIDE = { ROOKIE: [0.97, false], PRO: [1.04, false], LEGEND: [1.12, true], APEX: [1.2, true] };
mkdirSync(out, { recursive: true });

/** In-page: freeze, render with and without the hero / zone, count changed pixels. */
const MEASURE = (opts) => {
  const A = window.__apexDrop;
  const g = A.game;
  const cam = A.camera;
  const gfx = A.gfx;
  const r = window.__ride;
  // zero the shake and settle the camera on this frame
  A.chaseCam.shake = 0;
  A.chaseCam.update(g, A.rider.root.position, 1e-6, 'play');
  const canvas = gfx.renderer.domElement;
  const cr = canvas.getBoundingClientRect();
  const gl = gfx.renderer.getContext();
  const bw = gl.drawingBufferWidth;
  const bh = gl.drawingBufferHeight;
  const read = () => {
    gfx.render();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const px = new Uint8Array(bw * bh * 4);
    gl.readPixels(0, 0, bw, bh, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return px;
  };
  // HUD cover: rectangles of painted HUD elements (in buffer pixels)
  const sw = innerWidth;
  const shh = innerHeight;
  const mask = new Uint8Array(bw * bh);
  const intr = new Set();
  const bandTop = 0.12 * shh;
  const bandBot = 0.82 * shh;
  for (const el of document.querySelectorAll('#app *')) {
    if (el === canvas || el.closest('canvas')) continue;
    const rc = el.getBoundingClientRect();
    if (rc.width < 1 || rc.height < 1 || rc.width * rc.height > 0.35 * sw * shh) continue;
    let op = 1;
    let hidden = false;
    for (let p = el; p && p !== document.body; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (cs.display === 'none' || cs.visibility === 'hidden') { hidden = true; break; }
      op *= Number(cs.opacity);
    }
    if (hidden || op < 0.08) continue;
    const cs = getComputedStyle(el);
    const bg = cs.backgroundColor.match(/[\d.]+/g);
    const paints = (bg && (bg.length < 4 || Number(bg[3]) > 0.05) && cs.backgroundColor !== 'rgba(0, 0, 0, 0)') || cs.backgroundImage !== 'none' ||
      [...el.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()) || /^(svg|img|path)$/i.test(el.tagName) || parseFloat(cs.borderTopWidth) > 0;
    if (!paints) continue;
    const x0 = Math.max(0, Math.floor(((rc.left - cr.left) / cr.width) * bw));
    const x1 = Math.min(bw, Math.ceil(((rc.right - cr.left) / cr.width) * bw));
    const y0 = Math.max(0, Math.floor(((rc.top - cr.top) / cr.height) * bh));
    const y1 = Math.min(bh, Math.ceil(((rc.bottom - cr.top) / cr.height) * bh));
    for (let y = y0; y < y1; y++) mask.fill(1, y * bw + x0, y * bw + x1);
    // in the clear band (with 3 % of slack at its edges for borders and shadows)
    if (rc.bottom > bandTop + 0.03 * shh && rc.top < 0.77 * shh) {
      const allowed = el.closest('#apx-apex-meter, .apx-speed-wrap, #apx-band');
      if (!allowed) intr.add(el.id ? '#' + el.id : '.' + String(el.className).split(' ')[0]);
    }
  }
  const collect = (pred) => {
    const list = [];
    gfx.scene.traverse((o) => {
      if (!o.visible) return;
      if (pred(o)) list.push(o);
    });
    return list;
  };
  const isHero = (o) => o.userData && o.userData.heroMesh;
  const heroes = collect(isHero);
  const zoneTier = opts.zoneTier;
  const zones = collect((o) => o.isMesh && o.userData && o.userData.zone === zoneTier);
  const base = read();
  const diff = (objs) => {
    if (!objs.length) return { pct: 0, cx: null, cy: null };
    for (const o of objs) o.visible = false;
    const b = read();
    for (const o of objs) o.visible = true;
    let n = 0;
    let sx = 0;
    let sy = 0;
    const yTop = Math.floor(bh * (1 - 0.82));
    const yBot = Math.ceil(bh * (1 - 0.12));
    for (let y = yTop; y < yBot; y++) {
      const fy = bh - 1 - y; // screen row from the top
      for (let x = 0; x < bw; x++) {
        const i = y * bw + x;
        if (mask[fy * bw + x]) continue;
        const k = i * 4;
        if (Math.abs(base[k] - b[k]) + Math.abs(base[k + 1] - b[k + 1]) + Math.abs(base[k + 2] - b[k + 2]) > 30) {
          n++;
          sx += x;
          sy += fy;
        }
      }
    }
    return { pct: (100 * n) / (bw * bh), cx: n ? sx / n / bw : null, cy: n ? sy / n / bh : null };
  };
  const hero = diff(heroes);
  const zone = diff(zones);
  // camera against the course heading
  cam.updateMatrixWorld();
  const e = cam.matrixWorld.elements;
  const fwd = [-e[8], -e[9], -e[10]];
  const right = [e[0], e[1], e[2]];
  const sl = g.terrain.centerXSlope(g.s);
  const hl = Math.hypot(sl, 1);
  const hx = sl / hl;
  const hz = -1 / hl;
  const fl = Math.hypot(fwd[0], fwd[2]);
  const yaw = (Math.atan2(fwd[0] / fl * hz - fwd[2] / fl * hx, (fwd[0] / fl) * hx + (fwd[2] / fl) * hz) * 180) / Math.PI;
  const roll = (Math.asin(Math.max(-1, Math.min(1, right[1]))) * 180) / Math.PI;
  const pitch = (Math.asin(Math.max(-1, Math.min(1, fwd[1]))) * 180) / Math.PI;
  const rp = A.rider.root.position.clone();
  rp.y += 0.9;
  rp.project(cam);
  const ba = g.bossAir;
  // --point x,y: where a centred point x m past the lip and y m over the lip top lands on screen
  let point = null;
  if (opts.point) {
    let b = null;
    for (let lap = 0; lap < 4 && !b; lap++) b = g.terrain.planner.plan(lap).bossJumps.find((q) => q.n === r.n);
    point = opts.point.map(([px, py]) => {
      const w = g.terrain.toWorld(r.lipS + px, 0, 0);
      const pp = cam.position.clone().set(w.x, g.terrain.groundY(r.lipS, 0) + b.lipH + py, w.z).project(cam);
      return { x: px, y: py, yPct: +(((1 - pp.y) / 2) * 100).toFixed(1), xPct: +(((pp.x + 1) / 2) * 100).toFixed(1), behind: pp.z > 1 };
    });
  }
  return {
    s: +(g.s - r.lipS).toFixed(1), mode: g.mode, airT: +(g.airT || 0).toFixed(2), real: +r.real.toFixed(2),
    h: +(g.h || 0).toFixed(1), speed: +g.speed.toFixed(1), tier: ba ? ba.tier : null,
    hero: +hero.pct.toFixed(2), heroCx: hero.cx === null ? null : +hero.cx.toFixed(2), heroCy: hero.cy === null ? null : +hero.cy.toFixed(2),
    zone: +zone.pct.toFixed(2), riderY: +(((1 - rp.y) / 2) * 100).toFixed(1),
    yaw: +yaw.toFixed(2), roll: +roll.toFixed(2), pitch: +pitch.toFixed(1),
    camUp: +(A.camera.position.y - A.rider.root.position.y).toFixed(1),
    camBack: +(A.camera.position.z - A.rider.root.position.z).toFixed(1),
    crane: A.chaseCam.cranePitch !== undefined ? +((A.chaseCam.cranePitch * 180) / Math.PI).toFixed(1) : null,
    blend: A.chaseCam.bossBlend !== undefined ? +A.chaseCam.bossBlend.toFixed(2) : null,
    fov: +cam.fov.toFixed(1),
    hud: [...intr], bars: !!document.querySelector('#apx-boss-bars'), nHero: heroes.length, nZone: zones.length,
    ts: g.bossTimeScale !== undefined ? g.bossTimeScale : 1,
    point,
  };
};

function contract(rows, tier) {
  const at = (x) => rows.filter((r) => r.kind === 'x').reduce((best, r) => (!best || Math.abs(r.s - x) < Math.abs(best.s - x) ? r : best), null);
  const res = {};
  // R1: the promise
  const marks = [[-220, 0.4], [-160, 1], [-110, 2.5], [-70, 5]];
  res.R1 = marks.map(([x, m]) => {
    const r = at(x);
    const mid = r && r.heroCx !== null && r.heroCx > 0.25 && r.heroCx < 0.75;
    return { x, hero: r ? r.hero : null, mark: m, mid, pass: !!(r && r.hero >= m && mid) };
  });
  res.R2 = [-40, -15].map((x) => {
    const r = at(x);
    return { x, hero: r ? r.hero : null, pass: !!(r && r.hero >= 1) };
  });
  const air = rows.filter((r) => r.kind === 't' && r.mode === 'air').sort((a, b) => a.real - b.real);
  const need = tier === 'LEGEND' || tier === 'APEX' ? 6 : 10;
  let best = 0;
  let run = 0;
  for (let i = 0; i < air.length; i++) {
    const dt = i ? air[i].real - air[i - 1].real : 0;
    if (air[i].hero >= need) run += i && air[i - 1].hero >= need ? dt : 0;
    else run = 0;
    best = Math.max(best, run);
  }
  res.R3 = { need, seconds: +best.toFixed(2), peak: air.length ? Math.max(...air.map((r) => r.hero)) : 0, pass: best >= 1.2 };
  // R4: from the moment the hero leaves the screen (after having been seen in the flight) to
  // touchdown, and the last 1.5 s of the flight
  if (air.length) {
    const tEnd = air[air.length - 1].real;
    let seen = false;
    let left = null;
    for (const r of air) {
      if (r.hero >= 0.3) { seen = true; left = null; } else if (seen && left === null) left = r.real;
    }
    const from = Math.min(left ?? tEnd, tEnd - 1.5);
    const span = air.filter((r) => r.real >= from);
    const fails = span.filter((r) => r.zone < 0.5).length;
    res.R4 = { from: +(from - air[0].real).toFixed(2), frames: span.length, fails, minZone: span.length ? Math.min(...span.map((r) => r.zone)) : 0, pass: fails === 0 };
  }
  const all = rows.filter((r) => r.s > -300);
  // yaw, roll and the HUD: from the run-in to the touchdown (after it the camera follows the
  // course's bends again and the HUD may speak)
  const landed = rows.findIndex((r, i) => r.s > 0 && !(r.mode === 'air' && r.tier) && rows.slice(0, i).some((q) => q.mode === 'air' && q.tier));
  const jump = all.filter((r) => r.s > -260 && (landed < 0 || r.s < rows[landed].s));
  const yawMax = Math.max(...jump.map((r) => Math.abs(r.yaw)));
  const rollMax = Math.max(...jump.map((r) => Math.abs(r.roll)));
  const ry = air.map((r) => r.riderY);
  const hud = [...new Set(jump.flatMap((r) => r.hud))];
  res.R5 = { yawMax: +yawMax.toFixed(2), rollMax: +rollMax.toFixed(2), riderY: ry.length ? [Math.min(...ry), Math.max(...ry)] : null, hud, bars: all.some((r) => r.bars),
    pass: yawMax < 0.5 && rollMax < 0.5 && (!ry.length || (Math.min(...ry) >= 45 && Math.max(...ry) <= 70)) && !hud.length };
  return res;
}

/** One ride's contract as a line of text. */
function line(n, tier, vehicle, c) {
  const f = (b) => (b ? 'pass' : 'FAIL');
  return `#${n} ${tier} ${vehicle}: R1 ${c.R1.map((q) => `${q.x}:${q.hero}${q.mid ? '' : '(off)'}`).join(' ')} ${f(c.R1.every((q) => q.pass))} | R2 ${c.R2.map((q) => q.hero).join('/')} ${f(c.R2.every((q) => q.pass))} | R3 ${c.R3.seconds}s>=${c.R3.need}% peak ${c.R3.peak} ${f(c.R3.pass)} | R4 ${c.R4 ? `min ${c.R4.minZone} fails ${c.R4.fails}/${c.R4.frames}` : '-'} ${f(c.R4 && c.R4.pass)} | R5 yaw ${c.R5.yawMax} roll ${c.R5.rollMax} riderY ${c.R5.riderY} hud ${c.R5.hud.join(',') || '-'}${c.R5.bars ? ' BARS' : ''} ${f(c.R5.pass)}`;
}

// --rescore dir: score the rides already captured in dir (its NN-tier/rows.json) without riding
if (arg('rescore', null)) {
  const { readdirSync, readFileSync, existsSync } = await import('node:fs');
  const root = path.resolve(arg('rescore'));
  for (const d of readdirSync(root).sort()) {
    const f = path.join(root, d, 'rows.json');
    if (!existsSync(f)) continue;
    const [nn, tier] = d.split('-');
    console.log(line(Number(nn), tier.toUpperCase(), VEH[Number(nn)] || 'board', contract(JSON.parse(readFileSync(f, 'utf8')), tier.toUpperCase())));
  }
  process.exit(0);
}

const { server, url } = await startServer();
const browser = await launch();
const report = [];
try {
  const { page, errors } = await openGame(browser, { url, gfx: arg('gfx', 'legacy'), extra: `boss=1${arg('extra', '') ? '&' + arg('extra') : ''}` });
  await page.setViewportSize({ width: W, height: H });
  for (const n of jumps) {
    for (const tier of tiers) {
      const vehicle = arg('vehicle', VEH[n] || 'board');
      const [ratio, pop] = RIDE[tier];
      const tag = `${String(n).padStart(2, '0')}-${tier.toLowerCase()}`;
      const dir = path.join(out, tag);
      mkdirSync(dir, { recursive: true });
      await page.evaluate((v) => { const A = window.__apexDrop; A.setFixedDt(1 / 30); A.setVehicle(v); A.startRun(v); }, vehicle);
      await page.waitForTimeout(800);
      const lip = await page.evaluate(([n, ratio, pop, from]) => {
        const A = window.__apexDrop;
        const g = A.game;
        let b = null;
        for (let lap = 0; lap < 4 && !b; lap++) b = g.terrain.planner.plan(lap).bossJumps.find((x) => x.n === n);
        A.setFixedDt(1 / 30);
        g.s = b.lipS + from; g.u = 0; g.h = 0; g.vy = 0; g.mode = 'ground'; g.airJump = null; g.lastBoss = null; g.steerSmooth = 0;
        const prev = window.__ride;
        if (prev) prev.dead = true;
        const r = (window.__ride = { ratio, pop, cruise: 0, lipS: b.lipS, real: 0, frozen: false, landed: false, n });
        const tick = () => {
          if (r.dead) return;
          if (!r.frozen && g.mode === 'air' && g.bossAir) r.real += 1 / 30;
          if (g.mode === 'ground' && g.bossGauge) { r.cruise = g.bossGauge.cruise; g.speed = g.bossGauge.cruise * r.ratio; }
          else if (g.mode === 'ground' && r.cruise && g.s < b.lipS) g.speed = Math.max(g.speed, r.cruise * r.ratio);
          if (r.pop && g.bossGauge && g.bossGauge.toLip < 9) g.popBufferT = 0.3;
          if (g.mode === 'ground' && g.s < b.lipS) g.u = 0;
          if (g.lastBoss && g.lastBoss.n === n) r.landed = true;
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
        A.snapCamera();
        return b.lipS;
      }, [n, ratio, pop, FROM]);
      const rows = [];
      const freeze = async (kind, label, shot) => {
        await page.evaluate(() => { window.__ride.frozen = true; window.__apexDrop.setFixedDt(1e-6); });
        await page.waitForTimeout(60);
        const m = await page.evaluate(MEASURE, { zoneTier: tier, point: POINT });
        m.kind = kind;
        m.label = label;
        if (shot) {
          m.file = path.join(dir, `${label}.png`);
          await page.screenshot({ path: m.file });
        }
        rows.push(m);
        writeFileSync(path.join(dir, 'rows.json'), JSON.stringify(rows, null, 1));
        await page.evaluate(() => { window.__ride.frozen = false; window.__apexDrop.setFixedDt(1 / 30); });
        return m;
      };
      // run-in and in-air frames at fixed distances, flight samples on a real-time clock
      const xs = [...XS].sort((a, b) => a - b);
      let xi = 0;
      let nextT = 0;
      for (let guard = 0; guard < 4000; guard++) {
        const st = await page.evaluate(() => {
          const g = window.__apexDrop.game;
          const r = window.__ride;
          return { s: g.s - r.lipS, air: g.mode === 'air' && !!g.bossAir, real: r.real, landed: r.landed, mode: g.mode };
        });
        if (xi < xs.length && st.s >= xs[xi]) {
          const x = xs[xi++];
          await freeze('x', `x${x >= 0 ? '+' : ''}${x}`, true);
          continue;
        }
        if (st.air && st.real >= nextT) {
          await freeze('t', `t${nextT.toFixed(1)}`, false);
          nextT += DT;
          continue;
        }
        if ((st.landed && st.mode !== 'air' && xi >= xs.length) || st.s > xs[xs.length - 1] + 40) break;
        await page.waitForTimeout(25);
      }
      const c = contract(rows, tier);
      report.push({ n, tier, vehicle, contract: c, rows });
      writeFileSync(path.join(dir, 'rows.json'), JSON.stringify(rows, null, 1));
      console.log(line(n, tier, vehicle, c));
    }
  }
  if (errors.length) console.error(errors.slice(0, 5).join('\n'));
} finally {
  writeFileSync(path.join(out, 'report.json'), JSON.stringify(report.map(({ rows, ...r }) => r), null, 1));
  await browser.close();
  await server.close();
}
