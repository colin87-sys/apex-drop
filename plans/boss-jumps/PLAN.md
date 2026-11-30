# APEX DROP: boss jumps at every biome transition

This is the plan for **boss jumps** in APEX DROP: one big, authored, cinematic set-piece jump
at the end of every biome, which the player can see coming, prepare for, and get better at over
many races.

## 0. Status (audited 2026-11-30)

The first playable slice is built on `claude/project-thread-97ja4y` behind `?boss=1`. One jump,
TORII RUN, has been taken all the way to "looks and feels right" with the person. This plan was
audited against that jump and the code on 2026-11-30 and revised to match. `AUDIT.md` has the
findings and the evidence.

**Which file wins.** `TORII-TEMPLATE.md` records what the person approved on TORII RUN. This
revision folds it in. If the two still disagree somewhere, the template wins. `briefs/` holds
the build briefs, and a brief wins over this plan for the detail of its own jumps.

| | What | Where |
|---|---|---|
| Built | Nine ground jumps in the planner (1, 2, 4, 5, 6, 8, 9, 10, 12), each biome growing by its jump. The float launch, the tiers and bands, the tier rewards and the LEGEND boost. Five gap jumps you can fall into. The windup gauge, title card, letterbox and audio. The chase camera's windup reveal and boss air shot. Placeholder scenery for every jump | `src/sim/boss.js`, `planner.js`, `layout.js`, `game.js`, `src/render/camera.js`, `bossScenery.js` |
| Built and approved | TORII RUN: the steep kick, the pagoda height gauge, the perch that LEGEND lands on, GLB landmarks, the Fuji backdrop and the valley opening | `src/render/boss/landmarks/torii.js`, `japan.js`, `TORII-TEMPLATE.md` |
| Next | Shared prep, then Frost Park, The Rim and The Summit in parallel | `briefs/`, section 13 |
| Later | The Rift's wingsuit jumps (3, 7, 11). The chicken line. The boss pose and the Crown. The hero camera cut. Bots on boss jumps. The finish in the air and bullet time. The Boss Book and rewards. Neon variants | Section 13 |

Sections 1 and 2 are the person's brief and the research, unchanged. The research names jumps
that were cut later (STADIUM BOOTER, SKYHOOK, THE APEX TOWER, the helicopters): read those as
notes, not as the line-up. Sections 3 to 12 are the
design, marked where a part is not built yet. Section 13 is the work order.

Companion files:

| File | What it holds |
|---|---|
| `AUDIT.md` | The 2026-11-30 audit: what was checked, the measurements, what changed in this plan |
| `TORII-TEMPLATE.md` | What TORII RUN taught us, as a recipe for the other jumps |
| `briefs/` | Build briefs: shared prep, Frost Park, The Rim, The Summit, and the model prompt pack for the person |
| `../../tools/boss/fly.mjs` | Flies every built jump in the real sim on each vehicle and prints the tier, landing, apex, air time and launch angle. `--kick` tries a steep kick without editing the game |
| `boss-jumps.json`, `schematics.html`, `../../tools/boss/markers.mjs`, `../../tools/boss/boss-table.mjs` | **First plan, out of date** (old names, old sizes, 840 m borders). Shared prep regenerates or retires them. Do not size anything from them |

It builds on, and must stay consistent with, five open plans:

| Plan | PR | What this plan uses from it |
|---|---|---|
| Course redesign (`plans/course-redesign/PLAN.md`) | #7 | World-space air, landing grading, speed-solved launches, the `windup` beat and speed gauge, act templates, the planner, anchors, the Rift |
| Vehicle handling v2 (`plans/vehicle-handling/PLAN.md`) | #6 | Tuck, pedal and pump as speed tools, preload pop, no Nitro in the air for ground vehicles, per-vehicle camera, Android haptics, `WING_V2` flight |
| Bots and progression (`plans/bots-and-progression/PLAN.md`) | #8, #9 | Bot tiers and traits, bot Nitro economy, the finish line after whole biome cycles, Drop Points, goals, medals, the cosmetic reward catalogue |
| AAA visual overhaul, graffiti direction | #3, #4 | WS11 weather-front biome hand-offs, lazy per-biome streaming, the toon and ink pipeline, the neon lane colours, draw-call budgets, WS10 particles, WS9 rider LOD |
| Rider animation | #10 | Grab clips with intro, hold and outro; über poses; the screen face |

---

## 1. What the person asked for

From the person (coin), 2026-11-29:

> "There's this term called boss jumps in these games ... between every biome transition
> there's a boss jump, and there's just like something to work towards and something to
> look forward to and plan ... think about how cinematic it would be."

They shared a Descenders clip (two phone screenshots, NoMoreRobots on YouTube Shorts):

1. **The approach.** A rider on a dirt track runs dead straight between two rows of brightly
   painted houses. At the end of the track, a giant statue with outstretched arms stands on a
   plinth. The track points straight at it.
2. **The launch.** The rider has launched off a ramp and is level with the statue's head and
   shoulders, high above the whole village. They are doing a no-hander with both arms spread,
   mirroring the statue's pose. The rooftops, the trees and the horizon are spread out below.

So the goals are:

- **Something to look forward to.** The jump is visible and anticipated long before you reach it.
- **Something to plan for.** What you do before the jump (speed, Nitro, line, vehicle) decides
  how it goes.
- **Something to work towards.** Better outcomes take skill, and the game remembers them.
- **Cinematic.** The jump should feel like a movie moment, not like one more kicker.
- **At every biome transition.** There are four borders per cycle: alpine to canyon, canyon
  to chasm, chasm to sunset, and sunset back to alpine.

---

## 2. Research: what a boss jump is, and what makes one land

### 2.1 Where the term comes from: Descenders

"Boss jump" is Descenders' term (RageSquid, 2019). From the fan wiki, the community speed guide
and the Steam forums (sources at the end):

- **It ends a region.** A career run is a chain of tracks across a region map. "To complete a
  region, the player should navigate through the nodes to the Boss Jump node, and then
  complete that node." Completing the Highlands boss "will let the player progress to the next
  region", the Forest. The boss is the gate between worlds, which is exactly the person's
  "between every biome transition".
- **It repeats, and the repeats unlock the next world.** On the Grand Tour, the Forest is
  unlocked by finishing "the Highlands boss jump three times, each time completing the bonus
  objective", and so on for every region. Players meet the same boss many times and get to
  know it.
- **Each one has a speed window, and the community memorises it.** The fan speed guide lists a
  window per boss. Some examples: Highlands 66 to 73 km/h; Forest 75 to 82 to clear (68 to 73
  only lands you on top); Canyon 75 to 85, where "the run in and landing matters quite a lot";
  Peaks about 105 km/h for the full helicopter jump. Speed is the preparation.
- **Each one is a landmark spectacle.** A bridge with a train passing underneath, a
  helicopter, a pyramid with a ring of fire, a lava pit on the Volcano. Every boss is a
  picture, not only a ramp.
- **There are tiers and variants.** The same boss has outcomes of different sizes: land on
  top versus clear it, or jump the train versus clear the bridge. A "fire" node swaps in a
  harder variant (a ring of fire). Achievements reward the extreme line ("Are You Insane?":
  jump over the Peaks helicopter; "The Training Was Worth It": jump over the Highlands train and
  land it). They also make fun of the safe line: the Highlands boss lists a 1-point trick
  called "Chicken".
- **Failure costs, but doesn't end everything.** Bails cost lives. The run continues until
  you run out.

### 2.2 Other games and real big-air features

| Source | What it shows | What we take |
|---|---|---|
| Red Bull Hardline coverage ("The road gap is the 'Hollywood feature'", Red Bull, search result headline; the page body did not load) | Real downhill courses build one headline feature over something recognisable (a road), which is the shot every broadcast uses | Every boss jumps over or past a landmark that gives it scale |
| SSX 3, Big Air event (GameSpot preview) | Heats, scores tracked against named rivals before and after each heat, extra points for landing tricks, repeated tricks score less | Tiered scoring, rivals' results shown, repeats score less |
| SSX über system (Giant Bomb) | A meter filled by tricks unlocks über tricks that "look fantastic" and give "a huge point bonus", and the same meter is boost, so you choose between spending and saving | Saving Nitro for the windup is a real decision (section 8.3) |
| Trials Fusion (Xbox Wire, "11 insane moments") | Levels built around "really, really big jumps" in a "vast, rich desert vista", a drop of "something like 20 stories", generous checkpoints, unlimited retries | Big drops and vistas sell scale; failure must not feel cheap |
| Course redesign research (`plans/course-redesign/RESEARCH.md`) | Landings sloped downhill and matched to the descent angle; at our speeds, hang time comes from drop, not pop; build-up before the big hit | Boss landings are long, tiered and matched to the arc (section 6) |
| Handling research (`plans/vehicle-handling/PLAN.md` section 1) | SSX: tuck about +25 km/h and no boost in the air; Descenders mobile: pump and preload as flicks, no extra buttons | Tuck, pedal, pump and preload are the windup tools, with no new buttons |

### 2.3 What makes the clip cinematic (our reading of the two frames)

1. **Seen from far away.** The landmark towers over everything, so you know where the jump is
   long before you reach it.
2. **A corridor aims you at it.** Two rows of houses frame a dead-straight track, and the track
   points straight at the landmark. No steering decisions, just commitment.
3. **Scale reference in the air.** At the apex you are level with the statue's head. The
   landmark is a ruler for how high you went.
4. **The world spread out below.** Rooftops and the horizon under the rider sell altitude.
   That needs height, not only distance.
5. **A pose.** The no-hander with both arms spread mirrors the statue. A held, readable body
   shape at the apex is the photo.
6. **Music.** The clip is cut to music. The drop of the beat and the lip happen together.

### 2.4 The ingredients, as design rules

| Ingredient | Rule for APEX DROP |
|---|---|
| Anticipation | The landmark is visible from the start of the biome before it. A HUD chip counts down to it |
| Calm before | A calm, straight, steepening windup of about 3 s, with no other features (the course plan's `windup` beat, longer) |
| Preparation | Entry speed picks the tier. Speed comes from line, tuck, pedal, pump and saved Nitro. A perfect pop is needed for the top tier |
| Commitment | A clearly marked chicken line exists. Taking the boss is a choice |
| The moment | Real height (12 to 22 m above the lip), 2.7 to 4.7 s of air, a camera cut, letterbox, an audio drop, and the biome change happening around you in the air |
| Payoff | A tier stamp on landing, score, a medal that's remembered, cosmetics, and your tag on the landmark |
| Mastery | The four arenas and their 12 boss jumps are authored and identical in every race, so they can be learned |
| Fair failure | Rookie is safe. A bail costs time, never the race |

### 2.5 The jumps people rave about (research for the finale)

Asked by the person on 2026-11-30: which boss jumps and big jumps do people talk about most?

**Descenders.** From the fan wiki, achievement guides and Steam threads:

- **The Peaks helicopter jump is the most discussed.** It's the end of the main career. A ramp
  section hangs from a helicopter, and the biggest bonus in the boss set is "Are You Insane!?"
  (5,000 points) for jumping over the helicopter in mid-air. The wiki calls Peaks "one of the
  most difficult areas in the game", and a 2020 forum comment puts the final-boss achievement
  at about 20% of players.
- **The Volcano is the rarest.** It's a hidden fifth region, reached only by clearing every
  ring-of-fire variant in one run. The Peaks ramp "erupts in flames" to tell you that you made
  it. Players who got there said the jump itself was "pretty easy". The rarity, not the
  difficulty, made it famous.
- **The Highlands train and the Desert pyramid** are remembered for their set pieces: a moving
  train under the jump, and a pyramid you can land on top of (with a bonus for a 360 up
  there).
- **Canyon** is called the easiest: "essentially an ordinary jump over an abyss". A plain gap,
  however big, is the least memorable boss.
- We found no source for the statue jump in the person's clip. It looks like a community or
  later map rather than one of the main bosses.

**Real big jumps people rate as the greatest:**

| Moment | What it was | Why it's legendary |
|---|---|---|
| Kelly McGarry, Red Bull Rampage 2013 | Backflip over a 72 ft canyon gap | Over 200 million YouTube views, the People's Choice award |
| Cam Zink, Rampage 2010 and 2013 | A 360, then a backflip, off a giant wooden drop tower (the Oakley Sender) | Called "the world's highest 360 drop" and the highest backflip drop of its time. Crashed first, landed it on the second run, won |
| Kyle Strait, Rampage 2013 | A suicide no-hander off the same drop | Won the event with a pose (the clip's no-hander) |
| Danny Way, Great Wall of China, 2005 | A skateboard jump over a 61 ft gap from a mega ramp built at the wall | A first, with a broken foot. A world landmark under the jump |
| Robbie Maddison, 2009 and 2010 | Up a 96 ft ramp onto the Arc de Triomphe replica in Las Vegas, then off an 80 ft drop; a backflip over the raised Tower Bridge; 80 m over the Corinth Canal at about 120 km/h | Landmarks, live TV, "only one opportunity to get it right" |
| Candide Thovex | A D-spin 720 over Chad's Gap (a 120 ft void); a 173 ft overshoot off an arch jump in Tignes | The scale of the gap. The overshoot shows what happens when you're too fast |

**What the most loved jumps have in common:**

1. **Something you jump over that isn't the ground**: a helicopter, a train, a wall, a bridge,
   a monument. A plain gap (Descenders' Canyon) is forgettable.
2. **An optional, insane line** above the normal one ("Are You Insane!?", landing on the
   Arc de Triomphe). That's our LEGEND tier and Crown.
3. **A pose or a flip at the apex** (McGarry's flip, Strait's no-hander, the clip's arms-out
   pose). That's our boss pose.
4. **Rarity and build-up for the last one.** The Volcano is famous because few players reached
   it, and the Peaks ramp bursts into flames as the signal. Our finale should be visible all
   lap and announced.

### 2.6 Round two: the most awe-inspiring things to fly through, and what creates awe

Asked by the person on 2026-11-30: what are the top jumps ever done, what is traditionally
amazing to fly through, and what creates that sense of awe?

**The most famous wingsuit fly-throughs:**

| Flight | What it was | Why people remember it |
|---|---|---|
| Uli Emanuele, Lauterbrunnen, 2014 | A hole in a rock fin about 2 m wide | GoPro called it "possibly the most technical and difficult base jump ever". He says it's "the smallest hole ever flown through by anyone" |
| Jeb Corliss, Heaven's Gate (Tianmen Mountain), China, 2011 | A natural archway right through a mountain, about 30 m wide, flown at about 75 mph | A hole through a whole mountain, with the scale of the mountain around it. Red Bull-backed, on live TV in China. Flown again in 2023 |
| Jeb Corliss, "Flying Dagger", China, 2013 | A crack 18 m wide at the top, over 270 m tall | Corliss: "the single gnarliest thing I've ever done" |
| Jeb Corliss, the Crack, Walenstadt, Switzerland | A proximity line down a 5,000 ft cliff, past rock and trees at over 100 mph | Corliss: "like Luke Skywalker going through the tunnel to take out the Death Star" |
| Soul Flyers (Fugen and Reffet), Jungfrau, 2017 | Base jumped off a mountain and flew into the open side door of a moving plane | Called "a world first", after over 100 test flights. Titled "A Door in the Sky" |
| Red Bull Ultimate Aerial Obstacle Course, 2025 | Wingsuiters chased jets through a "painted sky tunnel" of smoke at over 200 km/h, threaded rings held by paramotor pilots, and flew through a drone formation 300 m up | Rider Dani Román: "It looks like a Mission Impossible movie, it's crazy!" |

**What players say about flying in games** (Riders Republic and Steep reviews, Reddit):

- The most praised thing is proximity: "weaving between rocky outcrops, trees and sometimes
  the ground only a hairs width away" (Riders Republic review). Steep's best-loved wingsuit run
  was "one of the narrowest corridors we've ever seen".
- The complaints are about collision that doesn't match what you see ("race-ruining bumps off
  invisible geometry", PC Gamer, via a summary) and about awkward stamina or slow-mode
  management near the ground.

**What research says creates awe:**

- **Vastness, plus something you have to make sense of.** Awe needs something huge and
  unfamiliar. In a VR study (Ochadleus et al. 2023), an unfamiliar scene (the Grand Canyon)
  produced more awe than a familiar one, and the authors suggest that "repeated exposure to an
  awe inducing stimulus lessens the need for accommodation over time". **Seeing the same thing
  the same way three times kills the awe, so each pass needs a new vantage point or a new
  relationship to the landmark.**
- **Power at a safe distance.** In another VR study (He et al. 2024), the classic "sublime"
  ingredients raised awe: something huge and powerful (waves, loud sound), then distance or
  safety (the threat recedes), plus some obscurity (sudden reveals). Participants reported
  "feeling self-diminished". Too much obscurity frustrated them.
- **Things too big for the screen.** In a study of the game ABZU, "blue whales too large to fit
  the screen" were key. Scale is felt when something won't fit in the frame.

**What we take from it:**

1. **Promise, then pay off.** Show the landmark early (on the horizon on lap 1), get closer on
   lap 2, and conquer it on lap 3. That's the person's own instinct, and it's how Descenders'
   Volcano works: seen and anticipated long before it's reached.
2. **Never the same view twice.** Each pass of a landmark changes your relationship to it:
   far away, then beside it, then over or through it.
3. **Thread something narrow inside something huge.** The best-loved fly-throughs are a small
   opening in a massive object: a hole in a rock fin, an arch through a mountain, a crack.
4. **Big danger, safe player.** A huge drop, a train or rotor blades nearby, but a safe ROOKIE
   line and generous collision that matches what you see. Never invisible bumps.
5. **Obscurity, then reveal.** The cloud front at the apex hides the world, then opens onto
   the next biome.
6. **One straight line.** Run-up, landmark and landing on one straight line, with the landmark
   in the middle of the frame. (An earlier piece of key art put the statue and the landing in
   unrelated places, and it didn't read.) The clip works because the track points right at the
   statue.

---

### 2.7 Round three: what real photos and clips show

Image search (Bing, about 70 photos) and YouTube preview frames of Descenders clips, checked
against the layouts in section 4:

- **Lift gaps (Mammoth, 2025).** The takeoff is built right beside the lift line, and the cable
  crosses just past the lip at about lip height. Riders pass roughly 5 to 10 m over the chairs,
  close enough that the people on the chairs are looking straight up at them. That matches
  LIFT GAP (cable level with the lip, 30 m out, ROOKIE about 4 m over it).
- **Train jumps (motocross).** The ramp sits right beside the tracks, with the train's roof at
  about lip height, and the rider is several metres above the roof at its closest. Where the
  train runs down in a cutting, it's shot from above or the side so you can still see it. That
  matches FREIGHT GAP putting the train on a bridge with its roof level with the lip.
- **Big air stadiums (Beijing's Shougang, Chur, X Games).** The crowd isn't under the jump. It
  fills the bowl at the foot of the landing, facing the jump, so you fly toward a wall of
  people and land into them, silhouetted against the sky and the lights. The tower is bare
  scaffolding with a sign on top, and Shougang's cooling towers show how much an industrial
  backdrop adds. So STADIUM BOOTER keeps the fans in the dip under you and adds the main
  grandstand across the foot of the landing, facing you. THE APEX TOWER should read as a
  scaffold big-air tower.
- **Descenders.** Every boss jump has a long straight run-in with the landmark centred at the
  end of it (a viaduct, a lookout tower, a pyramid you ride up). Its statue jumps use quite small
  statues, about 3 to 5 rider heights, right beside the line, and one quest has you land on the
  statue's shoulders. So proximity is what sells scale, and landing on the landmark is already
  a beloved move, which backs THE GIANT'S BOARD. Descenders' Peaks boss jump launches off a ramp
  hung under a helicopter, which was very close to SKYHOOK, so SKYHOOK now has two helicopters
  carrying a container across your line instead (decision D12).

## 3. Core concept: the boss jump closes the biome

(Revised in the audit. The first plan put the biome border at the apex, so that you landed in
the next biome. What is built, and what the person approved on TORII RUN, is simpler: the whole
jump belongs to the biome it closes.)

```
 biome A (840 m of acts, plus the jump's own 400 to 710 m)                    | biome B
 ───────────────────────────────────────────────────────────────────────────┼──────────
  acts ......  run-in (3 to 3.5 s)   kicker   flight          landing   run-out |  acts
  landmark on  straight, taped,      tower    over or past    ROOKIE    calm,   |
  the horizon  speed gauge,          18 to    the landmark,   PRO       26 m    |
               the landmark ahead    23 m     steep and high  LEGEND    blend   |
```

- Each ground biome grows by its boss jump's footprint, so the biome's full act of features
  still fits in front of the jump (`src/sim/layout.js`).
- The run-in, the landmark, the landing and its dressing all belong to biome A. TORII RUN lands
  among its own cherry trees with the volcano ahead.
- The biome change (the visual thread's WS11 weather front) happens on the run-out, after the
  landing.
- Moving the front into the flight, so that you land in the next biome, stays a possible later
  variation for chosen jumps. Nothing depends on it.

The boss jumps are **authored set pieces**: the same geometry in every race and every
seed. Only the acts between them are generated. That is what makes them learnable, and what
makes "your best at the Big Frost" mean something.

---

## 4. Twelve boss jumps: four arenas, three laps, one finale

**Decided by the person (2026-11-30):** a boss jump at every biome change on every lap, and
they get "progressively more epic" so that "the final one should feel really, really, really
cool". A race is 3 laps (bots plan 8.1: 3 biome cycles) of 4 biomes, so there are **12 boss
jumps per race**. Nine are ground jumps and are built. The Rift's three wingsuit jumps (3, 7
and 11) come later. The 12th closes the race, and finishing in the air on it is later (4.3).

### 4.1 How it's structured: promise, pass, conquer

Two ways to make 12 jumps were considered:

- **12 unrelated jumps**, each crazier than the last. Maximum novelty, but no promise and
  payoff, and three times the hero art to build and stream on phones.
- **One hero landmark per arena that changes role each lap** (the person's suggestion: "have
  the boss in the background in one lap, and then by the final lap ... jump over that boss").

**Chosen: the second, with a different jump every lap.** Each biome is an arena with one hero
landmark that stays put. On **lap 1** you see it, far down the line, while the boss jump is
something else in the arena (*promise*). On **lap 2** you fly past or alongside it, close
enough to feel its size (*pass*). On **lap 3** you go over, through or onto it (*conquer*). So
there are still 12 different jumps, but every lap changes your relationship to the landmark,
which is what keeps the awe from wearing off (section 2.6). That needs 4 hero pieces, plus
smaller set pieces for the lap 1 and lap 2 jumps.

| | Lap 1: promise | Lap 2: pass | Lap 3: conquer | Finale (jump 12) |
|---|---|---|---|---|
| The landmark | On the horizon, framed at the end of the line | Beside you at the apex, close enough to see its face | You go over, through or onto it | Everything at once, and the whole mountain below |

**Every jump is bigger than the one before** (the person, 2026-11-30: "make sure that every
jump is proportionally, it becomes more and more epic"), not only every lap. Current sizes
(lip, apex and drop) are in the line-up table in 4.2 and in `BOSS_SIZES` in `src/sim/boss.js`.
The LEGEND zone runs from 160 m past the lip (#1) to 340 m (#12).

Sizes per lap, as built, with the steep kicks of section 6.2:

| | Lap 1: promise | Lap 2: pass | Lap 3: conquer | Finale (jump 12) |
|---|---|---|---|---|
| LEGEND apex (m above the approach line) | 36 to 51 | 49 to 55 | 57 to 59 | 68 (APEX 79) |
| Peak above the lip's own level at LEGEND | 25 to 37 m | 34 to 38 m | 39 m | 45 m (APEX 52) |
| Run-in | 3.0 s | 3.25 s | 3.5 s | 3.25 s |
| Footprint (the biome grows by this) | 400 to 490 m | 460 to 560 m | 530 to 600 m | 706 m |
| Presentation | The chase camera's windup reveal and boss air shot, the gauge, the title card and the letterbox on every jump (built). Escalating the presentation lap by lap is later | | | |

The person found the first run-ins (4 to 5 s) too long, so they are 3 to 3.5 s now
(`BOSS_WINDUP_S`). Speeds also rise by 4.5 m/s per lap (`PHYSICS.tierSpeedBonus`), and the bands
follow each lap's cruise, so later laps are faster and bigger at once.

### 4.2 The line-up (revised by the person, 2026-11-30)

**Revised after the reference video and the person's review.** Cut: STADIUM BOOTER (crowds
alone are dull), SHOULDER HIGH (the same idea as THE GIANT'S BOARD, only lower), RAINBOW ROAD
and SKI JUMP (generic). Spares: SKYHOOK and FOSSIL GAP (a T. rex ribcage, better as a wingsuit
thread). New: TORII RUN, BREACH, THE DROP, BROADSIDE and ERUPTION (the finale). The
reference-image prompt pack is in the "Boss jumps: reference image prompt pack" doc, and the
model prompt pack is `briefs/GLB-PROMPTS.md`.

Each arena keeps one hero landmark that changes role lap by lap (4.1):

| Arena (biome) | Hero landmark | Lap 1: promise | Lap 2: pass | Lap 3: conquer |
|---|---|---|---|---|
| Frost Park (alpine) | **BIG FROST**, the giant toy-rider snow statue | 1. **LIFT GAP** | 5. **BREACH** | 9. **THE GIANT'S BOARD** |
| The Rim (canyon) | **THE MOUTH**, the roaring graffiti arch | 2. **CANYON GAP** | 6. **FREIGHT GAP** | 10. **BROADSIDE** |
| Rift Out (the Rift, wingsuit; later) | the cliff and the windows in it (7.5) | 3. **THE EDGE** (BASE reveal) | 7. **KEYHOLE** | 11. **SUNGATE** |
| The Summit (sunset) | **THE VOLCANO**, a snow-capped cone that fills the sky at sunset | 4. **TORII RUN** (built) | 8. **THE DROP** | 12. **ERUPTION** (finale) |

How the hero landmark shows on each lap. Only the Summit's is built today:

| Arena | Lap 1 | Lap 2 | Lap 3 |
|---|---|---|---|
| Frost Park | BIG FROST among the peaks on the horizon, the valley opening for him | BIG FROST beside your line as the height gauge: you pass his belt, shoulder or goggles | He holds his board over the landing and LEGEND rides it |
| The Rim | THE MOUTH glowing on the far skyline | THE MOUTH across the run-out: you ride out through its throat | You fly in through its fangs, between the masts of the galleon wedged in it |
| The Summit | The volcano asleep behind the torii tunnel (built) | Awake and smoking behind the festival stage | Erupting beside you as you jump a crater on its flank |

| # | Boss jump | What you clear | Lip / LEGEND apex / drop at LEGEND (m) | Hero placement (4.6) | LEGEND lands on | Show moment (fires for your own rider, 4.4) |
|---|---|---|---|---|---|---|
| 1 | LIFT GAP | A chairlift: the rope and chairs under the ROOKIE path | 18 / 36 / 42 | Centre: the rope | The lift station's roof | Chairs swing under you |
| 2 | CANYON GAP | A slot canyon 110 m deep with a rock bridge in it; come up short and you go in | 18 / 42 / 45 | Centre: the rock bridge | A tilted table rock | Dust blows off the rim at launch |
| 3 | THE EDGE (wing, later) | Nothing ahead but sky. At the stall the camera tilts straight down: you've left a cliff top, and you're BASE jumping | (wing) | | | The camera tilt, the suit opens |
| 4 | TORII RUN (built) | A tunnel of torii gates on the run-in, a pagoda beside the line, the volcano behind | 19 / 51 / 52 | Height gauge: the pagoda | A deck on two giant torii | The storey you pass flashes gold |
| 5 | BREACH | A frozen lake; a giant cartoon shark bursts up through the ice under you | 19 / 49 / 57 | Height gauge: BIG FROST | An iceberg | The shark breaches at your apex |
| 6 | FREIGHT GAP | A canyon gap with a graffiti freight train on a viaduct | 19 / 52 / 61 | Centre: the train's roof | Boxcar roofs on an incline | The train crosses under you |
| 7 | KEYHOLE (wing, later) | The reveal, then a short build-up into a window in the rock to thread | (wing) | | | |
| 8 | THE DROP | A festival main stage, from behind: over the roof and the crowd, landing on a runway that splits the crowd | 20 / 55 / 70 | Centre: the stage roof, with tier rings on the lighting towers | The B-stage in the crowd | The beat drops at your apex: lasers and pyro |
| 9 | THE GIANT'S BOARD | BIG FROST and the board he holds over the landing | 21 / 57 / 77 | The board is the landmark | BIG FROST's board, ridden as a slide | Big Frost's face follows you |
| 10 | BROADSIDE | THE MOUTH, and a pirate galleon wedged in its throat; you fly between its masts | 21 / 59 / 83 | Height gauge: the masts | The galleon's broken stern | The cannons fire a broadside as you pass |
| 11 | SUNGATE (wing, later) | The biggest version: a longer drop, more windows, a tighter line | (wing) | | | |
| 12 | ERUPTION | The volcano's crater and lava lake, from the rim to the outer slope | 23 / 68 (APEX 79) / 98 | Centre: a lava spire | Nothing (D16) | It erupts while you're in the air |

Lip is the kicker tower's height. The apex is above the approach line, with the steep kicks in
section 6.2 (starting values for every jump but TORII RUN). Drop at LEGEND is measured from the
lip, so it includes the tower.

### 4.3 The finale: ERUPTION

The last boss jump is the volcano you've seen all race:

1. **The run-in** (built as a placeholder). A cloud bank, then black cracked rock dusted with
   ash, with lava rivers on both sides. Pairs of fire jets fire as you pass them, and the tower
   ramp stands on the crater rim.
2. **The launch** (built). It's the biggest tower in the race (a 23 m lip). The gauge has a
   fourth band, `APEX`, above LEGEND (1.17 times cruise with a perfect pop).
3. **The air.** About 5.4 s at LEGEND on skis, 68 m above the approach line (79 m at APEX),
   across the crater and its lava lake. The summit erupts beside you while you're in the air.
4. **APEX tier** (built). Hit the APEX band with a perfect pop and land in the fourth zone:
   10,000 points and a gold `APEX` stamp.
5. **The finish** (later). The finish line hangs in the sky over the far rim, so your time is
   taken in the air. Then bullet time: 0.3x while the camera circles you, until you land on the
   outer slope and the results come in. This depends on the race finish (bots plan phase 2).
   Until then ERUPTION is a jump you land and ride away from.

### 4.4 Notes

- **BIG FROST reacts.** Its screen face follows the nearest rider, shows "!!" as you fly past,
  a heart on a LEGEND landing and "x_x" on a bail. That costs one emissive texture swap, using
  the toy riders' screen-face technique.
- **The Rim leads into the Rift.** The Rim's three jumps close the canyon biome and are ground
  boss jumps with tiered landings (built). The Rift follows. How the Rim's landing hands over
  to the Rift's wingsuit entry, and the Rift's own jumps (THE EDGE, KEYHOLE, SUNGATE), are
  settled with the Rift work (later).
- **You can see what you jump** (the person: the chairlift "has to be almost like in line
  with your lip ... so you feel like you're jumping over something"). On the run-in the camera
  looks along the kicker, so anything below the lip hides behind it until you're already in the
  air. The first plan put the landmark at lip height. TORII RUN showed that with our downhill
  run-in a flat launch skims the landmark and hides it, so the launch is steep now (6.2) and
  the rules are:
  1. The thing you clear rises **above the lip's level** (13 to 23 m above it with the steep
     kick), so it shows over the lip for the whole run-in.
  2. It sits 22 to 70 m past the lip, about a third of the way to the ROOKIE zone, so it passes
     under or beside you on the way up while you're still looking at it.
  3. It crosses your line (a rope, a train, a roof), or it stands right beside the line as a
     height gauge (4.6).
  4. Even the ROOKIE path clears it by 3.5 m.
  5. Nothing overhead on the run-in, and nothing within 10 m of any tier's path. The camera
     flies about 9 m behind you.
- **Collision matches what you see.** Players' top complaint about flying in games is
  invisible geometry. Today nothing in a boss jump's scenery collides at all: the only way to
  fail is to fall into a gap. When the wingsuit jumps add holes to thread (KEYHOLE, SUNGATE),
  they use collision shapes slightly *smaller* than the art, never bigger, and a glancing touch
  is a scrape, not a crash (course plan 8.3).
- **Show moments fire for your own rider** (the person asked how a shark can breach on time
  for 64 riders, 2026-11-30). The shark, the train, the cannons, the stage drop and the eruption
  have no collision, so they're cosmetic. Each player's game fires the moment when that
  player's own rider reaches it, so everyone gets the perfect timing on their own screen.
  Showing other riders' moments as they reach theirs is later.
- **One kicker, skill decides.** Every boss jump has a single kicker. Entry speed (line, tuck,
  pump, saved Nitro) and, for LEGEND, a perfect pop pick the tier (section 6.3). Nobody picks a
  ramp.
- **LEGEND lands on the landmark** (the person, on TORII RUN: "legend actually lands on top of
  that giant torii and gets a nice boost and bonus"). Every jump but the finale gives LEGEND a
  structure to land on, ride and leave (sections 4.2 and 6.5).
- **Wingsuit riders at ground arenas** skip the boss launch today. The fly-through version
  (section 7.4) is later.

### 4.5 Walkthrough: what each jump looks like

This is the shot list for the art and level work, in race order. The build briefs carry the
numbers. Every ground jump follows the reference-video rules, as TORII RUN corrected them:
- A straight 3 to 3.5 s run-in, taped (or themed) from the full lane width down to the ramp.
- The tower ramp on the skyline the whole way, with the landmark showing above its lip.
- A steep launch (30 to 42 degrees), so you rise high and look down on what you clear.
- What you clear is on the line under the ROOKIE path, or right beside the line as a height
  gauge.
- A built landing you can see from the lip, and a structure in it for LEGEND to land on.
- The chase camera stays low behind you and looks ahead.

Before every boss there is a full act of features (rails, boxes, slalom, rings, mini kickers)
to build meter and combo. After the landing and a short run-out the next biome starts.

**Lap 1: promise.** The landmarks are on the horizon.

1. **LIFT GAP** (Frost Park). A chairlift crosses just past the lip on tall lattice towers,
   chairs and riders on it, and you go over the rope. Far down the valley BIG FROST stands
   among the peaks. LEGEND lands on the lift station's roof and slides off the eave.
2. **CANYON GAP** (The Rim). A dark slot across the course, 110 m deep, with a rock bridge down
   inside it that you clear. Come up short and you go in. THE MOUTH glows on the far skyline.
   LEGEND lands on a tilted table of rock.
3. **THE EDGE** (Rift Out, wingsuit, later). Past the lip there's only sky. You launch, do your
   trick, and at the stall the camera tilts straight down: you've left the top of a sheer
   cliff. The suit opens and you skim the face for pickups (7.5).
4. **TORII RUN** (The Summit, built). The run-in passes through a tunnel of vermilion torii
   gates with lanterns and bursts out 70 m before the ramp. A five-tier pagoda stands right of
   the line: ROOKIE passes its third roof, PRO its top roof, LEGEND its spire, and the storey
   you pass flashes gold. LEGEND comes down on a deck carried by two giant torii, rides across
   it and pops off. The snow-capped volcano fills the sky ahead at sunset.

**Lap 2: pass.** You get close to the landmarks.

5. **BREACH** (Frost Park). A frozen lake fills the gap past the lip. BIG FROST stands in it
   beside your line, so tall that your tier decides whether you pass his belt, his shoulder or
   his goggles. Under you a giant cartoon shark (about 55 m) bursts up through the ice, jaws
   open, with ice slabs flying. LEGEND lands on an iceberg on the far shore.
6. **FREIGHT GAP** (The Rim). A very tall viaduct crosses the canyon just past the lip. A
   graffiti freight train crosses under you, horn blaring. LEGEND lands on the roofs of boxcars
   parked on an incline and runs along them. Past the landing THE MOUTH stands across the
   course, and you ride out through its throat.
7. **KEYHOLE** (Rift Out, wingsuit, later). The reveal again, then a short build-up into a
   window in the rock you have to thread (7.5).
8. **THE DROP** (The Summit). You come in from behind a festival main stage as tall as a
   15-storey building: scaffold, trucks, the back of the LED wall. The lip is on the rear
   rigging. You clear the roof and the crowd opens up below: phone lights, lasers, pyro at your
   apex. You land on a runway that splits the crowd, and LEGEND lands on the B-stage in the
   middle of it. The volcano smokes on the horizon.

**Lap 3: conquer.** You go over, through or onto each landmark.

9. **THE GIANT'S BOARD** (Frost Park). BIG FROST, about 85 m tall, leans in beside the landing
   and holds his board out over it like a slide. ROOKIE lands in front of it. PRO flies under
   it. LEGEND lands on the nose, rides the whole board down and shoots off the
   tail.
10. **BROADSIDE** (The Rim). You launch into THE MOUTH itself, in through its fangs. An old
    galleon is wedged in its throat, masts up, with torn black sails. You fly between its two
    tall masts as its cannons fire a broadside of smoke: ROOKIE level with the lower yards, PRO
    with the upper yards, LEGEND over the mastheads. LEGEND lands on the broken stern on the far
    side.
11. **SUNGATE** (Rift Out, wingsuit, later). The biggest reveal: a longer drop, more windows and
    a tighter line (7.5).
12. **ERUPTION** (The Summit, the finale). See 4.3.

### 4.6 The hero rule: what you jump over (measured from Descenders, corrected on TORII RUN)

Measured frame by frame from the Descenders boss jump video (Highlands bridge, Forest lookout
tower, Canyon ravine, Peaks monolith, Volcano, Desert pyramid, Jungle spire, Favela statue,
Glacier wall):

1. **One hero landmark on the line.** Either the landmark is the kicker itself (pyramid,
   volcano cone, monolith, rock spire) or it sits right past the lip between the lip and the
   landing (viaduct, lookout tower, Christ statue, ice wall).
2. **Its top is just under your wheels.** You clear the bridge, the tower roof and the statue's
   head by about 1 to 3 m. The near miss is the feeling.
3. **It reads from the whole run-in.** 4 to 6 s of straight run-in, and the landmark (or what
   frames it) stands above and around the ramp the whole time.
4. **The kicker throws you up at 35 to 45 degrees**, so you rise high and look down on the
   landmark.

What TORII RUN changed (the person reviewed each step):

- **Steep kick.** Our run-in slopes down at 0.18, which ate the first design's 12 degree
  launch: it left the lip at about 2 degrees above the horizon, skimmed the landmark and never
  looked down on it. Each jump now has a `BOSS_KICK` entry that trades forward speed in the air
  for height (6.2).
- **Two ways to place the hero.**
  - *Centre hero*: on the line, its top 3.5 m (`HERO_CLEAR`) under the ROOKIE path, 35% of the
    way to the ROOKIE zone (`BossScenery._hero`). Right when the hero is low and wide: a rope, a
    train, a stage roof.
  - *Height gauge*: a tall hero beside the line, placed and sized so each tier's path passes a
    different marked level (`_tierArc`, fitted in `torii.js`). The level you pass flashes. Your
    tier is readable from the landmark itself. Right for tall heroes: a pagoda, a statue, masts.
    From the run-in a centred tall hero hid behind the lip, and from above it read as a ladder.
- **Run-in readability.** From the top of the run-in the hero must show above the lip. Arches
  and gatehouses over the run-in hid the hero and caught the camera, so nothing stands overhead
  there. Rule of thumb: from the top of the run-in the camera sees over the lip down to about
  12 m below the lip's level for every 100 m past the lip. From the ramp it sees only what
  stands above the lip's level.
- **The camera stays low.** With a steep kick you are already high above the landmark, so the
  boss air camera sits low behind you and looks ahead, seeing the landmark's side and not its
  roof (`camera.js`, `bossSteep`).
- **LEGEND lands on the landmark** (6.5).
- **GLB landmarks.** Heroes are models made in headless Blender and loaded with
  `loadLandmark(name)`, with a procedural placeholder until they load (11.4).
- **Backdrop and valley.** A far landmark is a self-lit model placed per jump, and the horizon
  ranges sink over the run-in so it stands clear (`vista.open`).

How it is built (`BossScenery`):

- `_hero(b)` gives the centre hero's spot and top from the sim's own float solve. After the
  steep kick that top is 13 to 23 m above the lip's level and 37 to 60 m above the ground, so
  centre heroes are tall structures. The placeholder modules were proportioned for the flat
  launch and are re-proportioned as each jump gets its kick (the briefs say how).
- `_pylons` frames the hero with a pair of tall pieces. They were 26 to 32 m above the hero's
  top for the flat launch. With the steep kick, cut them to about 10 m.
- The tower kicker always launches from its lip: a pop on its upper half is held for the lip
  (an early pop used to fly you out through the rest of the ramp).
- Which placement each jump uses is in the table in 4.2.

## 5. Anatomy of one boss jump (timeline)

Times are relative to the lip, at the home vehicle's design speed.

| Phase | Time | What happens | State |
|---|---|---|---|
| **Reveal** | From the start of biome A | The landmark's silhouette is on the horizon. A small HUD chip shows `BOSS · BIG FROST · 0:12` with your best tier on this vehicle | The horizon landmark is built for the Summit. The chip is later |
| **Swap gate** | about -5 s | The course plan's swap gate, in the calm before the windup. The planner keeps it clear of the boss jump | Built |
| **Windup** | -3.0 to -3.5 s to 0 | A straight, calm, steepening run-in aimed at the ramp. No other features. The **tier gauge** appears (section 8.1). The jump's name comes up on a title card. Letterbox bars come in. An audio riser follows your speed. The camera rises and pulls back over the last 150 m so the landmark and the drop come into view | Built |
| **Chicken split** | -2.5 s | The chicken line peels off to one side (section 8.4) | Later |
| **Lip** | 0 | Pop. A perfect pop is needed for LEGEND. A pop on the upper half of the ramp is held for the lip. Squash, shake and a burst | Built |
| **Flight** | 0 to touchdown | The chase camera drops back 7 to 9 m and stays low, looking ahead down the jump's line. You rise at 30 to 42 degrees past or over the landmark. The level you pass on a height gauge flashes | Built |
| **Apex** | on the way up to the apex | The jump's show moment fires for your own rider (the shark, the train, the broadside, the beat drop, the eruption). **Pose window**: hold your vehicle's boss pose (section 7.2) | Show moments built as placeholders. The pose is later |
| **Coming down** | last 0.8 s | The camera settles back in for the landing. For LEGEND on a jump with a perch, it climbs to look down onto the deck first | Built. A predicted-touchdown marker is later |
| **Perch** | LEGEND only | You land on the landmark's deck (+2,500), ride across it for half a second or more, and leave it | Built on TORII RUN |
| **Touchdown** | about 3.4 to 6 s | The zone you land in is your tier. A result banner (`PRO!`, `LEGEND!!`), points, the LEGEND boost, shake, hitstop and a burst in the tier's colour. The letterbox goes out | Built |
| **Run-out** | +26 m | A calm blend, then the biome border and the next act | Built |

**The camera is the chase camera.** The first plan cut to a low crane shot that orbited the
rider. That was never built. TORII RUN was approved with the chase camera, which also matches
the reference video ("the camera stays behind you and rises over the drop"). So the chase
camera is the design. A hero camera cut, with a `Boss cam: Full / Light / Off` setting, stays a
later option (D2). If it is built, it must keep left and right meaning left and right, cut after
the lip, and be back at least 1.0 s before touchdown.

**Escalation.** Today every jump gets the same presentation, and the jumps themselves grow.
Growing the presentation lap by lap (bigger crowds, fireworks, `FINAL LAP`) is later.

---

## 6. Physics: tiers, float and sizing

(Rewritten in the audit from the code. `node tools/boss/fly.mjs` prints these numbers from the
real sim.)

### 6.1 Three landing zones, one landing

A boss landing is one long landing with three painted zones, off one kicker. `BOSS_SIZES` in
`src/sim/boss.js` gives each jump its LEGEND distance, base apex and drop, and every jump is
bigger than the one before. The other tiers are fractions of LEGEND (`BOSS_TIER_FRAC`):

| Zone | Distance (x LEGEND) | Apex (x LEGEND) | Drop (x LEGEND) | Paint (`TIER_COLORS`) |
|---|---|---|---|---|
| (short) | The knuckle at half the ROOKIE distance, or the gap | | | None. No tier. On a gap jump you fall in |
| ROOKIE | 0.68 | 0.55 | 0.42 | Blue |
| PRO | 0.84 | 0.73 | 0.69 | Green |
| LEGEND | 1 | 1 | 1 | Gold |
| APEX (finale only) | 1.12 (to become 1.15, so it no longer overlaps LEGEND) | 1.15 | 1.15 | Pink |

Each zone is 0.07 times the LEGEND distance either side of its centre. As built, seed 1337:

| # | Jump | Design speed | Lip | Run-in | Zone centres R / P / L (m past the lip) | Landing ends | Gap | Footprint |
|---|---|---|---|---|---|---|---|---|
| 1 | LIFT GAP | 49 m/s | 18.1 m | 147 m | 109 / 134 / 160 | 187 | none | 402 m |
| 2 | CANYON GAP | 63 | 18.3 | 189 | 116 / 143 / 170 | 198 | 8 to 102, 110 m deep | 455 |
| 4 | TORII RUN | 67 | 18.7 | 201 | 129 / 160 / 190 | 219 | none | 488 |
| 5 | BREACH | 49 | 19.2 | 159 | 139 / 172 / 205 | 235 | 8 to 123, 14 m | 463 |
| 6 | FREIGHT GAP | 63 | 19.4 | 205 | 146 / 181 / 215 | 246 | 8 to 129, 140 m | 519 |
| 8 | THE DROP | 67 | 20.3 | 218 | 163 / 202 / 240 | 273 | none | 559 |
| 9 | THE GIANT'S BOARD | 49 | 20.7 | 172 | 177 / 218 / 260 | 294 | none | 534 |
| 10 | BROADSIDE | 63 | 21.2 | 221 | 187 / 231 / 275 | 310 | 8 to 166, 120 m | 599 |
| 12 | ERUPTION | 67 | 23.4 | 218 | 231 / 286 / 340 (APEX 381) | 421 | 8 to 205, 150 m | 706 |

The landing runs through the tier points, so the ground at each zone sits at its designed drop
(a test checks it within 2.5 m). The landing slopes 25 to 32 degrees at the LEGEND zone. With
the steep kick the LEGEND path comes down at about 70 degrees, so the landing is **not** matched
to the descent angle, and it cannot be with these arcs. That costs nothing in the sim: a boss
landing is graded by the zone you land in, and "clean" means you did not wipe out. The impact
is carried by the squash, the shake and the hitstop.

Compare: the biggest ordinary jump (`sunset-XL-stadium`) peaks 4.5 m above the lip with 1.8 s
of air. A LEGEND boss flight peaks 36 to 68 m above the approach line with 3.8 to 5.4 s of air
on the fastest vehicle.

### 6.2 Boss float, the steep kick and the arc-first solve

At the sim's gravity (31 m/s², x1.15 falling, plus the long-air pull after 1.15 s), a 3 s
jump needs 80 to 120 m of drop. That is a cliff, not a landing, and it is over too fast to feel
cinematic. So boss air uses a **float profile**:

- From the lip to touchdown, gravity is `k x 31` with no fall multiplier and no long-air
  term, and the forward speed is held.
- At the lip the sim reads the rider's tier from their entry speed and the pop (6.3). Then
  `solveBossLaunch` solves both `vy` and `k` in closed form, so the arc peaks at the tier's
  apex and comes down on the tier's zone centre. `k` is clamped to
  [`FLOAT_MIN`, `FLOAT_MAX`] = [0.4, 1.0].

**The steep kick** (`BOSS_KICK[n] = { fwd, apex }`). Descenders' boss kickers throw you up at
35 to 45 degrees. Ours left the lip at about 2 degrees above the horizon, because the run-in
slopes down at 0.18. A steep jump trades forward speed for height: the forward speed in the air
is `fwd` times the lip speed (given back on landing) and the tier apexes are multiplied by
`apex`. TORII RUN's is `0.6 / 3`, flown and approved.

The same numbers cannot be copied to every jump: the base apex grows from 14 m to 38 m across
the race, so a multiplier of 3 gives a 114 m apex and up to 10 s of air on the finale. The kick
shrinks as the jumps grow, so the launch angle stays near TORII's and the apex climbs gently:

| # | Jump | Kick `fwd / apex` | LEGEND apex | Peak above the lip's level R / P / L | Launch angle R / P / L |
|---|---|---|---|---|---|
| 1 | LIFT GAP | 0.65 / 2.6 | 36 m | 12 / 17 / 25 m | 33 / 35 / 38 |
| 2 | CANYON GAP | 0.65 / 2.8 | 42 | 15 / 20 / 30 | 35 / 37 / 40 |
| 4 | TORII RUN (built) | 0.6 / 3 | 51 | 19 / 26 / 37 | 37 / 39 / 42 |
| 5 | BREACH | 0.65 / 2.6 | 49 | 17 / 24 / 34 | 34 / 36 / 40 |
| 6 | FREIGHT GAP | 0.65 / 2.6 | 52 | 18 / 25 / 36 | 34 / 36 / 40 |
| 8 | THE DROP | 0.7 / 2.3 | 55 | 19 / 26 / 38 | 33 / 35 / 39 |
| 9 | THE GIANT'S BOARD | 0.7 / 2.2 | 57 | 19 / 26 / 39 | 32 / 34 / 38 |
| 10 | BROADSIDE | 0.7 / 2.1 | 59 | 19 / 27 / 39 | 31 / 34 / 37 |
| 12 | ERUPTION | 0.75 / 1.8 | 68 (APEX 79) | 21 / 30 / 45 (APEX 52) | 30 / 32 / 36 |

Every row but TORII RUN's is a starting value. Each was flown in the sim: every tier lands in
its own zone on all three vehicles. The feel is still to be judged by flying them.

**Arc-first** (next, shared prep P1). The fastest vehicle in an arena cruises at almost twice
the slowest one's speed on the same jump (Frost Park lap 1: skis 64, board 48, bike 41 m/s. The
Rim lap 1: bike 64, skis 40, board 33). When the float clamp bites, today's code keeps the air
speed and changes the apex:

- The fast vehicle hits `k = 1.0` and its apex collapses. On the flat jumps a home-vehicle rider
  gets 4 to 10 m where the design is 14 to 28 m, and can fly through the landmark.
- The slow vehicle hits `k = 0.4` and its apex inflates, with up to 9 s of air.

The air speed is already separate from the lip speed, so the fix is to keep the designed arc
and change the air speed when the clamp bites. Then every vehicle flies exactly the designed
arc, the landmark, height gauge and perch line up for everyone, and air time varies by at most
`sqrt(FLOAT_MAX / FLOAT_MIN)`: 1.58 times at a floor of 0.4, or 1.35 times at 0.55 (D13). The
prototype passes every boss test and leaves TORII RUN's tiers and perch unchanged (`AUDIT.md`
3.3).

LEGEND air time with the kicks above, arc-first, floor 0.55:

| # | Fastest vehicle | Middle | Slowest |
|---|---|---|---|
| 1 LIFT GAP | 3.8 s (skis) | 4.6 (board) | 5.1 (bike) |
| 2 CANYON GAP | 4.0 (bike) | 5.4 | 5.4 |
| 5 BREACH | 4.4 (skis) | 5.4 | 5.9 |
| 6 FREIGHT GAP | 4.5 (bike) | 6.1 | 6.1 |
| 8 THE DROP | 4.7 (skis) | 5.8 | 6.4 |
| 9 THE GIANT'S BOARD | 4.8 (skis) | 5.8 | 6.5 |
| 10 BROADSIDE | 5.0 (bike) | 6.7 | 6.7 |
| 12 ERUPTION | 5.4 (skis) | 7.1 | 7.2 |

The slower vehicles still float longest, which is the vehicle identity the first plan wanted.

Why float and not slow motion: in live multiplayer each client runs its own fixed-step sim
and sends state at 15 Hz. If one client slowed its sim, it would fall behind real-time
riders and every other screen would see it stall. Float keeps the sim at real time: only the
arc is stretched. It is deterministic and identical on every client. The "slow motion" the
player feels comes from the arc, the camera and the presentation (section 5). Real time dilation
is an option only where every rider is local (decision D3).

### 6.3 Tier bands are relative to your vehicle

Each vehicle's bands are fractions of its own cruise speed in that biome (`BOSS_BANDS`): ROOKIE
0.93 to 1.01, PRO 1.01 to 1.09, LEGEND 1.09 and above with a perfect pop, and on the finale APEX
1.17 and above with a perfect pop. Below 0.93 the rider is solved short: onto the knuckle, or
into the gap on a gap jump. Above the top band the rider still lands in the top zone and can't
overshoot to the flat.

So every vehicle faces the same challenge: ride a clean line, then add about 5% (PRO) or about
12% (LEGEND) on top of your own cruise. The tools to do that are each vehicle's own
(section 7.1). The home vehicle's advantage is score and a home-only target, never easier
physics (section 7.3).

A LEGEND-band entry without a perfect pop is solved to the PRO zone, and the gauge says so
(`LEGEND · POP!`).

### 6.4 Length budget

A biome that ends in a boss jump is the usual 840 m plus the jump's footprint (run-in, kicker,
flight, landing and a 26 m blend), so its act of features is untouched. Footprints are in the
table in 6.1: 400 to 490 m on lap 1, 460 to 560 m on lap 2, 530 to 600 m on lap 3 and 706 m
for the finale. A jump with a perch adds the deck and the drop off its end (6.5). A lap is
about 1,350 to 1,900 m longer with boss jumps on.

A race has nine ground boss jumps today and twelve with the Rift's. Each has a full act of
ordinary riding in front of it, and lap 1's are the smallest, which keeps twelve from wearing
thin. Telemetry should watch for it all the same (section 15).

### 6.5 The perch: LEGEND lands on the landmark

The person's favourite part of TORII RUN. A structure stands in the landing with a deck whose
near edge sits on the LEGEND path. Every LEGEND flight crosses that point, because the solve
fixes the arc. The rider lands on the deck (+2,500, squash, shake, hitstop, a gold burst), rides
it, leaves it, and lands again for the LEGEND reward plus a further boost. PRO and ROOKIE are on
the ground by then and ride under it.

Built on TORII RUN (`BOSS_PERCH`, `bossPerchX`, `bossPerchTop`, `_bossPerch`). What the audit
found, and the rules for the rest:

1. **The deck must take at least 0.5 s to cross.** A 3 m beam was a one-frame tap. TORII's deck
   is 22 m.
2. **It must read from the air**: a glowing near edge, bright edges, a dark top.
3. **The landing must catch what leaves the deck.** The landings slope 25 to 32 degrees, so a
   rider who leaves a deck travelling level takes a long time to meet the slope: 55 to 115 m
   even from 6 m up. On TORII RUN the hop off the far edge lands 30 to 60 m past the end of the
   built landing (on skis, in the next lap). The landing's length has to include the deck and
   the drop off its end, and a test has to check the final touchdown is on the built landing.
4. **Leave the deck along the slope, low.** The other jumps' decks end 4 to 6 m above the
   landing, and the rider leaves moving along the deck. The drop is then 0.6 s or less.
5. **Two shapes.** A low deck parallel to the landing (a roof, boxcar tops, a wreck's deck, a
   platform), about 5 m up. Or a slide: high at the near edge, low at the far edge
   (THE GIANT'S BOARD).
6. **One record per jump** (`perch: { dx, deck, endH, pop, points, boost, label }`), not one
   global, so each landmark has its own name on the toast.

Shared prep P2 makes these changes. TORII RUN's own landing is the TORII thread's to fix.

---

## 7. Per-vehicle versions

**State.** Built: the tiers, bands and float are the same for every ground vehicle, each
measured against its own cruise (6.3), and the lip uses a tap pop with the existing perfect-pop
window. Not built: the boss pose (7.2), the home bonus and the Crown (7.3), and everything for
the wingsuit (7.4, 7.5).

### 7.1 How each vehicle prepares in the windup

The windup is straight and steepening (grade -0.04 or more over its length, as in the course
plan's pacing gate), so every vehicle gains speed. The verbs come from the handling plan, and
no new buttons are added.

| Vehicle | Speed tools in the windup | Lip | In the air | Landing |
|---|---|---|---|---|
| Board | Hold a straight line (slashing scrubs 6%), a ground Nitro burst | Preload ollie (press, hold, release) for a perfect pop. Every vehicle flies the same arc for its tier (6.2) | Slow, big spins (510 deg/s): the long float suits a 1080. Boss pose: **FROST SALUTE**, an arms-out method grab | Standard landing grade |
| Skis | **Tuck** (thumb down, +10% cruise), Nitro | Preload pop (smaller bonus), so the lip is mostly about timing | Fastest spins (630 deg/s). Boss pose: **IRON CROSS** | Standard |
| Bike | **Pedal** taps, **pump** the windup's two small rollers (timed down-flick), Nitro | Bunny-hop preload | Whip. Boss pose: **NO-HANDER**, arms spread (the clip's pose) | Timed **pump** on touchdown keeps speed (existing bike landing effect), and on a boss it also adds +10% boss score |
| Wingsuit | Dive to build speed (`WING_V2` energy) | n/a | Proximity and threading (section 7.4). Boss pose: **STARFISH** (limbs out, full membrane) | Flare landing (SUNGATE only) |

PR #6 has deferred the preload ollie, slash, drift and bike pedal taps for now. Until they
land, the lip uses a tap pop with the existing perfect-pop window, and the windup's speed tools
are tuck, the bike's timed pump, the straight line and Nitro. Nothing in this plan depends on
the deferred verbs.

### 7.2 The boss pose (the clip's no-hander)

- Ground vehicles in the air already use **finger 2 held = GRAB** (handling plan, D2 there).
  In boss air, a grab held with the thumb centred (no spin or flip input) becomes the
  vehicle's boss pose instead of a normal grab.
- Holding it for 0.5 s or more inside the pose window (apex ± 0.6 s) scores **MIRROR**. You are
  copying the landmark: BIG FROST holds its board overhead, the Mouth "roars", the Sungate
  "shines", and the festival's LED wall shows your pose live.
- Risk: the pose must be released at least 0.4 s before touchdown, or the landing counts one
  tier lower (LEGEND pays as PRO, PRO as ROOKIE). That is the no-hander's real risk: your
  hands have to get back to the bars.
- Pose clips: four new held poses with intro, hold and outro, built in the rider animation
  thread's clip format (PR #10).

### 7.3 Home vehicle

Riding the arena's home vehicle (board at Frost Park, bike at the Rim, wingsuit at Rift Out,
skis at The Summit) gives:

- x1.25 boss score.
- **The Crown**: a home-only target at the LEGEND apex, such as the frame of BIG FROST's raised
  board, a ring in the Mouth's arch, the Sungate's centre or a ring in the festival's lighting rig.
  With the arc-first solve every vehicle flies the same LEGEND arc, so the Crown is switched on
  for the home vehicle only, not placed where only its arc reaches. It's worth +2,000 and a
  Crown stamp in the Boss Book.

Off-vehicle riders face the same tiers and physics and can earn every tier. They just can't
take the Crown.

### 7.4 The wingsuit versions (later)

None of this is built. Today a rider on the wingsuit at a ground arena skips the boss launch
and gets no gauge, and the Rift has no boss jumps.

- **The Rim's three jumps** (CANYON GAP, FREIGHT GAP, BROADSIDE) are ground boss jumps with
  tiered landings. THE MOUTH is the Rim's landmark, not a jump. The first plan had a jump called
  THE MOUTH that launched a ground rider into the Rift on the wing. How the Rim hands over to
  the Rift is now settled with the Rift work.
- **Rift Out: THE EDGE, KEYHOLE and SUNGATE** (wing in, skis out). First design for their
  tiers. ROOKIE: fly the face, the hole or the arch and land anywhere on the runway. PRO: land
  in the green zone. LEGEND: land in the gold zone with a flare that brings vertical speed under
  4 m/s at touchdown. Riders who are not on the wing take a 30 m step-down onto the same runway
  zones, sized by the same solver. These jumps need a wing boss launch, the camera reveal (7.5)
  and tier rules for flight, and none of those exist yet.
- **A wingsuit at a ground boss** (Frost Park or The Summit, if the rider is flying there):
  the landmark has a fly-through gap. ROOKIE: through it. PRO: through it with proximity heat
  of 2x or more. LEGEND: heat 4x plus the STARFISH pose. The landing is the normal ground
  landing for whatever vehicle the rider lands on.

### 7.5 Wingsuit boss jumps: the camera reveal (decided by the person, 2026-11-30)

Not built: these wait for the Rift work (section 13, step L4).

Wingsuit boss jumps 3, 7 and 11 use the same principles as the ground ones. Each has a
straight taped run-in, a tower ramp on the skyline, and a short build-up with the speed
climbing. They then add a perspective change. Under the hood it is still one lane: the camera
makes the world feel different.

- **The reveal.** Past the lip the horizon is empty sky, so the run-in looks like it ends at
  nothing. You launch, do your trick and hang at the top. As the arc stalls, the camera pans
  straight down (vertical), and you see you've left the top of a sheer cliff: you're BASE
  jumping. The suit opens and you fly vertically down the face.
- **#3, the first time:** the pure reveal. Skim the cliff face, with pickups placed to collect
  close to the rock.
- **#7:** the reveal, then a short build-up into a window you must thread (a slot in the rock,
  a hole or an arch, from 4.5).
- **#11:** the biggest version. A longer drop, more windows and a tighter line.

The ground boss jumps follow the reference video (Descenders, all boss jumps), and the
wingsuit ones must too:
- A dead-straight run-in, taped on both sides, with the ramp visible on the skyline the whole
  way.
- A build-up of about 3 to 3.5 s.
- A tower ramp 10 or more times the rider's height. It is still about 20 m wide, because 64
  players share it.
- A built landing you can see from the lip.
- The camera stays behind you and rises over the drop.

---

## 8. Preparation and risk

### 8.1 The tier gauge

Built. From the start of the windup until the lip, the HUD's speed band becomes the boss gauge.
It carries the jump's name, coloured bands for ROOKIE, PRO and LEGEND (and APEX on the finale)
scaled to your current vehicle's cruise, and a marker for your speed. Its label reads `PUSH`
below ROOKIE, then the tier you're in, and `LEGEND · POP!` when the tier also needs a perfect
pop. It hides at the lip.

Later: a tick where your entry speed was the last time you hit this boss in this race, and a
red `MAKE IT` line on the gap jumps.

### 8.2 Line choice

The windup corridor has one launch line, straight at the ramp (plus the chicken line, when it
exists).
Under handling v2 the speed tools (tuck, pedal, pump) work best on a straight line, and slash
and drift scrub speed (-6% and -8%), so the fastest windup is a straight one. The course plan's lane forks stay out of the windup: a calm, committed run-in is
the point.

### 8.3 Nitro: save it or spend it

- Nitro on the ground in the windup is the main way to move up a tier. Bots plan C7 asks the
  handling thread to bring Nitro uptime down from 83% to 40 to 60%, which makes saving some for
  the windup a real choice.
- **Nitro payback (decision D4, not built).** Nitro spent during the windup is refunded on a
  clean PRO or LEGEND landing. If you send it and stick it, it was free. If you case it
  or bail, the Nitro is gone along with your speed. This is the only in-race effect beyond the
  normal landing speed rules and the LEGEND boost (section 10.1). Everything else is score
and cosmetics.

### 8.4 Failure, and the chicken line

- **Under ROOKIE speed (built).** On a jump with no gap you're solved short and land on the
  knuckle: no tier and no points. On the five gap jumps (CANYON GAP, BREACH, FREIGHT GAP,
  BROADSIDE and ERUPTION) you fall in. That is a wipeout with the gap's own call-out
  (`INTO THE CANYON`, `THROUGH THE ICE`, `INTO THE CRATER`), and you come back on the far rim
  at 30 m/s or less, about 3 s lost. A boss jump never ends a race.
- **A crash in the air (built)** uses the normal wipeout. A landing that is not clean earns no
  tier and gives back only 60% of your lip speed.
- **Chicken line (later, D5).** Every boss jump gets one, painted `CHICKEN`. It's a normal
  ground line around the kicker and down a side ramp to the run-out, about 0.3 to 0.6 s slower
  at design speed, with no boss score. It shows as `CHICKEN` in the results (a nod to
  Descenders' 1-point "Chicken" trick). It exists so a nervous or new player is never forced
  into a jump.
- **Until the chicken line exists**, a rider below ROOKIE speed on a gap jump always falls in.
  That is harsh on lap 1, where CANYON GAP is the second jump of the race. D14 asks whether a
  slow rider there should scrape onto the far rim with no tier instead.
- **The finale has a gap too** (the crater). D15 asks what a fall there does to the finish.

### 8.5 Something to plan

Built: the gauge and the title card. The rest is later.

- **Before the race.** The lobby's course card shows the four landmarks with your best tier
  per vehicle (a 4 x 4 grid of stamps).
- **In the race.** The HUD chip counts down to the next boss. The tier gauge shows your last
  entry speed on this boss in this race. The last cycle's boss jumps are announced as `FINAL`.
- **Across races.** The Boss Book (section 10) shows which tiers and Crowns are still open, and
  goals point at them ("LEGEND at BROADSIDE on a bike").

---

## 9. Bots, the race and multiplayer

### 9.1 Bots

Not built (section 13, step L2). Today bots have no boss behaviour of their own. Bots follow
the bots plan's brain v2. Additions:

| Bot tier | Boss choice | Lands it (before mistakes) | Pose | Chicken |
|---|---|---|---|---|
| Named rivals | LEGEND, and the Crown on home | 85 to 95% (by `consistency`) | Always their signature pose | Never |
| Contenders | PRO, or LEGEND if `risk` is 0.6 or more | 85 to 90% | 50% | Never |
| Midpack | ROOKIE or PRO | about 80% | 20% | 10% |
| Filler | ROOKIE | about 75% | rarely | 25% |

- Every boss outcome is drawn from `hash32(seed, botId, n)` (`n` is the jump's number), so it's
  deterministic and the same on every client.
- **Nitro reserve**: bots with `nitroIQ` of 0.6 or more hold 35% of their gauge for the
  windup and spend it there. This gives the player a readable model to copy.
- **Near bots** (within 300 m of the player) fly the real arc from the same closed-form solve
  (a few multiplies per tick), with poses. So the pack is in the air around you. **Far bots**
  use the outcome's expected time cost, as in the bots plan's level of detail.
- **Callouts**: a named rival within 150 m who lands LEGEND gets a toast: `ZARA SENT IT ·
  LEGEND`. A rival who chickens gets `REX CHICKENED`.

### 9.2 How many per race

A race is 3 laps of 4 biomes: 12 boss jumps, each bigger than the one before (section 4). Nine
are built. The Rift's three come later. Each lap's geometry is fixed, so every jump can be
learned.

Today the presentation is the same on every jump and the jumps themselves grow. Growing the
presentation as well (bigger crowds, fireworks, `FINAL LAP` call-outs) is later.

**Endless** (`ENDLESS DROP`) reuses the lap 3 versions after lap 3 (built: laps past the third
reuse lap 3's jumps). Later, from lap 4 on, each arena switches to a **Neon** night variant:
emissive neon tags and a neon hoop on the LEGEND line (Descenders' ring-of-fire idea, in our art
direction), with a separate Neon stamp in the Boss Book.

### 9.3 The final boss is the finish line (later)

Today ERUPTION is a jump you land and ride away from. The design for the finish, once the bots
plan's race finish is in (8.1 there: the end of a sunset section):

- The finish line hangs in the sky over the crater's far rim. Your finish time is taken when
  your `s` crosses it, in the air. So the race is decided by the windup and the lip, and the
  landing decides your style score.
- The bots plan's 6 s slow-motion run-out starts at the line, as bullet time for the rest of
  the flight (section 4.3). After the finish the sim isn't racing anyone, so real slow motion
  is fine there.
- A rider who falls into the crater still finishes (D15). A rider on the chicken line, when it
  exists, crosses a second line at the same `s`.

### 9.4 Multiplayer (64 players)

- **Deterministic (built).** Boss geometry is authored and the same for every seed. Tier,
  float `k` and `vy` are a pure function of entry state, so every client sees every arc in the
  same place.
- **The flag is per device (to fix before boss jumps go live).** `?boss=1` changes the course's
  length, and nothing tells the room. `COURSE_VERSION` is sent in the room handshake, but the
  boss flag is not part of it. Two players with different settings would ride different
  courses in the same room. Before the flag is on for everyone, either the room carries it or
  `COURSE_VERSION` goes up and the flag goes away.
- **No contact in boss air (not built).** Rider-to-rider contact (rival bumps,
  `applyNetworkShove`) should be off from the lip until 0.3 s after touchdown. A 64-rider pack
  in the air must not knock each other out of the sky.
- **Wider landings in Mass Drop (not built).** Boss landings 60 m wide in Mass Drop and a
  wider kicker, so a pack can send it together. Note that a perch deck spans the landing's
  width today, because the catch only looks at distance along the course.
- **One protocol addition (later).** The first rider in a room to land LEGEND on a boss gets
  their tag sprayed on the landmark for everyone for the rest of the race. That's one small
  message (`bossLegend {n, riderId}`) relayed by the server. Until then, your own LEGEND tag
  shows on your own screen only.

---

## 10. Scoring and rewards

### 10.1 What each tier earns (decided by the person, 2026-11-30)

The person: LEGEND "should be rewarded ... boost pads that increase your speed by heaps, gives
you points", PRO "some sort of points ... maybe no speed boost", and ROOKIE "just normal, no
extra bonus points". Built (`BOSS_REWARDS`):

| Tier | Zone | On landing |
|---|---|---|
| ROOKIE | Blue | A normal landing. No boss bonus (tricks still score as usual) |
| PRO | Green | 2,500 points. No boost |
| LEGEND | Gold | 5,000 points and a **boost**: your speed is lifted to 125% of your cruise, fading over 3 s (decision D11). It is worth about a third of a second each time, so a run of LEGENDs adds up to a few seconds over a race |
| LEGEND, on the landmark | The perch | A further 2,500 points when you touch down on the deck, and the boost on the final landing is 135% (140% proposed for THE GIANT'S BOARD and BROADSIDE). Built on TORII RUN (6.5) |
| APEX (finale) | Pink | 10,000 points. No boost |

The boost is applied on landing. Painted boost pads in the LEGEND zone were the first plan's
picture of it. They are not built and not needed: the gold zone is the pad. THE GIANT'S BOARD
may still paint pads along the board for the look.

The risk side: LEGEND needs the top speed band, which usually means spending saved Nitro in
the windup, plus a perfect pop. A fall into a gap costs about 3 s (section 8.4). Bots will earn
boosts on their own LEGEND rolls (section 9.1, later), so the boost is part of the race for
everyone.

### 10.2 Boss score

Built: the tier's points, the perch's points, and the air tricks you do on the way (the
existing trick system). A landing that is not clean earns no tier.

The full design, with the parts that are later:

```
boss score = tier base (ROOKIE 0 · PRO 2,500 · LEGEND 5,000 · APEX 10,000)     built
           + landmark landing 2,500                                           built (TORII RUN)
           + air tricks (the existing trick system; repeats score less)       built, x 1.5 later
           + MIRROR pose 1,500 + Crown 2,000                                  later
           then x 1.25 on the home vehicle                                    later
```

The first plan multiplied the tier base by a landing grade (sweet, deep, knuckle, flat). Boss
landings are not graded by angle (6.1), so that multiplier is dropped.

Boss score goes into run score, so it feeds the style half of Drop Points (bots plan 8.2,
`score / 1500` capped at 60). A great boss run can lift a mid-table finish, but can't buy a win.

### 10.3 The Boss Book

Not built (section 13, step L7).

A collection page in the locker. For each of the 4 landmarks, there's a stamp per tier per
vehicle (3 x 4 = 12), plus a Crown stamp and a Neon stamp: 56 stamps in all. It's the
visible "something to work towards".

| Milestone | Reward (all cosmetic: data or texture swaps on existing meshes, as in the bots plan's catalogue) |
|---|---|
| First PRO at a landmark (any vehicle) | A graffiti sticker of the landmark for board and ski graphics and bike frames |
| LEGEND on the home vehicle | A landmark colourway (appended to `COLOURWAYS`) |
| LEGEND on all four vehicles at one arena | A landmark trail (snowflake confetti, red dust, ice shards, firework sparks) from WS10's particle pool |
| Every Crown | The title `FINAL BOSS` and a name-tag frame |
| LEGEND at all four arenas on lap 3 of one race | A finish-line emote: the boss poses as a celebration |
| APEX tier on ERUPTION | A gold title, `APEX`, and your tag on the finish banner (section 4.3) |

Also:

- **Your tag on the landmark.** On a LEGEND landing, your name is sprayed on the landmark in
  graffiti lettering for the rest of the race (section 9.4 for showing it to everyone). It's
  one decal from a small pool, and it reuses the name-tag text atlas.
- **Apex snapshot.** On a PRO or LEGEND landing, one frame at the apex is kept
  as a share card on the results screen. It's copied once to a 540p 2D canvas right after that
  frame renders (no `preserveDrawingBuffer`), at about 3 to 6 ms, once per boss. It's off on
  the low tier.
- **Goals and the Daily Drop** (bots plan 9.x). New goal types: "LEGEND at a named boss on a
  named vehicle", "3 boss jumps PRO or better in one race", "MIRROR at 2 landmarks", "take a
  Crown". The Daily Drop features one boss with a target tier.

Nothing here changes speed, grip, Nitro capacity or shields, and nothing is for sale. The
in-race effects are the LEGEND boost (10.1) and the Nitro payback, if the person
chooses it (D4).

---

## 11. Presentation details

### 11.1 Camera (`src/render/camera.js`)

Built, and approved on TORII RUN. The boss camera is the chase camera with three blends:

- **Windup** (`bossReveal`). Over the last 150 m of the run-in the camera rises and pulls back,
  so the landmark and the drop come into view over the lip.
- **Air** (`bossBlend`). The camera drops back 7 to 9 m behind the rider and widens. On a jump
  with a steep kick (`bossSteep`) it sits low and looks ahead along the flight, so you see the
  landmark's side and the landing, not the landmark's roof.
- **Perch** (`perchLift`). For a LEGEND flight coming down onto a perch, the camera climbs to
  look down onto the deck.

It never cuts, so left and right always mean left and right.

Later, if wanted (D2): a `hero` cut to a low crane shot at the apex (the rider in the
upper-centre third, the landmark in the lower third, the horizon low), with a
`Boss cam: Full / Light / Off` setting. It would cut after the lip and be back 1.0 s before
touchdown. Per-jump camera tweaks go through the integrating thread, not the arena threads.

### 11.2 HUD (`src/ui/hud.js`)

- **Built:** the tier gauge (8.1), the title card (`BOSS JUMP 4 / 9`, the name, and what PRO and
  LEGEND pay), letterbox bars, the result banner on landing, and the perch toast.
- **To fix with shared prep:** the perch toast's text is fixed to `TORII TOP!`. It becomes the
  jump's own label. The card's `/ 9` becomes `/ 12` with the Rift's jumps.
- **Later:** the boss chip (countdown and best tier), the predicted-touchdown marker (a
  closed-form solve of the float arc against the landing, so it costs nothing per frame), and
  rival call-out toasts.

### 11.3 Audio (`src/audio/synthAudio.js`, procedural, no new assets)

Built: a riser in the windup, a launch sound at the lip and a landing hit per tier.

Later: the riser's pitch following your speed through the bands, near silence with a heartbeat
at the lip, a crowd swell at the apex, and each jump's own show-moment sound (the train's horn,
the broadside, the beat drop, the eruption).

### 11.4 Scenery and art (`src/render/bossScenery.js`, `src/render/boss/`)

- **One module per jump** in `src/render/boss/landmarks/`, called by `BossScenery` with the
  jump's record. Shared pieces (`_scaffold`, `_deck`, `_zones`, `_arch`, `_funnel`, `_hero`,
  `_tierArc`, `_pylons`) live in `BossScenery`. Each arena has a kit file for its materials and
  shared builders (`japan.js` today, and `frost.js`, `rim.js` and `summit.js` from shared prep).
- **GLB landmarks.** Hero landmarks are GLB models built or edited in headless Blender
  (`pip install bpy`), with build scripts in `art/landmarks/`, exported without normals, with a
  few flat materials and no textures, and loaded with `loadLandmark(name)` from
  `public/assets/landmarks/`. A procedural placeholder stands in until the model loads. When
  the person supplies a competing model, both are judged by a blind panel and the best parts
  are merged (`TORII-TEMPLATE.md` section 3). The prompt pack for those models is
  `briefs/GLB-PROMPTS.md`.
- **Themed kickers and run-ins.** Every jump has the same timber tower, yellow chevrons and
  taped funnel today. Each arena themes its own (a lift pylon, rock and scaffold, festival
  truss, basalt) through the `dress` overrides from shared prep. The riding surface, the width
  and the lip height stay as the sim has them.
- **Tier paint is the same on every jump**: blue, green, gold, and pink for APEX
  (`TIER_COLORS`). The first plan's white, yellow and pink were replaced when the jumps were
  built.
- **Backdrops and the valley.** A far landmark is its own self-lit model, placed per jump, and
  the horizon ranges sink across the run-in so it stands clear (`vista.open`,
  `g.userData.valley`).
- **Art direction**: graffiti cel shading, thick ink, chunky shapes. Each landmark carries a
  big wildstyle piece with its name.
- **The weather front** (visual thread WS11) plays on the run-out, after the landing
  (section 3). It needs no per-jump override.

---

## 12. Performance (mobile, 64 riders)

(Rewritten in the audit from measurements.)

The first plan budgeted one draw call and 8,000 triangles per landmark. What is built, measured
by building each jump's scenery headless (GLB heroes not loaded):

| # | Jump | Meshes (one draw call each) | Shadow casters | Triangles |
|---|---|---|---|---|
| 1 | LIFT GAP | 360 | 207 | 13,112 |
| 2 | CANYON GAP | 322 | 121 | 16,628 |
| 4 | TORII RUN | 2,492 | 2,323 | 60,136 (the pagoda's 19,000 on top) |
| 5 | BREACH | 296 | 115 | 14,736 |
| 6 | FREIGHT GAP | 343 | 119 | 10,724 |
| 8 | THE DROP | 348 | 140 | 100,428 (7,200 crowd instances) |
| 9 | THE GIANT'S BOARD | 295 | 120 | 11,808 |
| 10 | BROADSIDE | 373 | 137 | 17,380 |
| 12 | ERUPTION | 484 | 141 | 41,080 |

The visual plan's budget for the whole frame is 200 draw calls on high, 140 on medium and 100
on low, across all passes (`plans/aaa-visual-overhaul/budgets.json`). Only the jump you are
near is alive, so the cost is per jump, but the run-in, the kicker and the hero are all in view
together from the top of the windup.

**How it is brought inside the budget** (shared prep P3, then each arena):

- **Bake.** After a landmark module has run, every static mesh in the jump's group is merged by
  material into one mesh per material. Pieces marked `userData.dynamic` are left alone.
- **Instancing.** Repeated kit pieces (torii, trees, lanterns, the crowd, chairs, cannons) are
  `InstancedMesh`.
- **Shadows.** Only the kicker and the hero cast shadows on high, only the hero on medium, and
  nothing on low.
- **Report.** `BossScenery.stats(id)` gives the counts for a built jump, and each build thread
  reports them.

Budget per jump:

| Item | High | Medium | Low |
|---|---|---|---|
| Static meshes after the bake | 40 | 30 | 20 |
| Instanced meshes (kits, crowd, chairs) | 8 | 6 | 3 |
| Dynamic meshes (show moment, moving set piece) | 30 | 20 | 10 |
| Shadow casters | The kicker and the hero | The hero | None |
| Triangles, GLBs included | 60,000 | 30,000 | 12,000 |
| Hero GLB | 20,000 triangles, 0.5 MB | Same file | Placeholder shape only |
| Crowd or other instances | 1,500 | 600 | 200 |
| Transparent or additive meshes (smoke, flame, lasers) | 20 | 12 | 6 |
| New GLB download per arena | 1.5 MB in total | | |

Other costs:

| Item | Budget | How |
|---|---|---|
| Course props during a boss | Net zero | The windup and landing have no other props (a test checks that nothing stands in a boss jump's run-in, flight or landing) |
| Sim | Negligible | The float and tier solve is closed form and runs once at the lip |
| GLB loading | No hitch at the jump | Models load in the background and the placeholder stands until they arrive. A jump must work if its model never loads |
| Hitstop | 50 ms | Uses the existing `hitstopT`, as kickers do today |
| Fireworks, confetti, cloud burst (later) | Inside WS10's pool | At most 300 particles (80 on low) |
| Apex snapshot (later) | About 3 to 6 ms, once per boss | Skipped on the low tier |

**Gate.** On the medium tier, the worst frame from 1 s before the lip to 1 s after touchdown
stays within the visual plan's frame budget. This is measured on a phone in the integration
step (section 13), with `BossScenery.stats` as the early warning.

---

## 13. Work order

(Rewritten in the audit. The first plan's steps BJ0 to BJ7 assumed one thread building one arena
at a time. BJ0 to BJ2 are done in a different shape, and the person asked for concurrent
threads.)

Everything stays behind `?boss=1` (remembered on the device; `?boss=0` turns it off). With the
flag off, the game is unchanged and a test checks it.

| Step | Work | Brief | Who | Done when |
|---|---|---|---|---|
| Done | The first playable slice: nine ground jumps in the planner, the float launch, tiers, rewards, gaps, gauge, title card, camera, audio, placeholder scenery | | The boss jump thread | Merged on `claude/project-thread-97ja4y` |
| Done, still open | TORII RUN taken to approval: steep kick, pagoda height gauge, perch, GLB landmarks, Fuji backdrop, valley. Open items in `TORII-TEMPLATE.md` section 6 and `AUDIT.md` section 8 | `TORII-TEMPLATE.md` | The boss jump thread | The person signs off TORII RUN |
| 1 | **Shared prep.** The arc-first solve. One perch record per jump, with a sloped deck and a landing long enough to catch it. The scenery bake and stats. Dressing overrides and arena kit files. One test file per arena. Clean-up of cut modules and stale design data | `briefs/00-shared-prep.md` | One thread | Its pull request is merged into `claude/project-thread-97ja4y` |
| 2a | **Frost Park**: LIFT GAP, BREACH, THE GIANT'S BOARD, and BIG FROST | `briefs/frost-park.md` | One thread | The checks in `briefs/README.md` section 5 pass, shots handed over |
| 2b | **The Rim**: CANYON GAP, FREIGHT GAP, BROADSIDE, and THE MOUTH | `briefs/the-rim.md` | One thread, at the same time | Same |
| 2c | **The Summit**: THE DROP and ERUPTION, and the volcano's second and third acts | `briefs/the-summit.md` | One thread, at the same time | Same |
| 3 | **Integration.** Merge the three arenas. A performance pass on a phone at medium (section 12's gate). One test build. The person's playtest of a whole race (14.3) | | The boss jump thread, or one new thread | The person has flown all nine |

Rules for steps 2a to 2c (in full in `briefs/README.md`):

- Each thread owns its own landmark modules, kit file, models, test file and its own lines in
  `BOSS_KICK` and `BOSS_GAPS`. It does not edit the shared sim, camera, `BossScenery`, the Japan
  kit or TORII RUN.
- Each works on its own branch cut from `claude/project-thread-97ja4y` after step 1, with a
  draft pull request into that branch.
- No thread rebuilds the test build or pushes to `main`. The person's approval for that build
  was given to the boss jump thread. Screenshots and contact sheets go to project files.
- Nobody waits for a model from the person. Each thread ships its own Blender model and swaps a
  better one in later.

**Later**, in rough order of value. None of these blocks the nine jumps:

| Step | Work | Depends on |
|---|---|---|
| L1 | The chicken line, and D14's lap 1 leniency. Contact off in boss air. The boss flag in the room handshake or a `COURSE_VERSION` bump (9.4) | Nothing. Needed before boss jumps are on for everyone |
| L2 | Bots on boss jumps: tiers, Nitro reserve, near-bot arcs, call-outs (9.1) | Bots phase 1 (brain v2) |
| L3 | The finish in the air on ERUPTION, bullet time after it, the wide shot of the whole mountain (9.3) | Bots phase 2 (the finish line) |
| L4 | The Rift's wingsuit jumps: THE EDGE, KEYHOLE, SUNGATE. A wing boss launch, the camera reveal, flight tiers (7.4, 7.5). A wingsuit at a ground boss | Course plan C5 (the Rift) and `WING_V2` |
| L5 | Boss poses and MIRROR, the home multiplier and the Crown (7.2, 7.3) | Rider animation clips (PR #10) |
| L6 | The hero camera cut and the apex snapshot, if the person wants them (D2) | L5 helps |
| L7 | The Boss Book, rewards, goals, the room-wide LEGEND tag (10.3) | Bots phases 2 and 5 |
| L8 | Presentation that grows lap by lap. Endless Neon variants. Tuning from telemetry | The nine jumps |

---

## 14. Verification

### 14.1 Unit tests (`node --test`)

In `tests/boss.test.mjs` today (11 tests):

- Every jump is bigger than the one before in height, length and drop.
- The tier comes from speed against your own cruise, and LEGEND and APEX need the pop.
- The float solve peaks at the apex and comes down on the target.
- Flag off leaves the course exactly as it was.
- Three jumps per lap, in race order, and every biome still fits its drop.
- Gap jumps can be failed, and short means you go in.
- Each tier lands in its own zone on every ground vehicle. This covers a new `BOSS_KICK` line
  without editing the test.
- LEGEND pays points and a boost, PRO points only, ROOKIE nothing.
- TORII RUN's LEGEND touches the perch for a bonus, and PRO rides under it.
- Each boss biome is longer by its jump, so its act of features stays in front of it.
- Nothing stands in a boss jump's run-in, flight or landing.

Added by shared prep:

- **Same arc on every vehicle.** For every jump, vehicle and tier the launched apex is the
  designed apex within 0.5 m, and the slowest vehicle's air time is at most
  `sqrt(FLOAT_MAX / FLOAT_MIN)` times the fastest's.
- **The perch flight ends on the landing.** For every jump with a perch, on every vehicle, the
  final touchdown is before the landing's end.

Added by the arena threads, each in its own file (`tests/boss-frost.test.mjs` and so on):

- The perch catches LEGEND and not PRO, per jump.
- No two tier zones of any jump overlap (The Summit, with the APEX fix).

Later, with their features: the chicken line is 0.3 to 0.6 s slower than a ROOKIE landing and
never faster than any tier. A rider who makes no input never crashes at 0.85 to 1.25 times
cruise. Crossing the finish in the air records the time. The course plan's pacing gates hold
with boss jumps on.

### 14.2 Harnesses

- **`node tools/boss/fly.mjs`** (added with the audit). Flies every built jump in the real sim
  on board, skis and bike at 0.97, 1.04 and 1.12 times cruise with a perfect pop, and prints
  the tier, the landing distance, the apex, the air time, the float and the launch angle. It
  flags any flight that lands outside its tier's zone. `--jumps 1,5,9` picks jumps. `--kick`
  tries a steep kick without editing the game.
- **Preview shots** (`TORII-TEMPLATE.md` section 5). `npm run preview:dev`, then
  `?boss=1&lap=race&s=<s>&cam=rider&tier=LEGEND`, at four points: the top of the run-in,
  mid-ramp, 30 m past the lip, and the landing, for ROOKIE and LEGEND.
- **Real flights.** In the game, on each vehicle at three speeds with a pop. Under swiftshader,
  `__apexDrop.setFixedDt(1 / 60)` slows the game for screenshots.
- **`BossScenery.stats(id)`** (from shared prep) for the scenery counts in section 12.
- **`tools/landmark-view/`** to look at a model before it goes in the game.
- Later: the race harness (`tools/bots/race-sim.mjs`) reporting tier, chicken and crash rates
  per bot tier, and telemetry (`?telemetry=1`) per boss: entry speed against the bands, pop
  timing, tier, Nitro spent, chicken, crash cause.

### 14.3 Playtest (for the person)

After integration, a whole race with boss jumps on, once on each ground vehicle:

1. Did you see the landmark coming, and did you look forward to it?
2. In the windup, did you know what you needed to do to get PRO or LEGEND?
3. Did you feel you were jumping over, past or onto something on every jump?
4. Did the hang feel floaty in a good way, or too slow? Was any jump's air too long?
5. Did landing on the landmark feel like a reward, and could you tell you had done it?
6. Did each jump feel bigger than the last?
7. After the race, did you want to go back for a tier you missed?

---

## 15. Risks

| Risk | Mitigation |
|---|---|
| The same jump flies differently on each vehicle, because the fastest vehicle in an arena has almost twice the slowest's speed | The arc-first solve (6.2) gives every vehicle the designed arc. D13's float floor caps the slow vehicle's air time at 1.35 times the fast one's |
| A copied kick makes later jumps far too big (114 m apex, 10 s of air on the finale) | Per-jump kicks that shrink as the jumps grow (6.2). `fly.mjs` checks the apex, the air time and the launch angle before any art is built |
| A perch flight lands past the end of the landing, as TORII RUN's does today | The perch rule in 6.5, a landing extension from shared prep, and a test that the final touchdown is on the landing |
| Scenery draw calls (300 to 2,500 meshes per jump) | The bake, instancing and the shadow policy in section 12, reported per jump with `BossScenery.stats` |
| Three threads edit the same files | Shared prep lands first. Each arena owns its own files and lines. Changes to shared files go through the coordinator |
| A gap jump with no chicken line punishes new players | D14's lap 1 leniency until the chicken line is built (step L1) |
| Players with different boss settings share a room | The flag joins the room handshake, or `COURSE_VERSION` goes up, before boss jumps are on for everyone (9.4) |
| Stale design data sizes something wrong | `boss-jumps.json`, `schematics.html`, `markers.mjs` and `boss-table.mjs` are marked out of date here and regenerated or retired in shared prep |
| 12 boss jumps in a race could wear thin | Lap 1's jumps are the smallest, each has a full act in front of it, and every lap changes your relationship to the landmark. Telemetry tracks it |
| The float feels like moon gravity | It's tunable (`FLOAT_MIN`, the kicks). D13 shortens the longest flights. The playtest asks about it |
| A model from the person arrives late or not at all | Every landmark ships with our own Blender model and a procedural placeholder. A better model is swapped in when it comes |
| Riders can't see what they jump | The five visibility rules in section 4.4, checked from the rider camera at the top of the run-in and at mid-ramp for every jump |
| A pack of 64 in the air | No contact in boss air and wider landings in Mass Drop (9.4, step L1) |
| LEGEND boosts snowball the leader | The boost fades in 3 s and is worth about 0.3 s. Bots will earn it too. D11 sets the size, and telemetry checks the gap it opens |
| The Rift's entry and exit are still moving | The Rift's jumps wait for the course plan's Rift work (step L4) |

---

## 16. Decisions for the person

Recommended answers in bold. D13 to D17 are new from the audit.

| # | Decision | Options | Recommended |
|---|---|---|---|
| D1 | How many and how they grow | A boss jump at every biome change on every lap, 12 per race, each more epic, with a huge finale | **Decided by the person on 2026-11-30.** Section 4 |
| D2 | A hero camera cut | (a) Keep the chase camera on every jump, as approved on TORII RUN. (b) Add a crane-shot cut at the apex with a `Boss cam` setting | **(a)** for now. Look at (b) again once all nine can be flown |
| D3 | Slow motion | (a) Float gravity everywhere (real time, multiplayer-safe), plus a little real slow motion (0.6x around the apex) in solo races where every rider is local. (b) Float only. (c) Real slow motion everywhere | **(a)**. (c) breaks live multiplayer sync. Only the float is built |
| D4 | Nitro payback on PRO or LEGEND landings | (a) Yes. (b) No: score and cosmetics only | **(a)**. It makes saving Nitro a plan, and sticking it pays it back. Not built |
| D5 | Chicken line | (a) Every boss has one (slower, no score). (b) No escape: everyone jumps | **(a)**. Nobody gets forced into it. Not built (step L1) |
| D6 | The final boss is the finish | (a) The finish line hangs over ERUPTION's far rim and you finish in the air, then bullet time. (b) The finish is after the landing | **(a)**, with the race finish (step L3) |
| D7 | Arenas and names | The line-up in section 4.2: BIG FROST, THE MOUTH, the Rift's cliff and THE VOLCANO as the four hero landmarks, with 12 named jumps | **Keep these** as working titles. Rename them freely |
| D8 | Room-wide LEGEND tag | (a) The first LEGEND in a room is sprayed on the landmark for everyone (a small server message). (b) Only on your own screen | **(a)**, later (step L7) |
| D9 | Moving set pieces | (a) Chairlift chairs, a freight train, a shark, cannons (no collision, fired for your own rider). (b) Static landmarks only | **(a)**. Moving set pieces are what players remember most (section 2.5) |
| D10 | How the laps vary | (a) One hero landmark per arena that goes from the horizon (lap 1) to beside you (lap 2) to over or through it (lap 3), with a different jump each lap. (b) 12 unrelated jumps, each crazier | **(a)**. It's a promise and a payoff, it keeps the awe fresh by changing the view each lap, and it needs 4 hero pieces instead of 12 (section 4.1) |
| D11 | LEGEND boost size | (a) +25% of cruise, fading over 3 s (about 0.3 s gained). (b) +15% (about 0.2 s). (c) +40% (about 0.5 s) | **(a)**, built. It feels like "heaps" without deciding races on its own. One kicker per jump and the tier rewards in 10.1 are **decided by the person on 2026-11-30** |
| D12 | SKYHOOK | Cut with the 2026-11-30 line-up (THE DROP took its place). It stays a spare | Nothing to decide |
| D13 | The float floor. Today the slowest vehicle gets up to 1.58 times the fastest's air time on the same jump | (a) Raise `FLOAT_MIN` from 0.4 to 0.55: at most 1.35 times. (b) Keep 0.4 | **(a)**, after flying TORII RUN once with it. It shortens TORII's board and bike flights a little |
| D14 | Gap jumps while there is no chicken line: a rider below ROOKIE speed always falls in | (a) Keep the fall on laps 2 and 3. On lap 1 (CANYON GAP) a slow rider scrapes onto the far rim with no tier. (b) Always fall. (c) Never fall until the chicken line exists | **(a)** |
| D15 | Can the finale be failed (`INTO THE CRATER`)? | (a) Yes, and the respawn puts you across the finish with the 3 s penalty, so the race always ends. (b) No: below ROOKIE you land short on the far rim | **(a)** |
| D16 | A landmark landing on the finale | (a) No: APEX is the finale's top reward. (b) Yes, a perch for LEGEND or APEX | **(a)**. Look again after the other eight |
| D17 | BIG FROST's size. The first plan said 45 m. With the steep kick he needs to be about 60 to 90 m to work as a height gauge and to show above the lip while holding the board | (a) Let the geometry size him. (b) Hold him at 45 m and lower the kicks at Frost Park | **(a)** |

---

## Sources

- Descenders wiki, How to play guide: https://descenders.gamepedia.com/How_to_play_guide_for_Descenders
  and https://descenders.fandom.com/wiki/How_to_play_guide_for_Descenders?oldid=2802
- Descenders wiki, Highlands: https://descenders.fandom.com/wiki/Highlands
- Descenders wiki, The Grand Tour: https://descenders.fandom.com/wiki/The_Grand_Tour?oldid=3142
- Speed for all boss jumps guide (steamah): https://steamah.com/descenders-speed-for-all-boss-jumps-guide/
- Steam community discussions: https://steamcommunity.com/app/681280/discussions/0/3108018050525158908
  and https://steamcommunity.com/app/681280/discussions/0/2860219962083722399
- "Don't look down" achievement (TrophiesHunter): https://trophieshunter.com/games/descenders-pc-xbox/achievements/don-t-look-down
- Red Bull Hardline in numbers (headline only; the body did not load): https://www.redbull.com/gb-en/red-bull-hardline-in-numbers
- SSX 3 big air preview (GameSpot): https://www.gamespot.com/articles/ssx3-big-air-big-scores-big-combos/1100-6074830/
- Über trick system (Giant Bomb): https://giantbomb.com/wiki/Concepts/Uber_Trick_System
- 11 insane moments from Trials Fusion (Xbox Wire): https://news.xbox.com/en-us/2014/04/21/games-11-insane-moments-trials-fusion/
- The person's reference: a Descenders clip by NoMoreRobots on YouTube Shorts (two screenshots,
  in project files under `boss-jumps/reference/`)
- `TORII-TEMPLATE.md` and `AUDIT.md` in this folder: what TORII RUN taught, and the 2026-11-30
  audit with its measurements
- Repository plans: `plans/course-redesign/` (PR #7), `plans/vehicle-handling/` (PR #6),
  `plans/bots-and-progression/` (PRs #8, #9), `plans/aaa-visual-overhaul/` (PRs #3, #4),
  `plans/rider-animation/` (PR #10)
