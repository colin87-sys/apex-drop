# APEX DROP: rider animation and poses (toy riders) + the wingsuit membrane fix

Plan only. No game code changes in this PR. A later thread executes it.

Files in this folder:

- `PLAN.md`: this plan.
- `RESEARCH.md`: sources, each marked READ, THIN, FAILED or PRIOR, plus the BFCM Skate clip analysis.
- `baseline/poses-today-shark.png`: today's in-game poses for 16 states (rendered from the real `RiderRig.update()`).
- `baseline/wingsuit-today-shark.png`, `baseline/wingsuit-today-legacy-rider.png`: today's wingsuit, toy rider and old rider.
- `proto/wing-membrane.mjs`: a working prototype of the membrane fix (section 9).
- `proto/wingsuit-membrane-before-after.png`, `proto/wingsuit-membrane-characters.png`: renders of the prototype.
- `proto/blender-clip/`: a working prototype of the Blender clip pipeline: `author.py` keys a snowboard hard landing in
  Blender on the shared toy rig and exports `board_land_hard.glb`; `check.html` plays it back on the game's joints
  (0.004 degrees and 0.01 mm of error) and renders `board_land_hard-strip.png` (section 5.4).
- `baseline/board-stance-today.png`, `baseline/ingame-board-chase.png`: the snowboard stance today, in the pose harness
  and in a real run (section 2.5).

Tool added: `tools/preview/rider-poses.html` drives the real `RiderRig.update()` with a stub game state and renders any
list of `state:view` cells. It becomes the pose-sheet harness for every phase (section 11). Flags: `?toy=1&char=<theme>`,
`shots=board_ride:side,wing_air:top,...`, `membrane=1` (prototype membrane), `wingpose=2` (proposed flight pose),
`hidebody=1`, `bench=1` (CPU cost of today's pose update).

Not in this repo: renders of the BFCM Skate clips used as reference are Shopify's artwork, so they stay in the private
project files (`rider-animation/bfcm-clips-key-poses.png`, `bfcm-clips-timelines.png`, `bfcm-clips-list.tsv`), the same
rule the BFCM study (PR #5) followed. This plan quotes only names, durations and measured timings, and copies no clip data.

---

## 0. Summary

**What the person said (2026-11-29):** "Next is character animation and poses for each. Right now there's literally
nothing and they look janky af." "The wingsuit, the membrane material needs to go between the arms and legs. Right now
it's not that." "That skate BFCM game had animation keyframes and looks good. We should use some of that as reference
for the snowboarder, for some movement and tricks where suitable."

**Why it looks janky (section 2, with renders):**

1. The toy riders (PR #2) are skinned onto the old procedural joints and inherit one hand-tuned target pose per vehicle,
   written for the old adult rider. On the toy's proportions the ride, crouch and carve poses are nearly the same
   picture: upright, knees barely bent, arms hanging (`baseline/poses-today-shark.png`).
2. Every change of pose uses the same exponential blend (`k = 15/s`, 95% in 0.2 s) on every joint. Nothing snaps,
   nothing anticipates, nothing overshoots or settles, so the rider slides between poses like a mannequin.
3. Landings are a whole-body scale squash (up to 38%), not legs absorbing. Carving is the whole body tilting as a stick.
   A wipeout is the whole rider spinning at about 2 revolutions per second for 0.85 s, then snapping upright.
4. No feet or hands contact: the boots are skinned to the shins (there is no ankle bone), so they tilt with the knees;
   grab hands don't reach the board; the bike rider sits on the top tube; toy skiers have no poles.
5. Missing states: idle, rail grind (it is the ride pose rotated), pipe, wingsuit tricks, celebrations, getting up.
   `tricks.js` names 5 grab poses; the renderer uses 2 of them. The visor face never changes expression.
6. The wingsuit wings are a rigid model built for the old, taller rider and positioned by a different transform than
   the toy body, so they float off the toy: the arms sit under the wing, the tips stick out past the hands, there is no
   fabric between the arms and the legs, and the leg wing is hidden inside the trousers (section 9).
7. Bots and other players never use the toy riders: the 8 nearest are the old procedural units, the rest instanced boxes.

**What the person added (2026-11-30):** use Blender; make every pose and animation correct for its sport; the
snowboarder must ride **sideways like the BFCM skater**, not face forward; carving, jumping and landing must be proper
animations; research ski, MTB and wingsuit games the same way; every vehicle must look and move differently, and
jumps and landings must not share one animation. Decisions: Blender for clips, add the bones needed, scripted tumble for
crashes, wingsuit fabric in each character's colours, ship behind `?anim=2` first (section 13).

**What this plan does:**

1. **Fix the wingsuit first** (Phase 1, small, independent): a membrane skinned to the shared toy rig, spanning
   wrist to ankle on each side plus a tail wing between the legs, built from the bones so its edges ride the limbs in
   any pose. The prototype already works (section 9, `proto/`), with a new flight pose (arms about 83 degrees out,
   legs spread). Verified with renders and a numeric edge test.
2. **A layered pose stack** per rider (section 5): base locomotion blended from authored key poses, short baked event
   clips (pop, grabs with intro/hold/outro, landings, grinds, bails, get-up, celebrations), spring secondary motion,
   two-bone IK for feet and hands, then today's body-level spin/flip/lean on top.
3. **Eight more bones, appended** (11 to 19): chest, wrists, ankles, a root and two accessory bones (capes, tails),
   plus a small skinned rig per vehicle (wheels, fork, cranks, two separate skis, board flex). The Blender scripts
   already tag hands and feet, so the rider side is a weight-map change and a scripted re-export, not remodelling.
4. **Clips are keyframed in Blender** on the shared toy rig plus a small rig per vehicle (board, two skis, bike frame,
   fork, wheels, cranks), exported as one armature-only `.glb` per vehicle (the way BFCM ships one `clips.glb`), and
   converted at build time to a compact runtime format. The pipeline is proven (`proto/blender-clip/`). BFCM Skate is
   the reference for snowboard movement and tricks: same grab names, same intro/hold/outro structure, measured landing
   timings, mirrored "switch" variants (section 3.2).
4b. **No shared movement between vehicles.** Each vehicle gets its own clip set: about 30 board, 26 ski, 26 MTB and 20
   wingsuit clips, plus 10 character celebrations. A snowboard ollie, a ski pop, a bike preload-and-punch and a wingsuit
   exit are different clips with different timing, and so are the four landings and the four crashes (section 6.0).
4c. **Sideways snowboard stance done properly:** the board runs down the fall line, hips and shoulders stay across it,
   the head turns about 70 degrees to look down the hill over the front shoulder, front hand leads. Bots and other
   players get the same stance (today they ride facing forward with the board across), section 2.5 and 6.1.
5. **Per-vehicle specs** for idle, ride/carve, tuck, pop, air, grabs, landing, rail, crash and recovery, and
   celebration, for board, skis, MTB and wingsuit (section 6).
6. **Personality per character** from a style profile (stance, looseness, idle, grab style, celebration, expression
   set) plus one signature celebration and accessory springs (Super Shred's cape, Rawr's tail...) on the shared base
   rig (section 8).
7. **64 players:** full stack for the local rider; a light animator (base pose + events, no IK below 20 m) for the
   nearest 6 to 8; pre-posed baked meshes for the pack; impostors beyond. All inside the PR #3 WS9 budgets (section 10).
8. **Proof:** pose sheets and timing strips rendered by the harness for every state and character, numeric contact and
   pop tests in `node --test`, a CPU bench, and a phone check (section 11).

**Decisions** are recorded in section 13 (all five answered on 2026-11-30).

---

## 1. Constraints and seams

- **Toy rig (PR #2, merged).** `src/render/toy/rig.js`: 11 bones riding on the procedural joints of
  `src/render/rider.js` (`hipsGroup`, `torso`, `head`, `leftHip`/`leftKnee`, `leftArm`/`leftElbow`, ...). Joint
  indices are stored in the 40 toy `.glb` files: bones may be **appended, never reordered**. The body is one
  `SkinnedMesh` and one palette material; the visor screen is a second tiny mesh with 20 eye expressions.
- **Budgets (PR #3, `plans/aaa-visual-overhaul/budgets.json`).** JS frame work p95 4 ms desktop and 6 ms mobile for
  everything. Riders: T0 local 10 draws; 63 remote riders 22 draws and about 200k triangles in total; remote CPU
  0.6 ms for 63. This plan asks for: local animator 0.25 ms mobile, T1 0.04 ms per rider, T2 no per-rider animation.
- **Handling v2 (PR #6, open)** adds `game.edge`, `game.heading`, `game.tucking`, `game.butterYaw`, `game.wingBank`,
  pedal ticks and the timed pump, and already patches `rider.js` lean. The animator reads those fields when present and
  falls back to `steerSmooth`/`crouchCharge` when not, so it works with or without PR #6.
- **Course (PR #7, open)** supplies kickers with known lip positions, rails and ghost lines. The animator uses "time to
  lip" for render-only anticipation (section 5.6).
- **Bots (PR #8/#9, open)** make mistakes visible (sketchy landings, wipeouts, late swaps) and add a finish line. Bots
  are local, so their animator gets the same events as the player's.
- **Determinism.** Animation is render-only. Nothing in `src/sim/` changes, apart from optional read-only fields such
  as a predicted time-to-ground, which are pure functions of sim state.
- **Input latency.** A pose may never delay a sim action. Player-initiated moves get follow-through, not wind-up
  (section 5.6).
- `docs/` is the live site and is not rebuilt by feature PRs unless the person asks.

**Non-goals:** physics ragdoll with a physics engine, facial rigs, cloth simulation, new vehicles, handling feel,
mocap.

---

## 2. How riders are posed today (measured)

### 2.1 Code (`src/render/rider.js`, `RiderRig.update`, lines 1295 to 1823)

- One function computes a **target Euler pose** for 11 joints from `game` (vehicle, mode, `crouchCharge`,
  `carveIntensity`, `steerSmooth`, `grabbing`, `uberInAir`, `manualing`, wing pitch) and lerps every joint toward it
  with `1 - exp(-15 dt)`. Branches: wingsuit-air, bike, board/ski ground, plus air overrides for über and grab.
- On top, `rotPivot` (the whole body plus vehicle) gets spin/flip in the air, a carve roll (`-steer x 0.36..0.46`),
  slope pitch, rail yaw wobble, manual pitch, and in a wipeout `rotation = time x (12, 9, 14)` rad/s.
- `scalePivot` runs a squash spring (k 120, damping 14, scale clamped 0.62 to 1.38) for landings.
- The toy controller (`src/render/toy/toyController.js`) hides the procedural meshes, binds the toy skin to the same
  joints, and on the snowboard turns the body sideways onto the bindings. Ski poles stay hidden on toys because their
  visibility is tied to the old modular body.
- Pose constants were tuned for the old rider; `TOY_REST` keeps hip height (0.84) and leg lengths so feet land on the
  vehicles, but the toy's big helmet (radius 0.31) and chunky hands change how every angle reads.
- `game.mode` has `ground`, `air`, `rail`, `pipe`, `wipeout`. `pipe` has no pose. Events the sim already emits and the
  renderer ignores: `pop`, `airStart`, `grabStart`, `landClean`, `landSketchy`, `stomp`, `bikePump`, `railStart`,
  `railSwitch`, `railEnd`, `manualStart`, `butterPop`, `wingFlare`, `trickLanded`, `uberTrigger`, `wipeout`,
  `perfectSwap`, `apexIgnite`.
- `src/sim/tricks.js`: 20 grabs map to 5 pose ids (`grabIndy`, `grabMethod`, `grabMelon`, `grabJapan`, `grabTail`);
  the renderer only checks the names METHOD and JAPAN. Wingsuit tricks (AERO ROLL, SKY FLARE, KNIFE EDGE, COBRA DIVE)
  have no pose. Grinds have names per vehicle (`50-50`, `BOARDSLIDE`, `NOSEPRESS`, ...) and no pose.
- `src/render/rivals.js`: 8 "hero" units built from old procedural meshes with two pivots, and an instanced 4-mesh pack.
  No toy riders, no limb animation.

### 2.2 Renders (`tools/preview/rider-poses.html`, Shark, `baseline/`)

| State | What you see |
|---|---|
| board ride / crouch | Upright, knees bent about 20 degrees, arms hanging at the sides. Crouch is almost the same image |
| board carve | The whole rider tilts as one stick; legs and hips don't change |
| board grab | Legs tuck, the board jumps to a fixed offset, the hand is nowhere near it |
| board über | Arms straight out like a T, board still on the feet |
| board rail, manual | The ride pose, rotated |
| ski ride / carve / tuck | Arms folded in front of the chest, no poles; tuck is a slight lean; carve is a stick tilt |
| ski grab | Both skis rotate as one block through the body |
| bike ride / air | Seated low on the top tube; the air pose is the ground pose |
| wingsuit | Rigid wings from the old rider, offset from the toy; no membrane to the legs; wings stay open on the ground |
| wipeout | Whole body spinning on three axes, then a snap back |

### 2.3 Cost

`bench=1` on this machine: today's pose update 0.010 ms per rider per frame, matrices plus skeleton 0.024 ms. Mobile
is 4 to 6 times slower. There is a lot of headroom for a richer local animator; the 64-rider case is what needs care.

### 2.4 The skeleton

| Has | Doesn't have | Consequence |
|---|---|---|
| hips, torso (one block), head | spine segments, neck | Fine for toys: the BFCM rider's spine bends are small at this size |
| shoulder + elbow per arm | wrist | Gloves can't orient to a grab or a grip |
| hip + knee per leg | ankle | Boots tilt with the shin, so feet can't stay flat on a board when the knees bend |
| | accessory bones | Capes, tails, ears and coat tails can't move |

The Blender pipeline already tags geometry with `rig='hand'` and `rig='foot'` (`tools/models/blender/toy/lib.py`
`weights_for`), and today maps those to the elbow and knee. Adding wrist and ankle bones means changing those two
lines, appending bones in `rig.js`, re-running `export_rig.mjs` and the 11 build scripts.

### 2.5 The snowboard stance today

- **The player's toy rider already stands across the board** in the current code and in the live `/toy/` build
  (`rider.js` turns the body by `BOARD_YAW - pi/2` when a toy rider is on a board; `baseline/board-stance-today.png`
  shows the profile from the chase camera). What makes it read as "facing forward":
  - the head is turned the same way as the body, so from behind you see a helmet side-on, not a rider looking down the
    hill over the front shoulder;
  - both arms hang at the sides, the hips and shoulders are square, the knees are nearly straight: there is no front
    hand leading, no counter-rotation, nothing that says "sideways on a board";
  - from the chase camera the board is hidden under the body, so the stance is hard to read at all;
  - in the lobby and on the old non-toy rider the body faces the camera.
- **Bots and other players do ride facing forward:** the hero units in `rivals.js` turn the body only 0.55 rad (31
  degrees) on a board and the instanced pack doesn't turn at all, so 30-plus riders on screen face down the hill with
  the board across their path (`baseline/ingame-board-chase.png`, the magenta rider). That is most of what you see.
- Section 6.1 specifies the stance; section 10 gives bots and remote riders the same rig and clips.

### 2.6 The vehicle models can't move

The four vehicle `.glb` files are merged by material into one rigid mesh each (`bike_mat_primary`, ... ; no nodes, no
skins). So the bike's wheels don't turn, the bars don't steer, the cranks don't go round, the two skis are glued
together (no daffy, no tail cross, no independent edging), and the board can't flex or be grabbed separately from the
feet except by moving the whole model. Section 5.3 gives each vehicle a small skinned rig.

---

## 3. Research and what we take from it

Full notes in `RESEARCH.md`.

### 3.1 Other games

| Game | What they do | What we take |
|---|---|---|
| Riders Republic (Ubisoft Annecy) | Inertial mocap (Xsens) of "every takeoff, landing, and rail trick", spins, flips and combined rotations, plus keyframing; emotes from mocap | Separate clips for takeoff, landing and rail, not one pose; emotes as a set of short clips. Mocap itself is out of scope |
| SSX (2012) | Moved from a "100 percent animation based" trick system to physics rotation (flip/spin/roll on any axis) with grabs and tweaks layered on top; über tricks are exaggerated off-board poses | Keep sim-driven spin/flip on `rotPivot`; layer grab clips on the body; über = big, readable, off-axis poses |
| Steep | Ragdoll bails are part of the fun; wingsuit exits need a dive | Bails should be funny and readable, then quick to recover. A wingsuit exit dive before the glide pose |
| GRAIL (indie skate, devlog) | Fully procedural: FABRIK legs with feet parented to the board, Verlet torso and arms for lag and overshoot, a spring on pelvis height for jump/landing bob | Feet locked to the vehicle by IK; spring secondary motion on arms and head; a pelvis spring for absorb |
| Descenders | Moves are combinations of motions (pump, scrub, whip, manual), not button combos | MTB animation keyed to the same verbs PR #6 adds (pump, whip, pedal) |
| MotoGP (Climax) | Crash = rider as a sphere plus many short clips strung together to flop the limbs; a shaky low crash camera made it read better than more animation | Bails: tumble the root with simple physics, play short flail clips, and let the camera sell it |
| Versant (three.js skiing, 2026) | No authored clips: each leg solved from the foot with "one law of cosines per leg, per frame"; each ski seated on its highest contact and pitched to the terrain; poles are a separate hand-to-snow constraint; snowplough to parallel through the fall line; hop with flight and landing absorption | Skis follow the feet (per-ski bones), feet by IK, pole plants as a constraint; procedural base layer under authored event clips |
| Grand Mountain Adventure (mobile) | Tried realistic, speed-dependent control and crashes from external forces; it "made the game feel random and annoying", so they took "a middle way between realism and fun" | Crashes from clear causes only; readable over realistic |
| Lonely Mountains: Downhill | Crashing is part of the game, shown as comical physics falls off the bike | MTB bails are funny, quick and separate the rider from the bike |
| Real snowboarding (Jones carving 101, REI) | Knees and ankles flexed, knees over toes, hips and shoulders in line with the board; carve: roll onto the edge with weight on the front foot, push into both feet at the apex, bend "without folding at the waist"; heelside like "sitting in a chair" | Ride, heelside and toeside poses in 6.1 |
| Real freestyle skiing (NBC glossary) | Pop = "the extension or snap at the end of the jump"; tuck = knees at 90 degrees to the body; pike = folded at the waist, legs straight; layout = straight; good takeoff: "knees, hips and arms all completely extended"; safety grab = outside of the ski under the binding; moguls: absorb up, extend down | Ski pop, air shapes and grabs in 6.2 |
| Real MTB jumping (REI, BikeRadar) | Attack position: standing, pedals level, weight central; takeoff: "compress from the hips and keep your chest up", extend at the lip; air: head and core follow "a smooth arc"; landing: both wheels together, arms and legs absorb; manual: "preload and punch", arms straight, hips low over the rear wheel | MTB attack, preload, air and landing in 6.3 |
| Real wingsuit flying | Flat glide: "arms fully open and aligned with the body", head, shoulders, hips and toes on a line; slow "floaty" = head forward, hips high, knees bent; flare/deploy: chin up, chest arch, knees bent; suits have "two arm wings and one leg wing" | The three flight poses (glide, dive, flare) and the arm-to-leg plus leg-to-leg membrane layout |

### 3.2 BFCM Skate (`bfcm.shopify.com/skate`): the reference the person asked for

Read from the public `clips.glb` the site loads (glTF header only: names, durations, key counts, which bones) and by
playing the clips on their rider to render key poses. Copies no data.

- **168 clips, 2 MB, one file, no meshes, 36 bones** (`Hip`, `Spine1`, `Spine2`, `Chest`, `Neck`, `Head`, upper/lower
  arm and leg, `Hand`, `foot`, `toe`, IK targets `Leg_IK`, `Hand_IK`, and board bones `Deck`, `Front_Bend`,
  `Back_Axle`...). Keys at 24 fps, linear and step interpolation.
- **84 base clips; the other 84 are `__switch` mirrors** (and `__turned` variants for slides). We do the same with a
  runtime L/R mirror, so goofy riders and switch riding cost nothing.
- **Structure of a grab:** `Method Intro` 0.44 s, `Method` hold 0.71 s loop, `Method Outro` 0.34 s. All 10 grabs have
  intros of 0.30 to 0.47 s and outros of 0.34 to 0.44 s. During the intro the board is pulled up to the body: hip height
  above the board goes from 0.70 to 0.26 (the knees come to the chest), ease-out.
- **Landings come in soft and hard.** Measured hip height above the board (standing ride is 0.93):
  - `Soft Landing 1` (1.46 s): drops to 0.58 (-38%) at 0.12 s, back to 0.93 by 0.36 s, small settle after.
  - `Hard Landing 1` (0.83 s): drops to 0.49 (-48%) by 0.2 s, holds about 0.1 s, back up over 0.6 s.
  - `Hard Landing 2` (1.5 s): -50% at 0.25 s, back by 0.75 s.
- **Ollie** 0.46 s: knees extend (hip 0.80 to 0.87) then pull up (0.72), arms rise and spread.
- **Ride Idle** 5.8 s loop with small weight shifts (hip 0.92 to 0.94); **Stand Idle** 9.5 s; **Push** 2.2 s.
- **Grinds** 1.6 to 2.0 s loops (`50-50`, `5-0`, `Nose Grind`, `Boardslide`, `Bluntslide`, `Noseslide`, `Darkslide`)
  with `Enter`/`Exit` clips of 0.46 s for slides.
- **Hits:** `Soft Hit` 0.96 s (a wobble), `Hard Hit` 0.71 s (stumble, arms out, recovery).
- **Look:** big, simple silhouettes. In grabs the knees come right up to the chest, the free arm is thrown out wide,
  the head turns to the landing. Landings go deep with arms out for balance. Nothing is subtle; it reads at 64 px.

**Where the snowboard uses it** (our grab and grind names already match theirs):

| BFCM clip | Our snowboard moment |
|---|---|
| Ride Idle, Stand Idle | Start gate, finish, lobby; idle loop below 3 m/s |
| Push | Skating out of the start gate and across flats (back foot out) |
| Ollie | Pop off flat ground or a kicker lip (follow-through version for taps) |
| Method, Mute, Indy, Stalefish, Melon, Tail Grab, Nose Grab, Crossbone, Tuck Knee + Intro/Outro | Board grabs (`tricks.js` board list), same split |
| Soft Landing 1/2, Hard Landing 1/2 | `landClean` (soft), big drops and stomps (hard) |
| 50-50, Boardslide, Noseslide, Bluntslide + Enter/Exit | Rail grinds (`GRIND_NAMES.board`) |
| Manual, Nose Manual | Butter / nose and tail press |
| Soft Hit, Hard Hit | `landSketchy`, shoves, bumps |
| Slow Stop, Brake Frontside | Hockey stop at the finish line |
| Kickflip, 360 Flip, Wallkick | Not used (skate-only); the über tricks take their energy instead |

---

## 4. Goals and acceptance targets

| Goal | Target (checked as in section 11) |
|---|---|
| Every state reads | Each row of the per-vehicle matrix (section 6) has its own pose. In the 64 px silhouette sheet, poses that should differ (ride vs tuck, ride vs carve, air vs grab, ride vs rail) have silhouette IoU below 0.85 |
| Contact | Feet within 1.5 cm of the bindings on board and skis, within 2 cm of the pedals on the bike, hands within 2 cm of the grips, in every non-trick state. Grab hand within 4 cm of its grab point at hold |
| Weight | Soft landing: hip drop at least 25% of leg length by 0.12 s; hard: at least 40% by 0.2 s; recovered by 0.4 s / 0.8 s |
| No jank | Outside event clips, no joint exceeds 12 rad/s angular speed and no joint changes direction more than twice in 0.25 s (measured over a recorded 60 s run). No pose discontinuity at any state change (C0 continuity tested) |
| Vehicles differ | No vehicle shares a clip with another. In the "different per vehicle" sheet (section 11), the same moment on two vehicles has silhouette IoU below 0.8; snowboard rides sideways with the head turned down the hill in every on-board state |
| No added latency | The pose responds on the same frame as the sim event (tested) |
| Wingsuit | Membrane edges within 1 mm of the limb lines in all test poses; in the top view the membrane covers at least 80% of the wrist-shoulder-hip-ankle area; no fabric on the ground |
| Character | A blind check: from a 3 s celebration clip in silhouette, testers name the character at least 60% of the time |
| Budgets | Local animator 0.25 ms per frame mobile (0.06 ms desktop bench); T1 0.04 ms per rider; no allocations per frame; +1 draw call at most (wingsuit membrane, only while flying, unless merged) |

---

## 5. Architecture: the pose stack

### 5.1 Layers, evaluated per rider per frame, in order

```
0  base locomotion   key poses blended by continuous drivers (speed, edge, crouch/tuck, slope, pump)
1  event clips       one-shot or looping clips (pop, grab, land, grind, bail, get-up, celebrate) with bone masks
2  secondary         springs: hip absorb, head stabilise/look-at, arm lag, torso counter-rotation, accessories
3  IK                two-bone analytic IK: feet to bindings/pedals, hands to grips/grab points/pole plants
4  body              existing rotPivot spin/flip/carve roll/slope; toy squash capped at 8%
```

Output: local rotations of the 19 rider joints and the vehicle bones, plus a root offset, written to the same `RiderRig` joints the toy skin already
follows. The old procedural body keeps working off the same joints, but nothing is tuned for it any more.

### 5.2 Files (new, all under `src/render/anim/`, render-only, no sim imports except types)

```
anim/pose.js           Pose = Float32Array(bones x 4 quats + 3 root offset); blend (nlerp), additive, mirror L<->R, masks
anim/library.js        loads the per-vehicle clip packs (anim_<vehicle>.bin + .json index), mirror variants on demand
anim/clipPlayer.js     samples clips (rider bones + vehicle bones), intro/hold/outro windows, crossfades, event marks
anim/springs.js        critically and under-damped springs (scalar and quat), zero allocation
anim/ik.js             analytic two-bone IK with pole vector and soft limit; foot/hand roll from target normal
anim/vehicleMounts.js  contact points per vehicle (bindings, grips, pedals and crank axis, pole tips, grab points)
anim/vehicleRig.js     poses the vehicle skeleton: wheel spin, steer, crank, suspension, ski edging, board flex
anim/riderAnimator.js  the stack for one rider: state machine per vehicle -> layers -> joints
anim/animLite.js       T1 version: base + clips, IK only within 20 m, half-rate beyond 20 m
anim/personality.js    style profiles per character theme (section 8)
anim/stateFromGame.js  maps ApexGame fields + events (or a bot / remote record) to animator inputs
public/assets/anim/anim_board|ski|bike|wing|char.bin + .json    runtime clip packs (built, section 5.4)
tools/models/blender/anim/rig.py                   builds the authoring rig: toy armature + vehicle armature + IK controls
tools/models/blender/anim/clips_<vehicle>.py       keyframes every clip for that vehicle (code, reviewable in diffs)
tools/models/blender/anim/export.py                bakes IK to FK, exports anim_<vehicle>.glb (armature only)
tools/models/blender/anim/render_sheets.py         renders contact sheets and timing strips in Blender (section 11)
tools/anim/pack-clips.mjs                          glb -> compact runtime pack, retargeted to the game joints
```

`RiderRig.update` keeps its world placement, vehicle, flame and FX code and calls `riderAnimator.update(input, dt)`
instead of its inline pose block. The old block stays behind a flag until Phase 4 is accepted: `?anim=1` (today) vs
`?anim=2` (new), defaulting to 2 when toy riders are on.

### 5.3 Skeleton v2 (append-only) and vehicle rigs

**Rider:** `TOY_BONES` grows from 11 to 19, appended so the 40 existing `.glb` files keep working:

| New bone | Parent | Why |
|---|---|---|
| `chest` | `torso` (at about 60% of its height) | Shoulders turn and lean separately from the waist: snowboard counter-rotation, ski angulation (hips in, chest level), bike elbows-out attack. The toy torso is short, so one extra joint is enough |
| `handL`, `handR` | elbows, at the wrist (`TOY_DIMS.forearm` 0.2) | Gloves orient to grabs, grips and poles |
| `footL`, `footR` | knees, at the ankle (0.30 down) | Boots stay flat on the board, skis and pedals while the knees bend |
| `acc0`, `acc1` | per character (Super Shred cape on `chest`, Rawr tail on `hips`, Pirate coat tails...) | Capes, tails, manes, coat tails move |
| `root` | none (above `hips`) | Whole-body motion in clips (hops, crash tumbles, the hockey stop) without touching `rotPivot` |

The re-weighting is small: `lib.py` `weights_for` already tags `hand` and `foot`; tops near the shoulders gain
`chest`; then the 11 character scripts re-export everything. The procedural `RiderRig` gets matching `Object3D`s.

**Vehicles get their own small skinned rigs** (one mesh, one palette material, one draw call each, like the riders):

| Vehicle | Bones |
|---|---|
| Board | `board` (root), `nose`, `tail` (flex for butters and presses, as BFCM's `Front_Bend`/`Back_Bend`) |
| Skis | `skiL`, `skiR` (each follows its boot; independent edging, crossing, daffies), `poleL`, `poleR` (held in the hands) |
| Bike | `frame`, `fork` (steer), `wheelF`, `wheelR` (spin), `swingarm` (rear suspension), `crank`, `pedalL`, `pedalR` |
| Wingsuit | `pack` (jet pack on the chest bone); the membrane is skinned to the rider bones (section 9) |

Vehicle builders (`tools/models/vehicles/*.mjs`, or a Blender port of them) keep each part separate and skin it to its
bone. Clips animate rider and vehicle bones together, so a tailwhip, a board tweak or a daffy lives in one clip.

### 5.4 Authoring in Blender (decided 2026-11-30)

**Pipeline**, all headless `bpy` 4.2 like the toy models, so a thread can build it and the person can open the `.blend`:

1. `rig.py` builds the authoring scene from `tools/models/blender/toy/rig.json`: the toy armature (same bone names and
   rest pose as the game), the vehicle armature for the chosen vehicle, the toy character and vehicle meshes for
   viewing, and **IK controls**: foot targets pinned to the bindings/pedals/skis, hand targets for grips, grab points and
   pole tips, pole targets for knees and elbows. Animators work with feet locked to the vehicle the way BFCM's rig does
   (`Leg_IK`, `Hand_IK`).
2. `clips_<vehicle>.py` keys every clip of that vehicle as code: each key is a pose written in game terms (joint angles
   as `rider.js` uses them, hips height, IK target offsets) at a frame, with per-key interpolation (Bezier ease, linear,
   or constant for snappy robot moves). Code keeps clips reviewable in diffs and lets Claude author them; the person can
   still open the `.blend`, scrub, tweak a key by hand, and the script can read hand edits back (`--import-edits`).
3. `export.py` bakes the IK to plain bone rotations (24 fps), exports `anim_<vehicle>.glb` with armature only and one
   action per clip (`board_land_hard`, `board_grab_method_intro`...), like BFCM's single `clips.glb`.
4. `tools/anim/pack-clips.mjs` (Node) retargets every track onto the game joints, drops redundant keys (error under 0.3
   degrees), quantises rotations to 16-bit, and writes `anim_<vehicle>.bin` plus a small JSON index (names, durations,
   loop and hold windows, event marks such as `release` and `contact`). The game never loads Blender's bone frames.
5. Mirrored variants (goofy riders, switch riding) are generated at load by swapping L/R bones, as BFCM's `__switch`.

**Prototype (done in this PR, `proto/blender-clip/`):** `author.py` builds the toy armature with the existing
`lib.make_armature()`, keys a 4-key snowboard hard landing from game-space joint angles, and exports
`board_land_hard.glb` (14 KB, 33 tracks). `check.html` plays it with three.js, retargets it onto the game joints and
compares with the authored angles: **0.004 degrees and 0.01 mm of maximum error**. It renders the strip below on the
Shark toy rider. Two pitfalls found and solved: three.js Euler `XYZ` is Blender `ZYX` (rotation order), and a clip
sampled exactly at its end wraps to frame 0 unless the action is set to play once.

![Blender-authored hard landing on the toy rig](proto/blender-clip/board_land_hard-strip.png)

The strip also shows today's limitation: with no ankle bone, the boots tilt and leave the board as the knees bend. The
ankle bones and foot IK in skeleton v2 fix that.

**Size estimate:** about 112 clips plus 10 character celebrations; packed at 16-bit with key reduction, about 300 KB
in total, 60 to 90 KB gzipped, loaded per vehicle on first use (the board pack first).

### 5.5 Blending rules

- Base layer: 2D blends per vehicle, for example board `lean (-1..1) x crouch (0..1)` over 6 key poses (heel/neutral/toe
  x tall/low), plus a speed-scaled idle-to-ride blend. Blend weights move through springs, not lerps, with stiffness per
  driver: edge 18/s, crouch 12/s, tuck 9/s.
- Clips: crossfade in 0.06 to 0.12 s for player actions (snappy), 0.15 to 0.25 s for ambient changes. Masks: `full`,
  `upper` (torso, head, arms), `lower`, `arms`, `head`. Celebrations while riding are `upper` only.
- Mirror: goofy stance and switch riding use the mirrored pose (swap L/R bones, negate y and z rotation), as BFCM's
  `__switch` set.
- Springs on top: hip height spring (absorb), head look-at (travel direction on ground, landing point in the air,
  rival when drafting), arm lag on the free arm, accessory bones (cape, tail) as damped pendulums driven by body
  acceleration and speed.

### 5.6 Timing: anticipation without latency

- **Player-initiated** (tap pop, grab, trick): the action starts this frame. The clip starts at its "launch" key, not at
  a wind-up, and sells the move with follow-through and overshoot instead.
- **Predictable** (kicker lip, landing, rail end): anticipate. With PR #7's lip positions, the rider pre-crouches in the
  last 0.25 s before a kicker lip so the extension lands on the lip. For landings, `timeToGround` from `h` and `vy`
  (ballistic, a pure function) triggers grab release and leg extension 0.35 s before contact (BFCM outros are 0.34 to
  0.44 s). `crouchCharge` (holding pop) already exists and drives the preload pose directly.

### 5.7 Input mapping (`stateFromGame.js`)

| Animator input | Source today | With PR #6 |
|---|---|---|
| lean / edge | `steerSmooth`, `carveIntensity` | `edge` |
| crouch, tuck | `crouchCharge`, `boosting` | `tucking`, preload ticks |
| pump, pedal | `bikePump` event | timed pump, pedal tick indices |
| butter yaw | none | `butterYaw` |
| wing bank, pitch | `steerSmooth`, `wingPitch` | `wingBank`, `wingPitch` |
| grab id | `grabObj.name` -> `tricks.js` pose id | same |
| air timing | `h`, `vy`, `spinDeg`, `flipDeg` | same plus predicted landing |
| events | `pop`, `airStart`, `grabStart`, `landClean`, `landSketchy`, `stomp`, `railStart`, `railSwitch`, `railEnd`, `manualStart`, `wipeout`, `trickLanded`, `uberTrigger`, `wingFlare` | plus PR #8 `finish`, overtakes |

---

## 6. Per-vehicle pose and animation spec

Angles are starting values for the toy rig (degrees, joint local), to be tuned in Blender against the pose sheet.
"Ref" points to the reference behind the choice. IK targets come from `vehicleMounts.js`.

### 6.0 Every vehicle moves differently

Rule: **no clip is shared between vehicles.** Only the layer machinery (springs, IK, blending, face) is shared. Each
vehicle has its own clip pack, its own timing and its own silhouette for the same moment:

| Moment | Snowboard | Skis | MTB | Wingsuit |
|---|---|---|---|---|
| Body orientation | Sideways, across the board, head turned down the hill over the front shoulder | Square to the fall line, facing forward | Standing over the frame, facing forward, hips back | Prone, face down, head up |
| Base stance | Low and wide, knees and ankles flexed, front hand leads, back hand loose | Ankles and knees flexed, hands forward at hip width, poles angled back | Attack position: pedals level, elbows and knees bent and out | Arms out at shoulder height, legs spread, chest arched |
| Turning | Heel/toe edge: sit back into heelside, drive knees into toeside, shoulders counter-rotate | Angulation: hips inside, chest level and facing downhill, pole plant at each edge change | Bike leans more than the rider, outside pedal down, inside elbow out, bars steer | Shoulder dip, hip twist, inside arm sweeps back |
| Speed | Board tuck: low, both hands over the front knee | Egg tuck: chest on thighs, hands in front of the face, poles under the arms | Chest to the bars, elbows out, crank spinning | Dive: arms swept back to the hips, legs together |
| Jump (pop) | Ollie: weight to the tail, snap the front knee up, then the back; 0.46 s (BFCM Ollie) | Two-footed pop: arms swing forward and up, full extension at the lip, skis together; 0.4 s | Preload and punch: compress from the hips at the face, extend at the lip, chest up; 0.5 s | Exit: dive off the lip head first, then open over 0.4 s |
| Air | Knees to chest, arms out, the board stays on the feet; grabs bring the board to the hand | Skis together and level, poles out like wings; tuck, pike or layout shapes | Bike floats under the rider, soft arms and legs, head on a smooth arc; whips move the bike, not the rider | Glide, dive and flare poses; rolls and knife edge |
| Landing | Soft: hips drop 35% by 0.12 s, arms out; hard: 45%, a hand taps the snow | Both skis flat, absorb through ankles and knees, poles out; a hard landing plants both poles ("four-point") | Both wheels together, arms and legs absorb, suspension compresses; pump-perfect shows a sharp extend | Flare, legs swing down, two run-out steps while the suit folds |
| Sketchy landing | Arms windmill, torso pitches past and back, hand down | Skis splay into a wedge, arms flail, one pole drags | Front wheel washes, a foot comes off a pedal and dabs | Tumble roll and pop up |
| Crash | Catch an edge: faceplant or backslam, board stays on | "Yard sale": skis cross, faceplant, poles fly up | Over the bars: rider flies, bike tumbles on its own path | Spin-out cartwheel, fabric flapping |
| Rail | 50-50 or boardslide, arms out | Skis across the rail, upper body down the line | Peg grind standing | Wing skim (low pass over the rail) |
| Celebration (riding) | Fist pump, point the board's nose up | Pole raised overhead | One hand off the bars, wheelie at the finish | Barrel roll and a wave |

**Clip catalogue** (durations are starting values; `+io` = with intro and outro clips; every clip has a mirrored
variant generated at load):

| Vehicle | Clips |
|---|---|
| Snowboard (about 30) | idle (6 s loop), gate hop, skate-out push (0.9 s loop), ride loop with bumps, carve heel and toe (base poses), board tuck, preload, ollie (0.46), nollie, air neutral, spin wind-up left/right, flip tuck, grabs Indy, Method, Melon, Japan, Tail, Mute, Nose, Stalefish (+io, intros 0.3 to 0.45 s, outros 0.35 s), über one-footer, über rocket air, land soft (0.6), land hard (0.85), land sketchy (0.6), 50-50 (+enter/exit 0.3), boardslide (+enter/exit), nose press, tail press, butter 180, hockey stop (0.8), bail faceplant, bail backslam, get-up (0.35) |
| Skis (about 26) | idle on poles, ride loop, carve base poses, pole plant L/R (0.25), egg tuck, preload, pop (0.4), air neutral, tuck/pike/layout shapes, grabs Mute, Safety, Screamin Seamen, Daffy, Tail Cross (+io), land soft, land hard (four-point), land sketchy (wedge), rail slide (+enter/exit), switch-up hop, hockey stop with spray, yard-sale bail, get-up |
| MTB (about 26) | idle with a foot down, attack ride loop, seated pedal loop, standing pedal loop, corner base poses, tuck, preload, punch (0.5), air neutral, whip, tabletop, superman, no-hander, tailwhip (bike bones), moto whip (+io for the held tricks), land, pump-perfect land, land sketchy (foot dab), manual, nose manual (stoppie), peg grind, OTB bail, bike tumble, remount (0.4), finish wheelie |
| Wingsuit (about 20) | stand with the suit folded, exit dive (0.3) and open (0.4), glide, dive, flare, flare burst, bank L/R, proximity tight, AERO ROLL, KNIFE EDGE, SKY FLARE, COBRA DIVE (+io), wing skim, land flare and run-out (0.6), spin-out bail, recover |
| Characters (10) | one signature celebration each (1.5 to 2 s) plus an upper-body version (0.8 s), section 8 |

### 6.1 Snowboard (sideways stance, regular or goofy by character)

**The stance, exactly** (like the BFCM skater, and like real riding):

- The board runs down the fall line; the rider stands across it, toes on one edge and heels on the other. Regular =
  left foot forward, goofy = right foot forward (set per character, mirrored clips).
- Feet about 1.3 shoulder-widths apart over the bindings, binding angles "duck" (front +15, back -9 degrees), so the
  toes splay slightly toward the nose and tail. Ankle bones keep both boots flat on the deck.
- Hips and shoulders stay roughly in line with the board (across the direction of travel), opening at most 20 to 30
  degrees toward the nose when riding; the chest bone counter-rotates into turns.
- **Head turned about 70 degrees toward the nose, looking down the hill over the front shoulder.** This is the single
  biggest read from the chase camera: you see the side of the body and the visor face looking where it's going.
- Front arm forward over the nose, slightly bent, at about chest height; back arm relaxed behind the back hip.
- Knees and ankles flexed, knees over the toes, hips low ("sitting in a chair" on the heelside).
- Bots and remote riders use the same rig and stance (section 10), replacing today's forward-facing units.

| State | Pose and motion | Drivers, timing | IK | Ref |
|---|---|---|---|---|
| Idle (< 3 m/s, gate, finish) | Knees soft, weight shifts heel/toe every 2 to 3 s, head looks around, occasional board hop and a glove adjust | Loop 6 s, random-phase per rider | Feet to bindings | BFCM Ride Idle |
| Skate-out | Back foot unstrapped pushing beside the board, arms swinging | Start gate and speed < 8 m/s on flats; 0.9 s cycle | Front foot only | BFCM Push |
| Ride | Hips down 12%, knees 35, ankles flexed, shoulders lined up with the board, front arm forward over the nose, back arm loose behind; head over the front shoulder looking down the fall line | Speed adds a small knee bounce on terrain bumps | Both feet | BFCM Ride Idle, RR |
| Carve heelside | Hips drop back over the heel edge, knees 55, arms reach forward for balance, back hand trails toward the snow at full edge | `edge` < 0; hand drag above 0.8 edge and speed > 30 m/s | Feet | PR #6 7.4, SSX |
| Carve toeside | Knees drive into the slope, torso upright, front hand points into the turn, back hand drags on hard turns | `edge` > 0 | Feet | |
| Speed tuck | Low crouch, hips down 28%, both hands forward over the front knee, head up | `boosting`/tuck | Feet | SSX tuck |
| Preload / pop | Preload: deep crouch, arms back (wind-up) while `crouchCharge` rises. Pop: legs extend in 0.1 s, arms swing up and out, then knees pull up | Preload from `crouchCharge`; pop at `pop` event, follow-through clip 0.4 s | Feet until airborne | BFCM Ollie |
| Air | Knees tucked to 70, arms out for balance; spins: arms lead the spin direction, head leads by 20; flips: tight tuck | `spinDeg` rate, `flipDeg` rate | Feet to board (board stays on feet) | SSX |
| Grabs (5 pose ids) | Intro pulls the board up to the hand (knees to the chest), hold with a slow tweak that grows with hold time, free arm thrown out wide, head turned to the landing. Indy: back hand toe edge between the bindings. Method: front hand heel edge, board pulled behind, back arched. Melon: front hand heel edge between the bindings. Japan: front hand toe edge, front knee tucked, board tweaked behind. Tail: back hand on the tail | Intro 0.3 to 0.45 s, hold loop, outro 0.35 s triggered by `timeToGround` | Grab hand to grab point, feet to bindings | BFCM Method/Mute/Indy/Melon/Tail + Intro/Outro |
| Über | Big off-axis poses: one foot off the board ("one-footer"), board held overhead ("rocket air"), superman stretch. Exaggerated by personality | `uberTrigger`, 0.8 to 1.2 s, release by `timeToGround` | Hands to board | SSX übers |
| Landing | Soft: hips drop 35% by 0.12 s, arms out, back by 0.36 s. Hard (big drop, stomp): 45% by 0.2 s, hand taps the snow, back by 0.8 s. Plus a capped 8% toy squash | `landClean` + fall speed picks soft/hard; `stomp` = hard | Feet | BFCM Soft/Hard Landing |
| Sketchy landing | Wobble: arms windmill, torso pitches past and back, one hand touches down | `landSketchy`, 0.6 s | Feet | BFCM Soft/Hard Hit |
| Rail grind | 50-50 (board along the rail): knees bent, arms out, small balance sway driven by a spring. Boardslide (board across): hips square to the rail, shoulders counter-rotated, arms out. Nose/tail press: weight over one end, other leg extended. Switch-ups hop 0.25 s and mirror | `railStart` picks the grind from `railGrindName`; `railSwitch`; exit clip 0.3 s at `railEnd` | Feet | BFCM 50-50, Boardslide, Noseslide, Enter/Exit |
| Butter / press | Lean over the nose or tail, other leg extended, arms counterbalance, pivots follow `butterYaw` | `manualing` | Feet | BFCM Manual/Nose Manual |
| Pipe | Wall ride: lean into the wall, look up at the lip; air as above | `mode === 'pipe'` | Feet | |
| Crash / recovery | Section 7.1 | | | |
| Celebration | Upper-body clip while riding (fist pump, point, character signature); full clip at the finish with a hockey stop | `trickLanded` above a points threshold, `finish` | Feet | BFCM Slow Stop/Brake |

### 6.2 Skis (facing forward, poles in hand)

Toy skiers get poles again: a pole pair rigid to the hand bones, part of the ski vehicle model or a tiny shared mesh.

| State | Pose and motion | Drivers, timing | IK | Ref |
|---|---|---|---|---|
| Idle | Leaning on the poles, small bounce, head looks around | < 3 m/s | Feet to bindings, pole tips to snow | |
| Ride | Athletic stance: ankles and knees flexed 30, hands forward at hip width, poles angled back | | Feet, hands from pose | |
| Carve | Angulation: hips inside the turn, upper body level and facing downhill, outside leg long, inside leg short; pole plant at each edge change (inside hand flicks forward, tip touches, 0.25 s) | `edge`; plant on edge sign change | Feet; pole tip to the snow at plant | PR #6 7.4 |
| Tuck (egg) | Chest on thighs, hands together in front of the face, poles under the arms, back flat | `tucking` | Feet | SSX tuck |
| Pop | Poles swing back, extend, knees pull up | `pop` | | |
| Air | Skis together, poles out like wings, spins led by the arms | | Feet | |
| Grabs | Mute (hand to the outside of the ski), Safety (hand to the side under the boot), Screamin Seamen (legs straight out in front, arms spread), Daffy (one ski forward, one back), Tail Cross (skis crossed in an X behind) | Intro/hold/outro as the board | Hand to grab point; per-ski feet (skis follow feet) | `tricks.js` ski list |
| Landing | As the board, poles out for balance; hard landing plants both poles | | Feet | |
| Rail | Skis across the rail sliding sideways, upper body facing down the line, arms out | | Feet | |
| Crash | "Yard sale" toy version: skis cross, faceplant, poles fly up (they stay attached) | Section 7.1 | | |
| Celebration | Pole raised overhead, or both poles crossed | | | |

### 6.3 MTB (standing attack position, not seated)

| State | Pose and motion | Drivers, timing | IK | Ref |
|---|---|---|---|---|
| Idle | Seated, one foot down, leaning on the bars | < 3 m/s | Hands to grips, one foot on the ground | |
| Ride (attack) | Standing on level pedals, knees 45 and elbows 60 bent and out, hips back over the saddle, chin over the stem | Bump bob from speed; suspension compress shares the absorb spring | Feet to pedals, hands to grips | Descenders, PR #6 7.4 |
| Pedal | Seated or standing pedalling: crank turns, legs follow by IK | PR #6 pedal ticks, or speed < 10 m/s on climbs | Feet to pedals on the rotating crank | |
| Corner | Bike leans more than the rider: bike roll `-edge x 0.55`, rider counter-leans, outside pedal down, inside elbow out | `edge` | Feet, hands | PR #6 7.4 |
| Speed tuck | Chest low to the bars, elbows out, knees in | tuck/boost | | |
| Pump / preload | Compress arms and legs into the bike, extend at the pump | `bikePump`, `crouchCharge` | | Descenders |
| Air | Neutral: legs and arms soft; whip: bike yaws under the rider and back, rider counter-rotates; tabletop: bike laid flat sideways | `spinDeg`, `whip` | Feet and hands stay on | `tricks.js` bike list |
| Tricks | Superman (legs off the pedals stretched back), No-hander (arms spread, knees grip the seat), Tailwhip (frame spins around the steerer under the rider), Moto Whip, Tabletop | Intro/hold/outro | Hands to grips except No-hander; feet off for Superman | |
| Landing | Arms and legs absorb, suspension compresses; pump-perfect shows a sharp extend | `landClean`, `bikePump` | | |
| Manual | Hips far back, arms straight, front wheel up | `manualing` | | |
| Rail | Peg grind: bike on the rail, standing balance | | | |
| Crash | Over the bars: rider flies forward and tumbles, bike tumbles on its own short path, then rider remounts | Section 7.1 | | MotoGP |
| Celebration | One hand off the bars fist pump; wheelie at the finish | | | |

### 6.4 Wingsuit

Flight poses follow real flying: flat glide with arms open and in line, head-shoulders-hips-toes on one line; dive =
arms swept back toward the hips, legs closer; flare = chin up, chest arched, knees bent, everything wide.

| State | Pose and motion | Drivers, timing | Ref |
|---|---|---|---|
| Exit / launch | Dive off the lip: arms swept back, head down 0.3 s, then open to glide over 0.4 s | `airStart` with wingsuit | Steep, skydivemag |
| Glide | Arms about 83 degrees out, swept back about 7 degrees, elbows straight; legs spread about 17 degrees each, knees straight; slight chest arch, head up looking ahead | `wingPitch` around 0 | skydivemag "dive better" |
| Dive | Arms swept back to about 40 degrees, legs together, head down in line with the spine | `wingPitch` < 0 | |
| Flare | Arms forward and wide, chest up, chin up, knees bent, legs wide | `wingPitch` > 0, `wingFlare` burst | skydivemag "4 key skills" |
| Bank | Inside shoulder dips, outside arm up, hips twist, head looks into the turn | `wingBank` / steer | |
| Tricks | AERO ROLL (barrel roll, arms half tucked then open), KNIFE EDGE (90 degree bank, top arm up), SKY FLARE (big flare spread), COBRA DIVE (head-down tuck then snap open) | Intro/hold/outro | `tricks.js` wing list |
| Proximity | Tighter, flatter glide, membrane flutter up | proximity event | |
| Land / swap | Flare, legs swing down, two run-out steps while the suit folds, then the vehicle swap | `landClean` with `wing: true`, ground auto-swap (`game.js` 375) | |
| Crash | Spin-out tumble, membrane flapping | Section 7.1 | |
| Membrane | Skinned; billow and trailing-edge flutter in the vertex shader from speed (section 9) | speed, `wingFlareBurstT` | |

---

## 7. Shared moments

### 7.1 Crash and recovery (no physics engine)

- **Bail (decided: scripted tumble):** on `wipeout`, pick the vehicle's own bail clip from the impact (board: faceplant
  or backslam; skis: yard sale; MTB: over the bars with the bike tumbling separately; wingsuit: spin-out). The root (`rotPivot`) gets a simple damped tumble: initial angular velocity from speed and impact
  direction, ground friction, one or two bounces, all render-only, ending face-down or on the back by 0.6 s.
- **Flail:** limbs get spring impulses on each bounce (arms and legs flop), accessory bones whip. The visor shows `cross`
  eyes, then `sleepy`.
- **Get-up:** at 0.6 s, a 0.35 s get-up clip (push off the snow, hop back onto the board/skis/bike) blending into the
  ride pose by the time `wipeoutT` ends (0.85 s). The MTB bike tumbles on its own path and the rider remounts.
- **Camera:** a low, shakier crash framing for 0.5 s sells it cheaply (MotoGP lesson); a seam with the camera owner.
- **Option for later (C3):** a tiny Verlet ragdoll (19 particles, distance constraints, ground plane) for the local
  rider only, about 0.05 ms. Not in the first pass.

### 7.2 Celebrations

- While riding: upper-body clips of 0.6 to 0.9 s (fist pump, point at the camera, character signature) after a
  `trickLanded` worth at least 1,500 points or a `perfectSwap`, at most once every 6 s, never during a trick or within
  0.3 s of a predicted landing.
- Finish line (needs PR #8's finish): full-body signature celebration after a hockey stop, 1.5 to 2 s.
- Lobby: the character's idle, then its signature celebration on outfit change or "Drop in".

### 7.3 Faces

The visor screen has 20 expressions and nothing drives them. Map events: `happy` on clean landing, `star` on big
tricks, `angry` when shoved or overtaken, `cross` then `sleepy` on a wipeout, `heart` when drafting, `wink` in a
celebration, each character's default the rest of the time, blink every 3 to 6 s. Cost: one uniform per rider.

### 7.4 Idle and lobby

Stand idle (no vehicle) and on-vehicle idle loops of 6 to 10 s with 2 random fidgets per character. The lobby uses the
same animator with a `lobby` state, so the turntable rider breathes, looks around and celebrates.

---

## 8. Personality per character (shared base rig)

A style profile per theme in `personality.js`: stance (regular/goofy), looseness (spring stiffness on arms and head),
idle fidgets, grab style (tweak amount, preferred free-arm pose), landing style, celebration clip, expression set,
accessory bone setup. Everything else is shared.

| Character | Stance, style | Signature moments | Accessory bones |
|---|---|---|---|
| Super Shred (caped hero) | Regular, proud upright posture, chest out | Hero fist-forward "flying" pose in big air; landing on one knee with a fist down; cape billows with speed | Cape on `acc0` (torso) |
| Samurai | Goofy, low and still, minimal arm motion (tight springs) | Celebration: a bow, then a sword-draw stance; grabs held very still, "iai" snap on release | Haori tails or topknot on `acc0` |
| Rawr (dino onesie) | Regular, bouncy, loose arms, little T-rex arms in idle | Roar with claws up; stomping landing | Tail on `acc0` (hips) |
| Shark | Goofy, aggressive forward lean | "Chomp" with both arms like jaws | Dorsal fin wobble (optional) |
| Bass Drop (speaker DJ) | Regular, head-bob idle on a beat | Headphone hand and fist pump to the beat | none |
| Rainbow Unicorn | Regular, light and floaty, wide arms | Twirl with a sparkle trail | Mane on `acc0` |
| Pirate Captain | Goofy, wide stance, one hand on the hip | Telescope salute, "arr" lean | Coat tails on `acc0` |
| Yeti | Regular, heavy, slow springs, big landings | Chest beat | none |
| Retro TV | Regular, stiff robot-ish moves (step interpolation on idle) | Robot dance, screen flicker | Antennae on `acc0` (optional) |
| Flame Puffer | Goofy, flexing, puffed chest | Double biceps flex | none |

Accessory bones are only skinned in the pieces that need them (cape, tail, mane, coat); the others ignore them.

---

## 9. The wingsuit membrane: bug and fix

### 9.1 What's wrong (`baseline/wingsuit-today-*.png`)

- The membrane is `public/assets/vehicles/wingsuit.glb` (`tools/models/vehicles/wingsuit.mjs`): a **rigid** arm wing per
  side whose root runs shoulder (y 1.38) to **hip** (y 0.62) and whose tip sits at x 1.0, plus a small leg wing between
  the legs that ends at the ankles of the **old, taller rider**. It never reaches from the arms to the legs.
- It lives in `modular.vehicleSlot` and is placed by `modularRoot` (prone at y 0.88, z 0.35, pitch -0.46 pi), while the
  toy body follows `bodyGroup` (y 0.90, z 0.78, pitch -0.48 pi) and its own arm and leg angles. So with toy riders the
  wing floats over the arms, the tips stick out past the gloves, the leg wing is buried in the trousers, and nothing
  moves when the arms or legs move.
- The procedural fallback wing in `rider.js` does go shoulder to wrist to ankle, but it is also rigid on the torso, and
  the toy controller hides it.
- On the ground with the wingsuit, the wings stay open.

### 9.2 The fix

1. **A skinned membrane on the shared rig** (`proto/wing-membrane.mjs`, about 200 lines):
   - Per side, a Coons patch with four edges built from bone points in the bind pose: leading edge armpit, shoulder,
     elbow, wrist (bones `torso`, `armX`, `elbowX`; the hand bone after skeleton v2); leg edge hip, knee, ankle
     (`hips`, `hipX`, `kneeX`; the foot bone after v2); side seam armpit to hip (`torso`, `hips`); free trailing edge
     wrist to ankle with a shallow scallop.
   - A tail wing: a patch between the legs, crotch to both ankles, with a scalloped free edge.
   - **Skin weights use the same Coons blend as the positions:** each edge carries one or two bones, the inside blends
     the four edges, top 4 influences, renormalised. Linear blend skinning then moves the edges exactly with the limbs
     and interpolates the inside, so the fabric always spans arm to leg, opens when the arms spread, and folds when they
     come down.
   - Two-sided (front and back copies with flipped winding), so it can use a single-sided material.
   - 832 triangles, 522 vertices in the prototype (10 x 8 per arm wing, 8 x 6 tail).
2. **A proper flight pose** (section 6.4): arms about 83 degrees out instead of 62, legs spread. The prototype's
   `wingpose=2` override shows it.
3. **Runtime:** a second `SkinnedMesh` sharing the rider's skeleton and the palette material (the membrane gets its own
   palette rows: three wing colours from the character's top piece by default, choice C4). Visible only while the
   vehicle is the wingsuit and in the air; folds by itself on launch and landing. +1 draw call only while flying (or
   merged into the body for the duration of a flight if draws get tight).
4. **The old `wingsuit.glb` keeps only the jet pack**, re-parented to the torso bone (rigid), with the flames. The arm and
   leg wing meshes are deleted from `wingsuit.mjs`. The legacy non-toy rider keeps its old wings untouched.
5. **Billow and flutter in the vertex shader** (`onBeforeCompile` on the membrane material): a `wingUV` attribute gives
   each vertex its place in the patch; sag along the normal grows with speed and toward the middle of the patch, and the
   trailing edge flutters with a sine of time x speed. No CPU cost.
6. **Remote riders:** the membrane is included when T2 wingsuit archetypes are baked (`bakePosedGeometry`), so the pack
   shows proper wings too.

### 9.3 Prototype result (already rendered)

`proto/wingsuit-membrane-before-after.png`: top row today, bottom row the prototype with the new flight pose, in glide,
chase view, dive, flare, bank and underside. The fabric now runs from each glove down to the ankle and between the legs.
`proto/wingsuit-membrane-characters.png`: the same on Super Shred (the cape lies over the back, which the cape bone will
animate) and Samurai. The prototype membrane uses a stand-in striped texture and hides the pack; production uses
palette colours and keeps the pack.

A numeric check in the prototype: the skinned leading-edge corner lands exactly on the wrist in the flight pose
(`[-0.831, 21.270, -0.474]` vs wrist `[-0.831, 21.262, -0.474]`; the 8 mm is the half-thickness offset of the two-sided
sheet, scaled by the rider's 1.24 root scale).

### 9.4 How to verify (gates for Phase 1)

1. **Edge test (`tests/wing-membrane.test.mjs`, `node --test`, no browser):** pose the rig with plain matrix maths
   (`toyBindWorld` style) in 12 poses (glide, dive, flare, bank both ways, launch, landing fold, arms down, each AERO
   ROLL key) and skin the membrane on the CPU. Pass: every leading-edge vertex within 1 mm (plus the sheet half-thickness) of the arm bone
   segment, every leg-edge vertex likewise of the leg segment, the side seam of the torso line, no NaN, all weights
   non-negative and summing to 1.
2. **Coverage test (harness, render):** render the membrane alone with an ID colour from the top in glide, dive and
   flare at 256 px. Pass: membrane pixels cover at least 80% of the polygon wrist-shoulder-hip-ankle (per side) and at
   least 70% of the crotch-ankle-ankle triangle.
3. **Pose sheets (render):** `rider-poses.html?toy=1&membrane=1&shots=wing_air:top,wing_air:chase,wing_dive:top,
   wing_flare:top,wing_bank:chase,wing_air:under` for all 10 characters, before and after, attached to the PR. A visual
   critic checks: fabric reaches arms and legs, no gaps at the armpit or crotch, no fabric through the helmet or
   through the jet pack, the pack sits on the back.
4. **Motion strip (render):** a 12-frame strip of launch, glide to dive to flare, bank and landing fold, checking the
   membrane folds and opens smoothly and never shows on the ground.
5. **Phone check:** fly the Rift on a phone with `?toy=1`; the person confirms "the membrane goes between the arms and
   legs".

---

## 10. Sixty-four players: LOD

Tiers follow PR #3 section 6 (WS9 owns the remote-rider renderer; this plan provides the animation for it).

| Tier | Who | Animation | Cost target |
|---|---|---|---|
| T0 local | The player | Full stack: base, clips, springs, IK, accessories, face, membrane shader | 0.25 ms mobile, 0.06 ms desktop |
| T1 hero | Nearest 6 to 8 within 45 m, humans first | `animLite`: base + event clips + face; IK for feet only within 20 m; springs on hips and head only; half-rate pose evaluation beyond 20 m (interpolated) | 0.04 ms per rider |
| T2 pack | Others within 220 m | No skeleton. Pre-posed meshes baked at load per vehicle x pose (board ride, board air, ski ride, ski tuck, ski air, bike ride, bike air, wing glide, wing dive: 9 archetypes x 1.5k triangles) with `bakePosedGeometry`, picked per instance; lean and bank by instance matrix | Matrix only, inside WS9's 0.6 ms |
| T3 impostor | 220 to 600 m | Atlas frames from the T2 archetypes (WS9) | |

- **Stance for everyone:** bots and remote riders on a board ride sideways like the player (today they face forward),
  through the same rig at T1 and through the sideways board archetypes at T2 and T3.
- **Bots** are local: their animator inputs come from the bot record (vehicle, mode, `vu`, `h`, `downedT`, and the new
  bot brain's events from PR #9: grabs, sketchy landings, wipeouts).
- **Remote humans** send 15 Hz state with no mode, grab or trick data. Proposal (seam with the netcode owner): one extra
  small integer per rider in the snapshot, `anim = mode (3 bits) | grab pose id (3) | grind id (3) | landed/sketchy/
  wipeout pulse bits (3)`, plus spin and flip angles quantised to 8 bits each. Old clients ignore the extra fields.
  Until it lands, T1 infers air/ground from `h` and plays a generic air pose.
- **Toy riders on T1** need one skinned body per T1 rider (2 draws with the face); WS9's T1 budget is 2 draws each.

---

## 11. Verification

### 11.1 Pose sheet harness (`tools/preview/rider-poses.html`, added in this PR)

- Today it drives the real `RiderRig.update()` with a stub `game` across 25 states and 8 camera views. In Phase 2 it
  gains `anim=2`, all new states (one per row of section 6), a timeline mode (N frames of a clip or a scripted event
  sequence into one strip, like the BFCM timeline renders), a silhouette mode, and every character.
- Each phase attaches before/after sheets per vehicle to its PR, and keeps a golden set in
  `plans/rider-animation/sheets/` that later PRs diff against.
- **Blender sheets** (`render_sheets.py`): for every clip, a timing strip (8 to 12 frames, side and chase views) of the
  toy character on its vehicle, rendered in Blender straight from the authoring scene, so clips are reviewed before they
  reach the game. The browser harness then renders the same clips in-game; both strips go in the PR.
- **"Different per vehicle" sheet:** one grid with a row per vehicle and a column per moment (ride, turn, tuck, pop,
  air, land, sketchy, crash, rail, celebrate). Silhouettes in the same column must differ (IoU below 0.8). This is the
  check for "they all move the same".

### 11.2 Tests (`node --test`, every commit)

- `anim-pose.test.mjs`: blend, mirror (mirror twice = identity), masks, clip sampling at keys, C0 continuity at
  crossfades.
- `anim-ik.test.mjs`: reach, pole direction, soft limit; feet within 1.5 cm of bindings and hands within 2 cm of grips
  across a sweep of edge, crouch and speed for each vehicle (rig maths only, no browser).
- `anim-states.test.mjs`: replays a recorded 60 s event stream per vehicle (from a headless `ApexGame` run like
  `tools/bots/race-baseline.mjs`) through the animator: no joint above 12 rad/s outside clips, no direction flicker,
  same-frame response to `pop` and `grabStart`, landing absorb depth and timing within the section 4 targets.
- `wing-membrane.test.mjs`: section 9.4.1.
- `anim-perf.test.mjs`: zero allocations per frame (heap delta over 10,000 updates), node bench of the animator.

### 11.3 Critic

A visual critic pass per vehicle on the pose sheets, rubric weights: readability as a 64 px silhouette (30), weight and
contact (25), appeal and character (25), continuity across the timing strip (20). Pass at 8/10, same loop as the other
plans (`aaa-visual/plan/CRITIC.md`).

### 11.4 Phone

`?toy=1&anim=2` on a mid-range phone: one run per vehicle, plus the Rift for the wingsuit. The person judges "janky or
not". The perf overlay shows the animator's ms.

---

## 12. Seams with other threads

- **PR #2 toy riders / models:** skeleton v2 re-export (wrist, ankle, accessory weights), the jet pack split out of
  `wingsuit.mjs`, ski poles for toys, palette rows for the membrane. Done inside this work, in the same scripts.
- **PR #3/#4 visual overhaul, WS9:** T1/T2/T3 animation hooks (section 10); the crash camera framing; WS10 effects can
  key snow spray and hand-drag spray off the animator's contact events.
- **PR #6 handling:** reads its fields; its own `rider.js` lean patch is superseded by the animator once both land
  (merge order: PR #6 first, then Phase 2 takes its lean values as base-layer drivers).
- **PR #7 course:** kicker lip positions for anticipation; rail geometry for grind facing.
- **PR #8/#9 bots:** bot events into the animator; the finish line for celebrations.
- **Netcode:** the optional `anim` snapshot field (section 10).

---

## 13. Decisions (answered by the person on 2026-11-30)

| # | Question | Decision |
|---|---|---|
| C1 | How clips are authored | **Blender.** Clips keyed in Blender on the shared rig (scripted, openable `.blend`), exported per vehicle, packed for runtime (section 5.4). The in-browser pose editor is dropped; the browser harness stays for in-game checks |
| C2 | Skeleton | **Add the bones needed:** chest, wrists, ankles, root, two accessory bones (11 to 19), plus vehicle rigs (section 5.3) |
| C3 | Crashes | **Scripted tumble:** authored bail clips per vehicle + root tumble + limb springs (section 7.1). No ragdoll engine |
| C4 | Wingsuit colours | **Each character's colours** for the membrane; the jet pack stays the shared design |
| C5 | Rollout | **Behind `?anim=2`** first, default later once the person signs off on a phone |

Still open, no answer needed to start: whether characters mix regular and goofy stances (the plan assumes a mix by
personality, section 8).

---

## 14. Work order

| Phase | Work | Gate |
|---|---|---|
| 1 | **Wingsuit membrane** (section 9): membrane module from the prototype, new flight pose in `rider.js` (toy only), pack-only `wingsuit.glb`, palette rows, billow shader, fold on the ground | Section 9.4 gates 1 to 4; the person's phone check |
| 2 | Foundation: Blender authoring rig (`rig.py`, IK controls), `export.py`, `pack-clips.mjs`, Blender sheet renderer; `src/render/anim/` pose, clip player, springs, `stateFromGame`, harness `anim=2` | Round-trip test (Blender angles vs game joints under 0.05 degrees); tests green |
| 3 | Skeleton v2 + vehicle rigs + IK: rider bones, Blender weights, re-export of the 40 parts, vehicle skeletons (board flex, two skis and poles, bike wheels/fork/crank/swingarm), foot and hand IK | Contact tests; sheets show flat boots, separate skis, turning wheels, hands on grips |
| 4 | Base locomotion for all 4 vehicles, each its own clips: idle, ride, carve, tuck, pedal; the sideways snowboard stance with the head down the hill | Section 4 targets; side-by-side sheet of the 4 vehicles' ride/carve/tuck shows 12 distinct poses; critic pass; the person's phone check of `?anim=2` |
| 5 | Air, per vehicle (own pop, air, landing clips for each of the 4): pop, air, grabs (all 20 grabs on 5 pose ids + wing tricks), über, landing soft/hard/sketchy, anticipation | Landing timing tests; critic pass on air sheets and timing strips |
| 6 | Rail, butter/manual, pipe | Critic pass |
| 7 | Crash and recovery, crash camera seam | No snap at recovery (C0 test); critic on strips |
| 8 | Personality: 10 style profiles, signature celebrations, accessory springs, faces, lobby | Blind character test (section 4) |
| 9 | LOD: `animLite` for T1, T2 baked archetypes incl. membrane and sideways board stance for bots and remote riders, bot events, optional net field | 63-rider bench within budget; `pack63` shot |
| 10 | Polish loop with the person on a phone | Person's sign-off |

Phase 1 can start immediately and ship on its own. Phases 2 to 4 are the core; 5 to 8 can run in parallel once 4 is in.

---

## 15. Risks

- **Linear blend skinning collapse** if the membrane is pushed to extreme poses (arms behind the back). Mitigation: the
  edge test covers the trick poses; if needed, add mid-patch helper weights or switch the membrane to a vertex-shader
  Coons patch fed by 7 bone points (same look, no skin weights).
- **Toy proportions limit poses:** the big helmet blocks deep tucks and the short arms barely reach the board. Grab
  clips move the board to the hand more than the hand to the board (as BFCM does), and the Blender authoring rig shows hand-to-board contact live.
- **Blender in the toolchain:** authoring needs Blender (4.x, run headless from scripts) on the machine that changes
  clips; the game only loads the packed output, so players and CI without Blender are unaffected. Clips stay
  scriptable (`clips/*.py` plus specs), so changes are reviewable as text, and the round-trip test catches an Euler or
  axis mix-up (both bit the prototype: wrong Euler order gave 40 degrees of error, a looping mixer 20 degrees on the
  last key).
- **Clip count:** about 112 vehicle clips plus 10 celebrations is a lot of keying. Mitigations: mirrored switch/goofy
  variants are generated, not authored; grabs share an intro/hold/outro template per vehicle; the critic pass ranks
  which clips matter most so the first playable set (ride, carve, tuck, pop, land soft/hard, bail per vehicle) comes first.
- **Re-export churn:** skeleton v2 touches all 40 toy parts. The scripts are deterministic; the sheet-compare tool
  (`tools/models/toy/sheet_compare.py`) re-checks silhouettes.
- **Over-animation hurts control:** every player action responds on the same frame; celebrations are upper-body only and
  never during tricks.
- **PR #6 merge order** on `rider.js`: the animator takes over the pose block after PR #6 merges; until then it reads
  fields defensively.
- **Netcode change** for remote anim state is optional; without it, remote humans show only ground/air/wipeout.
