// WS5 debug: dump the staged camera of a shot as JSON (position, quaternion, fov, aspect).
import { arg, captureShot, launch, openGame, startServer } from '../visual/lib/harness.mjs';
const ids = arg('ids', 'H1-resort').split(',');
const { server, url } = await startServer();
const browser = await launch();
try {
  const g = await openGame(browser, { url, tier: 'high' });
  const out = {};
  for (const id of ids) {
    await captureShot(g.page, id, null);
    out[id] = await g.page.evaluate(() => {
      const c = window.__apexDrop.gfx.camera || window.__apexDrop.gfx.scene.children.find((o) => o.isCamera);
      c.updateMatrixWorld();
      return { p: c.position.toArray(), q: c.quaternion.toArray(), fov: c.fov, aspect: c.aspect, near: c.near, far: c.far };
    });
  }
  console.log(JSON.stringify(out));
} finally { await browser.close(); await server.close(); }
