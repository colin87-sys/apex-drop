// World objects (junkyard-proto/v2-objects/FABLE-WORLD-OBJECTS-PLAN.md, stage W0): the things to fly through, fly
// over, tap, ride past and knock, as data. Pure data: no three.js, no sim. It imports nothing from the zone files and
// is not part of layout/index.js's lists: src/park/objects.js resolves it, tests/objects.test.mjs lints it (rules O1
// to O7) and tools/fit-objects.mjs checks it against the flights (rule O10). Nothing in the game reads it yet (W1).
//
// px across (+ right), pz down the hill; every height is metres above the snow under the point ("h").
// verb: ring | portal | tap | pass | gate | over | under | knock | spray | scrap. A `bar` (stage N2) is one soft beam
//   across a flight written as two objects on one prop: an `under` (LIMBO) and a GOLD `over` (`bar`: their key).
// via: the parent feature (O1). phase: lip | flight | under-flight | landing | run-out | rest | ride.
// auto: lines whose autopilot scores it with no input (teacher objects); other reachable objects need a small input.
// tier: 'gold' (stage N1) = fitted to the PERFECT POP flight and scored only by it, for GOLD.MUL x the points.
// existing: a scenery id or a bonk id that is already drawn; the object only adds the sensor. `was` names a move of
//   that scenery or bonk which the layout stage W0b makes (the data here is already at the new place).
// solid: true = SMACK when hit (waits for the physics thread, stage W3); false/absent = soft: a sensor only.
// needs: a layout stage the reach waits for; alt: on an alt option (reach not ridden); quiet: a collider only.
// from: an option off the line (a cluster's flank member) whose ride reaches it: the lint measures reach on that ride.
const O = [];
const add = (o) => { O.push(o); return o; };
export const ring = (id, name, via, at, h, o = {}) => add({ id, verb: 'ring', name, via, at, h, innerR: 1.7, tube: 0.45, phase: 'flight', ...o });
export const tap = (id, name, kind, via, at, h0, h1, o = {}) => add({ id, verb: 'tap', name, kind, via, at, h0, h1, r: 0.4, phase: 'flight', ...o });
export const pass = (id, name, kind, via, at, o = {}) => add({ id, verb: 'pass', name, kind, via, at, H: 9, r: 0.35, solid: true, phase: 'landing', ...o });
export const gate = (id, name, kind, via, a, b, o = {}) => add({ id, verb: 'gate', name, kind, via, a, b, at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], H: 3, r: 0.1, phase: 'rest', ...o });
export const over = (id, name, kind, via, box, H, o = {}) => add({ id, verb: 'over', name, kind, via, box, H, at: [(box[0] + box[1]) / 2, (box[2] + box[3]) / 2], solid: true, phase: 'under-flight', ...o });
export const under = (id, name, kind, via, box, h0, h1, o = {}) => add({ id, verb: 'under', name, kind, via, box, h0, h1, at: [(box[0] + box[1]) / 2, (box[2] + box[3]) / 2], phase: 'ride', ...o });
export const knock = (id, name, kind, via, pieces, o = {}) => add({ id, verb: 'knock', name, kind, via, pieces, at: pieces[0], H: 1.0, r: 0.35, phase: 'run-out', ...o });
export const spray = (id, name, kind, via, at, o = {}) => add({ id, verb: 'spray', name, kind, via, at, reach: 4, phase: 'ride', ...o });
// stage N2 (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN.md 2.2 N1 and N2, 2.4): a portal is a ring with a rectangular hole
// in the plane pz = at[1]: w m across, the rider's centre between h0 and h1 m over the snow (h1 null: no top). A bar is
// a soft beam (box, h0 to h1 m over the snow): under it LIMBO, over it GOLD. Neither is solid.
export const portal = (id, name, via, at, w, h0, h1, o = {}) => add({ id, verb: 'portal', name, via, at, w, h0, h1, phase: 'flight', ...o });
export const bar = (key, name, via, box, h0, h1, o = {}, gold = {}) => {
  const share = { via, box, at: [(box[0] + box[1]) / 2, (box[2] + box[3]) / 2], solid: false, bar: key, set: key, cat: o.cat };
  add({ id: `U-${key}`, verb: 'under', name: `${name} (under it: LIMBO)`, kind: 'bar', h0, h1, phase: 'flight', ...share, ...o });
  return add({ id: `V-${key}-G`, verb: 'over', name: `Over ${name.replace(/^The /, 'the ')}`, kind: 'bar', h0, H: h1, points: 300, tier: 'gold', phase: 'flight', drawnBy: `U-${key}`, ...share, ...gold });
};
export const scrap = (id, name, via, pts, o = {}) => add({ id, verb: 'scrap', name, via, pts, at: pts[0], phase: 'flight', ...o });

// ---------------- Windlip Ridge and the Three Sisters (main): mountain flavour: rock, tree, wire -------------
tap('T-WR1', 'Summit marker lamp', 'lamp', 'WRK1', [1.1, 80.0], 0, 2.5, { auto: ['main'], cat: 'A-004', was: 'WRB9 moved from (-70.6, 143.5)' });
pass('P-WR1', 'The Lone Birch', 'birch', 'WRC', [4.0, 106], { phase: 'rest', cat: 'C-002', H: 10 });
scrap('S-WR1', 'Windlip arc', 'WRC', [[0, 129.7, 4.3], [0, 132.5, 5.9], [0, 135.3, 7.0], [0, 138.0, 7.5], [0, 140.8, 7.3]], { auto: ['main'] });
gate('G-BF0', "Sisters' gate (two firs)", 'fir', 'BFS1', [-4.5, 170], [4.5, 170], { auto: ['main'], cat: 'C-009', H: 9, r: 0.35, solid: true });
over('V-BF1', 'The snowed-in excavator (collider only)', 'excavator', 'BFS1', [-1.6, 1.6, 225, 231], 3.2, { existing: 'BF-EXCAVATOR', points: 0, quiet: true, auto: ['main'] });
// W4: CL2 is in; each fir stands 3.5 m outside its flank member's flight, at its middle (BFA1 at px -7, BFA2 at 8)
pass('P-BF1L', 'Sister One fir, left', 'fir', 'BFS1', [-10.5, 230], { H: 12, cat: 'E-043', from: 'BFA1', phase: 'flight' });
pass('P-BF1R', 'Sister One fir, right', 'fir', 'BFS1', [11.5, 230], { H: 12, cat: 'E-043', from: 'BFA2', phase: 'flight' });
over('V-BF2', 'LIVE WIRE: the power cable (lowered from 7.6 to 5.0 m)', 'cable', 'BFS2', [-15.5, 15.5, 335.6, 336.4], 5.0, { existing: 'BF-CABLE', points: 300, solid: false, auto: ['main'], cat: 'B-028' });
over('V-BF2b', 'The stacked cabins (CABIN FEVER)', 'cabin', 'BFS2', [-1.5, 1.5, 314, 326], 5.4, { existing: 'BF-CABIN2', points: 0, quiet: true, auto: ['main'], cat: 'B-029' });
over('V-BF3', 'The dump trucks (HAUL ROAD)', 'truck', 'BFS3', [-12.7, 12.7, 405, 413], 3.6, { existing: 'BF-TRUCK2', points: 0, quiet: true, auto: ['main'] });
tap('T-CR0', 'Crossroads signal lamp', 'lamp', 'CRK0', [1.6, 493.2], 0, 5.5, { cat: 'F-081' });

// ---------------- Blocktown (main, blockLeft, blockRight): street ----------------
under('U-WR0', 'The split sign (lane themes L4: moved from pz 30 to 16)', 'sign', 'WRD0', [-3.9, 3.9, 15.5, 16.5], 3.0, 4.8, { existing: 'WR-SPLIT', auto: ['main'] });
under('U-BT1', 'The Gate lintel (raised from 6.5 to 8.4 m)', 'lintel', 'BTWR1', [-13, 13, 600.4, 601.6], 8.4, 9.4, { existing: 'BT-LINTEL', auto: ['main'], cat: 'B-041' });
pass('P-BT1', 'The snowcat (moved from px 7 to 4.6)', 'snowcat', 'BTK2', [4.6, 727], { existing: 'BT-SNOWCAT', H: 2.8, r: 1.5, phase: 'lip', cat: 'B-038' });
knock('K-BT2', 'Pallet stacks', 'pallet', 'BTK4', [[28.4, 666], [28.9, 672], [29.3, 678]], { auto: ['blockRight'] });
tap('T-BT3', 'Hazard lamp (ground tap)', 'lamp', 'BTK3', [-17.4, 729], 0, 1.6, { ground: true, phase: 'run-out', was: 'BTA20 moved from (-29.4, 736.5)' });
// W4 second pass (plan 5.1: the block lines at 0.8 or more): two each, street kit
tap('T-BT4', 'Kerb lamp (blockLeft)', 'lamp', 'BTK1', [-19.2, 570.5], 0, 3.8, { auto: ['blockLeft'] });
gate('G-BT5', 'Street flags (blockLeft)', 'flag', 'BTK1', [-25, 584], [-20, 584], { auto: ['blockLeft'], H: 4, phase: 'run-out' });
gate('G-BT7', 'Street flags (blockRight; lane themes L2: moved onto Scaffold Alley)', 'flag', 'BTA24', [24.4, 584], [29.4, 584], { auto: ['blockRight'], H: 4, phase: 'run-out' });
tap('T-BT6', 'Kerb lamp (blockRight, ground tap; lane themes L2: moved onto Scaffold Alley)', 'lamp', 'BTA24', [24.2, 589.5], 0, 1.6, { auto: ['blockRight'], ground: true, phase: 'run-out' });

// ---------------- The Flume and Crane Yard (yard): junk and cranes ----------------
// N2: the five rings a PERFECT POP missed are objects now (plan 2.4); the rider's centre is feet + 0.8 m
portal('W-YD1', 'Mast slot', 'WRB5', [-93.5, 144.9], 3.4, 1.5, null, { auto: ['yard'], holder: 'a leaning lattice mast and a post (C-018)', cat: 'C-018', was: 'R-YD1' });
scrap('S-YD1', 'Scoop arc', 'YDK1', [[-115.8, 203.8, 13.3], [-115.7, 207.0, 15.1], [-115.7, 210.1, 16.1], [-115.6, 213.3, 16.4], [-115.6, 216.5, 16.3]], { auto: ['yard'] });
// the Load: a steel beam slung from YD-CRANE1's hook (its jib crosses the flight). The no-pop flight passes under it
// (head 11.3 m: LIMBO), a plain pop's head reaches it (soft), a PERFECT POP clears it (feet 15.9 m at 0.95 x speed)
bar('YD2', 'The Load', 'YDK1b', [-117.2, -112.2, 322.8, 323.4], 13.6, 14.4, { auto: ['yard'], holder: 'YD-CRANE1', cat: 'C-019', was: 'R-YD2' });
over('V-YD1', 'The site huts (YARD GATE)', 'hut', 'YDK2', [-121, -109, 406.5, 411.5], 3.0, { existing: 'YD-HUT1', points: 0, quiet: true, auto: ['yard'] });
knock('K-YD1', 'Oil barrels', 'barrel', 'YDK4', [[-115, 456], [-115, 459], [-115, 462]], { auto: ['yard'] });
gate('G-YD1', 'Scaffold frame', 'scaffold', 'YDK5', [-117.2, 518], [-112.8, 518], { auto: ['yard'], H: 3.2 });
tap('T-YD0', 'The Plumb (hanging block)', 'block', 'YDK5', [-115, 556], 0, 7.5, { existing: 'YDH1b', r: 1.2, auto: ['yard'], cat: 'C-033' });
// N2: lowered from 4.3 to 3.6 m so a PERFECT POP clears its top (OVER THE CULVERT, GOLD); the no-pop flight still
// threads it, 0.7 m above its centre (placed against both flights, not fitted to the no-pop one)
ring('R-YD3', 'The Culvert (a concrete pipe section on trestles)', 'YDK3', [-126.0, 771.2], 3.6, { auto: ['yard'], innerR: 1.8, cat: 'C-061', placed: 'N2: under the PERFECT POP flight' });
over('V-YD3-G', 'Over the Culvert', 'pipe', 'YDK3', [-128.4, -123.6, 770.0, 772.4], 6.0, { points: 300, solid: false, tier: 'gold', phase: 'flight', drawnBy: 'R-YD3', set: 'R-YD3' });
tap('T-TP1', 'Top table lamp', 'lamp', 'TPK1', [-110.0, 845.2], 0, 5.6, {});
tap('T-TR1', 'Deck bell, right wall', 'bell', 'TRQR', [-71.9, 1050.1], 0, 2.2, { phase: 'lip', note: 'fit after the pipe builder; refit for pipe plan P1 (the lock-on moved the yard line\'s airs up the pipe); refit for feel pass S1 (the yard line meets the pipe 6 m earlier in its rhythm)' });
tap('T-TR2', 'Deck bell, left wall', 'bell', 'TRQL', [-97.8, 1089.8], 0, 2.1, { phase: 'lip', note: 'fit after the pipe builder; refit for pipe plan P1 and feel pass S1' });
over('V-TR1', 'The net fence (FENCE HOPPER)', 'fence', 'TRK1', [-93, -77, 1267.6, 1268.4], 2.4, { existing: 'TR-FENCE', points: 0, quiet: true, solid: false, auto: ['yard', 'forkLeft'], cat: 'D-080' });
scrap('S-TR1', 'Fence Hopper arc', 'TRK1', [[-85, 1259.1, 10.3], [-85, 1262.8, 11.7], [-85, 1266.5, 12.5], [-85, 1270.1, 12.7], [-85, 1273.8, 12.2]], { auto: ['yard', 'forkLeft'] });
gate('G-LU1', 'Luge stubby 1', 'stubby', 'LUB1', [-98.9, 1330], [-95.7, 1330], { phase: 'rest', cat: 'D-082', set: 'luge slalom' });
gate('G-LU2', 'Luge stubby 2', 'stubby', 'LUB2', [-80.9, 1364], [-77.7, 1364], { phase: 'rest', set: 'luge slalom' });
gate('G-LU3', 'Luge stubby 3', 'stubby', 'LUB3', [-98.4, 1399], [-95.2, 1399], { phase: 'rest', set: 'luge slalom' });
gate('G-LU4', 'Luge stubby 4', 'stubby', 'LUB4', [-85.5, 1430], [-82.3, 1430], { phase: 'rest', set: 'luge slalom' });
under('U-LU1', 'The billboard', 'billboard', 'TRK3', [-65, -51, 1539.6, 1540.4], 3.0, 7.0, { existing: 'TR-BILLBOARD', auto: ['yard', 'forkLeft'] });

// ---------------- Backcountry and the Courts (courts): rock and tree, then street ----------------
tap('T-BC1', 'Snow-loaded branch', 'branch', 'WRB6', [96.4, 149.7], 0, 3.7, { cat: 'C-010' });
pass('P-BC1', 'Branch fir (the trunk of T-BC1)', 'fir', 'WRB6', [98.6, 147.6], { H: 9, phase: 'flight' });
scrap('S-BC1', 'Wedge arc', 'CTK1', [[114.7, 212.8, 10.0], [114.7, 215.9, 11.3], [114.8, 219.1, 11.9], [114.8, 222.3, 12.1], [114.8, 225.5, 11.6]], { auto: ['courts'] });
gate('G-BC1', 'Glade gate (two firs)', 'fir', 'CTK1', [111.2, 254], [118.8, 254], { auto: ['courts'], H: 9, r: 0.35, solid: true, phase: 'landing', cat: 'A-056' });
pass('P-BC3a', 'Rock garden, left', 'rock', 'CTK2', [111.2, 343], { H: 1.6, r: 1.2, cat: 'C-017' });
pass('P-BC3b', 'Rock garden, right', 'rock', 'CTK2', [118.8, 350], { H: 1.6, r: 1.2, cat: 'C-017' });
over('V-BC2', 'The pump shed (PUMP HOUSE)', 'shed', 'CTK3', [112, 118, 404, 412], 3.2, { existing: 'CT-PUMP', points: 0, quiet: true, auto: ['courts'] });
// zone themes Z3b: the Spine's fir gates on the spur's crest (line spurRight), 8 m wide
gate('G-SP1', 'Spine gate 1 (two firs)', 'fir', 'SPG0', [54, 220], [62, 220], { H: 9, r: 0.35, solid: true, phase: 'rest', alt: true, cat: 'C-009', set: 'spine gates' });
gate('G-SP2', 'Spine gate 2 (two firs)', 'fir', 'SPG1', [54, 290], [62, 290], { H: 9, r: 0.35, solid: true, phase: 'rest', alt: true, set: 'spine gates' });
gate('G-SP3', 'Spine gate 3 (two firs)', 'fir', 'SPG2', [54, 400], [62, 400], { H: 9, r: 0.35, solid: true, phase: 'rest', alt: true, set: 'spine gates' });
gate('G-BC4', 'Pass cairns', 'cairn', 'CTK3', [111.5, 455], [118.5, 455], { auto: ['courts'], H: 1.8, r: 0.6, solid: true, phase: 'landing' });
// (the courts street lane rides the stair rail CTR5, not the Baseline drop CTK5: the hoop moved to Buzzer Beater's flight)
ring('R-CT1', 'SWISH: the buzzer-beater hoop', 'CTK6', [114.7, 682.0], 5.4, { auto: ['courts'], holder: 'a backboard gantry on court 2 baseline', label: 'SWISH', points: 1000, cat: 'D-031' });
// (moved on along the courts line, past the court kerb CTR11, where the line turns for the Backstop kink)
knock('K-CT1', 'Traffic cones', 'cone', 'CTQ1', [[128, 708.2], [134, 709.6], [140, 711.0]], { auto: ['courts'], H: 0.7, r: 0.25 });
knock('K-FK2', 'Plastic barriers', 'barrier', 'WAK2', [[56.6, 884], [54.0, 888]], { H: 0.9, r: 0.5 });

// ---------------- The Fork and the Proving Line: event kit ----------------
portal('W-FK1', 'Gantry portal', 'WAK1', [-30.4, 846.5], 5, 2, 9, { auto: ['main', 'provingLeft', 'provingRight'], holder: 'a signal gantry across the Fork table', was: 'R-FK1' });
knock('K-PL1', 'Sponsor boards', 'aboard', 'PLF1', [[9.1, 1046], [5.8, 1052], [3.0, 1058]], { H: 1.1, r: 0.5 });
// the inflatable arch: through it PLAIN (the no-pop centre 7.8 m, a plain pop's 10.5 m), over its soft top GOLD
portal('W-PL1', 'Inflatable arch', 'PLF1', [-0.3, 1093.0], 5, 5, 10.7, { auto: ['main', 'provingLeft', 'provingRight'], cat: 'F-034', was: 'R-PL1' });
over('V-PL1-G', 'Over the arch', 'arch', 'PLF1', [-3.4, 2.8, 1092.6, 1093.4], 11.1, { h0: 10.1, points: 300, solid: false, tier: 'gold', phase: 'flight', drawnBy: 'W-PL1', set: 'W-PL1' });
// round 2 N6 (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN 5.4): the run-in to King One is a slalom of three, alternating
// either side of px 0, 12 m apart. The plan asked for five 16 m apart, but the run-in only has room for three: the Big
// Fin's PERFECT POP lands at pz 1115 (the first gate keeps the 6 m run-out past it) and the lint holds a soft ground
// part 10 m off King One's foot (pz 1156). main, provingLeft and provingRight weave through them (LINES.main) and
// still leave King One's lip within 0.05 m of px 0 at the same speed
const PL_GATE = { phase: 'rest', H: 4, set: 'speed gates', auto: ['main', 'provingLeft', 'provingRight'] };
gate('G-PL1', 'Speed gate 1 (feather flags)', 'flag', 'PLX1', [-5, 1122], [0, 1122], { ...PL_GATE, cat: 'A-072' });
gate('G-PL2', 'Speed gate 2 (feather flags)', 'flag', 'PLX1', [0, 1134], [5, 1134], PL_GATE);
gate('G-PL3', 'Speed gate 3 (feather flags)', 'flag', 'PLX1', [-5, 1146], [0, 1146], PL_GATE);
knock('K-PL2', 'Foam sponsor wall, King One', 'foam', 'PLX1', [[-0.8, 1240], [0.8, 1240]], { auto: ['main'], H: 1.2, r: 0.6 });
spray('Y-PL1', 'King Two cut-out crowd', 'crowd', 'PLX2', [4.5, 1352], { phase: 'run-out' });
scrap('S-PL1', 'King Three arc', 'PLX3', [[0, 1417.1, 10.0], [0, 1420.2, 13.8], [0, 1423.4, 14.8], [0, 1426.5, 15.1], [0, 1429.7, 14.5]], { auto: ['main'] });
tap('T-PL2', 'Crown bell', 'bell', 'PLK6', [1.6, 1500.6], 0, 2.1, {});
tap('T-PL0', 'The pink bonk wall', 'panel', 'PLR1', [-4.5, 950], 0, 1.0, { existing: 'PLB1', r: 0.6, auto: ['provingLeft'], cat: 'E-005' });
knock('K-PL5', 'Sponsor boards, left line', 'aboard', 'PLK1', [[-8.1, 962], [-10.7, 970], [-11.2, 978]], { H: 1.1, r: 0.5 });
tap('T-PL4', 'Sawblade bell', 'bell', 'PLK5', [2, 1014.9], 0, 2.8, {});
gate('G-PL4', 'Understudy gate 1', 'flag', 'PLK2', [26, 1125], [31, 1125], { phase: 'rest', H: 4, set: 'understudy gates' });
gate('G-PL5', 'Understudy gate 2', 'flag', 'PLK2', [22.5, 1141], [27.5, 1141], { phase: 'rest', H: 4, set: 'understudy gates' });
// the sponsor banner across the Understudy's flight: under it LIMBO (no pop), over it GOLD; a plain pop's head brushes it
bar('PL2', 'The banner', 'PLK2', [20.2, 28.2, 1199.4, 1200.2], 9.0, 9.8, { auto: ['courts'], was: 'R-PL2' });
// W4 second pass (plan 5.1: the courts lane through the Proving Line at 0.8 or more): event kit on the Kings' far row
knock('K-PL7', 'Sponsor boards, King Two run-out', 'aboard', 'PLK3', [[24, 1334], [24, 1339], [24, 1344]], { auto: ['courts'], H: 1.1, r: 0.5 });
scrap('S-PL2', 'King Three far arc', 'PLK4', [[24, 1415, 5.8], [24, 1418, 7.1], [23.9, 1421, 6.5], [23.9, 1424, 7], [23.9, 1427, 6.8]], { auto: ['courts'] });
gate('G-PL6', 'King Three run-out flags', 'flag', 'PLK4', [20.6, 1452], [25.6, 1452], { auto: ['courts'], H: 4, phase: 'run-out' });
tap('T-PL7', 'Trail bell', 'bell', 'PLT2', [9.6, 1585], 0, 5.4, { auto: ['courts'] });

// ---------------- Scrap Garden: junk (what is there, made reachable) ----------------
under('U-GD1', 'The pit tent (moved from (-8, 1624) to (-4.5, 1636))', 'canopy', 'K1', [-6.8, -2.2, 1633.7, 1638.3], 2.0, 3.1, { existing: 'canopy' });
tap('T-GD1', 'Oil drum on D1, left (moved from px -4.8 to -3.2)', 'drum', 'K1', [-3.2, 1671], 2.59, 3.49, { existing: 'B1', r: 0.3, on: 'D1', ground: true, set: 'drums' });
tap('T-GD2', 'Oil drum on D1, right (moved from px 4.8 to 3.2)', 'drum', 'K1', [3.2, 1671], 2.59, 3.49, { existing: 'B2', r: 0.3, on: 'D1', ground: true, set: 'drums' });
over('V-GD1', 'The bus (BUS GAP)', 'bus', 'K4', [-5.5, 5.5, 1734.75, 1737.25], 3.0, { existing: 'D3', points: 0, quiet: true, auto: ['main'] });
tap('T-GD4', 'Road sign (ground tap; moved from (15, 1756) to (20.6, 1758))', 'sign', 'P3', [20.6, 1758], 0, 2.4, { existing: 'B4', r: 0.45, ground: true, phase: 'run-out' });
tap('T-GD6', 'Propane tank (ground tap; moved from (12, 1804) to (3.2, 1809))', 'propane', 'SP', [3.2, 1809], 0, 2.4, { existing: 'B6', r: 0.5, ground: true, phase: 'run-out' });
knock('K-GD3', 'Tyre stacks', 'tyres', 'LSA4', [[33.4, 1822], [33.4, 1824.5], [33.4, 1827]], { H: 1.4, r: 0.55 });

// ---------------- The Last Send ----------------
scrap('S-LS1', 'Chute arc', 'LSK2', [[0, 1930.2, 7.9], [0, 1935.1, 9.5], [0, 1940, 10.5], [0, 1944.9, 10.9], [0, 1949.9, 10.4]], { auto: ['main'] });
over('V-LS1', 'The crushed cars and the bus (THE LAST SEND)', 'cars', 'LSK1', [-7, 7, 2080.4, 2096.1], 3.0, { existing: 'LS-STACK1', points: 0, quiet: true, auto: ['main', 'yard', 'courts'] });
scrap('S-LS2', 'Last Send arc', 'LSK1', [[0, 2100.4, 30.1], [0, 2103.6, 32.4], [0, 2106.7, 32.8], [0, 2109.9, 32.6], [0, 2113, 31.9]], { auto: ['main', 'yard', 'courts'] });
gate('G-LS-T', 'Finish tape', 'tape', 'FIN', [-11, 2289], [11, 2289], { auto: ['main', 'yard', 'courts'], H: 1.2, phase: 'ride' });

// ---------------- Spray targets (a slash within reach of the target on a bank) ----------------
spray('Y-LU1', 'Luge banner, bank 1', 'banner', 'LUB1', [-99.3, 1330], { phase: 'rest' });
spray('Y-LU3', 'Luge banner, bank 3', 'banner', 'LUB3', [-98.7, 1399], { phase: 'rest' });
spray('Y-CT1', 'Backstop: the snowed-in parked car on the deck', 'car', 'CTQ1', [151.5, 716], { reach: 6 });

// ---------------- PERFECT POP tier (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN.md 3.2 to 3.5, stage N1) ----------------
// A GOLD arc beside each plain arc (rule P1: PLAIN with a GOLD partner): five tokens on the PERFECT POP flight of the
// same kicker, where that flight is 2.4 m or more from the no-pop and plain-pop rides (rule P2, SEP_MIN_ARC), so only
// a PERFECT POP collects it. `set` is the plain arc's id: the pair counts once in the verb-variety rule (O4).
// tools/fit-objects.mjs fits the tokens to the PERFECT POP ride (x and h; pz is chosen here).
scrap('S-WR1-G', 'Windlip gold arc', 'WRC', [[0, 150, 10.2], [0, 151.8, 9.3], [0, 153.6, 8.2], [0, 155.4, 7.1], [0, 157.2, 4.7]], { tier: 'gold', set: 'S-WR1' });
scrap('S-YD1-G', 'Scoop gold arc', 'YDK1', [[-115.7, 214, 21.9], [-115.6, 217.2, 22.9], [-115.5, 220.4, 23.2], [-115.5, 223.6, 23.1], [-115.4, 226.8, 22.5]], { tier: 'gold', set: 'S-YD1' });
scrap('S-BC1-G', 'Wedge gold arc', 'CTK1', [[114.8, 221, 17.7], [114.8, 224.1, 18.8], [114.8, 227.2, 19.3], [114.8, 230.3, 19.3], [114.8, 233.4, 18.7]], { tier: 'gold', set: 'S-BC1' });
scrap('S-TR1-G', 'Fence Hopper gold arc', 'TRK1', [[-85.4, 1270, 18.4], [-85.4, 1273.7, 19.3], [-85.4, 1277.4, 19.7], [-85.3, 1281.1, 19.6], [-85.3, 1284.8, 18.9]], { tier: 'gold', set: 'S-TR1' });
scrap('S-PL1-G', 'King Three gold arc', 'PLX3', [[0, 1426, 20.6], [0, 1429.1, 21.2], [0, 1432.2, 21.3], [0, 1435.3, 20.8], [0, 1438.4, 19.8]], { tier: 'gold', set: 'S-PL1' });
scrap('S-PL2-G', 'King Three far gold arc', 'PLK4', [[23.9, 1424, 12.9], [23.9, 1427, 13.9], [23.8, 1430, 14.3], [23.8, 1433, 14.3], [23.7, 1436, 13.8]], { tier: 'gold', set: 'S-PL2' });
scrap('S-LS1-G', 'Chute gold arc', 'LSK2', [[0, 1944, 15.6], [0, 1948, 16.3], [0, 1952, 16.6], [0, 1956, 16.5], [0, 1960, 16.1]], { tier: 'gold', set: 'S-LS1' });
scrap('S-LS2-G', 'Last Send gold arc', 'LSK1', [[0, 2111, 38.8], [0, 2114.2, 38.6], [0, 2117.4, 37.9], [0, 2120.6, 36.5], [0, 2123.8, 34.7]], { tier: 'gold', set: 'S-LS2' });

// ---------------- Side-hit markers: a reason and a tap for eight existing side wedges (alt options) -------------
// fitted by rule from the wedge's lip (SIDE_HIT: 1.3 m toward the line, 2.5 m past the lip, top 1.2 m);
// tools/fit-objects.mjs checks them against the layout (--write refits them). BFM1 moved and BCM3 became the ridge
// group's hump BCM6 (feature plan stage B1).
export const SIDE_HIT = { IN: 1.3, PAST: 2.5, TOP: 1.2 };
export const sideHitAt = (x, z) => [x + (x < 0 ? SIDE_HIT.IN : -SIDE_HIT.IN), z + SIDE_HIT.PAST];
for (const [id, kind, x, z] of [['WRM1', 'stump', -24, 174], ['WRM2', 'fence post', 24, 174], ['FLM1', 'cable drum', -90, 244], ['FLM5', 'rebar stake', -92, 362],
  ['BCM1', 'sapling', 86, 244], ['BCM6', 'rock', 96, 262], ['BFM1', 'log end', -40, 370], ['BFM3', 'road marker', -34, 468]])
  tap(`T-${id}`, `Side-hit marker (${kind})`, kind, id, sideHitAt(x, z), 0, SIDE_HIT.TOP, { alt: true, sideHit: true });

// round 2 N4 (FABLE-NATURAL-AND-OBJECTS-ROUND2-PLAN 5.2): the Glade's three fir gates, set 1.5 to 1.6 s apart and
// 9 to 10 m across the fall line (the third leads into the Pillow BCM1: its left trunk stands in the Pillow's
// run-in on purpose, objects.test KNOWN; the second 7 m wide, the plan's 6, as two wobbling seeds clipped a trunk), and the Gut's four stubby gates on the inside of its bends, 1.9 to 2.1 s apart.
// Each set is a slalom (sim/objects.js: SLALOM CLEAN for all of them in one pass)
gate('G-GL1', 'Glade gate 1', 'fir', 'WRB6', [87, 192], [93, 192], { H: 9, r: 0.35, solid: true, phase: 'rest', alt: true, set: 'glade' });
gate('G-GL2', 'Glade gate 2', 'fir', 'WRB6', [95.5, 214], [102.5, 214], { H: 9, r: 0.35, solid: true, phase: 'rest', alt: true, set: 'glade' });
gate('G-GL3', 'Glade gate 3', 'fir', 'WRB6', [85, 234], [92, 234], { H: 9, r: 0.35, solid: true, phase: 'rest', alt: true, set: 'glade' });
gate('G-GU1', 'Gut gate 1', 'stubby', 'BCA2', [141, 264], [147, 264], { phase: 'rest', alt: true, set: 'gut' });
gate('G-GU2', 'Gut gate 2', 'stubby', 'BCA2', [127, 292], [133, 292], { phase: 'rest', alt: true, set: 'gut' });
gate('G-GU3', 'Gut gate 3', 'stubby', 'BCA2', [141, 320], [147, 320], { phase: 'rest', alt: true, set: 'gut' });
gate('G-GU4', 'Gut gate 4', 'stubby', 'BCA2', [127, 348], [133, 348], { phase: 'rest', alt: true, set: 'gut' });

export const OBJECTS = O;
