// Load a GLB by url. A hosted build that cannot serve .glb files (the artifact host serves text, images and scripts)
// ships each one as base64 text beside it, `<name>.glb.b64.txt`, and sets window.JJ_GLB_B64 (tools/combined-build.mjs).
export async function glbLoad(loader, url) {
  if (!globalThis.JJ_GLB_B64) return loader.loadAsync(url);
  const res = await fetch(`${url}.b64.txt`);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  const text = (await res.text()).trim();
  const bin = atob(text), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return loader.parseAsync(bytes.buffer, url.slice(0, url.lastIndexOf('/') + 1));
}
