// WS5 debug probe: stage a shot, list scene children, then screenshot with top-level children hidden
// (by index or name) and named meshes tinted flat red (to see which mesh draws what).
// node tools/envgen/alpine-probe.mjs --id H1-resort --hide "11,alpine:range" --out /tmp/x.png
import { arg, captureShot, launch, openGame, startServer } from '../visual/lib/harness.mjs';
const id = arg('id', 'H1-resort');
const hide = arg('hide', '');
const out = arg('out', '/tmp/probe.png');
const tier = arg('tier', 'high');
const { server, url } = await startServer();
const browser = await launch();
try {
  const g = await openGame(browser, { url, tier });
  await captureShot(g.page, id, null);
  const list = await g.page.evaluate(([hide]) => {
    const sc = window.__apexDrop.gfx.scene;
    const hs = hide ? hide.split(',') : [];
    const rows = [];
    sc.children.forEach((c, i) => {
      let n = 0; c.traverse(() => n++);
      rows.push(`${i} ${c.type} ${c.name || ''} ud=${Object.keys(c.userData || {}).join('|')} n=${n} vis=${c.visible}`);
      if (hs.includes(String(i)) || hs.includes(c.name)) c.visible = false;
    });
    sc.children.filter((c) => /^(next:terrain|kit:)/.test(c.name)).forEach((g) => g.traverse((o) => rows.push("  - " + o.type + " " + o.name + " vis=" + o.visible + (o.geometry ? " v=" + o.geometry.attributes.position.count : ""))));
    // nested by name
    sc.traverse((o) => { if (o.name && hs.includes(o.name) && o.material) { o.material = o.material.clone(); o.material.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace(/}\s*$/, ' gl_FragColor = vec4(1.0,0.0,0.0,1.0); }'); }; o.material.needsUpdate = true; } });
    window.__apexDrop.gfx.render();
    return rows;
  }, [hide]);
  console.log(list.join('\n'));
  await g.page.screenshot({ path: out });
} finally { await browser.close(); await server.close(); }
