// PEAK PARK AAA look, WP7: a test still of the generated fir: the Tripo source GLB (tool-only GLTFLoader), LOD0 and LOD1 (src/render/peak/firModel.js
// loadGenFir) at three turntable angles, plus LOD0 at 4 m / 12 m / 30 m screen sizes. Headless Chromium (SwiftShader) on the game's Vite server.
//   node tools/peakpark/assets/fir-still.mjs [--out /mnt/project-files/aaa-peakpark/wp7/fir_lods.png] [--port 5373] [--q "ktx2=0"]
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const game = path.resolve(here, '../../..');
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i >= 0 ? process.argv[i + 1] : d; };
const out = arg('out', '/mnt/project-files/aaa-peakpark/wp7/fir_lods.png'), port = Number(arg('port', 5373)), q = arg('q', '');
const glb = arg('glb', '/mnt/project-files/aaa-peakpark/assets/src/fir.glb');
const { startServer, launch } = await import(path.join(game, 'tools/peakpark/lib.mjs'));
const server = await startServer(game, port);
const browser = await launch();
const W = 1200, H = 1240;
try {
  const ctx = await browser.newContext({ viewport: { width: W, height: H } });
  await ctx.route(/\/__fir\.glb$/, (r) => r.fulfill({ body: fs.readFileSync(glb), contentType: 'model/gltf-binary' }));
  await ctx.route(/\/__fir\.html/, (r) => r.fulfill({ contentType: 'text/html', body: `<!doctype html><body style="margin:0;background:#000"><canvas id=c width=${W} height=${H}></canvas>
<script type=module>
// one three.js for everything: the URL Vite rewrote 'three' to in the game's own module
const threeUrl = /from[ ]+["']([^"']*three[^"']*)["']/.exec(await (await fetch('/src/render/peak/firModel.js')).text())[1];
const THREE = await import(threeUrl);
const { GLTFLoader } = await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js');
const { loadGenFir } = await import('/src/render/peak/firModel.js');
const { preloadPeakTextures, peakTexturesSettled, peakTextureStatus } = await import('/src/render/peak/textures.js');
const r = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true });
r.setScissorTest(true);
const fir = await loadGenFir({ tier: new URLSearchParams(location.search).get('tier') || 'high' });
await preloadPeakTextures(r, { wait: true }); await peakTexturesSettled();
const src = (await new GLTFLoader().loadAsync('/__fir.glb')).scene;
const box = new THREE.Box3().setFromObject(src); const s = 1 / (box.max.y - box.min.y); src.scale.setScalar(s); src.position.y = -box.min.y * s;
src.traverse((o) => { if (o.isMesh) o.material = new THREE.MeshLambertMaterial({ map: o.material.map }); });
const mat = new THREE.MeshLambertMaterial({ map: fir.map });
const scene = (obj) => { const sc = new THREE.Scene(); sc.background = new THREE.Color('#b9bfdc');
  sc.add(new THREE.HemisphereLight('#dfe4ff', '#8a8fa8', 1.4)); const d = new THREE.DirectionalLight('#fff2e6', 2.2); d.position.set(2, 3, 2); sc.add(d); sc.add(obj); return sc; };
const rows = [['source GLB ' + 4870, src], ['LOD0 ' + fir.lod0.attributes.position.count / 3, new THREE.Mesh(fir.lod0, mat)], ['LOD1 ' + fir.lod1.attributes.position.count / 3, new THREE.Mesh(fir.lod1, mat)]];
const cw = ${W} / 4, ch = ${H} / 3;
rows.forEach(([label, obj], ri) => {
  const sc = scene(obj);
  for (let ci = 0; ci < 4; ci++) {
    const cam = new THREE.PerspectiveCamera(30, cw / ch, 0.01, 100);
    if (ci < 3) { const a = ci * 2.1; cam.position.set(Math.sin(a) * 2.3, 0.75, Math.cos(a) * 2.3); cam.lookAt(0, 0.5, 0); }
    else { cam.position.set(0, -0.6, 2.0); cam.lookAt(0, 0.55, 0); } // from below: the bough undersides
    const x = ci * cw, y = (2 - ri) * ch;
    r.setViewport(x, y, cw, ch); r.setScissor(x, y, cw, ch); r.render(sc, cam);
  }
});
window.__labels = rows.map((x) => x[0]); window.__status = peakTextureStatus(); window.__done = true;
</script>` }));
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(`http://127.0.0.1:${port}/__fir.html?${q}`);
  await page.waitForFunction(() => window.__done, null, { timeout: 120000 }).catch((e) => { console.error(errs); throw e; });
  const info = await page.evaluate(() => ({ labels: window.__labels, tex: window.__status.entries }));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  await page.locator('#c').screenshot({ path: out });
  console.log(JSON.stringify(info), errs.length ? 'errors: ' + errs.join(' | ') : 'no errors', '->', out);
} finally { await browser.close(); await server.close(); }
