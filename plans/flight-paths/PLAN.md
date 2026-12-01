# APEX DROP: fun flight paths

Plan for the wingsuit flight biome. You ride a ridge, launch off a real cliff, the camera tips
down and you base-jump 139 m of open air, dive, skim down a 60 degree face collecting things,
pull out, fly ring chains that get faster and faster, thread a landmark and land.

Plan only. A separate build thread builds it in the slices in section 11.

**Version 2.** Version 1 was reviewed by three independent reviewers (game feel, technical, QA).
They raised 55 findings, 12 of them blockers. This version answers them. Section 15 lists what
changed.

**The numbers.** `tools/flight/design-table.mjs` is the reference. It flies the design path,
solves the cliff to fit it, prints the tables quoted here, and fails (exit code 1) if a limit is
broken. If this text and the script disagree, the script wins. Side view to scale:
`side-view-lap1.png`.

**Code references** are to branch `claude/project-thread-97ja4y` at commit `d0ccc0c`. Line
numbers will move when the boss fixes branch merges: search for the quoted name.

---

## 1. What the person asked for (2026-11-30)

> "Pretty sure when it comes to the flight paths, they were never really built ... what makes them
> fun will be to have rings to fly through, or things to collect ... the skimming thing ... you
> fly off a cliff and then vertically down ... skimming the surface of the cliff ... collecting
> stuff ... as you pick up speed, the lane becomes more tapered, so there's a sense of speed,
> almost like you're flying through a speed tunnel ... I don't want you to actually create that,
> because it becomes this really narrow ... tube ... it's quite claustrophobic ... it has to be
> fun, and stop making mistakes."

Earlier words from the person that this plan must also satisfy:

| Said | What it means here |
|---|---|
| "The camera pans downwards, completely vertically ... you're at the top of an actual cliff and you're base jumping ... skimming on the surface where there's different things to collect" | The Edge: a real cliff, a look-down, a dive at 77 degrees, then the skim |
| "The next time ... fly straight through a narrow area, like a window ... after a bit of a build-up" | Laps 2 and 3 end in a window to thread |
| "It's still just traveling in a single lane, just like a camera trick" | The sim stays (s, u, h). No new movement model |
| "Flying low is so bad and janky ... the camera shifts and changes" | One flight camera, slow blends. Holding dive holds you low. You cannot scrape the smooth face |
| "If you're too high, you're spending so much time trying to go down lower ... I literally can't" | Full dive reaches the low line in under 0.9 s from anywhere |
| "Canyon is way too narrow" | No trench. Open sky, a 60 m lane that never narrows |
| "The thermal lift completely lifts the player up so can't collect rings" | No thermals |
| "The features are designed to build up the apex meter ... you've dropped a lot of the features" | Pickups feed boost and APEX. Tests count them |
| "You get to appreciate the moments ... for like a split second" | The look-down holds 2.5 s or more with nothing to do |
| "This weird glitchy thing in the background ... disappears" | A pop detector test: nothing appears or vanishes in view |
| "The speed ... is just a number on the screen" | Tune what the eye sees: ground rushing close, things whipping past, the view stretching |
| Screenshots of earlier work looked like placeholders | Nothing is shown to the person before it passes the art bar (section 13) |

## 2. What exists today

The person is right. The planned wingsuit boss jumps were never built.

- `plans/boss-jumps/PLAN.md` 7.4 and 7.5 describe THE EDGE, KEYHOLE and SUNGATE and mark them
  "Not built". `bossNumber()` returns 0 for the flight biome.
- What is in the game is "the Rift": a trench 40 to 72 m wide cut into the deck. Measured in the
  real sim (seed 229, hands off): **8 to 9 seconds of flight, 9 pickups, no shards**. The person
  called it narrow and janky after three rounds of fixes.
- The boss test build (`docs/boss/`) runs the **legacy renderer** (`src/render/world.js`). The
  flight is built there. `gfx=next` only has to keep working.
- Reused as is: riding off the lip on your own vehicle and opening the suit when you choose
  (`riftFreefall`), the chasm launcher (with no `halfWidth` it catches the full track width),
  sideways wing steering, ring and shard scoring calls, proximity heat scoring, air tricks paying on deploy.
- Not reused: the trench, the Rift's up-and-down flight model (measured: it cannot hold a low
  line and takes 1.5 s to come back), thermals, needles, the 6-mesh chasm ring.

## 3. The flight, beat by beat

One flight biome per lap. Lap 1 is 2,149 m long, drops 1,558 m and takes 37 s, 27 s of it in
the air (today: 840 m, about 12 s). Behind `?flight=1`.

Lap 1, hands off, from the script. Distances are from the start of the biome.

| # | Beat | From | To | Time | Real speed | What you do | What you see |
|---|---|---|---|---|---|---|---|
| 1 | Ridge | 0 | 230 | 4.6 s | 42 to 68 m/s | Ride features, fill the meter | A snow ridge. The far edge is a clean line against the sky |
| 2 | Run-in | 230 | 380 | 3.0 s | | Tuck, boost, line up | Dead straight, flag lines both sides, a full-width snow kicker, nothing but sky past it |
| 3 | THE EDGE | 410 | 475 | 2.7 s | 24 to 32 | Pop, throw a trick, tap to open the suit | You rise 10 m. By the top the camera has tipped down: rock falling away under you, the whole face, the ring trail, the gate and valley far below |
| 4 | Dive | 475 | 619 | 4.9 s | up to 110 | Steer through 3 big dive rings | A base-jump fall at 77 degrees. The face rushes up to meet you |
| 5 | Face skim | 619 | 969 | 7.0 s | 100 | Hold dive to drop to the low line for shards, release to rise through the rings | A 60 degree face streaming past 2.5 to 7 m under you |
| 6 | Pull-out | 969 | 1,209 | 3.7 s | 102 to 88 | Fly the flare gate | The valley swings up into view |
| 7 | Slipstream | 1,209 | 1,839 | 7.0 s | 88 to 101 | Two ring chains with one breath. Pace climbs the whole way | Open valley, the gate dead ahead, the ground coming closer, the world stretching |
| 8 | Thread | 1,839 | 1,879 | 0.4 s | 101 | Hit the bullseye | Through the landmark |
| 9 | The Out | 1,879 | 2,149 | 3.1 s | 101 to 84 | Land | Touchdown 120 m in, then the sunset biome |

The fall line (lap 1 knots in `--knots`): boundary grade -0.26, ridge -0.14, run-in -0.18, a 20 m
roll-over, 23 m of wall at grade -2.6 (69 degrees), 40 m easing to the face at -1.73 (60
degrees), face to 969, pull-out in two ramps to -0.30, slipstream at -0.30, the Out easing to
-0.26 so it meets the next biome with no crest.

Why these shapes: forward travel is slow in the float and dive (24 m/s). That is what lets a
steep cliff stay under the rider, and it is why the dive reads as falling, not gliding. The
cliff is solved from the path, so the path always arrives 7 m off the face with matching slope.

### 3.1 The whole flight is one line

From the lip to touchdown there is **one authored path in the world, the flight line**, the same
for every rider and vehicle. Hands off, you fly it. The player owns two things: sideways position
anywhere in the 60 m lane, and height in a band around the line (section 4). Deploying the suit
does not change the path. That removes every "did the rider reach the line" failure the reviews
found: nobody is ever off it by more than the band.

### 3.2 Rules for each beat

**Ridge and run-in.** Ground riding on your own vehicle. The wingsuit is not offered and bots do
not swap until the lip. At least 4 trick features and a shard line on the ridge. The run-in and
everything to the Out is straight (no designed bends).

**The Edge.**
- Full-width snow kicker, 30 m long, lip 6 m up. Every rider who crosses the lip line launches,
  wherever they are across the track, at any speed, on any vehicle, on the ground or already in
  the air. There is no way to miss it and no speed check.
- One arc for everyone: forward 24 m/s, 1.2 s up to the apex, 10 m above the lip.
- Air tricks work as on any jump. A trick can never grade as a bail here: at deploy it pays if it
  is clean and is dropped silently if it is not. Stomp is off between the lip and deploy.
- **Deploy** with a quick tap of the second finger, a tap on the screen, the jump button or
  Space. Dragging the stick up or down never deploys and never stomps. It works the same with
  every handling and air-tricks setting (today a tap in the air does nothing with air tricks v2).
- A "DEPLOY" prompt shows from 0.8 s after the apex. A tap between 0.8 and 1.3 s after the apex
  is a CLEAN DEPLOY (500 points, +0.15 boost). The suit opens itself 1.5 s after the apex, or up
  to 0.4 s later if a trick is still finishing. A tap before 0.8 s opens it with no bonus.
  In code these are distances along the line, not timers (the script prints them: apex at
  lip + 28.8 m, window 48 to 60 m, auto at 65 m), so every rider gets the same flight.
- A perfect pop at the lip pays PERFECT POP as today. No ROOKIE, PRO or LEGEND tiers in slice 1.

**The reveal.** Camera only. The sim never slows. Section 7 has the numbers. There is nothing the
player must do from the lip until the first dive ring, 4.3 s later.

**The dive.** Three rings on the line at 1.6, 2.6 and 3.6 s after the latest possible deploy.
Lap 1: all three centred, 20 m across. Pitch moves you up to 12 m off the line, sideways is free.

**The face skim.** One trail on lap 1, shaped like a porpoise: an arc of 5 shards on the low
line (2.5 m off the face), then a ring on the flight line (7 m off), about 1.5 s per cycle, four
cycles. Hold dive to sink onto the shards, let go to float up through the ring. Sideways drift
is at most 4 m per step. Nothing on the lap 1 face can be hit.

**The pull-out.** One flare gate, 18 m across, at 55% of the curve, with a shard trail on the
line through it.

**The slipstream.** The gate is dead ahead from the first ring.
- Lead-in 0.7 s. Chain A: 5 rings 0.65 s apart in a gentle S (offsets 0, 5, 10, 5, 0 m).
  A breath of 1.2 s with a shard arc. Chain B: 5 rings 0.6 s apart, the last three dead straight
  at the gate so you see them nested inside each other.
- The pace climbs along the whole slipstream for everyone (section 6). The flight line sinks
  from 7 m to 5 m off the ground through chain B.

**The thread.** Slice 1: the ICE GATE on every lap. Its opening is 66 m wide and 30 m tall,
wider than the lane, so nothing can be hit. A bullseye ring 13 m across hangs in the middle:
through it is THREADED (1,500 points, +0.2 boost). Laps 2 and 3 get real windows in slice 3.

**The Out.** The line eases to the ground 120 m in. Touchdown is automatic and smooth, on your
own vehicle. Boost gained on touchdown: 0.25 x flow (section 5).

### 3.3 What changes each lap (slice 3; slice 1 flies lap 1 content on every lap)

| | Lap 1 THE EDGE | Lap 2 KEYHOLE | Lap 3 SUNGATE |
|---|---|---|---|
| Dive rings | 3, centred, 20 m | 4, 13 m, up to 8 m off centre | 5, 13 m, up to 12 m off centre |
| Skim | 7.0 s, one trail | 7.5 s, two trails 12 m apart that cross twice, 2 gold orbs | 8.0 s, plus 2 rock ribs to hop and a buttress arch to fly under |
| Shortest ring gap | 0.65 s | 0.6 s | 0.5 s |
| Slipstream | 5 + 5 rings | 5 + 6 | 5 + 7 |
| Pace at the end of the slipstream | 1.15 x | 1.2 x | 1.25 x |
| Thread | ICE GATE, 66 x 30 m | KEYHOLE: an ice fin with a 38 x 26 m window | SUNGATE: a rock and ice ring, 44 x 30 m, the sunset through it |

## 4. Flying it

**Sideways.** Unchanged wing steering (29 m/s, same response). Lane is 30 m either side of
centre from the lip to touchdown. A gentle push back starts at 26 m, hard stop at 28.8 m.

**Height: stick position is height.** The rider's height is the flight line plus an offset.
The offset chases a target set by pitch, as a critically damped spring (rate 5.5 per second,
offset speed capped at 22 m/s):

- Stick neutral: target 0. You are on the line.
- Full dive: target is the low line, 2.5 m off the surface. In the dive, where the surface is
  far away, 12 m below the line.
- Full climb: 12 m above the line.
- Partial stick gives a partial offset. All distances are measured square to the surface. The
  sim's vertical `h` is that distance times `sqrt(1 + grade^2)` (twice it on the face).

So holding dive holds you on the low line. You cannot sink through it and cannot scrape a smooth
surface. Letting go floats you back to the line in about 0.6 s. Every ring sits within 4 m of
the line, well inside the band. Things that can be scraped (rock ribs, window frames) come in
slice 3: a scrape is sparks, a 1.2 m bump away, 8% speed, 0.5 s of immunity. Never a crash.

**Skimming.** Within 4 m of the surface (square to it) counts as skimming: the existing
proximity heat score runs, and flow rises.

**Boost button.** Ignored and not drained from the lip to the end of the pull-out (so resting a
second finger costs nothing). In the slipstream it adds 5% pace and drains as usual.

**Swapping.** From deploy to touchdown you cannot swap out of the wingsuit (today smart-swap can
drop a low rider onto a board on the face). A rider on a ground vehicle anywhere between the lip
and touchdown is always in the float and always auto-deploys. Ground mode is impossible there.

**Dive-to-flare, barrel roll.** The existing flare slingshot is off in the flight biome (the
pull-out does that job). The barrel roll grab still works and is cosmetic.

## 5. Flow: what collecting does

One number, `flow`, 0 to 1, from deploy to touchdown.

| Event | Flow |
|---|---|
| Ring | +0.03, +0.004 more for each ring in a row, up to +0.05 |
| Shard | +0.003 |
| Gold orb (slice 3) | +0.10, and +0.15 APEX |
| Skimming | +0.04 per second |
| Missed ring | -0.03, chain resets |
| Scrape (slice 3) | -0.10 |
| 1.5 s with nothing collected | -0.03 per second |

Checked by test on lap 1: hands off ends at 0.6 or less. A pilot who takes only the rings passes
0.75 inside chain B and never reaches 1.0. A pilot who also works the skim reaches 1.0 in the
last three rings. These values are starting points: the tests hold the bands, the builder tunes
the values.

What flow does (slice 2). Shown values are low-passed (0.6 s rising, 1.2 s falling) so nothing
snaps:

| Flow | Pace | View | On the rider | Sound |
|---|---|---|---|---|
| 0 | authored pace | Base | Short pale wingtip trails | Wind |
| 0.25 "FLOW 1" | +2.5% | +3 degrees | Trails cyan, longer | Each ring a note higher |
| 0.5 "FLOW 2" | +5% | +6 | Pink | Wind rises |
| 0.75 "FLOW 3" | +7.5% | +9 | Pink, long, suit edge glows | Whoosh on stripes |
| 1.0 "FLOW MAX" | +10% | +12 | Gold | Bass layer |

Each step up plays a short sting through the existing combo text. No new HUD panel. The only
additions are the ring chain count beside the combo text and the DEPLOY prompt.

**Meters.** Flight pickups pay boost and APEX through `_addBoost` and `_addApex` with their own
flight constants (do not edit the shared ones: flag-off must not change). Bands, entering with
0.3 boost, checked for balance 1 and balance 2:

| Pilot | Boost gained in flight, including touchdown |
|---|---|
| Hands off | 0.30 to 0.55 |
| Rings only | 0.60 or more |
| Rings and skim | arrives full |

**This is a change the person should hear about:** today a hands-off flight fills the boost bar
to the cap. After this, a lazy flight leaves you about half full and a good one fills it.

## 6. Speed feel without a tube

The lane is **60 m wide from the lip to touchdown and is not a function of speed, flow or
anything else**. Nothing solid is inside it. The tunnel feeling comes from things that are not
walls.

Slice 1 (real speed and closeness):

1. **Real pace.** An authored pace ramp, the same for player and bots: 24 m/s forward in the
   float, 50 on the face (100 m/s real, at 60 degrees), 84 after the pull-out, climbing to 97,
   101 or 105 by the end of the slipstream on laps 1, 2 and 3. Flow adds up to 10% on top. The
   flight is exempt from `PHYSICS.maxSpeed`. The script caps real speed at 125 m/s.
2. **Closeness.** The face 2.5 to 7 m under you for 7 s. The line sinking from 7 to 5 m through
   the last chain. Speed over clearance is the number the eye reads, and it rises from the
   pull-out to the gate.
3. **Nested rings.** The last three rings in a straight line with the gate behind them. Rings
   already passed flash outward for 0.25 s.
4. **Camera.** View width set per section (section 7), camera closer in the slipstream.
5. **HUD speed** shows real speed along the path, so the dive reads over 300.

Slice 2 (flow effects, each with a range chosen so flow 0 is clearly calmer than today):

6. **Wind ribbons.** Thin streaks in the world, along the lane, whose drawn spread eases from
   30 m either side at flow 0 to 14 m at flow 1. Visual only. The lane you can fly does not
   change. This is the taper the person asked for, made of air.
7. **Ground stripes.** Bands of colour across the face and the slipstream floor, closing from
   40 m apart to 16, 12 or 10 m (by lap) toward the gate. Stripes passing faster and faster read
   as acceleration.
8. **Screen streaks and vignette** with flight-only ranges. Today at 78 m/s all 34 streaks are
   already at full strength and the vignette is at 0.56, so there is no room to grow. In flight:
   streaks 10 to 34 with strength 0.3 to 0.85, vignette 0.08 to 0.22.
9. **View width** +12 degrees with flow. Changes at most 6 degrees per second.
10. **A funnel that is far away.** Rock buttresses 60 to 120 m either side, closing toward the
    gate. Never closer than 60 m to the lane centre.
11. **The rider.** Trail colour and length, a light flutter at flow 0.75 and over, haptic tick
    per ring where the device supports it.

**Hard rules against claustrophobia** (each is a test in section 12):

- Lane half width is 30 m at every sample. Slice 3 windows are the one exception: a soft guide
  eases riders inside the opening over the last 3 s.
- No roof. Slice 3 adds one arch and one window per lap, each under 40 m long.
- Nothing solid within 60 m of the lane centre except pickups, riders, the kicker and the thread.
- Openness: at least 40% of the screen is sky or scenery over 150 m away in the slipstream, at
  least 25% in the skim. Measured by rays from the real camera at both phone orientations, at
  flow 0 and 1.
- No full-screen pass, no fog wall, no vignette above 0.22.

## 7. Camera

One flight camera from the lip to 0.6 s after touchdown: `src/render/flightCam.js`, a small
state object with a `step(dt, inputs)` function (blends need memory, so not pure functions). It
is driven by the **authored line's slope, smoothed over 0.5 s**, and by the rider's position. It
never switches on booleans (the old proximity jump): any on/off input is low-passed 0.8 s first.

| Section | Behind rider | Above rider (square to the path) | Camera pitch | Base view (vertical) |
|---|---|---|---|---|
| Lip to apex | 6.5 m easing to 3.2 m | 2.2 m easing to 4.5 m | From the ground camera to 57 degrees down. Starts 0.3 s after the lip, done by the apex | 68 |
| Look-down hold (apex to deploy) | 3.2 m | 4.5 m | 57 degrees down. Rider in the upper third | 68 |
| Dive | 6.5 m | 2.2 m | The path angle (up to 77 degrees down), reached within 0.8 s of deploy. Rider lower-middle | 72 |
| Face skim | 6.8 m | 2.4 m | 1.0 x the path angle (60 degrees down) | 72 |
| Pull-out | 6.8 m | 2.2 m | Follows the smoothed path | 72 easing to 70 |
| Slipstream | 7.2 m, 5.6 m at flow 1 | 2.0 m, 1.5 m at flow 1 | Path angle, plus up to 3 degrees toward the next ring | 70 |
| Out | Blends to the ground camera over 0.6 s after touchdown | | | |

Rules:
- Flow adds up to 12 degrees of view, boost and APEX up to 3 more. Cap: 86 vertical, and 128
  horizontal in landscape. The camera takes the aspect ratio as an input.
- Turn rate at most 45 degrees per second everywhere except lip + 0.3 s to the apex, where it is
  at most 110. View width changes at most 6 degrees per second.
- Roll follows bank at 0.05 during the look-down, 0.16 elsewhere (today's value).
- Look-down gate: camera pitch 50 degrees or steeper for at least 2.5 s (it holds through the
  dive), and at least 15% of the frame is valley or cloud sea during the hold.
- The next ring is inside the middle 60% of the screen at least 1.0 s before you reach it.
- The camera stays 1.5 m or more off every surface, measured square to it, and never inside the
  gate. The existing vertical terrain clamp (`camera.js` `_minClearanceY`) is skipped in the
  flight (it already is inside a chasm): on a 60 degree face it would kink the view.
- A reduced-motion setting (existing or new) halves the tilt rate and removes flutter.
- The hand-offs (ground camera to reveal, flight to ground camera) are part of the camera test.

## 8. How it is built: sim

### 8.1 The key decision: the flight reports as a chasm

About 40 places in the sim and renderers ask `terrain.getChasmInfo(s).inChasm` or
`terrain.riftLine(s)`. Version 1 added a separate flag, which silently switched all of them off.
Instead: **`pFlight` sets `this.rift = { s0: lip, s1: touchdown, biomeS0, uc: 0, flight: { lap } }`**
and the terrain answers the Rift questions for a flight with flight values. Every existing gate
then defaults to the right behaviour, and only the listed ones need a flight branch.

`src/sim/terrain.js`, when `rift.flight` is set:

| Function | Returns |
|---|---|
| `getChasmInfo` | `inChasm: true`, `flight: true`, `depth: 0`, `halfWidth: 30`, `rimHalfWidth: 30`, `uc: 0` between lip and touchdown. `upcomingDist` as today |
| `voidDepth`, `riftFloor` | 0. `isVoid` is false everywhere |
| `riftLine` | `{ h, slope }` from `flight.js` |
| `halfWidthAt`, `riftWidthAt` | 30 |
| `riftAt` | null for a flight (callers that need trench shape must not run) |
| `crossOffset` | Flat for the first 40 m either side of centre in the flight span, blended in over 60 m before the lip and out over 60 m after touchdown. Today's bowl would put the lane edge 5.9 m up |
| `getZoneInfo` | The wing zone covers lip to touchdown only. Before the lip the biome is freeride |

Call sites in `src/sim/game.js` and what each does in a flight:

| Line | What | In a flight |
|---|---|---|
| 374, 424 to 437 | Deploy over a chasm | Inherits. CLEAN DEPLOY replaces the APEX DEPLOY rule. Then set offset and offset speed to 0 |
| 493 | Smart-swap drops a low wing rider to ground gear | Inherits (never fires in a chasm). Also block all swaps out of the wing from deploy to touchdown |
| 578 | Jump press ignored in the air with air tricks v2 | Leave. The float reads `input.deployPressed` directly |
| 724, 730 | Speed model choice | **Branch:** from the lip to touchdown, speed eases toward `pace(s)` x bonuses, for wing and for the float. Rate 10 per second in the float (a rider arriving at 68 m/s is at float pace within 5 m), 3 per second after deploy |
| 1026 to 1050 | Chasm launcher | Inherits (sets `riftFreefall`). Flight launcher has `halfWidth` undefined (full width), ramp 30 m, lip 6 m (the 3.4 m lip is hard-coded today: read it from the launcher) |
| 1144, 1150 | Void fall and crest launch | **Branch:** in ground mode at or past the lip, launch into the float at once |
| 1416 | Handling v2 free flight | **Branch:** a flight always uses the line model, whatever `riftLineFlight` says |
| 1423, 1600 | Lane clamp | Inherits (30 m). Add the soft push from 26 m |
| 1433 to 1536 | Rift pull, dive, climb, energy, ceiling | **Replace** with the offset spring of section 4 when `chasm.flight` |
| 1487 to 1517 | Flare slingshot | **Branch:** off |
| 1537 to 1563 | Trench contact, proximity | **Branch:** no contact with the smooth surface. Proximity uses distance square to the surface, flight constants for boost and APEX |
| 1564 | Wing touchdown when `h <= 0` | **Branch:** only at the touchdown point, where the band has closed to 0 |
| 1577 to 1590 | Float: tap or auto deploy | **Branch:** flight timing (section 3.2). Height comes from the line, not from the ballistic step at 1647. Air-trick time prediction returns time to auto-deploy |
| 1805 | Auto-chute rescue over a void | Not needed. Covered by "always in the float" |
| 2586 to 2750 | Rings, shards, sky events | **Branch:** flight pickups have their own capture test (below). No sky events |
| 2921, 3009 and `src/sim/bots/brain.js` 207, 314, 335, 567 | Bots | **Branch:** section 8.4 |
| 3028 to 3051, 3104, 3109, 475 | Rival bumps, slipstream draft and swap clamps to `PHYSICS.maxSpeed` | **Branch:** no bumps in a flight. Clamps must not pull a flight rider below the authored pace |
| `bossAir` (many) | Boss float | Do not use it for the Edge. Nothing clears it on deploy |

Also check each of: `src/sim/balance.js:18`, `src/sim/recommend.js:22`, `src/render/camera.js:59,66`,
`rider.js:1377`, `rivals.js:615,742`, `tracks.js:222`, `world.js:711,730,750,1230,2084`,
`shots.js:177`, `src/preview/levelPreview.js:302,579`. Step F0.1 writes the decision for every one
into the PR description. `src/render/next/terrain/heights.js` reads the rift 15 times: it only
has to run without errors (T19).

### 8.2 New module `src/sim/flight.js`

Moved from the script unchanged, plus the small helpers. Pure, no allocation per call, no
`Math.random`.

- `FLIGHT_DESIGN`, `buildFlight(lap)` (cached per lap, lap index clamped to 0..2).
- `flightLine(local, lap, out)`: `{ h, slope }`. The Edge part is a 2 m table through a
  Catmull-Rom so the slope never steps.
- `flightPace(local, lap)`.
- `stepOffset(state, pitch, dt, lineN, surfaceSec)`: the spring of section 4.
- `stepFlow(state, event, dt)`.
- `flightSchedule(lap)`: where every ring, shard and gate goes, from the times in section 3.

### 8.3 Layout and planner

- `src/sim/layout.js`: `courseLayout(boss, flight)`. The cache key includes flight. With flight
  on, the chasm biome's length is `buildFlight(lap).len` (2,149, 2,234, 2,319 m; slice 1 uses lap
  1 for all).
- `src/sim/planner.js`: the chasm act becomes `[['Flight', 1]]`. `pFlight(target)`:
  - Ridge: flex holds dressed with existing phrase helpers (`pRhythm` or `pLine` style content).
    Design speed for the ridge is 48 m/s, not the chasm's wing figure of 66.
  - From the run-in on: `holdFixed` and explicit `ramp` pieces from `buildFlight(lap).knots`. No
    implicit blends. The ridge to run-in ramp is 40 m long.
  - `biomeDrop` for this biome is `buildFlight(lap).drop`. Only the ridge is flex, so the solver
    lands its grade near -0.14.
  - Sets `this.rift` as in 8.1, pushes the launcher, pickups, segments and anchors.
  - Skips the `wing_corridor` zone gate banner.
  - The centreline is blocked (straight) from the start of the run-in to the end of the biome.
- Assert in tests: the act is not the fallback, `minDrops.reachable` is true, the solved ridge
  grade is between -0.10 and -0.20.
- The flag reaches: `CourseLayout`, `CoursePlanner`, both `new MountainTerrain` calls
  (`game.js:89,122`), the fallback planner in `course.js:43`, `levelPreview.js:233,234,264`,
  `preview/racingLine.js`, `preview/markers.js`.

### 8.4 Pickups, bots, multiplayer

- **Flight rings** are drawn square to the flight path and collected when the rider crosses the
  ring's plane within `radius + 0.5 m` of its centre, measured in that plane. Ring radius 6.5 m
  (10 m for lap 1 dive rings, 9 m for the flare gate). No ring magnet in a flight.
- **Flight shards** carry their own height and are collected within 3 m.
- Flight pickups live in their own list on the plan (`flightPickups`), not in
  `chasmLaunchers[].rings`, so the chasm ring code, its magnet and `_syncChasms` never see them.
- **Reach rule** for every consecutive pair of pickups: one axis changes per step; sideways step
  at most 4 m at 0.55 s spacing and 6 m at 0.75 s; height step at most 4.5 m; trail drift at
  most 8 m/s.
- All flight pickups for the whole flight exist from the moment the rider enters the biome
  (today's spawn window is 460 m, which would pop rings in during the look-down).
- **Bots** fly the same line and the same pace from the first build step that has flight in it.
  Each has a sideways slot within 22 m and a height offset of -2 to +4 m. Flow for bots is
  0.3 + 0.6 x skill. Before the lip they stay on ground vehicles. Bots v1 lives in `game.js`,
  bots v2 in `src/sim/bots/brain.js` (`integrate`, `pose`). The existing bots balance test must
  still pass.
- **Multiplayer.** The game sends `cv=${COURSE_VERSION}` whatever the flags, and the default mode
  is live. With flight on, force SOLO or BOTS mode until slice 3 gives flight its own course
  version. The flight flag is **not** remembered in localStorage: it comes from the URL or from
  the test build's `VITE_FLIGHT_DEFAULT=1`.

## 9. How it is built: rendering (legacy renderer)

New `src/render/flightScenery.js` owns everything below, built like `bossScenery.js`.

| Thing | How | Draws, triangles |
|---|---|---|
| **Flight terrain.** One static mesh for the flight span, replacing the moving terrain ribbon there | Lane strip 60 m either side at 6 m steps (2 m over the Edge, 3 m over the pull-out), wings out to 400 m at 12 m, built from `groundY` inside 60 m and falling gently away outside. Overlaps the ribbon by 30 m at each end, 0.15 m lower in the overlap, same snow material there | 2 draws, 17k |
| Rock and ice material for the wall and face | A variant of the ribbon material: texture mapped by distance along the surface (not stretched by the slope), strata bands by world height | 0 |
| Far peaks, valley floor, cloud sea | Fixed in the world, in fog | 2 draws, 6k |
| Kicker and flag lines | Snow kicker mesh, instanced flags | 1 draw, 1k |
| Rings | One `InstancedMesh` (torus), tilted to the path. Not `_syncChasms` (6 draws per ring today) | 1 draw, 8k |
| Shards, orbs | One `InstancedMesh` | 1 draw, 1k |
| ICE GATE | A Blender model through the existing landmark pipeline (`tools/blender`, `src/render/boss/landmarks`), 6k to 12k triangles, natural glacier arch, preloaded | 1 draw, 12k |
| Slice 2: wind ribbons, stripes, buttresses, markers | Instanced. Stripes are vertex colour on the flight terrain | 3 draws, 10k |

**Changes to existing render code**, all only when the rider's plan has a flight:

- `world.js` terrain ribbon (around line 701): do not draw ribbon slices inside the flight span.
- `world.js` `_buildSceneryBucket` (2081) already skips chasms: confirm it skips the whole flight
  span (fences, pines, boulders, balloons). `_syncChasms` (1190): skip flight launchers and rings.
- `sky.js`: the cloud plane and mountain rings are attached to the camera (the cloud plane sits
  133 m under it). In a look-down they would float under the rider and hide the face. Fade them
  out over the ridge and back in after touchdown, each over 2 s. `bossScenery.js:734` overwrites
  `vista.open` every frame, so flight uses its own field.
- `rider.js:1827` and `rivals.js:754`: body pitch follows the real flight path
  (`atan(ground grade + line slope + offset rate / speed)`), not the deck-relative value. Blob
  shadows stay hidden (they already hide inside a chasm).
- `camera.js`: one block that hands over to `flightCam` (section 7).
- `hud.js`: real speed in flight, DEPLOY prompt, chain count, flight vignette range.
- `particles.js`: flight streak range. Wingtip trails are particles today; slice 2 colours and
  lengthens them.

**No pop.** The flight kit is built while the rider is still in the canyon biome, starting at
least 900 m before the flight biome, at most 4 ms of work per frame, materials precompiled. It
is removed 300 m after touchdown, behind the camera. The gate model is preloaded. No placeholder
is ever drawn.

**Phone budget.** At most 14 extra draw calls and 60,000 triangles in view over the same build
with flight off, counted in the real frame with GL counters. No new full-screen pass. No new
texture over 512 px. `world.update` never over 8 ms.

## 10. Files, flag and boundaries

Flag: `?flight=1` or `VITE_FLIGHT_DEFAULT=1`. Flight on turns boss on. Flight off: the game is
byte-for-byte what it was (T1).

Base branch: `claude/project-thread-97ja4y` **after** `claude/project-thread-9ms7if` (boss
fixes) has merged into it. That thread confirmed it is not touching Rift, wingsuit or chasm code.

| File | Change |
|---|---|
| `src/sim/flight.js`, `src/render/flightCam.js`, `src/render/flightScenery.js` | New |
| `tests/flight*.test.mjs`, `tests/lib/flight-pilots.mjs`, `tests/golden/flight-off.json` | New |
| `tools/flight/fly.mjs`, `tools/flight/shots.mjs` | New. `design-table.mjs` imports from `flight.js` after F0.1 |
| `src/sim/layout.js`, `planner.js`, `terrain.js`, `game.js`, `course.js`, `bots/brain.js`, `recommend.js`, `balance.js` | Section 8, every change marked `// flight` |
| `src/input/controls.js` | `deployPressed`: second-finger tap, screen tap, jump button, Space. Not the stick swipes |
| `src/render/world.js`, `sky.js`, `camera.js`, `rider.js`, `rivals.js`, `particles.js`, `tracks.js` | Section 9 |
| `src/ui/hud.js`, `src/audio/synthAudio.js` | Section 5, 6, 9 |
| `src/main.js`, `src/net/multiplayer.js` | Flag, forced mode |
| `src/preview/*` | Must not throw with flight on (T19). Flight beats in the previewer are slice 3 |

Do not touch: boss jump files and landmarks, `boss.js`, ground phrases, `WING_V2`,
`RIFT_PHASE1` and `pRift` (flag-off path), `src/render/next/`, `docs/boss/`.

Do not build: a tube, tunnel, trench, roof or walls. Thermals. New HUD panels. Slow motion. A
full-screen pass. A new movement axis.

## 11. Work order

Three slices. Each step ends tested and pushed. Do not start a step until the one before
passes. The builder reports the number of tests run and skipped, not just "pass".

**Slice 1: the Edge, flown.** Lap 1 content on all three laps. No flow effects.

| Step | Work | Done when |
|---|---|---|
| F0.0 | On the base commit, before any edit: record `tests/golden/flight-off.json` (course snapshot hashes for 4 seeds with boss 0 and 1, and sim state hashes after 120 s for bots 1 and 2). Commit it | The golden test passes on the untouched base |
| F0.1 | `flight.js` from the script. Flag plumbing. Layout. `pFlight` (fall line and `rift` only). Terrain branches. The call-site table in the PR | T1, T2, T15, T19 |
| F0.2 | **Spike, one day at most:** the flight terrain mesh and a free camera at the look-down point and mid-face, at 844x390 and 390x844 | The wall and the 60 degree face render with no holes and read as a cliff. If the face looks wrong, switch to the checked fallback now (`faceGrade: -1.4, diveSpeed: 98, diveEase: 1.5, diveHold: 0.5`: 54 degrees, 140 m of air, a 4.7 s dive, all limits hold). Do not go shallower |
| F1 | Sim: launcher, float, deploy, offset spring, pace, touchdown, swap block, no ground mode, `deployPressed`, bots on the line | T3, T4, T9, T18 on the flag matrix |
| F2 | Camera, body pitch, sky fade, ribbon hide, scenery suppression, HUD speed | T12, T16, openness |
| F3 | Pickups: instanced rings and shards, schedule, capture, meters, chain count, DEPLOY prompt | T5, T6, T7 |
| F4 | Art pass: rock and ice material, kicker, ICE GATE model, far peaks and cloud sea, prebuild | T8, T13, T14, perf gate, art bar (section 13) |
| **Checkpoint 1** | Test build for the person | Section 13 |

**Slice 2: speed feel.** F5 flow and its effects (section 5, section 6 items 6 to 9 and 11).
F6 buttress funnel and stripes. Tests T10, T11. Checkpoint 2.

**Slice 3: the laps.** F7 lap escalation, KEYHOLE and SUNGATE with their guides and scrape
contact, gold orbs, rock ribs and arch (T17). F8 previewer beats, its own course version for
multiplayer, perf log on the legacy renderer for a real phone run. Checkpoint 3.

If time runs short, cut from the end. Slice 1 alone is a complete, better flight than today's.

## 12. Tests and gates

Conventions. **Default flags:** boss 1, bots 2, handling 1, air 1, balance 1 (what `docs/boss/`
runs). **Matrix:** handling, air, bots and balance each at 1 and 2, seed 1337 and two others.
Pilots in `tests/lib/flight-pilots.mjs` are seeded and use no `Math.random`: HANDS_OFF,
RING_LINE (steers at the next ring, 150 ms input delay, stick moves at most 6 per second),
LOW_LINE (holds dive in the skim), ACE (rings plus skim), SLOPPY (random stick, random taps,
swap presses, boost held at random), BOOST_HELD.

| # | Test | Runs in |
|---|---|---|
| T1 | Flight off is unchanged: equals `flight-off.json` with flight undefined and with `flight: false`, after first building a flight terrain in the same process | node |
| T2 | Layout: laps 0, 1, 2, 3, 7 and 20 seeds. Chasm biome length equals `buildFlight(min(lap, 2)).len`, other biomes equal flag-off. Ground height from the lip to the Out is within 0.5 m of the script. Boundary grades are -0.26. Grade changes at most 0.07 per 0.5 m. `centerXSlope` is 0 from the run-in to the end. The act is not the fallback. All values finite | node |
| T3 | The line holds: matrix, all four vehicles, lip speeds 35 to 80 m/s, deploy at 0.15 s, at the apex, in the window and auto. The apex and the deploy point are within 5 m of the script's for every vehicle and speed. On every tick from 0.3 s after the lip to touchdown: the rider is within the band of the line, real vertical speed changes at most 1.5 m/s per tick including the deploy tick, real speed at most 125 m/s. Hands off, the rider is within 0.5 m of the line from 0.5 s after deploy | node |
| T4 | Control, at 5 stations (dive, skim, pull-out, two in the slipstream): full dive is within 0.5 m of the low line in 0.9 s and never below 2.3 m. Release is back within 1 m in 0.8 s. Full climb is 10 m up in 0.9 s. 24 m sideways in 1.0 s. Holding dive for 5 s on the face: zero scrapes | node |
| T5 | Reach: every consecutive pair of pickups obeys the reach rule at authored pace x 1.15. RING_LINE collects at least 90% of rings on every lap and vehicle | node |
| T6 | Density per lap: at least 18 rings and 30 shards. Timed by HANDS_OFF and by ACE at flow 1: no gap over 1.6 s without something to collect from the first dive ring to the thread, except exactly one breath of 1.0 to 1.4 s. Ridge: at least 4 features, and a ground rider on the ridge line gains at least 0.15 boost before the kicker | node |
| T7 | Meters: balance 1 and 2, entry boost 0, 0.3 and 0.73, pilots HANDS_OFF, RING_LINE, ACE, LOW_LINE, BOOST_HELD, each inside its band (section 5). Every collected ring raises boost (unless full) and APEX. HANDS_OFF collects 50% to 80% of rings. Print the difference from today's Rift | node |
| T8 | Not a tube, in the real scene at 12 stations per lap: lane half width is 30 m and does not depend on speed or flow. Every mesh or instance whose box enters the lane (30 m either side, from 0.8 m above ground up to 20 m above the line) is a pickup, a rider, an effect, the kicker or the thread. Nearest other scenery at least 60 m from centre. Drawn ground within 0.3 m of `groundY` inside 34 m | headless browser |
| T9 | No fail states: 200 seeded SLOPPY runs on default flags, 40 on each other combination, plus scripted cases: full left on the run-in, 0.6 x speed, arriving in the wingsuit on the ground, arriving in the wingsuit at 8 m, airborne across the lip, stomp at the apex, pitch held up, pitch held down, pinned to a lane edge, boost held, swap pressed every 0.3 s. Zero wipeout, bail or crash events. Deployed by lip + 80 m. Never in ground mode between the lip and touchdown. Touchdown on the rider's own vehicle, within 1.1 x the HANDS_OFF time | node |
| T10 | Flow (slice 2): `stepFlow` cases and the lap 1 bands of section 5. With the real modules at the same spot, between flow 0 and 1: view differs by at least 10 degrees, vignette by at least 0.12, streak count x strength by at least 2 x | node and a DOM read |
| T11 | Edge rate (slice 2): stripes crossed per second in the slipstream never falls along the run, at least 2 at the start and at least 6 at the end at authored pace | node |
| T12 | Camera: the real `ChaseCamera` with a three.js camera, all pilots, both aspects, from the run-in to 3 s after touchdown. Every rule in section 7 as an assertion. With the rider's height wobbling 0.4 m at 2 Hz, camera distance ripples under 0.1 m and view under 0.5 degrees | node |
| T13 | Budgets: the built kit within section 9. GL counters at the nine shots: draw calls at most the canyon reference + 14. 20,000 flight steps with `--expose-gc` grow the heap under 100 KB | node, browser |
| T14 | Pop detector: fly HANDS_OFF and LOW_LINE at fixed dt. Each frame, record every visible mesh and instance count inside the view. Fail if anything is added, removed or swapped inside the view between 300 m before the lip and touchdown. Allowed: particles, ring flashes, collected pickups | headless browser |
| T15 | Determinism: two fresh planners are deep-equal for 5 seeds and 3 laps. Sim replay hash equal twice. A grep test for `Math.random` in the flight modules | node |
| T16 | Sky: in the flight span the camera-attached cloud plane and mountain rings are not visible, and the fade never reverses mid-flight | node with stubs |
| T17 | Thread (slice 3): 1,000 SLOPPY states at 3 s out: the rider's path stays 1.5 m inside the opening and the camera 1 m off the landmark | node |
| T18 | Input, with real touch events at 844x390 and 390x844, on default flags and with air 2 and handling 2: a second-finger tap in the float gives a `wingDeploy` with `auto: false`. A 60 px up-drag does not deploy. A 60 px down-drag does not stomp. Holding a second finger from the lip to the pull-out drains no boost | headless browser |
| T19 | Smoke with flight on: `gfx=next` flies the biome with no console errors. The previewer builds laps 0 to 2 without throwing. The game is not in live mode | browser, node |
| Openness | Ray grid 48 x 27 from the real camera, both aspects, every 0.5 s: section 6 thresholds | node |
| Look-down | From the apex camera: no ray below the horizon escapes without hitting ground or cloud sea | node |
| Perf | T13, plus `world.update` never over 8 ms from 1,000 m before the biome to its end. Slice 3: a real phone log, flight 95th percentile frame at most the canyon's + 10% | browser, phone |

Also keep green: `tests/boss*.test.mjs`, `bots.test.mjs`, `course.test.mjs`, `sim.test.mjs`,
`airTrick.test.mjs`, `handling.test.mjs`.

## 13. Showing the person

**Nothing is shown before it passes the art bar.** Checked by a second agent that did not build
it, on screenshots at phone size (844x390 and 390x844), legacy renderer, HUD on:

- No untextured or flat-coloured shape covers more than 2 degrees of the screen.
- No hole, seam line, floating object, z-fighting, or camera inside anything.
- The wall and face read as rock and ice with snow on ledges, not as a stretched ski piste.
- Something gives scale on the face (upright pines on ledges, a hut on the ridge).
- The rider's body points along the path in every shot.
- Nothing differs between two frames 0.1 s apart except motion.

**Each checkpoint delivers:** a link to a test build at `docs/flight/` (built with
`VITE_FLIGHT_DEFAULT=1`; publishing to the live site needs the person's go-ahead, asked once
through the coordinator), a 30 s screen capture in each orientation, the nine stills (run-in,
look-down, mid-dive, low-line skim, pull-out, slipstream start, slipstream end, gate 3 s out, the
Out), one line of numbers (air time, rings, pickups, top speed), and three questions:

1. At the top of the Edge, did it feel like stepping off a cliff, and did you have time to look?
2. In the dive and skim, could you always get to what you wanted to collect?
3. In the ring chains, did it feel faster and faster without feeling boxed in?

Ask once which orientation the person plays in, and tune that one first.

## 14. Risks and fallbacks

| Risk | Fallback |
|---|---|
| A 60 degree face looks wrong in this renderer | Found in F0.2, before anything depends on it. The checked fallback is in F0.2. The script refuses any cliff the dive cannot reach |
| The float at 24 m/s forward looks like hanging | A faster float cannot reach a 60 degree face (the script refuses 28). With the 54 degree fallback and `diveSpeed: 100`, 28 m/s passes |
| A 5 s dive is too long | `diveHold: 0.5` gives 4.6 s and the wall shrinks from 23 m to 9 m. Ask at checkpoint 1 |
| The lap is too long (about 25 s more per lap, 75 s per race) | Ridge and slipstream lengths are single numbers. Decide at checkpoint 1 |
| Height by stick position feels too automatic | Lower the spring rate, or widen the band. It must still pass T4 |
| The ICE GATE model is not good enough | Ship slice 1 with the bullseye ring and flag lines only. Never a placeholder model |
| The build thread runs out of room | Slice 1 is shippable alone |

## 15. What the critique changed

| Version 1 | Version 2 | Why |
|---|---|---|
| 45 degree face, camera at 0.8 x the path | 69 degree wall, 60 degree face, a 77 degree dive, camera at 1.0 x | Read as a ski slope, not a cliff |
| A separate flight flag in the terrain | The flight reports as a chasm | The flag silently switched off about 40 gates (deploy, lane width, speed model, scenery, shadows, bots) |
| Riders pulled onto a plunge line | One line for everyone from the lip | Measured: fast riders never arrived, and real vertical speed jumped 50 to 80 m/s in one tick at deploy |
| "Today's Rift model" for the low line | Stick position is height | Measured: a held dive scraped every 0.5 s and took 1.5 s to recover |
| Tap to deploy | A dedicated deploy input | A tap in the air does nothing with air tricks v2 |
| Boss tower, speed tiers | Full-width kicker, one arc | Riders could miss the tower and end up riding the cliff on a board |
| Three ring chains, 6 s | Two chains, 7 s | The content did not fit the time |
| Flow full by mid-skim | Flow rebalanced, tested bands | Nothing left to build toward |
| Real speed fell in the slipstream | Authored pace ramp for everyone | Effects alone would have had to fake it |
| Pylons, vignette to 0.35 | Wind ribbons, ground stripes, nested rings, flight-only ranges | Today's streaks and vignette are already saturated at cruise |
| Backdrop mesh under the terrain ribbon | One static flight terrain, ribbon hidden there | Seams, flank hills in the lane, a 1,040 m high trough at the edges |
| Sky untouched | Camera-attached cloud plane and peaks faded out | They would float under the rider in the look-down |
| Rings from the existing pools | Instanced rings | Today's ring is 6 draw calls: about 200 extra |
| One big build | Three slices, an art bar, checkpoints | Too much for one pass, and the person has seen placeholders before |
| Tests that could pass by accident | Golden hashes recorded first, real camera, pop detector, input test, flag matrix | QA showed a lazy pass for most of the old ones |

## 16. Decisions taken (tell the person, no need to wait)

- The trench Rift is replaced, not extended, when flight is on.
- Each lap gets about 25 s longer. A 3-lap race is about 75 s longer.
- A hands-off flight no longer fills the boost bar. A good one does.
- The flight is built in the legacy renderer, where the boss jumps are.
- Slice 1 has one gate (ICE GATE) on all laps. KEYHOLE and SUNGATE come in slice 3.
- No thermals. No speed tiers at the Edge yet.
