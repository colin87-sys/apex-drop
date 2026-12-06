// Glacier PLAY audit: scripted approaches to every rail, take-off and mesh feature (tests/glacierPlay.mjs).
// usage: node tools/glacier/play-audit.mjs [rails|kickers|mesh|chains|all] [--out file.json]   (JJ_GLACIER_PLAY=0 audits the faithful first pass)
import fs from 'node:fs';
process.env.JJ_MAP = 'glacier';
const P = await import('../../tests/glacierPlay.mjs');
const { KICKERS } = await import('../../src/park/layout.js');
const what = process.argv[2] || 'all', outIx = process.argv.indexOf('--out'), out = outIx > 0 ? process.argv[outIx + 1] : null;
const res = {};
const pct = (a, n) => (n ? +(100 * a / n).toFixed(1) : null);

function auditRails() {
  const rows = [];
  for (const g of P.grindLines()) {
    // nIn / *In: the clean trials (the line aims at this rail: its entry within 3 m, no other rail's entry nearer or on the line before it). nAim / anyAim: every trial whose line
    // passes the entry within 3 m, counting a lock of ANY rail (the one a nearer neighbour takes is a right answer).
    const r = { id: g.q.id, shape: g.q.shape, span: +g.span.toFixed(1), buried: g.buried, n: 0, nIn: 0, aim: 0, tap: 0, either: 0, aimIn: 0, tapIn: 0, eitherIn: 0, nAim: 0, anyAim: 0, nU: 0, uAim: 0, uTap: 0, uEither: 0, uWrong: 0, nAm: 0, amAny: 0, other: {}, why: {}, approach: null, across: 0, rise: 0 };
    for (const off of P.OFFSETS) for (const herr of P.HEADINGS) {
      const a = P.railTrial(g, { off, herr, mode: 'aim' }), b = P.railTrial(g, { off, herr, mode: 'tap' });
      r.n++; r.aim += a.locked; r.tap += b.locked; r.either += a.locked || b.locked; r.approach = a.approach;
      if (a.aimed) { r.nAim++; r.anyAim += a.any || b.any; if (a.why) r.why[a.why] = (r.why[a.why] || 0) + 1; }
      // D18: where exactly one rail has an entry on the line (within 1.5 m, 2 to 24 m ahead, heading within 20 degrees of its direction): it must lock, and no other rail may (a wrong grab);
      // where several do (ambiguous), any of them locking is a right answer
      if (a.uniq) { r.nU++; r.uAim += a.locked; r.uTap += b.locked; r.uEither += a.locked || b.locked; r.uWrong += (a.steal ? 1 : 0) + (b.steal ? 1 : 0); } // (a steal: another rail locked within 2.5 s, before the intended one is passed)
      else if (a.amb) { r.nAm++; r.amAny += a.any || b.any; }
      if (a.inIntent) {
        r.nIn++; r.aimIn += a.locked; r.tapIn += b.locked; r.eitherIn += a.locked || b.locked;
        if (!(a.locked || b.locked)) { const o = a.other || b.other || (a.respawn ? 'respawn' : 'none'); r.other[o] = (r.other[o] || 0) + 1; }
      }
      r.across = +a.across.toFixed(0); r.rise = +a.rise.toFixed(1);
    }
    rows.push(r);
  }
  return rows;
}
function auditKickers() {
  const rows = [];
  for (const k of KICKERS) {
    const r = { id: k.id, cls: k.id.slice(0, 2), n: 0, nIn: 0, aim: 0, tap: 0, either: 0, aimIn: 0, tapIn: 0, eitherIn: 0, other: {} };
    for (const off of P.OFFSETS) for (const herr of P.HEADINGS) {
      const a = P.kickerTrial(k, { off, herr, mode: 'aim' }), b = P.kickerTrial(k, { off, herr, mode: 'tap' });
      const inI = a.miss <= k.W / 2 + 1;
      r.n++; r.aim += a.took; r.tap += b.took; r.either += a.took || b.took;
      if (inI) { r.nIn++; r.aimIn += a.took; r.tapIn += b.took; r.eitherIn += a.took || b.took; }
      if (inI && !(a.took || b.took)) { const o = a.otherTake || b.otherTake || a.respawn || b.respawn || 'none'; r.other[o] = (r.other[o] || 0) + 1; }
    }
    rows.push(r);
  }
  return rows;
}
function auditMesh() {
  const rows = [];
  for (const f of P.meshFeatures()) {
    const r = { id: f.id, cls: f.cls, n: 0, nIn: 0, aim: 0, tap: 0, either: 0, aimIn: 0, tapIn: 0, eitherIn: 0, other: {} };
    for (const off of P.OFFSETS) for (const herr of P.HEADINGS) {
      const a = P.meshTrial(f, { off, herr, mode: 'aim' }), b = P.meshTrial(f, { off, herr, mode: 'tap' });
      r.n++; r.aim += a.on; r.tap += b.on; r.either += a.on || b.on;
      if (a.inIntent) { r.nIn++; r.aimIn += a.on; r.tapIn += b.on; r.eitherIn += a.on || b.on; if (!(a.on || b.on)) { const o = a.respawn || 'no entry'; r.other[o] = (r.other[o] || 0) + 1; } }
    }
    rows.push(r);
  }
  return rows;
}
if (what === 'rails' || what === 'all') res.rails = auditRails();
if (what === 'kickers' || what === 'all') res.kickers = auditKickers();
if (what === 'mesh' || what === 'all') res.mesh = auditMesh();
if (what === 'chains' || what === 'all') { const C = await import('../../tests/glacierPlayChains.mjs'); res.chains = C.auditChains({ all: true }); res.transfers = C.auditTransfers(); }

export function summarise(rows, keyOf, inField = true) {
  const t = {};
  for (const r of rows) {
    const c = t[keyOf(r)] || (t[keyOf(r)] = { features: 0, n: 0, nIn: 0, aim: 0, tap: 0, either: 0, aimIn: 0, tapIn: 0, eitherIn: 0, nAim: 0, anyAim: 0, nU: 0, uAim: 0, uTap: 0, uEither: 0, uWrong: 0, nAm: 0, amAny: 0 });
    c.features++; for (const k of ['n', 'nIn', 'aim', 'tap', 'either', 'aimIn', 'tapIn', 'eitherIn', 'nAim', 'anyAim', 'nU', 'uAim', 'uTap', 'uEither', 'uWrong', 'nAm', 'amAny']) c[k] += r[k] || 0;
  }
  return Object.fromEntries(Object.entries(t).map(([k, c]) => [k, { features: c.features, trials: c.n, aimAll: pct(c.aim, c.n), tapAll: pct(c.tap, c.n), eitherAll: pct(c.either, c.n), trialsAimed: c.nAim, anyRailAimed: pct(c.anyAim, c.nAim), trialsIn: c.nIn, aimIn: pct(c.aimIn, c.nIn), tapIn: pct(c.tapIn, c.nIn), eitherIn: pct(c.eitherIn, c.nIn), trialsUniq: c.nU, uniqAim: pct(c.uAim, c.nU), uniqTap: pct(c.uTap, c.nU), uniqEither: pct(c.uEither, c.nU), wrongGrabs: c.uWrong, trialsAmb: c.nAm, ambAny: pct(c.amAny, c.nAm) }]));
}
if (res.rails) res.railSummary = { all: summarise(res.rails, () => 'all grind lines'), freeSpan: summarise(res.rails.filter((r) => !r.buried), () => 'unburied rails'), byShape: summarise(res.rails, (r) => r.shape + (r.buried ? ' (partly buried)' : '')) };
if (res.kickers) res.kickerSummary = summarise(res.kickers, (r) => r.cls);
if (res.mesh) res.meshSummary = summarise(res.mesh, (r) => r.cls);
if (res.chains) console.log('chains (kicker to rail, every pair within 25 m):\n' + res.chains.map((c) => `${c.k}->${c.rail} near ${c.near} lat ${c.lat} inLine ${c.inLine ? 1 : 0} aim ${c.aim}/${c.n} tap ${c.tap}/${c.n} anyAim ${c.anyAim} anyTap ${c.anyTap}${c.other ? ' other ' + c.other : ''}`).join('\n'));
if (res.transfers) console.log('transfers (rail to rail, rail to take-off):\n' + res.transfers.map((c) => `${c.kind} ${c.from}->${c.to} near ${c.near} lat ${c.lat} aim ${c.aim}/${c.n} tap ${c.tap}/${c.n} either ${c.either}${Object.keys(c.other).length ? ' ' + JSON.stringify(c.other) : ''}`).join('\n'));
console.log(JSON.stringify({ rails: res.railSummary, kickers: res.kickerSummary, mesh: res.meshSummary }, null, 1));
if (res.rails) console.log('failing rails (eitherIn < 95):', res.rails.filter((r) => r.nIn && 100 * r.eitherIn / r.nIn < 95).map((r) => `${r.id}${r.buried ? 'b' : ''}:${pct(r.eitherIn, r.nIn)}${Object.keys(r.other).length ? '[' + Object.entries(r.other).map(([k, v]) => k + 'x' + v).join(',') + ']' : ''}`).join(' '));
if (res.rails) console.log('per rail (nU uniq lock aim/tap/either %, wrong grabs; nAm amb any %):\n' + res.rails.map((r) => `${r.id}${r.buried ? 'b' : ''} nIn ${r.nIn} either ${pct(r.eitherIn, r.nIn)} | uniq ${r.nU} ${pct(r.uAim, r.nU)}/${pct(r.uTap, r.nU)}/${pct(r.uEither, r.nU)} wrong ${r.uWrong} | amb ${r.nAm} ${pct(r.amAny, r.nAm)} | anyAimed ${pct(r.anyAim, r.nAim)}`).join('\n'));
if (res.kickers) console.log('failing kickers:', res.kickers.filter((r) => r.nIn && 100 * r.eitherIn / r.nIn < 95).map((r) => `${r.id}:${pct(r.eitherIn, r.nIn)}`).join(' '));
if (res.mesh) console.log('failing mesh:', res.mesh.filter((r) => r.nIn && r.eitherIn / r.nIn < 0.95).map((r) => `${r.id}:${pct(r.eitherIn, r.nIn)}[${Object.entries(r.other).map(([k, v]) => k + 'x' + v)}]`).join(' '));
if (out) fs.writeFileSync(out, JSON.stringify(res));
