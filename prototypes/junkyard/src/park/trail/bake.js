// TRAIL (map-neutral): the trail precomputed. Building the trail takes about 80 ms of main-thread time at full speed (a phone at 4x slower: 320 ms, over the 30 ms load budget),
// so a map ships it as a data file written by tools/trail/bake.mjs and the game loads that instead of running makeTrail. runtimeOf(T) is what the render and the pointer read, as
// plain numbers; reviveRuntime(data, { hAt }) turns it back into the same shape (T.pieces, T.graph.lines[k].{hex, name, len, R, features}, T.P). A test builds the trail fresh and
// checks the baked file is equal, so a change to the code, the census or a parameter that is not baked again fails there.
const r3 = (v) => Math.round(v * 1000) / 1000;
export function runtimeOf(T) {
  const lines = {};
  for (const [k, g] of Object.entries(T.graph.lines)) {
    const R = g.R, a = (v) => Array.from(v, r3);
    lines[k] = { key: k, hex: g.hex, name: g.name, len: g.len, R: { n: R.n, step: R.step, len: r3(R.len), x: a(R.x), z: a(R.z), tx: a(R.tx), tz: a(R.tz) },
      features: g.features.map((f) => ({ id: f.id, kind: f.kind, role: f.role, sEntry: f.sEntry, sExit: f.sExit, entry: f.entry })) };
  }
  return JSON.parse(JSON.stringify({ version: 1, P: T.P, pieces: T.pieces, graph: { lines }, lines: T.lines }));
}
export function reviveRuntime(data, { hAt } = {}) {
  const T = { ...data, input: { hAt }, baked: true };
  for (const g of Object.values(T.graph.lines)) { g.R.h = g.R.tx.map((tx, i) => Math.atan2(tx, g.R.tz[i])); }
  return T;
}
