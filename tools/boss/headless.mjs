// Minimal browser stubs so the boss scenery builders run under node (tools and tests only).
// A canvas whose 2D context does nothing: textures come out blank, geometry is real.
if (typeof globalThis.document === 'undefined') {
  const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'measureText' ? () => ({ width: 10 }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}), set: (o, k, v) => ((o[k] = v), true) });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
}
