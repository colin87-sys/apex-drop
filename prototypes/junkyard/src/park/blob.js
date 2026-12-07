// Big generated data (a map's heightfield, features, meshes, trees) is kept as separate text files next to its module, not as string literals inside the JS chunk: the page and its tile worker
// are two bundles, and a literal is copied into both (the Frozen Wood download was 10.5 MB for 6.7 MB of data); a file is one asset, named by its content, fetched once and cached.
// Node (tests, tools) reads it from disk; the browser (and the worker) fetches it. Always awaited (top-level await in the data module).
export async function blobText(url) {
  const fs = globalThis.process?.getBuiltinModule?.('node:fs');
  if (fs && url.protocol === 'file:') return fs.readFileSync(url, 'utf8');
  const r = await fetch(url);
  if (!r.ok) throw new Error(`blob ${url}: ${r.status}`);
  return r.text();
}
