// D20: audit of every glacier rail's gold pop-zone end and colour. JJ_MAP=glacier node tools/glacier/rail-audit.mjs  (prints the markdown table)
// Pure data: the zone end is what render/fx.js railZoneList draws (`rail.exit`), the downhill direction is the height of the first and last vertex.
import { readFileSync } from 'node:fs';
const root = new URL('../../', import.meta.url);
const { RAILS } = await import(new URL('src/park/layout/index.js', root));
const { RAILS_Q, railAt, zoneRange, inSpan } = await import(new URL('src/sim/railQuery.js', root));
const RAIL_ZONE_LEN = 3.5;
const src = readFileSync(new URL('src/render/props/mainline.js', root), 'utf8');
export const RENDER_COLOURS = [...src.match(/const RAIL_COLOUR = \{([^}]*)\}/)[1].matchAll(/(\w+):/g)].map((m) => m[1]);
/** What the renderer (props/mainline.js railProp / logRail) draws for a rail: the paint, as a name. */
export function drawnAs(r) {
  if (r.material === 'log') return 'log';
  if (r.shape === 'pipe') return r.material === 'teal' ? 'teal pipe' : 'red/white pipe (steel)';
  return RENDER_COLOURS.includes(r.colour) ? r.colour : `FALLBACK pink (colour ${r.colour} not in the palette)`;
}
const inFree = (q, s0, s1) => !q.spans || [s0, (s0 + s1) / 2, s1].every((s) => inSpan(q, s)); // the whole zone above the ground
export function auditRails() {
  return RAILS.map((r) => {
    const q = RAILS_Q.find((x) => x.id === r.id), a = railAt(q, 0), b = railAt(q, q.length), dy = a.y - b.y;
    const down = dy > 0.3 ? 'end' : dy < -0.3 ? 'start' : 'flat';
    const zones = r.exit === 'both' ? ['start', 'end'] : [r.exit]; // the static gold zones drawn
    const zoneFree = zones.map((e) => { const [z0, z1] = zoneRange(q, e, RAIL_ZONE_LEN); return inFree(q, z0, z1); });
    return { id: r.id, kind: r.kind, shape: r.shape, colour: r.colour, material: r.material, drawn: drawnAs(r), len: q.length, dy, down, exit: r.exit, zones, zoneFree, buried: !!q.spans, entryEnds: down === 'flat' ? ['start', 'end'] : [down === 'end' ? 'start' : 'end', down] };
  });
}
if (process.argv[1] && process.argv[1].endsWith('rail-audit.mjs')) {
  console.log('| rail | kind | drawn as | length m | drop m (start-end) | downhill exit | gold at | zone in buried span |\n|---|---|---|---|---|---|---|---|');
  for (const a of auditRails()) console.log(`| ${a.id} | ${a.kind} | ${a.drawn} | ${a.len.toFixed(1)} | ${a.dy.toFixed(2)} | ${a.down} | ${a.zones.join('+')} | ${a.zoneFree.every(Boolean) ? 'no' : 'YES'} |`);
}
