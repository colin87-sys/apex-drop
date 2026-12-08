# Junkyard snowboard prototype build plan

Dec 3, 2026 · the project owner

## Summary

Junkyard Jam (working title) is a free-roam scrapyard snow park you ride with one thumb, where nothing can knock you over. Nothing is built yet. This is the plan for Opus 5.5, waiting on your go-ahead.

- **Separate from Apex Drop.** It lives in its own folder, `prototypes/junkyard/`, on its own branch and draft PR. No file of the current game changes, and PRs 42 and 43 are untouched.
- **Gestures only.** Drag to steer, tap or flick up to pop, flick in the air to trick, hold to go bigger and grab, lean on rails. If you touch nothing, the rider still rides a line, hops onto rails and lands every jump.
- **No bail state.** Three states only: riding, air, grinding. Every landing rides away and a sloppy one only costs speed. Tricks are sized to the predicted air, as in the BFCM analysis.
- **An original park, not a copy.** The video's park is an abandoned resort building site, not a junkyard. I took what you liked from it (short rails off stairs, ledges, roof rides, gaps, graffiti, cranes) and laid out a new scrapyard park with 40 features on three terraces.
- **The look.** Shredders' snow, light and colour can be matched closely on a phone. Its photoreal rider and props cannot, so those are cel-shaded with ink outlines, which is your stated fallback. Details are in Art direction.
- **Less risk than it sounds.** The repo already has 40 snowboard animation clips (8 grabs, 4 rail slides, spins, flips, landings) and a code-driven model kit. The prototype copies those and gives the rider a new, taller streetwear body on the same skeleton.
- **Three test links.** You get a phone link after step 5 (feel, grey boxes with the real snow look), step 8 (tricks and the new rider) and step 12 (finished).

### Decisions I made for you

Each has my default. Comment on any row to change it before the build starts.

| # | Decision | My default | Alternative |
| --- | --- | --- | --- |
| 1 | Look | Realistic-style snow, sky and light. Cel-shaded rider and props with ink outlines | Fully cel-shaded, including halftone snow shadows like Apex Drop has now |
| 2 | Theme | Junkyard, as you asked: containers, a bus, crushed cars, pipes, a toppled crane, plus one concrete dock with stairs and a handrail | The video's theme: a half-built concrete resort |
| 3 | Movement | The rider keeps a cruise speed of 43 km/h on its own, so you can ride anywhere, even back uphill. Two tow ropes whip you from the bottom to the top in 9 s | Gravity only, with a lift ride each lap |
| 4 | Trick choice | A flick picks the direction and the game sizes the trick to the air. Holding makes it bigger and adds a grab | The game picks everything (pure BFCM) |
| 5 | Screen | Tuned for landscape, which is how you play Apex Drop. Portrait also works | Portrait first |
| 6 | Paint the yard | Riding past 12 grey panels sprays them with graffiti, so the park gets more colourful as you ride. Built last, easy to cut | Leave it out |
| 7 | Music | None in the prototype. Sound effects only, with a slot for a track later | Add a track from your Suno pack |

## What the video shows

The fun in the video comes from short features packed close together, ridden at 30 to 50 km/h, with 3 to 5 small tricks chained inside about 4 seconds. I sampled 150 frames across the 10 minutes and pulled 38 full-size frames at the key moments. Twelve of them are saved as build references in `/mnt/project-files/junkyard-proto/refs/`.

| Time | What is on screen | What the prototype takes from it |
| --- | --- | --- |
| 0:00 to 0:14 | A boardslide down a red stair handrail, parked cars, a tower crane, low sun and long tree shadows. Speed 30 to 50 km/h | The dock with stairs, handrail and side ledges. The low sun in front of the rider |
| 0:16 to 1:10 | A fly-over. A billboard tagged with the park's name, then grey concrete shells packed together, then the wider resort | A tagged billboard at the start. Features packed tightly rather than spread out |
| 1:44 to 2:10 | A rail between concrete walls, then a ride across a flat roof and a drop off its end | Riding container and bus roofs, with a drop off the far end |
| 2:12 to 2:32 | A jib plaza: a nosepress, flat bars and boxes in a row. Four tricks in one line | Rails in pairs with a short gap, so you pop from one onto the next |
| 2:56 to 3:36 | The building site: cranes, concrete shells with purple, green and cyan graffiti, a drop into a roofless room, a tow rope, coloured tube slides | Cranes, graffiti as the only strong colour, tow ropes, big pipes you can slide |
| 3:36 to 4:00 | A curved stair rail, a concrete bowl lip, a small ramp with a rail across it | The spine with a rainbow rail. Quarter pipes at the edges |
| 4:40 to 6:48 | A slopestyle course, a halfpipe and big jumps at 60 to 90 km/h, with double corks and grabs marked TWEAKED | Three jumps of rising size down the centre. Held grabs earn a bonus |
| 6:52 to 7:44 and 8:48 to 9:36 | A coloured jib park: a teal tube, orange barriers, down rails. Chains like 180 in, boardslide, 180 out, tail slide | Bright painted rails against white snow. Mixing slides pays more than repeating one |
| 8:12 to 8:28 | The largest jump at 110 to 130 km/h | Left out. It needs a mountain, not a yard |

Four things hold across the whole video.

- **Rails are short.** Most last 1 to 2 seconds. No rail in the plan is longer than 15 m, which is 1.2 s at cruise speed.
- **The world is almost white.** Snow, sky and grey concrete carry no strong colour. Colour comes only from graffiti, painted rails and the rider's red board, so each one stands out.
- **The camera sits low and close.** It is about 4 m behind and 1.5 m up with a wide lens, and it swings to the side on rails.
- **The screen is nearly empty.** A line score at top right, a short stack of trick names at lower right, and the speed. The plan keeps that.

## Park layout

![Park map, to scale: 3 terraces, 3 lines, 2 tows](park-map.png)

(The map image is `/mnt/project-files/junkyard-proto/park-map.png`.)

The map is drawn to scale from the feature list below, and every code on it matches a row there. The three coloured bands are suggested lines, not walls. The whole park is open snow, so a rider can cross from one line to another anywhere.

Each line teaches one thing. The centre line is big jumps with soft landings. The left line is rails, ledges and box tops. The right line is pipes and the two quarter pipes. All three meet at the berm, where either tow rope carries the rider back to the start pad in about 9 seconds.

## Feature list

The park is 132 m wide and 227 m long, drops 23 m, and holds 40 features. Everything below goes into one data file, `src/park/layout.js`, and nothing about the layout is decided anywhere else.

### Coordinates and ground shape

- **Park coordinates.** `px` runs across the hill and is positive to the rider's right when facing downhill. `pz` runs down the hill. Both are in metres from the centre of the start line. In three.js, `world.x = px`, `world.z = -pz`, and y is up.
- **Sizes.** L is the length down the hill, W the width across, H the height above the snow under the feature. A rail point is written `(px, pz, h)`, where h is its height above the snow at that point.
- **Base slope.** Height follows these knots, joined with a smooth monotone curve.

| pz (m) | -14 | 0 | 12 | 70 | 82 | 135 | 147 | 195 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| y (m) | 0 | 0 | -4.4 | -9.5 | -12.9 | -17.5 | -20.9 | -23.4 |
| Slope into this knot | flat | flat | 20° drop-in | 5° | 16° rollover | 5° | 16° rollover | 3° |

- **Bottom berm.** Past pz 195 add `0.014 × (pz - 195)²`, which reaches +4.0 m at pz 212.
- **Valley.** Add `0.0016 × px²` everywhere, which is +2.6 m at px 40. Drifting riders roll back to the middle.
- **Edges.** Past |px| 60 add `0.08 × (|px| - 60)²`. The rider can never pass |px| 66, pz -14 or pz 213. At those lines the heading slides along the edge.
- **Snow texture.** Add two layers of smooth noise, ±0.2 m at 14 m wavelength and ±0.06 m at 4 m, faded to zero within 3 m of any feature.
- **Snow shapes.** Kickers, mounds, ramps, the spine and the quarter pipes are added to the snow height. A kicker rises from 0 to H along its length on a curve that reaches the stated lip angle, with a 45° back face and sides that fall away over 1.5 m.
- **Solid tops.** Containers, the bus, the funbox and the dock are boxes with a flat top the rider can ride on. Ground height is the higher of the snow and any box top under the rider.

### Start and Terrace A, The Stacks (pz -14 to 70)

| ID | Feature | Position | Size | Notes |
| --- | --- | --- | --- | --- |
| S0 | Start pad | px -12 to 12, pz -14 to 0 | flat | Spawn at (0, -8) facing downhill. A wall of stacked containers behind it |
| K1 | Container kicker | centre (0, 27) | L 6, W 7, H 1.6, lip 24° | Sends you over D1 |
| D1 | Container, crosswise | centre (0, 37) | 12.2 across, 2.44 along, 2.59 high | Roof is rideable. Without a pop you land on the roof and ride off it |
| B1, B2 | Oil drums on the D1 roof | (-4.8, 37) and (4.8, 37) | 0.9 tall | Bonk targets |
| L1 | Landing mound | pz 39.5 to 56, centre px 0 | W 11, peak 1.8 at pz 41.5 | Falls evenly to 0 at pz 56 |
| R1 | Kink rail | (-28, 19, 0.8), (-28, 24, 0.8), (-28, 29, 0.35), (-28, 33, 0.35) | 14 m, round tube 9 cm | Flat, down, flat. Painted hot pink |
| W1 | Snow ramp | px -28, pz 38 to 44.9 | W 3.4, rises 0 to 2.59 | Leads onto D2 |
| D2 | Container, lengthwise | centre (-28, 51) | 2.44 across, 12.2 along, 2.59 high | Ride the roof and drop off the end |
| R2 | Roof-edge ledge | (-26.85, 45.5) to (-26.85, 56.5), at roof height | 11 m, steel angle | Grind the edge of D2 |
| L3 | Landing mound | px -28, pz 57.5 to 66 | W 6, peak 1.2 at pz 58.5 | Catches the drop from D2 |
| K0 | Pipe lip | centre (28, 16) | L 3, W 3, H 0.9, lip 20° | Hops you onto P1 |
| P1 | Concrete pipe | (28, 18) to (28, 32) | 14 m, 1.2 m across, lying on the snow | Slide along the top |
| P2 | Concrete pipe | (27, 37) to (23, 51) | 14.6 m, 1.2 m across | A 5 m gap after P1. Pop off one and land on the next |
| K2 | Kicker | centre (22, 60) | L 6, W 6, H 1.3, lip 22° | Ends the pipe line |
| K3 | Step-down kicker | centre (0, 66) | L 6, W 9, H 1.2, lip 16° | Throws you down the first rollover |

### Terrace B, The Car Lot (pz 82 to 135)

| ID | Feature | Position | Size | Notes |
| --- | --- | --- | --- | --- |
| K4 | Bus kicker | centre (0, 92) | L 7, W 8, H 2.0, lip 28° | Sends you over D3 |
| D3 | Bus, crosswise | centre (0, 102) | 11 across, 2.5 along, 3.0 high | Roof is rideable. Clearing it from K4 scores BUS GAP |
| L2 | Landing mound | pz 103.5 to 120, centre px 0 | W 12, peak 2.2 at pz 105.5 | Falls evenly to 0 at pz 120 |
| W2 | Snow ramp | centre (-26, 85) | L 4, W 3, H 1.2 | Leads onto R3a |
| R3a | Car-roof bar | (-26, 87, 1.5) to (-26, 96, 1.5) | 9 m, square tube 10 cm | Welded across two crushed cars. Cyan |
| R3b | Car-roof bar | (-25, 100, 1.5) to (-25, 109, 1.5) | 9 m | A 4 m gap after R3a. Lime |
| B3 | Tyre stack | (-21.5, 98) | 2.2 tall | Bonk target beside the gap |
| K5 | Kicker | centre (-24, 118) | L 6, W 6, H 1.2, lip 22° |  |
| F1 | Funbox | centre (-12, 126) | steel box 3 across, 6 along, 0.9 high | Snow ramps on pz 120 to 123 and 129 to 132 |
| R5 | Funbox bar | (-12, 123.5, 1.3) to (-12, 128.5, 1.3) | 5 m, flat bar | Orange |
| R4a | Crane boom, up | (36, 86, 0.5) to (30, 97, 2.4) | 12.7 m, lattice boom 0.7 wide | A toppled crane arm. Yellow |
| R4b | Crane boom, down | (28, 101, 2.6) to (22, 113, 0.8) | 13.5 m | A 4.5 m gap after R4a, where the boom snapped |
| Q1 | Tank quarter pipe | lip along px 47, pz 92 to 114, facing the centre | H 3.0, curve radius 3.4 | Half of a rusted fuel tank |
| B4 | Road sign | (15, 122) | 2.4 tall | Bonk target |
| K6 | The Launcher | centre (6, 130.5) | L 9, W 10, H 2.6, lip 30° | The big jump. About 1.8 s of air and 20 m over the second rollover |
| H1 | Tyre hoop | centre (6, 142), 4.7 m above the snow at pz 135 | inner radius 1.7 | A tractor tyre hanging from a crane hook. Fly through it for THREADED |
| L4 | Landing mound | pz 147 to 166, centre px 6 | W 14, peak 1.6 at pz 149 | Keep this zone clear of everything else |

### Terrace C, The Pit (pz 147 to 213)

| ID | Feature | Position | Size | Notes |
| --- | --- | --- | --- | --- |
| W5 | Snow ramp | px -37 to -23, pz 149 to 153 | rises 0 to 1.0 | Leads onto D5 |
| D5 | Loading dock | centre (-30, 160) | concrete, 14 by 14, flat top 1.0 m above the snow at pz 153 | The downhill face is about 1.75 m high |
| S1 | Stairs | px -33 to -27, pz 167 to 172 | 8 steps from the dock top to the snow | Rides as a smooth ramp |
| R7 | Handrail | (-30, 166.5) to (-30, 172.5), 0.75 above the stairs | 6.3 m, round tube | Down the middle of the stairs. Hot pink |
| R8, R9 | Side ledges | px -33.3 and px -26.7, pz 166 to 172.5, 0.35 above the stairs | 6.8 m, concrete, 0.4 wide | One each side of the stairs |
| B5 | Barrel on the dock | (-35, 157) | 0.9 tall | Bonk target |
| SP | Spine | centre (0, 178) | W 8, up over pz 174 to 178 to H 1.7, down over 178 to 182 | Snow, both faces rideable |
| R6 | Rainbow rail | (0, 173.5, 0.5), (0, 178, 2.2), (0, 182.5, 0.5) | 9.6 m, round tube | Arcs over the spine. Cyan |
| P3 | Steel pipe | (24, 152) to (29, 165) | 13.9 m, 1.2 m across | Rusted, with a teal band |
| P4 | Steel pipe | (31, 170) to (37, 182) | 13.4 m, 1.2 m across | A 5.4 m gap after P3 |
| Q2 | Snow quarter pipe | lip along px 49, pz 152 to 182, facing the centre | H 3.2, curve radius 3.6 | Steel coping on the lip |
| B6 | Propane tank on a post | (12, 170) | 2.4 tall | Bonk target |
| BM | Bottom berm | pz 195 to 213, full width | rises 4 m | Turns you round without stopping you |
| T1, T2 | Tow ropes | gate (∓50, 201), then (∓57, 188), (∓57, 12), (∓40, -6), release at (∓22, -8) | 233 m each, 9 s at 94 km/h | Left and right edges. Ride into the gate to grab on |

### Scenery that is never ridden

- **Tower cranes.** One at (-48, -10) with its arm over Terrace A. One at (30, 141), whose hook holds the tyre hoop H1.
- **Walls.** Containers stacked 2 and 3 high behind the start and outside the left edge from pz 10 to 70. Crushed cars stacked 3 high outside the right edge from pz 85 to 135.
- **Small props.** Six floodlight poles, tyre piles, chain-link fence panels, a canopy tent at the start, a string of flags over the drop-in, and a tagged billboard at (30, -16).
- **Trees.** About 70 frosted trees on the outer banks, beyond |px| 66.
- **Respawn points.** (0, -8), (-28, 14), (28, 14), (0, 84), (-26, 84), (30, 84), (0, 150), (-30, 148), (26, 148). All face downhill.

## Rider movement and the no-bail rules

The rider is a point with a heading and a speed, not a physics body, so nothing can tip it over. It has three states: RIDE, AIR and GRIND. The tow rope is a GRIND along the snow. There is no fall, crash or bail state, and no rule may ever drop speed below 22 km/h.

All numbers below go in `src/config.js`. Units are metres and seconds. The simulation steps at a fixed 1/120 s and has no three.js imports, so it also runs in Node tests.

### RIDE

| Constant | Value | Rule |
| --- | --- | --- |
| CRUISE | 12 m/s | The speed the rider settles at on flat snow |
| Speed limits | 6 to 26 m/s | Clamp after every step |
| Speed change | `ds/dt = (CRUISE + boost - s) × 0.9 + 9 × sin(slope)` | Slope is measured along the heading, downhill positive. Gives 46 km/h on the terraces, 53 down a rollover and 33 back up one |
| Turn rate | `steer × 2.4 rad/s × clamp(12 / s, 0.6, 1.3)` | Steer runs from -1 to 1 and follows the finger at 10 per second |
| Lean | 32° × steer | Visual only, with snow spray that grows with lean and speed |
| Line magnet | up to 0.7 rad/s | When steer is under 0.15, ease the heading toward the entry of the nearest feature that is under 28 m ahead and within 14°. Entries are a kicker's uphill edge, a rail's first point and a ramp's foot |
| Edge assist | from 6 m out | Near a hard edge, add steer away from it, rising to full at the edge |
| Glue | 0.22 s and 0.35 m | If the snow falls away but the predicted air is shorter than 0.22 s and lower than 0.35 m, stay in RIDE |

- **Leaving the ground.** Track the rider's vertical speed while riding. Each step, if the snow ahead is more than 2 cm below the ballistic path and the glue rule does not apply, switch to AIR with that vertical speed.
- **Pop.** A pop adds 3.0 m/s of upward speed and switches to AIR at once.
- **Pop zone.** The last 3.0 m of every kicker glows gold as you approach. A pop there is a PERFECT POP: 4.2 m/s upward, 5% more speed and 250 points.
- **Box sides.** Look 0.35 s ahead. If the ground there is over 0.45 m above the feet and at most 1.8 m, hop onto it automatically. If it is higher, turn the heading along the wall within 0.15 s and multiply speed by 0.85. The rider slides along the wall and carries on.
- **Stuck guard.** If speed stays under 2 m/s for 1 s, or the position is invalid or under the ground, move the rider to the nearest respawn point behind a 0.25 s white wipe. The line score is kept.

### AIR

| Constant | Value | Rule |
| --- | --- | --- |
| Gravity | 15 m/s² | Up and down alike |
| Air predictor | every 0.25 s | Step the path at 1/60 s for up to 4 s over snow, box tops and rails. Return the time left, the landing point and what it lands on |
| Air steer | 4 m/s² × steer | Sideways only. Forward speed does not change |
| Rail magnet | up to 5 m/s² | While falling, if the landing is within 1.6 m to the side of a rail, pull toward it. Lock on when within 0.5 m to the side and 0.4 m above |
| Hoop magnet | up to 2 m/s² | Pulls toward the centre of H1 after taking off from K6 |
| Auto level | 0.15 s before landing | Release any grab and finish any rotation that is within reach |

- **Every landing rides away.** On touchdown the state is RIDE, the heading is the direction of travel, and the rider model snaps to the nearest flat pose, forwards or switch, within 0.12 s.
- **A sloppy landing costs only speed.** Let `e` be how unfinished the rotation was, from 0 for finished to 1 for 90° or more away from a flat pose. Speed is multiplied by `1 - 0.25 × e`.
- **Grades.** PERFECT when `e` is under 0.08 and the trick ended at least 0.1 s early, which adds 5% speed. CLEAN when `e` is under 0.35. SKETCHY otherwise. The grade is one small word on screen, never a punishment screen.
- **Switch.** Landing backwards sets a switch flag. The riding pose is mirrored and trick names gain the prefix SW until the next half turn.
- **Quarter pipes.** When the rider takes off inside a quarter pipe, keep the speed along the lip, set upward speed to at least 5 m/s, and set the speed across the lip to 1.2 m/s back toward the centre. The rider goes up, comes back down on the curve and rides out.

### GRIND

| Constant | Value | Rule |
| --- | --- | --- |
| Path | 0.5 m samples | A smooth curve through the rail's points. The rider's position is a distance along it |
| Speed | 8 to 20 m/s | Enter at the higher of the current speed and 8. Then `ds/dt = 6 × sin(rail slope) - 0.3` |
| Auto hop on | 5 m, 25°, 1.5 m | In RIDE, when a rail's first point is under 5 m ahead, the heading is within 25° of the rail and the rider is within 1.5 m to the side, hop so the landing is on the rail's first metre |
| Pop zone | last 0.35 s of the rail | The end of the rail glows gold. A pop there is a PERFECT POP: 5.0 m/s upward, 8% more speed, 300 points |
| Early pop | 3.6 m/s upward | A pop before the zone leaves the rail at that point |
| End of rail | 2.5 m/s upward | With no input the rider hops off the end |
| Tow rope | 26 m/s | Entering within 3 m of a gate locks on. Speed climbs at 20 m/s². A tap lets go with a pop. At the release point the rider leaves at 16 m/s |

The rider cannot fall off a rail. Pipes behave as rails. After any pop from a rail, the rail magnet looks for the next one, which is what makes the pipe-to-pipe and car-to-car gaps work without aiming.

## Gesture map

The whole screen is one touch surface with no buttons or sticks, and four gestures cover everything: drag, tap, flick and hold. Any finger works, and a second finger can tap while the first steers.

### How each gesture is recognised

| Gesture | Recognised when | Notes |
| --- | --- | --- |
| Drag | The finger is down and moving slower than a flick | Steer is `(x - anchorX) / 70 px`, clamped to -1 to 1, with a 6 px dead zone. The anchor is where the finger went down. If the finger moves more than 90 px from the anchor, the anchor follows it |
| Tap | Down and up within 200 ms, moving less than 14 px | Counts on release |
| Flick | At least 34 px of travel inside 150 ms | Counts while the finger is still down, so a hold can follow it. Direction is one of 8, each 45° wide. The anchor then resets to the finger. The next flick needs the finger to slow below 0.2 px/ms first |
| Hold | The finger stays down for 200 ms after a flick, or after touching down in the air | Ends when the finger lifts |

The 34 px and 150 ms flick values are the ones already tuned in Apex Drop. Distances are CSS pixels.

### What each gesture does

| Gesture | Riding | In the air | On a rail or pipe |
| --- | --- | --- | --- |
| Drag left or right | Carve | Drift sideways a little | Lean into a slide: left is a boardslide, right is a lipslide, centre is a 50-50 |
| Drag down and keep it there | Press: a tail butter that scores while held. Steering still works | Picks the grab, see below | Press: nose press. Do it again for a tail press |
| Tap | Pop. In a gold zone, a PERFECT POP | Shifty: a quick twist and back | Pop off. In the gold zone, a PERFECT POP |
| Flick up | Pop, same as a tap | Backflip | Pop off, same as a tap |
| Flick down | Slash: a sharp spray turn for style. No speed lost | Frontflip | Switches between nose press and tail press |
| Flick left or right | Nothing extra. It reads as a carve | Spin that way, sized to the air | Pop off with a spin in that direction |
| Flick diagonally | Nothing extra | Cork. Upward diagonals are back corks, downward ones are rodeos | Same as flick left or right |
| Hold after a flick | Nothing | Go bigger: keep adding half turns or flips while they fit, and add a grab | Nothing |
| Touch down and hold, no flick | Carve | Grab only | Keeps the lean |
| No touch at all | Cruise, follow the line magnet, hop onto rails | Level out and land | 50-50, then hop off the end |

- **Grab choice.** While holding in the air, where the finger sits relative to where the hold began picks the grab. Within 16 px is an Indy. Up is a Method, down is a Tail grab, left is a Mute, right is a Stalefish.
- **On the tow rope.** Dragging swings you up to 2.5 m to either side. A tap or flick up lets go with a pop.
- **Nothing is ever ignored.** Every tap and flick produces something you can see. If the air is too short for what you asked, you get the biggest trick that fits, down to a shifty.

### Teaching without a tutorial

Three hints appear in context and stop after you have done each thing twice.

1. A pulsing TAP ring over the first gold zone you approach.
2. A FLICK arrow on your first air longer than 0.6 s.
3. A left-and-right LEAN arrow on your first rail.

### Browser setup the gestures need

- Pointer events on a full-screen canvas with `touch-action: none` and pointer capture.
- A non-passive `touchstart` listener that cancels touches starting within 20 px of the left or right screen edge, to stop the iOS back swipe.
- `html, body { position: fixed; inset: 0; overscroll-behavior: none; user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent }`.
- Viewport meta `width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover`.
- No vibration on iPhone, because Safari does not support it. Use `navigator.vibrate` only where it exists.
- No orientation lock, because Safari does not support it. Both orientations lay out correctly instead.
- Keyboard for desktop testing: A and D steer, Space is tap, arrow keys are flicks, Shift is hold.

## Tricks, lines and scoring

The game is a trick director: you choose the direction, and it sizes the trick so it always finishes inside the air you have. `T` below is the predicted air time left when you ask, minus a 0.12 s safety margin.

### Sizing a trick to the air

| Trick | Flick only | Flick and hold | If the air is too short |
| --- | --- | --- | --- |
| Spin | Half turns `n = floor(T / 0.34)`, from 1 to 4, so 180 to 720. Turn rate is set so it ends 0.05 s before landing, kept between 360 and 640° per second | Each time the spin is within 60° of done and another half turn fits at up to 880° per second, add one. Up to 1440. Lifting the finger stops adding | Under 0.2 s it becomes a shifty |
| Flip | One flip, taking between 0.5 and 1.1 s | Adds a flip each time another fits at 0.5 s or more per flip. A double needs about 1.1 s, so it only happens off K6 and the quarter pipes | Under 0.5 s it becomes a spin 180, or a shifty under 0.2 s |
| Cork | A spin of at least 360 with the body tipped 40° off axis at the midpoint | Adds half turns as a spin does | Under 0.7 s it becomes a plain spin |
| Grab | Blends in over 0.12 s while the finger is held, and out when it lifts | Held for 0.5 s it becomes TWEAKED | Always fits |

- **Second trick.** Once a trick has finished and at least 0.3 s remain, another flick starts a new one in the same air.
- **If the landing comes early.** The turn rate may rise to 1000° per second to finish. Anything left over is handled by the landing snap and its speed cost.
- **Names.** For a regular rider a flick left is frontside (FS) and a flick right is backside (BS). Riding switch adds SW. Examples: FS 360, SW BS 540, BACKFLIP, BS CORK 720, RODEO 540, METHOD.
- **Rider rotation.** Spins, flips and corks rotate the whole rider about the hips in code. The clips supply the body pose only.

### Points

| Action | Points |
| --- | --- |
| Spin | 150 per half turn |
| Flip | 500 each |
| Cork or rodeo | 300 on top of its spin |
| Grab | 100, plus 200 per second held. TWEAKED multiplies the grab by 1.5 |
| Rail or pipe | 100 for landing on it, plus 300 per second. Each new lean or press on the same rail adds 150 |
| Press on snow | 200 per second |
| Shifty | 50 |
| Slash | 50 |
| Bonk | 200 |
| Perfect pop | 250 from a kicker, 300 from a rail |
| Roof ride on D1, D2 or D3 | 300 |
| CONTAINER HOP, clearing D1 from K1 | 500 |
| PIPE TO PIPE, CAR TO CAR, BOOM TO BOOM | 400 each |
| BUS GAP, clearing D3 from K4 | 1,000 |
| THREADED, through the hoop H1 | 1,500 |

- **Landing grade.** PERFECT multiplies that air's tricks by 1.5. SKETCHY multiplies them by 0.5. Nothing is ever taken away.
- **A line.** Tricks stack into a line. The line stays open for 2.0 s of plain riding after the last trick, shown as a thin bar that drains. Then it banks.
- **Multiplier.** Line total is the sum times `1 + 0.5 × (different trick names - 1)`, up to 8 times.
- **Repeats.** The second use of the same trick name in a line scores 50%, and later ones 25%.
- **Flow.** A meter fills by 1% per 80 points and drains 6% per second outside a line. When full, FLOW lasts 10 s: cruise speed rises by 2 m/s, the board trail glows and points are multiplied by 1.25.
- **Bonks.** Passing within 0.9 m of a bonk target while in the air counts. The target wobbles and rings. The rider's path does not change.

### Spots

There is no timer and no fail. Eight spots in the pause menu give you things to go and do.

- [ ] Clear the BUS GAP
- [ ] Get THREADED through the tyre
- [ ] Slide both pipes at the top in one line
- [ ] Ride a container roof and grind its edge
- [ ] Take the handrail down the dock stairs
- [ ] Bonk three targets in one line
- [ ] Land three PERFECT POPs in one line
- [ ] Bank a line of 10,000

## Camera

One chase camera follows the direction of travel, never the board, so spins and flips never turn the view. It has three poses and blends between them over 0.35 s.

| Setting | Riding | In the air | On a rail, pipe or tow |
| --- | --- | --- | --- |
| Distance behind | 5.2 m | 6.8 m | 6.4 m |
| Height above the feet | 2.3 m | 3.1 m | 3.0 m |
| Swing to the side | 0° | 0° | 25°, toward the side with more open park |
| Looks at | 1.1 m above the feet and 3.5 m ahead | The same, blended 35% toward the predicted landing point | 8 m ahead along the rail, then the next feature |

- **Lens.** Vertical field of view is 58° in landscape and 84° in portrait. It widens by up to 8° as speed rises from 12 to 22 m/s.
- **Smoothing.** Position follows with a 0.18 s half-life. The direction it faces follows the travel direction with a 0.25 s half-life.
- **Never under or inside things.** The camera stays at least 0.6 m above the snow or box top beneath it. If a box blocks the view of the rider, the camera rises by up to 3 m.
- **Landing.** A 0.15 m dip over 0.12 s. No shake.
- **Quarter pipes.** While the rider is above a quarter pipe, the camera holds its position on the centre side and only tilts up.
- **Title screen.** A slow orbit of the park at 40 m radius and 18 m height, with the rider riding on autopilot.

## Art direction

The picture is a bright alpine morning in a scrapyard: white snow, a cobalt sky, a low sun ahead of the rider and hard blue shadows. The junk is flat cel-shaded rust, primer red and faded blue with thin ink outlines. Strong colour comes only from graffiti, painted rails and the rider's red board.

### Can it look like Shredders?

Partly. The environment can get close. The rider and props cannot be photoreal on a phone with models made in code, so they go cel-shaded, which is the fallback you named.

| Element | In the video | In the prototype | How close |
| --- | --- | --- | --- |
| Snow and light | Bright white, blue shadows, sun glare | The same colours, sparkle toward the sun, groomed lines on jumps | Close |
| Shadows | Long, crisp tree and rail shadows | Crisp shadows for the whole park, rendered once at load, plus a live rider shadow | Close |
| Tracks | Lines carved behind the board | Every track you carve stays in the snow for the whole session | Close |
| Sky and mountains | Layered alps, haze, cumulus clouds | Two rings of low-poly peaks, haze, painted clouds | Simpler |
| Trees | Detailed frosted birches | Stylised frosted trees built from white puffs | Stylised |
| Rider | Photoreal cloth and body | Cel-shaded streetwear rider with ink outline | Different by design |
| Buildings and props | Photoreal concrete | Flat-colour junk with procedural grain, rust and snow caps | Different by design |
| Sun bloom | Full-screen glow | Glare sprites around the sun. No full-screen effects on phones | Simpler |

### Palette

| Use | Colour |
| --- | --- |
| Snow in sun, snow facing away, snow in shadow | `#FFFFFF`, `#C9D8FA`, `#9DB4F0` |
| Carved track | `#C3D2F7` |
| Sky top, middle, horizon | `#1E4FB8`, `#4F86E0`, `#CFE3FF` |
| Sun and haze | `#FFF4D6`, `#DCE9FF` |
| Ink outline | `#1B1F3B` |
| Concrete light and dark | `#8C9099`, `#5B5F6B` |
| Rust, primer red, faded blue, teal | `#A4532A`, `#B5432F`, `#2F6DB5`, `#1FA6A0` |
| Crane and bus yellow | `#F2B91E`, `#F5B400` |
| Accents for rails and graffiti: pink, cyan, lime, orange | `#FF2E88`, `#19D3F3`, `#B6F01E`, `#FF7A1A` |
| Rider: hoodie, pants, beanie, boots, board | `#E9DFC8`, `#23252E`, `#E0A12B`, `#F2F0EA`, `#E5242E` |

### Light and shadow

- **Sun.** 22° above the horizon and 25° to the left of straight downhill, so it sits ahead of the rider and throws shadows back toward the camera. Directional light `#FFF1DC` at intensity 3.0.
- **Fill.** Hemisphere light, sky `#BFD4FF`, ground `#EEF3FF`, intensity 0.9. This is what turns shadows blue.
- **Colour handling.** No tone mapping, sRGB output, so the palette above shows as written.
- **Park shadows.** One shadow map covers the whole park and is rendered once at load, since nothing in the park moves. Size 4096 on desktop and 2048 on phones. Edges are sharpened to a hard cel edge.
- **Rider shadow.** Each frame, draw the rider's silhouette from the sun's direction into a 256 px target covering 3.2 m, and have the snow and box-top materials darken where it falls. On the lowest quality tier, use a stretched dark ellipse instead.
- **Shadow colour.** Shadows never go grey. On snow they are `#9DB4F0`. On props they are the base colour at 55% with a violet shift.

### Snow

- **Surface.** A mesh from the height function on a 1 m grid, 0.5 m within 4 m of any feature. Two soft tones by angle to the sun.
- **Sparkle.** Small white glints from a hash of world position in 3 cm cells, strongest when looking toward the sun, fading out by 30 m.
- **Grooming.** Kickers and landing mounds carry faint stripes down the fall line, 12 cm apart at 6% contrast.
- **Tracks.** A 2048 by 1024 track map covers the park at 11 cm per pixel. While riding, the board stamps a 26 cm line into it each frame, deeper at the edge when carving. The snow material reads it and never clears it.
- **No outline.** Snow has no ink line. The only ink on the ground is around props.

### Sky and distance

- **Sky.** A dome with the three-colour gradient, a sun disc, two soft glare sprites 12° and 40° wide, and a faint six-point star.
- **Clouds.** Nine cumulus billboards drawn on canvas at load from stacked circles, white on top and `#B9C6F2` underneath, drifting slowly.
- **Mountains.** Two rings of low-poly ridges at 400 m and 900 m. White with blue-violet shaded faces and bands of rock `#5A6480`, hazed 35% and 65% toward the horizon colour.
- **Haze.** Exponential fog, colour `#DCE9FF`, density 0.0022.
- **Trees.** Two kinds, drawn as instances. A frosted birch: a thin dark trunk `#3A3F52` with 5 to 7 squashed white-lilac puffs. A snowy fir: four stacked cones `#2E4A46` with white caps.

### Junk: one material for everything

- **One material.** Every prop uses one toon material. Base colour comes from vertex colours. Light falls in three flat steps at 100%, 72% and 50%.
- **Procedural detail, no textures.** The material adds grain, rust splotches and chipped paint from world position, so no prop needs a texture or UVs.
- **Snow caps.** Any surface facing up gets white snow with a ragged edge. This one rule makes every container, car and pipe look like it belongs in the snow.
- **Ink.** Outlines are an inverted hull 2.2 px wide near the camera, fading to nothing by 70 m, with a slight wobble in width so they look hand-drawn. The rider's is 2.5 px.
- **Merged.** All static props are merged into at most 8 meshes. Baked shading in the crevices comes from the model kit's ambient occlusion pass.

| Prop | Build | Colours and detail |
| --- | --- | --- |
| Shipping container | Box with 22 pressed ribs per long side, door end with lock rods | D1 primer red, D2 faded blue. Wall stacks add teal, mustard and white |
| Bus | Rounded box, dark window band, no wheels, on blocks | Bus yellow with a black stripe and one ice-blue glint across the windows |
| Crushed car | Car body flattened to 0.9 m | Six colours, broken dark windows |
| Concrete pipe, steel pipe | Cylinder 1.2 m across with collar rings | Light concrete. Steel is rust with a teal band |
| Crane boom | Lattice truss, four chords and diagonals, 0.7 m square | Crane yellow, rust at the joints |
| Tower crane | Lattice mast and arm, hook on a cable | Red and white mast, yellow arm |
| Tank quarter pipe | Half cylinder with end plates and rivets | Rust outside, pale worn steel inside |
| Funbox | Steel box, diamond-plate top | Hazard stripes on the edges |
| Loading dock and stairs | Concrete with panel lines and tie holes | Light concrete, a yellow stripe on the top edge |
| Rails | Painted tube on rust posts | Paint worn to bare steel along the top where boards slide |
| Bonk targets | Oil drums, tyre stack, road sign, propane tank | Red and blue drums, black tyres, a yellow diamond sign with a snowflake |
| Tyre hoop | Tractor tyre on four chains | Black, with a lime paint ring so it reads against the sky |

### Graffiti

- **Made at load.** Fourteen pieces are drawn on a canvas into one 2048 px atlas. No image files.
- **Fonts.** Three open-licence display fonts are bundled: Rubik Spray Paint, Permanent Marker and Sedgwick Ave Display.
- **Each piece.** A word in a two-colour gradient fill with an ink outline, an offset shadow, white highlight ticks, drips, and a sprayed halo, over bubbles, arrows, crowns or stars.
- **Words.** JAM, SCRAP, SEND IT, RUST, POW, BONK, FROST, NO BAIL, YARD DOGS, SLUSH, TWEAK, 404, ICE, MAG.
- **Where.** JAM on the uphill face of D1. SEND IT on the uphill side of the bus. NO BAIL on the downhill face of the dock. The title piece on the billboard. The rest on the container walls, D2 and the outside of the tank.
- **Original only.** No real logos or brands, and nothing copied from the video.
- **Tag spots.** Twelve panels start as faint grey outlines. Riding or grinding within 2.5 m sprays one in over 0.5 s with a mist of paint.

### The rider

- **Design.** Mustard beanie, mirrored goggles and a neck gaiter, so there is no face to get wrong. An oversized cream hoodie with the hood bunched at the neck, baggy charcoal pants stacked over off-white boots, black gloves. A red board with a white underside, so flips flash red and white.
- **Build.** New head, top, bottom and feet made in code with the repo's model kit, on the existing 19-bone rider skeleton, unchanged. The head is 0.125 m in radius where the toy helmet was 0.31, and the rider stands about 1.66 m. Target 12,000 triangles.
- **Shading.** The same toon material and ink, plus a warm rim light on the sun side.
- **Code layered over the clips.** Lean with steering. Crouch with landing force and through curves. The head turns to look at the next feature or the landing. Feet stay locked to the bindings and hands reach the board in grabs.
- **Cloth.** The hoodie hem, hood and pant legs flutter with speed in the vertex shader, up to 2.5 cm.

| Moment | Clip from the existing board pack |
| --- | --- |
| Riding | `board_ride`, blended with `board_carve_toe` and `board_carve_heel` by steer |
| Above 18 m/s, and on the tow | `board_tuck` |
| Inside a gold zone | `board_preload` |
| Pop | `board_ollie`, or `board_nollie` when switch |
| Air with no trick | `board_air` |
| Spin and shifty | `board_spin_l`, `board_spin_r` |
| Flip, cork, rodeo | `board_flip_tuck` |
| Grabs | `board_grab_indy`, `board_grab_method`, `board_grab_tail`, `board_grab_mute`, `board_grab_stalefish` |
| Rail | `board_rail_enter`, then `board_rail_5050`, `board_rail_boardslide` (mirrored for a lipslide), `board_rail_nosepress`, `board_rail_tailpress`, then `board_rail_exit` |
| Press on snow | `board_butter` |
| Slash | `board_hockey_stop`, 0.4 s |
| Landing | `board_land_soft` for PERFECT and CLEAN, `board_land_sketchy` for SKETCHY, `board_land_hard` for drops over 3 m |
| Spot completed | `board_celebrate`, upper body only |
| Title screen | `board_idle` |
| Never used | `board_bail_faceplant`, `board_bail_backslam`, `board_getup` |

### Effects

- **Snow spray.** Up to 300 instanced sprites: a fan when carving, a burst of 40 on landing, a wall of 60 on a slash.
- **Grinding.** Orange sparks on steel, snow dust on concrete.
- **Gold zones.** Gold chevrons on the last 3 m of kickers and the ends of rails, brightening from 15 m away.
- **Speed.** Thin streaks at the screen edge above 18 m/s. In FLOW the board leaves a 1.2 s ribbon from pink to cyan.
- **Things that move.** Flags, hanging chains, the tow rope and the tyre hoop sway. Bonk targets wobble when hit.

### On-screen display

- **Top right.** Line score, with the Flow bar under it.
- **Lower right.** The last four trick names, newest at the bottom, with the line timer bar.
- **Lower left.** Speed in km/h, small.
- **Top left.** Pause.
- **Centre.** The landing grade for 0.8 s. A named gap stamps in large for 1.2 s.
- **Style.** Slanted ink-black chips with white text, and one accent per trick family: cyan for spins, pink for flips, lime for grabs, orange for rails. Everything respects the phone's safe areas.

### Sound

All effects are synthesised in the browser and unlock on the first touch: carve hiss, grind ring, pop, landing thump scaled by the drop, a different clang for each bonk target, a chime for PERFECT, a sweep when a line banks, the tow motor and a spray can. Music is off, with `public/assets/music.mp3` as an optional slot.

### What the Shopify skate breakdown changes

The thread you sent confirms the approach. It changed four details: procedural detail instead of textures, the outline wobble and distance fade, hard shadow edges, and moving cloth and ropes.

| What Shopify did | What this plan does |
| --- | --- |
| Predicts the trajectory to land you on the best spot, and plays tricks automatically | The air predictor, the rail and hoop magnets and the trick director. Already the core of the plan |
| One shader with procedural patterns and almost no textures | One junk material with procedural grain, rust and snow caps. The only textures are the graffiti atlas and the track map |
| The level is mostly one merged mesh under 500,000 triangles with a simple toon shader | Static park merged into at most 8 meshes, budget 250,000 triangles |
| An ink outline with a wobble that fades with distance | The same behaviour, done with an inverted hull, which is cheaper than a full-screen pass on WebGL phones |
| Hard shadows, using virtual shadow maps on WebGPU | Hard shadows rendered once, because nothing in the park moves, plus the small live rider shadow |
| WebGPU renderer | WebGL for the prototype. Their game took a team three months and their shadows need WebGPU compute shaders, while three.js maintainers still call the WebGPU renderer experimental |
| Head, top, bottom and shoes merged into one skinned mesh | The repo already does this, and the prototype copies it |
| Lean and crouch added in code over base animations, with inverse kinematics | The same four layers listed under The rider |
| Wind in clothes and ropes that sway when ground | Cloth flutter, swaying flags, chains and tow rope |
| Phones benchmarking on the desk all the time | An automated performance run at each test link, and your phone as the real check |

## Tech stack and file structure

Plain JavaScript, three.js 0.187 with the WebGL renderer, and Vite, which is what the repo already uses. No new dependencies, no React, no physics engine and no post-processing passes.

### Rules for the build

- **Stay in the folder.** Every new file goes under `prototypes/junkyard/`. Do not edit anything outside it, including the root `package.json`, `src/`, `public/`, `docs/` and `tools/`.
- **Copy, do not import.** Code and assets taken from the game are copied into `src/vendor/apex/` and `tools/kit/` with a header naming the source path and commit `17a7216`. The copies may be edited. The originals may not.
- **Run commands.** `npx vite --config prototypes/junkyard/vite.config.js` to develop. `npx vite build --config prototypes/junkyard/vite.config.js` to build into `prototypes/junkyard/dist/` with `base: './'`. `node --test prototypes/junkyard/tests/` to test.
- **Branch and PR.** Work on `claude/project-thread-ovek33`, branched from `main`. Open one draft PR titled "Junkyard Jam prototype (separate from the game)". Do not target or rebase onto PR 42 or 43.
- **Simulation is pure.** Nothing under `src/sim/` or `src/park/` imports three.js or touches the DOM, so tests drive it in Node.
- **One source of numbers.** Every constant in this plan lives in `src/config.js` or `src/park/layout.js`.

### Files

| Path under `prototypes/junkyard/` | Holds |
| --- | --- |
| `index.html`, `vite.config.js`, `README.md` | Entry page with the viewport and touch CSS, the build config, and how to run it |
| `src/main.js` | Boot, asset loading, the fixed-step loop, quality tiers |
| `src/config.js` | All movement, gesture, trick, camera and scoring constants |
| `src/park/layout.js` | The feature tables from this plan as data |
| `src/park/terrain.js` | The height function, `groundAt(px, pz)`, slope and normal |
| `src/park/solids.js`, `rails.js`, `zones.js` | Box tops and walls, rail paths, and gold zones, gaps, bonks, hoop, tag spots, tow gates |
| `src/sim/rider.js` | The RIDE, AIR and GRIND state machine |
| `src/sim/predict.js` | The air predictor and magnets |
| `src/sim/tricks.js`, `score.js` | The trick director, lines, multipliers, Flow, spots |
| `src/sim/autopilot.js` | A scripted rider for tests, the title screen and screenshots |
| `src/input/gestures.js` | Pointer handling and the four gesture recognisers, plus keyboard |
| `src/render/scene.js`, `quality.js` | Renderer, lights, the one-time shadow render, tier settings |
| `src/render/snow.js`, `tracks.js` | Snow mesh and material, the track map |
| `src/render/sky.js`, `trees.js` | Dome, sun, clouds, mountains, trees |
| `src/render/junk.js`, `outline.js` | The toon material and the inverted-hull outline |
| `src/render/props/*.js` | One builder per prop in the prop table, returning merged geometry with vertex colours |
| `src/render/graffiti.js` | The canvas-drawn atlas and decal placement |
| `src/render/riderView.js`, `riderAnim.js` | Loads the rider parts, plays and blends clips, applies the code layers |
| `src/render/fx.js`, `camera.js` | Particles, gold zones, ribbons, and the chase camera |
| `src/ui/hud.js`, `hud.css`, `menu.js` | The display, pause menu, spots list, title screen, hints |
| `src/audio/sfx.js` | Synthesised sound |
| `src/vendor/apex/` | Copies of `src/render/toy/rig.js` and `toyRider.js`, and `src/render/anim/pose.js`, `library.js`, `vehicleRigs.js`, `vehicleRig.js` and `ik.js` |
| `tools/kit/` | Copies of `tools/models/lib/kit.mjs`, `glb.mjs` and `tools/models/toy/toykit.mjs` |
| `tools/build-rider.mjs` | Builds the four rider parts into `public/assets/rider/` |
| `tools/shots.mjs` | Playwright screenshots at 12 fixed camera spots, and the autopilot run |
| `tools/perf.mjs` | A 60 s autopilot run with 4x CPU slowdown that reports frame times and draw calls |
| `public/assets/` | `anim_board.json` and `.bin`, `board_rig.glb`, the rider parts, three font files with their licences |
| `tests/*.test.mjs` | Terrain, movement, gestures, tricks, scoring and the soak test |

### Budgets

| Budget | Limit |
| --- | --- |
| Draw calls per frame | 120 |
| Triangles on screen | 250,000 |
| Pixel ratio | At most 1.5 on phones and 2 on desktop, lowered in steps of 0.25 if the frame time stays above 20 ms for 2 s |
| Frame rate | 60 fps on an iPhone 13 or Pixel 7 class phone |
| Download | 8 MB in total, with first play within 4 s on a good connection |
| Quality tiers | High: 4096 shadows and all effects. Medium, the phone default: 2048 shadows. Low: 1024 shadows, ellipse rider shadow, no sparkle, half the particles |

## Build order

Twelve steps, built in order, each committed on its own with its check passing before the next starts. The look is proven at step 3, before any gameplay depends on it, because it is your top priority and the biggest risk.

For every step: save screenshots to `/mnt/project-files/junkyard-proto/step-NN/`, run the tests, and commit with the step number in the message. If a check cannot be met, stop and report what was tried instead of moving on.

| Step | Build | Done when |
| --- | --- | --- |
| 1. Scaffold | Create the folder, entry page with the touch CSS, Vite config, fixed-step loop and an empty scene. Copy the files listed for `src/vendor/apex/` and `tools/kit/`, plus `palette.js` and anything else they import. Remove the eye-screen and colourway code from the copies instead of copying more of the game. Copy `anim_board` and `board_rig.glb`. Set up `tools/shots.mjs` and the test runner | The dev server shows a blue screen with a frame counter. The build finishes. `git status` shows changes only under `prototypes/junkyard/` |
| 2. Park data and terrain | Enter every row of the feature tables into `layout.js`. Write the height function, box tops, rail paths and zones. Draw everything as grey shapes, rails as coloured lines, plus a top-down debug view on the `M` key | The top-down view matches the park map in this plan, feature for feature. Tests confirm the height at 20 listed points, that no two features overlap, and that L4 is clear |
| 3. Look slice | Snow material with shadow tint, sparkle and grooming. Sky, sun, clouds, mountains, haze and trees. The one-time shadow render. The junk material and outline. One finished container (D1) with its JAM graffiti, and the kink rail R1 | Screenshots from the start pad and beside D1 sit next to reference frames 02 and 07 and share their snow whiteness, shadow colour and sun position. Post these two pairs in the thread for coin before continuing |
| 4. Ride, air, land | The RIDE and AIR states, the air predictor, landings with grades, box-side rule, edge assist, stuck guard, the autopilot and the chase camera. The rider is a capsule for now | With no input, the autopilot rides start to berm down the centre in under 25 s and lands K1, K3, K4 and K6. A 10-minute simulated run has no invalid position, no stuck respawn and no speed under 6 m/s |
| 5. Gestures and basic display | The four recognisers, steering, pop, pop zones with gold chevrons, keyboard mapping, the iOS edge guard, speed readout, both orientations. **Test link 1** | Gesture tests pass using recorded pointer traces for tap, each flick direction, drag and flick-then-hold. On a phone-sized touch emulation, a tap in a gold zone gives PERFECT POP. No page scroll, zoom or back swipe happens |
| 6. Rails and the rest of the park | GRIND state, auto hop on, rail magnet, leans and presses, rail pop zones, pipes, ledges, tow ropes, quarter pipes, auto hop onto low boxes, bonks, the hoop and named gaps | The autopilot completes the left line and the right line. Pipe to pipe, car to car and boom to boom each succeed 20 times in 20 with a pop in the gold zone, and still land on snow without one |
| 7. Tricks and scoring | The trick director, landing cost, lines, multipliers, repeats, Flow, spots, and the full display | In 30 simulated minutes of random flicks and holds, every flick produces a trick, every trick finishes before landing or is absorbed by the landing snap, and there are zero states other than RIDE, AIR and GRIND |
| 8. Rider | Build the four rider parts with `tools/build-rider.mjs`. Load them on the copied skeleton with the toon material and outline. Wire the clip table, rider rotation, switch mirroring, the four code layers, feet and hand IK, cloth flutter and the live rider shadow. **Test link 2** | A contact sheet shows the rider in 12 poses: ride, both carves, pop, spin, flip, five grabs, boardslide. Feet stay on the bindings in every frame of a recorded 60 s run. The rider is recognisably a person in a hoodie and beanie from the chase camera |
| 9. Props and graffiti | Every prop in the prop table, the scenery list, the graffiti atlas and placements, snow caps, merged meshes | Each of the 12 fixed screenshots has no grey placeholder left. Draw calls stay under 120 |
| 10. Effects, tracks, sound, camera | Track map, spray, sparks, ribbons, speed streaks, swaying objects, bonk wobble, all sounds, the three camera poses and quarter-pipe hold | Tracks from a full lap are still visible on the next lap. The camera never goes under the snow or inside a box during the three autopilot lines |
| 11. Shell | Title screen with the orbiting camera, pause menu with the spots list, the three hints, tag spots, local save of best line and spots | A first-time visitor reaches riding in one tap. Each hint appears once in context and stops after two successes |
| 12. Performance and release | Run `tools/perf.mjs`, fix the worst costs, set tier defaults, run the full acceptance list, write the README, open the draft PR. **Test link 3** | Every item in Final acceptance passes, or is listed in the PR as not met with the reason |

### Test links

Each test link is the built `dist/` folder published as a private page, the same way the Apex Drop Pacing Test was shared. The same link is updated each time, so a bookmark on your phone stays current.

| Link | After step | What to judge |
| --- | --- | --- |
| 1 | 5 | Does steering and popping feel good in your hand, and is the snow look right |
| 2 | 8 | Do the gestures, tricks, rails and the rider feel like the game you pictured |
| 3 | 12 | The finished prototype |

## Final acceptance checks and phone test plan

The prototype is finished when every check below passes. Checks marked *script* run without a person. Checks marked *phone* are for you on your iPhone in landscape.

### You cannot stuff it up

| Check | How it is tested |
| --- | --- |
| The rider never falls. The only states are RIDE, AIR and GRIND | *script*: 30 simulated minutes of random gestures, asserting the state on every step |
| The rider never stops or gets stuck for more than 1 s | *script*: the same run, asserting speed stays at or above 6 m/s outside tow pickup, and the stuck guard fires zero times |
| Every landing is ridden away, whatever the rotation | *script*: 500 jumps with random flicks and holds released at random times |
| The park cannot be left | *script*: steer hard left, then hard right, for 5 minutes each |
| Doing nothing is still a good ride | *script*: with no input, the rider reaches the berm, takes a tow and starts a second lap |

### The park

| Check | How it is tested |
| --- | --- |
| All three lines work top to bottom | *script*: the autopilot rides Centre (K1, K3, K4, K6, spine), Left (R1, D2 and R2, R3a to R3b, K5, F1, D5 and R7) and Right (P1, P2, K2, R4a to R4b, Q1, P3, P4, Q2) |
| Every feature in the feature list can be reached and used | *script*: one scripted approach per feature, asserting the expected state or event |
| The six named gaps trigger | *script*: one scripted run per gap |
| Both tows return the rider to the start pad in about 9 s | *script* |

### Controls

| Check | How it is tested |
| --- | --- |
| Every touch does something visible within 100 ms | *script*: recorded pointer traces, asserting an event per gesture |
| Tap, flick and hold are told apart correctly at least 98 times in 100 | *script*: 100 recorded traces of each, with jitter added |
| No on-screen joystick or buttons exist during play, apart from pause | Inspection of the page |
| The page never scrolls, zooms, selects text or swipes back | *phone* |
| A first run is playable without reading anything | *phone*: hand it to someone who has not seen it |

### Looks

| Check | How it is tested |
| --- | --- |
| Twelve fixed camera screenshots are reviewed beside the reference frames in `/mnt/project-files/junkyard-proto/refs/` | Posted in the thread as a contact sheet |
| Snow shows blue shadows, sparkle, and tracks that stay | Visible in at least 8 of the 12 screenshots |
| The rider reads as a person in streetwear with a clean ink outline, in every pose on the pose sheet | Pose contact sheet |
| No grey placeholder shapes, missing textures or flicker remain | Screenshots plus a 60 s recorded run |

### Performance and scope

| Check | How it is tested |
| --- | --- |
| At most 120 draw calls and 250,000 triangles from any of the 12 cameras | *script*: `tools/perf.mjs` |
| The download is at most 8 MB | *script*: size of `dist/` |
| Smooth on a recent phone | *phone*: the frame counter in the pause menu shows 55 or more on your iPhone in the busiest spot, beside the bus |
| Nothing outside `prototypes/junkyard/` changed | *script*: `git diff --stat` against the main branch lists only that folder |
| No Shredders names, logos, characters, art or park layout were copied | Review of the graffiti atlas and the park data |

### Your phone test, about five minutes

1. Open the link, turn the phone to landscape, and tap to start.
2. Do nothing for one lap. It should still look and feel good.
3. Drag to steer through the trees on the left, then onto the first rail without aiming carefully.
4. Tap on a kicker's gold chevrons, then flick in the air. Try a flick and hold.
5. Ride to the bottom and let the tow rope take you up.
6. Tell me the first three things that felt wrong. Those become the next round of work.

## Sources

- Shredders, "The Yard" gameplay tour video, used for feature types and lighting only.
- [Daniel Beauchamp's thread on how Shopify built its skate game](https://x.com/pushmatrix/status/2128134410180448618), from the PDF you shared.
- The BFCM skate controls comparison written earlier in this project.
- three.js forum and release notes on WebGPU readiness, caniuse data for WebGPU, and the WebKit bug report on WebGPU flicker in iOS 26.
- MDN pages for `touch-action`, pointer events and the Vibration API.
- Poly Haven, for the CC0 licence terms checked while looking for assets.
