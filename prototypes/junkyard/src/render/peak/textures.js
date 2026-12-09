// PEAK PARK AAA look: texture loading (PLAN.md 3.1, 3.4; PLAN_REV2.md R2.7; owner WP5a).
//
//   const t = loadPeakTexture('snow_detail', { colour: false, repeat: true, md: true, tier, fallback: [128, 128, 255, 255] });
//   ... material uniforms use `t` straight away (a 1 x 1 placeholder, so every program compiles once, before the first frame) ...
//   await preloadPeakTextures(renderer);   // lookScene.js, after every material is made
//
// Files: public/assets/peak/<name>.ktx2 (tools/peakpark/encode-ktx2.mjs) with <name>.png (or .webp) beside it as the fallback, and
// <name>_md.* (512^2) when the texture is registered with { md: true }.
// Order: KTX2 through three's KTX2Loader (transcoder public/assets/basis/, fetched only when a .ktx2 is wanted, after the first frame), to the
// best GPU format KTX2Loader.detectSupport finds (ASTC / ETC2 / BC7 / BC1-3, else RGBA8); then the PNG/WebP on any failure: ?ktx2=0,
// PERF.ktx2 false, { ktx2: false } on the texture, the transcoder missing or blocked (a framed host's CSP can refuse its blob worker), the
// transcoder silent for PERF.ktx2Timeout ms once its bytes (or a file's) are here, a 404, PERF.netTimeout ms of network. A texture whose image
// also fails keeps its placeholder colour. Each file is judged on its own: a .ktx2 that is missing (a 404, or the host's index.html with a 200:
// its first 12 bytes are not the KTX 2.0 identifier) sends only that texture to its image; KTX2 goes off for the session only when the
// transcoder itself cannot start or fails on a real file.
// The loaded image is moved into the placeholder object itself (same Texture, new source), then uploaded at once (renderer.initTexture): a
// sampler2D's program does not depend on the texture's format, so nothing compiles when a texture arrives late; only its upload lands.
// Orientation: both paths sample like three's default PNG (flipY = true: image top at v = 1); the encoder flips the .ktx2 rows to match.
// Mips: baked in the .ktx2; generated on upload for the PNG/WebP.
// Timing: on a phone, preloadPeakTextures returns at once and the files load after the first frame (the title screen covers it). Under
// automation (navigator.webdriver: stills, census) it waits for them, so stills stay deterministic; ?peaktex=late forces the late path there.
// ?peaktex=probe registers a test texture 'probe' (checks serve assets/peak/probe.*); the two combine: ?peaktex=probe,late.
import * as THREE from 'three';
import { PERF } from './tables/perf.js';
import { pickTier } from '../quality.js';

const entries = new Map(); // name -> { tex, opts, state, path, ... }
let renderer = null, started = false, tierName = null;
let loaderP = null, ktx2Broken = false, support = null, transcoder = 'off';
const waiters = new Set();
const params = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
const peaktex = (params.get('peaktex') || '').split(',');
const ktx2Wanted = () => PERF.ktx2 && params.get('ktx2') !== '0' && !ktx2Broken;
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

function tier(opts) {
  if (opts.tier) return opts.tier;
  if (!tierName) {
    try {
      let storage = null; try { storage = window.localStorage; } catch { /* blocked */ }
      tierName = pickTier({ params, storage, nav: navigator, screen: { width: screen.width, height: screen.height }, coarse: matchMedia('(pointer: coarse)').matches }).tier;
    } catch { tierName = 'medium'; }
  }
  return tierName;
}
const urlOf = (file) => new URL(PERF.texturePath + file, typeof document !== 'undefined' ? document.baseURI : 'http://localhost/').href;
const timeout = (p, ms, what) => new Promise((res, rej) => { const t = setTimeout(() => rej(new Error(`${what}: no answer in ${ms} ms`)), ms); p.then((v) => { clearTimeout(t); res(v); }, (e) => { clearTimeout(t); rej(e); }); });

/** A texture for `name`, returned at once as a 1 x 1 placeholder whose image is swapped in when it loads (same object).
 *  opts: { colour: bool (sRGB albedo; false = linear data), repeat: bool, anisotropy: number (default PERF.anisotropy[tier]), fallback: [r, g, b, a]
 *  (0..255, the placeholder; e.g. [128, 128, 255, 255] for a normal map), md: bool (a <name>_md 512^2 variant exists; R2.7 rule),
 *  ktx2: false (never compressed: PNG only, e.g. snow_glitter), nearest: true (point sampled, no mips), tier: 'low' | 'medium' | 'high' (default: the page's tier), ext: 'png' | 'webp' }. */
export function loadPeakTexture(name, opts = {}) {
  const had = entries.get(name);
  if (had) return had.tex;
  const t = new THREE.DataTexture(new Uint8Array(opts.fallback || [255, 255, 255, 255]), 1, 1, THREE.RGBAFormat);
  t.name = `peak:${name}`;
  if (opts.colour) t.colorSpace = THREE.SRGBColorSpace;
  if (opts.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (opts.nearest) t.magFilter = t.minFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  const e = { name, tex: t, opts, state: 'placeholder', path: null, ms: 0, error: null };
  entries.set(name, e);
  if (started) start(e); // registered after preloadPeakTextures: load now
  return t;
}

/** Upload the placeholders and start loading every texture registered so far (later ones load as they register). Resolves at once on a
 *  device (files arrive after the first frame), or when every texture has settled under automation; { wait: true | false } overrides. */
export async function preloadPeakTextures(r, { wait } = {}) {
  renderer = r;
  // ?peaktex=probe: one 'probe' texture (assets/peak/probe.ktx2 / .png, served by a check) so the chain can be exercised before any package uses it
  if (peaktex.includes('probe')) loadPeakTexture('probe', { colour: true, repeat: true, fallback: [255, 0, 255, 255] });
  for (const e of entries.values()) if (renderer) renderer.initTexture(e.tex);
  const late = peaktex.includes('late');
  const block = wait ?? (typeof navigator !== 'undefined' && !!navigator.webdriver && !late);
  if (block) { startAll(); await peakTexturesSettled(); return; }
  // after the first frame: two animation frames (the first runs before the game's first render), then the next task
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(startAll, 0)));
  else setTimeout(startAll, 0);
}

/** Resolves when every registered texture has loaded or failed (tools; never needed by materials). */
export function peakTexturesSettled() {
  const pending = () => [...entries.values()].some((e) => e.state === 'placeholder' || e.state === 'loading');
  if (!pending() && (started || !entries.size)) return Promise.resolve(peakTextureStatus());
  return new Promise((res) => { const w = () => { if (!pending()) { waiters.delete(w); res(peakTextureStatus()); } }; waiters.add(w); });
}

/** What happened: { ktx2: wanted, transcoder: 'off' | 'loading' | 'ready' | 'failed' | 'disposed', support (KTX2Loader.detectSupport), tier,
 *  entries: [{ name, state: 'placeholder' | 'loading' | 'ktx2' | 'image' | 'failed', path, ms, format, mips, error }] }. */
export function peakTextureStatus() {
  return { ktx2: !!(PERF.ktx2 && params.get('ktx2') !== '0'), ktx2Broken, transcoder, support, tier: tierName,
    entries: [...entries.values()].map((e) => ({ name: e.name, state: e.state, path: e.path, ms: Math.round(e.ms), format: e.tex.format, compressed: !!e.tex.isCompressedTexture, mips: e.tex.mipmaps?.length || 0, error: e.error })) };
}
if (typeof window !== 'undefined') window.__peakTextures = { status: peakTextureStatus, settled: peakTexturesSettled };

function startAll() { started = true; for (const e of entries.values()) if (e.state === 'placeholder') start(e); notify(); }
function notify() { for (const w of [...waiters]) w(); }

function start(e) {
  e.state = 'loading';
  const t0 = now();
  load(e).catch((err) => { e.state = 'failed'; e.error = String(err?.message || err); })
    .finally(() => { e.ms = now() - t0; notify(); maybeDisposeLoader(); });
}

async function load(e) {
  const T = tier(e.opts), md = e.opts.md ? '_md' : '';
  if (ktx2Wanted() && e.opts.ktx2 !== false) {
    const file = `${e.name}${PERF.mdTiers.includes(T) ? md : ''}.ktx2`;
    let valid = false;
    try {
      // the file first, checked on its own: a missing .ktx2 is answered with a 404, or (Vite, any single-page host) with index.html and a 200. Only
      // bytes that start with the KTX 2.0 identifier go to the transcoder; anything else sends this one texture to its image and nothing else
      const buf = await fetchBuf(urlOf(file));
      if (!isKtx2(buf)) throw new Error(`${file}: not a KTX2 file (missing, or the host's fallback page)`);
      valid = true;
      // the network gets its own (long) allowance; the 3 s are for the transcoder to answer once the bytes are here
      const loader = await getLoader();
      const tex = await timeout(new Promise((res, rej) => loader.parse(buf, res, rej)), PERF.ktx2Timeout, `transcode ${file}`);
      if (e.state !== 'loading') return;
      adopt(e, tex); e.state = 'ktx2'; e.path = file;
      return;
    } catch (err) {
      e.error = `ktx2: ${err?.message || err}`;
      // a real KTX2 file that the transcoder refused or kept silent on: the transcoder is broken for the session (every other texture skips it)
      if (valid) { ktx2Broken = true; transcoder = 'failed'; }
    }
  }
  const file = `${e.name}${PERF.mdOnImage.includes(T) || PERF.mdTiers.includes(T) ? md : ''}.${e.opts.ext || PERF.fallbackExt}`;
  const tex = await timeout(new THREE.TextureLoader().loadAsync(urlOf(file)), PERF.netTimeout, file);
  adopt(e, tex); e.state = 'image'; e.path = file;
}

// the 12-byte KTX 2.0 file identifier
const KTX2_ID = [0xAB, 0x4B, 0x54, 0x58, 0x20, 0x32, 0x30, 0xBB, 0x0D, 0x0A, 0x1A, 0x0A];
export function isKtx2(buf) {
  if (!buf || buf.byteLength < 80) return false;
  const b = new Uint8Array(buf, 0, 12);
  return KTX2_ID.every((v, i) => b[i] === v);
}

/** A host that serves no .ktx2/.bin (the claude.ai artifact host) gets them as base64 text beside the file (`<file>.b64.txt`, written by
 *  tools/combined-build.mjs, which also sets window.JJ_B64_BIN). Same bytes either way. */
export const b64Url = (url) => (typeof window !== 'undefined' && window.JJ_B64_BIN && /\.(ktx2|bin)(\?|$)/.test(url) ? url.replace(/(\.(ktx2|bin))/, '$1.b64.txt') : null);
export async function fetchBinary(url, init) {
  const alt = b64Url(url);
  const r = await fetch(alt || url, init);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  if (!alt) return await r.arrayBuffer();
  const bin = atob((await r.text()).trim()), out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}
async function fetchBuf(url) {
  const ac = typeof AbortController === 'function' ? new AbortController() : null;
  const t = setTimeout(() => ac?.abort(), PERF.netTimeout);
  try {
    return await fetchBinary(url, ac ? { signal: ac.signal } : undefined);
  } finally { clearTimeout(t); }
}

function getLoader() {
  if (!loaderP) {
    transcoder = 'loading';
    loaderP = (async () => {
      // the transcoder's two files are fetched here (network time not counted), then handed to KTX2Loader as blob URLs through its manager, so
      // PERF.ktx2Timeout measures only the start: a blocked worker or wasm (a framed host's CSP) fails fast, a slow network does not
      const base = new URL(PERF.transcoderPath, document.baseURI).href;
      const [{ KTX2Loader }, js, wasm] = await Promise.all([import('three/examples/jsm/loaders/KTX2Loader.js'),
        fetchBuf(base + 'basis_transcoder.js'), fetchBuf(base + 'basis_transcoder.wasm')]);
      const blobs = { [base + 'basis_transcoder.js']: URL.createObjectURL(new Blob([js], { type: 'text/javascript' })),
        [base + 'basis_transcoder.wasm']: URL.createObjectURL(new Blob([wasm], { type: 'application/wasm' })) };
      const manager = new THREE.LoadingManager();
      manager.setURLModifier((u) => blobs[u] || u);
      const l = new KTX2Loader(manager).setTranscoderPath(base).setWorkerLimit(1);
      l.detectSupport(renderer);
      support = { ...l.workerConfig };
      try { await timeout(l.init(), PERF.ktx2Timeout, 'basis transcoder'); } finally { for (const u of Object.values(blobs)) URL.revokeObjectURL(u); }
      transcoder = 'ready';
      return l;
    })();
    // a transcoder that cannot start (blocked worker or wasm, missing files): every texture goes to its image
    loaderP.catch(() => { ktx2Broken = true; transcoder = 'failed'; });
  }
  return loaderP;
}
// the transcoder worker holds the wasm heap: let it go once nothing is waiting for a .ktx2 (a later texture starts a new one)
function maybeDisposeLoader() {
  if (!loaderP || transcoder !== 'ready') return;
  if ([...entries.values()].some((e) => e.state === 'loading' || e.state === 'placeholder')) return;
  const p = loaderP; loaderP = null; transcoder = 'disposed';
  p.then((l) => l.dispose(), () => {});
}

/** Move a loaded texture's image into the placeholder object (materials keep their reference), then upload it. */
function adopt(e, src) {
  const t = e.tex, o = e.opts;
  t.dispose(); // frees the 1 x 1 GL texture; the next upload makes a new one for the new source and format
  t.source = src.source;
  t.mipmaps = src.mipmaps || [];
  t.isCompressedTexture = !!src.isCompressedTexture;
  t.isDataTexture = !!src.isDataTexture;
  t.format = src.format; t.type = src.type; t.internalFormat = src.internalFormat ?? null;
  t.flipY = src.flipY; t.unpackAlignment = src.unpackAlignment ?? 4; t.premultiplyAlpha = !!src.premultiplyAlpha;
  const hasMips = t.isCompressedTexture ? t.mipmaps.length > 1 : true;
  // { nearest: true } (the glitter's cells: each texel one facet): point sampled, no mips
  t.generateMipmaps = !t.isCompressedTexture && !o.nearest;
  t.minFilter = o.nearest ? THREE.NearestFilter : hasMips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.magFilter = o.nearest ? THREE.NearestFilter : THREE.LinearFilter;
  t.colorSpace = o.colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  const max = renderer?.capabilities?.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 1;
  t.anisotropy = Math.max(1, Math.min(max, o.anisotropy ?? PERF.anisotropy[tier(o)] ?? 1));
  t.needsUpdate = true;
  if (renderer) renderer.initTexture(t);
}
