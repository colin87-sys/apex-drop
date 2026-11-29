# Research notes: rider animation and poses

Status per source: **READ** (page read, used), **THIN** (read, little relevant), **FAILED** (no usable content),
**PRIOR** (general knowledge, not re-checked in this session; treat as a lead, not a citation).

## Games and techniques

| Source | Status | Notes used in the plan |
|---|---|---|
| [Xsens case study: Ubisoft Riders Republic](https://www.xsens.com/resources/cases/ubisoft-hits-the-slopes-for-the-riders-republic-with-xsens-mvn-suits) | READ | Inertial mocap because optical capture is hard on snow; mocap plus keyframing; captured "every takeoff, landing, and rail trick"; "a lot of different rotations in the air: spins, flips, and combined rotations"; also used for emotes. Takeaway: separate takeoff, landing and rail clips; emotes as short clips |
| [GRAIL devlog: how the procedural animation of the skateboarder works](https://upakai.itch.io/grail/devlog/734501/how-the-procedural-animation-of-the-skateboarder-works) | READ | "Entirely procedurally animated"; FABRIK leg IK with feet parented to the board ("when the board moves, the legs bend"); IK magnets for knees and elbows; Verlet particles for arms and torso give lag and overshoot; a spring on pelvis height for jump and landing bob; lean driven by physics state and input |
| [Game Informer: EA carves up a world of mountains in SSX (2011)](https://gameinformer.com/games/ssx/b/xbox360/archive/2011/04/06/ea-carves-up-a-world-of-mountains-in-ssx) | READ | "The trick system of the past was 100 percent animation based"; moved to physics rotation on any axis (code from Fight Night Round 4), grabs layered on top; wingsuit glides for points |
| [PC Gamer: 10 terrible things that happened to me in the Steep beta](https://www.pcgamer.com/10-terrible-things-that-happened-to-me-in-the-steep-beta/) | THIN | Wingsuit exits need you at the very edge or you belly-flop; ragdoll crashes ("like a cartoon coyote") are part of the comedy. Page partly truncated |
| [Red Bull: Steep interview](https://www.redbull.com/al-sq/steep-snowbaord-game-ubisoft-interview) | FAILED | Empty page shell |
| [Red Bull: Descenders interview](https://www.redbull.com/us-en/descenders-interview) | READ | Months on physics first; stunts are "more about combining motions than hitting button combinations"; pumping, scrubs, whips, wheelies, stoppies |
| [Game Developer: 8 tips for animating active ragdolls](https://gamedeveloper.com/design/8-tips-for-animating-active-ragdolls) | READ | Impulses cover most cases; puppet setup (physical torso, IK limbs) is easiest to tune; too much drag looks stiff, too little looks like a doll. Informs the "spring flail + root tumble" bail instead of a full ragdoll |
| [Shawn Hargreaves: MotoGP crash camera](https://www.shawnhargreaves.com/blog/motogp-crash-camera.html) | READ | Crash physics treated the rider as "a simple sphere", with "many short animation clips" to make limbs flop; a low, jittery "Blair Witch Cam" made crashes look "far more dynamic" without new animation; when clips ran out the camera switched to the bike. Informs section 7.1 |
| [Skydive Mag: Dive better to fly faster](https://www.skydivemag.com/new/dive-better-to-fly-faster/) | READ | Flat glide: "Arms fully open and aligned with the body", head, shoulders, hips and toes on one line; the slow "floaty" pose is head forward, flat chest, hips high, bent knees; closing the arms kills speed |
| [Skydive Mag: 4 key wingsuit skills](https://www.skydivemag.com/new/4-key-wingsuit-skills/) | READ | Exit like "diving into a wave"; flare/deploy: "Chin up", "Slight chest arch", "Knees bent", "Legs symmetrical"; spin recovery: arch, look at the ground, dive |
| [Wikipedia: Wingsuit flying](https://en.wikipedia.org/wiki/Wingsuit_flying) | THIN | "Fabric wings between the arms and torso and between the legs"; "two arm wings and one leg wing"; control by body position and wing tension |
| [three.js forum: Versant, skiing with hand-solved kinematics](https://discourse.threejs.org/t/versant-skiing-in-the-alpine-procedural-terrain-hand-solved-kinematics-no-authored-animations/93995) | READ | Fully procedural skier: legs solved back from the feet, "one law of cosines per leg, per frame"; each ski sampled along its length and pitched to the terrain (tips and tails are the failure cases); pole plants are a separate hand-to-snow constraint; snowplow flips to parallel across the fall line; hop with landing absorb. Informs ski foot IK and pole plants (section 6.2) |
| [REI: mountain bike jumping](https://www.rei.com/learn/expert-advice/mountain-biking-jumping.html) | READ | Takeoff: "compress from the hips and keep your chest up", then stand up fast as the front wheel leaves; extending early wastes the preload; manual = "preload and punch" with straight arms, hips low over the rear wheel; landing: "stretch out" arms and legs to absorb. Used for MTB pop and land clips (section 6.3) |
| [BikeRadar: how to jump a mountain bike](https://www.bikeradar.com/advice/skills/how-to-jump-a-mountain-bike) | READ | Attack position: standing, pedals level, weight central over both wheels; weight shifts from hands to feet just past halfway up the lip; head and core follow "a smooth arc", pushing with elbows, knees and ankles; land both wheels together, pedals flat. Used in section 6.3 |
| [Jones Snowboards: carving 101](https://www.jonessnowboards.com/pages/carving-101-stance-and-turns-tips-from-jeremy-jones) | READ | Positive-positive (or duck) stance; wider is more stable; turn start: roll onto the edge, weight on the front foot; chest forward, shoulders square to the fall line; toe turns rotate against the travel, heel turns with it; apex: bend knees and ankles "without folding at the waist"; exit: weight drifts to the back foot. Used for the carve clips (section 6.1) |
| [REI: how to snowboard](https://www.rei.com/learn/expert-advice/how-to-snowboard.html) | READ | Knees and ankles flexed, knees over the toes, shoulders and hips in line with the board, arms relaxed; heelside like "sitting in a chair"; no standing tall in traverses. Used for the sideways stance (section 6.1) |
| [NBC Olympics: freestyle skiing glossary](https://www.nbcolympics.com/news/freestyle-skiing-101-glossary) | READ | Pop = the extension at the end of the jump; tuck = knees up to 90 degrees, pike = bent at the waist with legs straight, layout = fully extended; good takeoff has knees, hips and arms fully extended; safety grab = outside of the ski under the binding. Used for ski air shapes (section 6.2) |
| [80.lv: ski open-world game for mobile](https://80.lv/articles/developing-a-ski-open-world-game-for-mobile) | THIN | No rider pose detail; realism in control "made the game feel random and annoying", so they settled on a middle way. Supports "readable over realistic" |
| [80.lv: Lonely Mountains low-poly bike](https://80.lv/articles/lonely-mountains-low-poly-bike-madness) | THIN | Only "custom bike physics" for tight controls; no pose or crash detail |
| [Gamereactor: crashing in Lonely Mountains: Downhill](https://www.gamereactor.eu/crashing-is-part-of-the-game-in-lonely-mountains-downhill) | THIN | "Crashing is part of the game", shown as comical physics; video only, no animation detail |
| [Red Bull: safety grab on skis](https://www.redbull.com/us-en/how-to-safety-grab-on-skis) | FAILED | Empty page shell |
| Riders Republic, SSX Tricky/3/2012, Steep, Shredders, Grand Mountain Adventure (play knowledge) | PRIOR | Grab intros pull the board to the hand; über/signature tricks are deliberately cartoonish; bails are quick to recover from (Riders Republic lets you rewind or respawn); wingsuit flight poses switch between glide, dive and flare; mobile titles keep riders simple and readable from a high chase camera |

## BFCM Skate clip analysis (bfcm.shopify.com/skate)

Method: loaded the page in headless Chromium and listed the `.glb` requests; downloaded the public `clips-*.glb`
(2.0 MB, `EXT_meshopt_compression`), `rider-*.glb`, one head, top, bottom, feet and the board; read the glTF JSON
header for clip names, durations, key counts and target bones; played clips on their rider with three.js
`AnimationMixer` to render key poses and measure hip height above the board over time. Nothing is copied into this
repo; renders are in the private project files (`rider-animation/`).

- 37 nodes: `Root`, `Hip`, `Spine1`, `Spine2`, `Chest`, `Neck`, `Head`, `Arm_Upper/Lower.L/R`, `Hand.L/R`,
  `Arm_IK.L/R`, `Hand_IK.L/R`, `Leg_Upper/Lower.L/R`, `foot.L/R`, `toe.L/R`, `Leg_IK.L/R`, `Leg_Target.L/R`, board bones
  `Board`, `Deck`, `Front_Bend`, `Center_Bend`, `Back_Bend`, `Front_Axle`, `Back_Axle`.
- 168 animations: 84 base + 84 `__switch` mirrors (plus `__turned` variants of slides). About 24 keys per second,
  `LINEAR` and `STEP` samplers, rotation and translation channels.
- Base clips with durations (s): Ride Idle 5.79, Stand Idle 9.46, Push 2.17, Slow Stop 0.83, Brake Frontside 0.67,
  Step Off 0.83, Jump on Board 1.25, Stand Pivot 1.46, Ollie 0.46, Kickflip 0.75, 360 Flip 0.79, Hardflip 0.79,
  Impossible 0.67, 360 Shuv 0.79, Varial Kickflip 0.75, Wallkick 0.38; grabs Method, Mute, Stalefish, Judo 0.71,
  Indy 0.93, Crossbone 0.77, Nose Grab 0.77, Tail Grab 0.77, Tuck Knee 0.73, Melon 0.80, each with Intro (0.30 to 0.47)
  and Outro (0.34 to 0.44); landings Soft 1 1.46, Soft 2 1.08, Hard 1 0.83, Hard 2 1.50; hits Soft 0.96, Hard 0.71;
  grinds 5-0 1.88, 50-50 1.83, Nose Grind 1.62, BS/FS Boardslide 2.04, BS/FS Bluntslide 1.62/1.83, BS/FS Noseslide
  1.62/1.42, BS/FS Darkslide 2.04 with Enter/Exit 0.46; manuals 2.75 and 2.62; Casper and Primo slides with Enter/Exit.
- Hip height above the board (ride idle about 0.93), sampled at 13 points per clip:
  - Ollie: 0.81, 0.80, 0.81, 0.84, 0.86, 0.86, 0.87, 0.85, 0.80, 0.77, 0.76, 0.73, 0.72
  - Soft Landing 1: 0.80, **0.58**, 0.77, 0.93, 0.93, 0.89, 0.88, 0.89, 0.91, 0.92, 0.93, 0.93, 0.93
  - Soft Landing 2: 0.80, **0.62**, 0.69, 0.80, 0.87, 0.90, 0.92, 0.93 ...
  - Hard Landing 1: 0.92, 0.77, 0.57, **0.49**, 0.49, 0.51, 0.55, 0.63, 0.71, 0.79, 0.86, 0.91, 0.93
  - Hard Landing 2: 1.02, 0.61, **0.50**, 0.62, 0.71, 0.80, 0.87, 0.91, 0.93 ...
  - Method Intro: 0.70, 0.70, 0.67, 0.60, 0.51, 0.43, 0.38, 0.34, 0.31, 0.29, 0.27, 0.26, 0.26 (board pulled up)
  - Method (hold): 0.25 to 0.27; Method Outro: 0.25, 0.27, 0.32, 0.41, 0.51, 0.59, 0.65, 0.68, 0.70 ...
  - Hard Hit: 0.62 rising to 0.93 over 0.71 s; Soft Hit: 0.91 to 0.93 wobble
- Visual notes from the key-pose renders: grabs bring the knees to the chest and throw the free arm wide; the head
  turns toward the landing; landings go deep with both arms out; idle has small weight shifts; nothing subtle.

## Measurements of our game (this session)

- `tools/preview/rider-poses.html?bench=1`: today's `RiderRig.update` 0.010 ms per call, matrices + skeleton 0.024 ms
  (4-core cloud VM, SwiftShader; JS cost only).
- Membrane prototype: 832 triangles, 522 vertices; skinned wrist corner lands on the wrist (8 mm = sheet half-thickness).
