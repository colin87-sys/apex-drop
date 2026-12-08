// TRAIL (map-neutral): one continuous, drawn-only trail down each line of a map. A map's adapter (layout/<map>/trail.js) fills the input; makeTrail turns it into the
// graph and every trail piece as plain data (arrays of points and posts in map coordinates, 1 cm, a fixed order, no random numbers). Nothing here knows a map's name,
// and nothing here touches the ride: no piece is added to any physics list; the render (render/props/trail.js) only draws what this returns.
//
// INPUT  { lines: { key: { pts: [[x, z]...] (the guide path, hub to finish), hex: '#rrggbb', name } },
//          features: [{ id, line, kind: 'kicker'|'rail', role: 'line'|'option', entry: [x, z] (a ramp's foot / a rail's first point), lip: [x, z]|null,
//                       exit: [x, z] (the landing point / a rail's last point), land: [x, z]|null, heading (rad), width, reach (0..1) }],
//          keepOut: [{ id, a: [x, z], b: [x, z], r, centre? }]  every feature's footprint (a marker keeps 3 m off every one but its own),
//          census: the ridden census (tools/trail/census.mjs): { landings: { featureId: [x, z] }, zones: { line: [{ features, side, sFeature, ends: [{ end, heading, dist }] }] } },
//          solids: [{ id, bbox, tri }]  decks, stairs and roofs (the lane and paint stop over them),
//          standsOn(x, z) (optional): true where a pole would stand on another ridden surface (a landing, a hip, a pad) the keep-out list does not cover,
//          hAt(x, z) the snow height, bounds: [x0, z0, x1, z1], census: { landings, zones } (the ridden census: tools/trail/census.mjs) }
import { trailParams } from './params.js';
import { buildGraph, graphJSON, makeKeepOut, makeOnSolid } from './graph.js';
import { addGround } from './ground.js';
import { addMarkers } from './markers.js';
import { addLeave } from './leave.js';
import { addForks } from './forks.js';
import { addSightMarkers } from './sightpass.js';

export { trailParams, graphJSON, makeKeepOut, makeOnSolid };
export function makeTrail(input, over = {}) {
  const P = trailParams(over);
  const onSolid = input.solids && input.solids.length ? makeOnSolid(input.solids, input.hAt) : null;
  const graph = buildGraph(input, P, onSolid);
  const keepOut = makeKeepOut(input.keepOut || []);
  const lines = {};
  for (const k of Object.keys(graph.lines)) lines[k] = { key: k, hex: graph.lines[k].hex, name: graph.lines[k].name };
  const T = { P, graph, input, keepOut, onSolid, lines };
  addGround(T);
  addMarkers(T);
  addLeave(T);
  addForks(T);
  addSightMarkers(T);
  return T;
}
