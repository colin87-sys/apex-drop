// Big generated data (a map's heightfield, features, meshes, trees) is kept as separate text files next to its module, not as string literals inside the JS chunk: the page and its tile worker
// are two bundles, and a literal is copied into both (the Frozen Wood download was 10.5 MB for 6.7 MB of data); a file is one asset, named by its content, fetched once and cached.
// realmap.js (the one place that already awaits at load) fetches the chosen map's files into BLOBS before its data modules run; the data modules then read them synchronously with blob(key, url).
// In Node (tests, tools) a file not preloaded is read from disk on the spot, so a data module imports the same whatever the map id.
export const BLOBS = {};
const nodeFs = () => globalThis.process?.getBuiltinModule?.('node:fs') || null;
// the build inlines a file under 4 KB as a data: URL; a hosted page's content policy may refuse fetch() of data: URLs (the Claude artifact viewer does, and the
// map then never starts), so those are decoded here instead of fetched
function fromDataUrl(href) {
  const i = href.indexOf(',');
  const head = href.slice(5, i), body = href.slice(i + 1);
  if (!/;base64$/.test(head)) return decodeURIComponent(body);
  const bin = atob(body), bytes = new Uint8Array(bin.length);
  for (let k = 0; k < bin.length; k++) bytes[k] = bin.charCodeAt(k);
  return new TextDecoder().decode(bytes);
}
const PENDING = {};
// One shared fetch per key. Every module that reads a blob imports blobsReady.js first (which awaits the chosen map's files): on the Vite dev server sibling data modules evaluate in parallel
// with realmap.js, so relying on realmap.js's own await alone threw "blob ... was not preloaded".
export function loadBlob(key, url) {
  if (BLOBS[key] !== undefined) return Promise.resolve(BLOBS[key]);
  return (PENDING[key] ||= (async () => {
    const fs = nodeFs();
    if (fs && url.protocol === 'file:') return (BLOBS[key] = fs.readFileSync(url, 'utf8'));
    if (String(url).startsWith('data:')) return (BLOBS[key] = fromDataUrl(String(url)));
    const r = await fetch(url);
    if (!r.ok) throw new Error(`blob ${key}: ${r.status}`);
    return (BLOBS[key] = await r.text());
  })());
}
export async function loadBlobs(files) { await Promise.all(Object.entries(files).map(([key, url]) => loadBlob(key, url))); }
export function blob(key, url) {
  if (BLOBS[key] !== undefined) return BLOBS[key];
  const fs = nodeFs();
  if (fs && url.protocol === 'file:') return (BLOBS[key] = fs.readFileSync(url, 'utf8'));
  if (String(url).startsWith('data:')) return (BLOBS[key] = fromDataUrl(String(url)));
  throw new Error(`blob ${key} was not preloaded (realmap.js)`);
}
