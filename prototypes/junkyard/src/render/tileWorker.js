// Perf plan v2-perf2, stage 3.2: snow tiles built off the main thread. A module worker that runs the same builders
// as the time-sliced path (tilebuild.js: no three.js, no DOM) to the end and posts the arrays back as transferables.
//   in:  { id, kind: 'tile', x0, z0, opts } | { id, kind: 'coarse', level, x0, z0, opts }
//   out: { id, arrays } | { id, error }
import { buildCoarse, buildTile, runToEnd } from './tilebuild.js';

self.onmessage = (e) => {
  const m = e.data;
  try {
    const arrays = runToEnd(m.kind === 'tile' ? buildTile(m.x0, m.z0, m.opts || {}) : buildCoarse(m.level, m.x0, m.z0, m.opts || {}));
    const buffers = new Set();
    for (const k of ['position', 'normal', 'groom', 'ao', 'surface', 'index']) if (arrays[k]) buffers.add(arrays[k].buffer);
    self.postMessage({ id: m.id, arrays }, [...buffers]);
  } catch (err) {
    self.postMessage({ id: m.id, error: String(err && err.stack || err) });
  }
};
