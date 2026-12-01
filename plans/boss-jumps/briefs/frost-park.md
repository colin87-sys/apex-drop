# Build brief: Frost Park (alpine)

Jumps 1 LIFT GAP, 5 BREACH and 9 THE GIANT'S BOARD. Hero landmark: **BIG FROST**, the giant
toy-rider snow statue. Home vehicle: board.

Read `README.md` in this folder first. It has the file rules, the recipe, the budgets and the
checks. This brief only says what is specific to Frost Park.

**Starts after** shared prep (`00-shared-prep.md`) is merged.

## 1. What is there now

| | 1 LIFT GAP | 5 BREACH | 9 THE GIANT'S BOARD |
|---|---|---|---|
| Lap | 1 | 2 | 3 |
| Cruise, board / skis / bike | 48 / 64 / 41 m/s | 52 / 69 / 44 | 57 / 74 / 48 |
| Lip height | 18.1 m | 19.2 m | 20.7 m |
| Run-in | 147 m (3.0 s) | 159 m (3.25 s) | 172 m (3.5 s) |
| Zone centres R / P / L (m past the lip) | 109 / 134 / 160 | 139 / 172 / 205 | 177 / 218 / 260 |
| Landing ends | 187 | 235 | 294 |
| Gap | None | Frozen lake, x 8 to 123, 14 m below the approach line (`THROUGH THE ICE`) | None |
| Module | `chairlift.js` | `breach.js` | `big-frost-board.js` |
| State | Placeholder chairlift sized for the flat arc. No BIG FROST | Placeholder lake and shark sized for the flat arc. No BIG FROST | A snowman on the centreline and a gold slab 1.2 m over the LEGEND zone. No perch |

Skis are the fastest vehicle here, not the home board. Check every jump on skis first: the
fastest vehicle is the one the arc was wrong for before shared prep.

Other files: kit `src/render/boss/frost.js`, tests `tests/boss-frost.test.mjs`,
`big-frost-beside.js` (unused today, reuse or delete).

## 2. BIG FROST (build this first, all three jumps use it)

- **What it is.** The game's own toy rider as a snow statue: chunky, goggles, beanie, a
  snowboard. Its face is a screen, like the toy riders' screen face.
- **Size.** The first plan said 45 m. With the steep kick the geometry needs about 75 to 90 m
  (section 4 and 5 below). Do not fix the size in the model. Scale it per jump.
- **Model.** `art/landmarks/big-frost-build.py` to `public/assets/landmarks/big-frost.glb`.
  Start from the toy rider meshes if they convert cleanly (`tools/blender/build_characters.py`,
  `tools/models/`), otherwise build it procedurally. Snow-white body with blue shadow planes,
  three or four flat materials, at most 15,000 triangles and 0.4 MB. Two poses:
  - `big-frost.glb`: standing, board planted beside him (laps 1 and 2).
  - `big-frost-hold.glb`: leaning in, both arms forward and down, hands open to hold the board
    (lap 3). The board is **not** in this model. The code builds the board, because it has to
    sit exactly where the sim's perch is.
- **Face.** One emissive quad on the face, separate material, named `face` in the GLB. Swap its
  texture for the reactions: idle, `!!` as you pass, a heart on a LEGEND landing, `x_x` on a
  bail. Canvas textures like `createBannerTexture`. Mark it `userData.dynamic`.
- **Placeholder.** `_frost` (the three-sphere snowman) stays as the stand-in until the GLB
  loads.
- **Awe rule.** He must look bigger each lap. Check his height on screen at the apex of each
  jump: lap 1 less than lap 2, lap 2 less than lap 3.

## 3. Jump 1: LIFT GAP (lap 1, promise)

**Picture.** A chairlift crosses your line just past the lip, chairs and riders on it, and you
go over it. Far down the valley a giant snow figure stands among the peaks.

- **Kick.** Start at `1: { fwd: 0.65, apex: 2.6 }`. Flown: every tier lands in its zone on all
  three vehicles. LEGEND apex 36 m, launch 38 degrees, air 3.8 s on skis, 4.6 s on a board.
  Peak above the lip's level: 12 / 17 / 25 m (ROOKIE / PRO / LEGEND).
- **Hero: centre.** The haul rope and the chairs. `this._hero(b)` puts the spot about 34 m past
  the lip, where the ROOKIE arc is 13 m above the lip's level and 37 m above the snow. So the
  chairs' seats sit about 9.5 m above the lip's level, and the towers are about 40 m tall. That
  is tall for a lift, which is fine: it has to read over the lip from the run-in.
  - `chairlift.js` adds 26 m of tower above the rope. Cut that to about 6 m.
  - Try the crossing closer to the lip (down to 22 m) if the lift looks too tall.
  - Keep the towers at least 30 m either side of the line.
- **Run-in.** Snow guns and feather flags down both sides, lift-company signs. Nothing overhead.
  Replace the red and white tape with orange safety netting (`dress.funnel`).
- **Kicker (`dress.scaffold`).** A snow-packed park kicker: white snow sides, blue dye lines on
  the lip, a timber frame showing at the back. Not the dark timber tower.
- **LEGEND landing: the lift station roof.** A top-station shed stands in the landing with a
  long snow-loaded roof that follows the slope. LEGEND lands on the ridge, slides down the roof
  and drops off the eave. Start at `perch: { dx: -4, deck: 20, endH: 5, pop: 0, label: 'ROOFTOP!' }`
  with the default points and boost. This is the smallest jump of the race, so keep the
  structure modest. If it does not read after two tries, ship jump 1 without a perch and say so.
- **Promise: BIG FROST on the horizon.** Add `frostHorizon(g, b)` to `frost.js`, modelled on
  `_volcanoHorizon`: the standing model drawn about 900 m past the lip, scaled up so his head
  and shoulders stand above the ridge line (start at 240 m tall), self-lit, no shadows. Set
  `g.userData.valley` so the horizon ranges sink over the run-in.
- **Show moment.** The chairs swing as you pass over, and the riders on them look up. Move the
  chairs along the rope slowly all the time (the plan's "moving set piece"). Use one
  `InstancedMesh` for chairs and one for riders.

## 4. Jump 5: BREACH (lap 2, pass)

**Picture.** A frozen lake fills the gap. BIG FROST stands in it beside your line, so tall that
you fly past his chest, his shoulder or his goggles depending on your tier. Under you a giant
shark bursts through the ice.

- **Kick.** Start at `5: { fwd: 0.65, apex: 2.6 }`. Flown: all tiers land. LEGEND apex 49 m,
  launch 40 degrees, air 4.4 s on skis, 5.4 s on a board. Peak above the lip's level:
  17 / 24 / 34 m.
- **Hero: BIG FROST as the height gauge.** Copy the fit from `torii.js`. Level fractions for the
  standing model: about 0.55 (belt), 0.75 (shoulder), 0.92 (goggles). Measure them on the model
  and use the real ones. Expect the fit to put him 80 to 100 m past the lip and 70 to 85 m tall.
  - Beside the line, feet on the ice, at least 12 m of clear air between his nearest edge and
    the line. Pick the side and keep it for lap 3.
  - The level you pass flashes in your tier's colour, and his face shows `!!`.
- **The shark.** With the steep kick the ROOKIE arc is about 59 m above the ice at the breach
  point (it was about 30 m). The 37 m shark in `breach.js` no longer reaches the rider.
  - Make it about 55 m long and let it leave the water completely, jaws peaking 3.5 m under the
    ROOKIE arc (`hero.top`).
  - Keep `fireX` so it rises as you close in.
  - It should be a GLB: `shark-build.py` to `shark.glb`, at most 6,000 triangles.
  - Mark the shark, the slabs and the fin `userData.dynamic`.
  - Drop the two ice towers (`cone` pylons): BIG FROST frames the jump now.
- **The lake.** One ice sheet and an open-water channel is enough. Add a splash and a hole
  where a rider falls through (the gap's fail text is `THROUGH THE ICE`).
- **Run-in.** Ice-fishing huts and flags down the sides.
- **Kicker (`dress.scaffold`).** Cut blue ice blocks with a snow lip.
- **LEGEND landing: the iceberg.** A tabular iceberg frozen into the far shore, its top tilted
  down the landing. Start at `perch: { dx: -4, deck: 22, endH: 5, pop: 0, label: 'ICEBERG!' }`.
  Glowing blue near edge.
- **Show moment.** The shark, already wired through `g.userData.anim`.

## 5. Jump 9: THE GIANT'S BOARD (lap 3, conquer)

**Picture.** BIG FROST stands beside the landing and holds his snowboard out over it like a
slide. ROOKIE lands in front of the board. PRO flies under it. LEGEND lands on its nose, rides
the whole board down over boost pads and shoots off the tail.

- **Kick.** Start at `9: { fwd: 0.7, apex: 2.2 }`. Flown: all tiers land. LEGEND apex 57 m,
  launch 38 degrees, air 4.8 s on skis, 5.8 s on a board. Peak above the lip's level:
  19 / 26 / 39 m.
- **The numbers that shape it** (LEGEND arc, seed 1337, with the kick above):

  | Metres before the LEGEND zone centre | 40 | 30 | 25 | 20 | 14 | 8 | 4 |
  |---|---|---|---|---|---|---|---|
  | Arc height above the snow | 42 m | 33 m | 28 m | 23 m | 17 m | 10 m | 5 m |
  | Arc height against the lip's level | -56 m | -71 m | -79 m | -88 m | -98 m | -108 m | -116 m |

  The landing is 100 m and more below the lip. From the top of the run-in you can only see
  things that are less than about 11 m below the lip's level for every 100 m past the lip. So
  for his head and shoulders to show over the lip he has to be about **85 to 90 m tall**,
  standing 200 to 230 m past the lip.
- **The board is the perch, shaped as a slide.**
  - Near edge (the nose) high on the LEGEND arc: start at `dx: -50`, about 50 m above the snow,
    at his hands.
  - Far edge (the tail) low: `endH: 6`, about 25 m past the zone centre.
  - That is a board about 75 m long. A real board is about nine tenths of its rider's height, so
    it fits an 85 m statue.
  - Start at `perch: { dx: -50, deck: 75, endH: 6, pop: 4, points: 2500, boost: 0.15, label: "THE GIANT'S BOARD!" }`.
  - The ride takes about 2 s. Put three pink boost pads along it and an upturned tail.
  - Board width: the landing's width if it looks right. If a board that wide looks wrong, make
    it 12 to 14 m and ask the coordinator for a width check in `_bossPerch` (README, recipe
    step 5). A rider who misses it sideways still lands in the LEGEND zone on the snow.
- **Where he stands.** Beside the landing on the side you chose on lap 2, 30 to 40 m off the
  line, 200 to 230 m past the lip. Leaning in, the board across his hands.
  `big-frost-hold.glb`.
- **Clearances.** PRO lands at 218 m, under the high part of the board. Check a PRO flight and
  a ROOKIE flight with `cam=rider`: the board must not cut the camera, and his arms must be
  10 m clear of every arc.
- **Run-in readability.** His head and shoulders over the lip from the top of the run-in. From
  mid-ramp only the sky shows, which is normal for a landmark in the landing. Put a pair of
  tall snow sculptures (small frosts, 25 m) either side of the lip, outside the 20 m kicker, so
  the ramp still has a frame.
- **Kicker (`dress.scaffold`).** The lip dressed as the nose of a giant snowboard, with his
  graphics on it.
- **Show moment.** His face follows you, shows a heart when you land on the board and `x_x` if
  you bail.
- **Landing length.** The tail ends about 25 m past the LEGEND zone centre, so the final
  touchdown is a little past today's landing end (294 m). Shared prep P2 extends the landing
  from the perch record. Check `fly.mjs` after adding the perch: the LEGEND touchdown must be
  before `landing ends`.

## 6. Models to build

| File | What | Triangles | Used by |
|---|---|---|---|
| `big-frost.glb` | Standing statue, face quad | 15,000 | 1 (horizon), 5 |
| `big-frost-hold.glb` | Leaning, arms out | 15,000 | 9 |
| `shark.glb` | Cartoon shark, mouth open | 6,000 | 5 |
| `lift-chair.glb` (optional) | One chair with two riders | 600 | 1, instanced |

Prompts for the person's competing models are in `GLB-PROMPTS.md` (BIG FROST and the shark).

## 7. Order

1. BIG FROST standing model and its viewer shot.
2. Jump 1 complete (kick, lift, roof perch, horizon, dress). Hand over shots.
3. Jump 5 complete.
4. BIG FROST holding model. Jump 9 complete.

## 8. Done when

- The checks in README section 5 pass for jumps 1, 5 and 9.
- BIG FROST is on screen on all three laps and is larger on screen each lap.
- Each jump has a themed kicker and no red and white tape.
- `BossScenery.stats` is inside the budget on each jump.
- The pull request lists the kicks you ended on, anything you changed from this brief, and
  anything you decided for the person.
