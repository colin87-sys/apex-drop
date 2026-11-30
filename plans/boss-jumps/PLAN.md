# APEX DROP: boss jumps at every biome transition

This is the plan for adding **boss jumps** to APEX DROP: one big, authored, cinematic
set-piece jump at each of the four biome borders, which the player can see coming, prepare
for, and get better at over many races. It is a plan only. Nothing here is built yet.

It is written for the thread that will build it. Read sections 1 to 5 once, then work
through section 13 in order. Companion file:

| File | What it holds |
|---|---|
| `../../tools/boss/boss-table.mjs` | Tier sizing with the sim's gravity: for each vehicle and tier, the entry speed, launch speed, float gravity, apex, air time and landing angle (section 6) |
| `boss-jumps.json` | The 12 race boss jumps as plain marker data for previewers and level tools: run-in, lip, apex, tier zones, landing end and landmark per jump, in course metres (`s`, the same axis as `game.s`). Regenerate with `node tools/boss/markers.mjs > plans/boss-jumps/boss-jumps.json` |
| `schematics.html` | To-scale side and top views of all 12 jumps: the three tier paths off one kicker, what you clear and by how much, the LEGEND boost pads, and the per-jump size table. Open it in a browser |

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

## 3. Core concept: the border is in the air

Today a biome border is a 55 m blend, and the visual thread's WS11 hides the swap behind a
short weather front (fog thickens, the sky and grade cross while the haze is densest, then the
new biome emerges). A boss jump moves that moment into the air:

```
 biome A (outgoing)                         border                     biome B (incoming)
 ───────────────────────────────────────────────┼──────────────────────────────────────────
  reveal ...... windup (3 s, calm, straight) lip  apex (front + swap)   tiered landing  run-out
  landmark on   corridor, speed gauge,       ╱‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾╲                    (calm,
  the horizon   chicken line splits off     ╱    hero cam, pose    ╲  ROOKIE PRO LEGEND  then the
                                           ╱  landmark at your side ╲                next act)
```

You take off in clear air in biome A, with the landmark beside you. You rise into the
front, the world swaps while you're in the cloud, and you come out over biome B with its
whole vista spread below you. Then you land on a long landing painted with three tier zones.
Each border's landmark is part of biome A's kit, so it's the thing you have been riding
towards for the whole biome.

The boss jumps are **authored set pieces**: the same geometry in every race and every
seed. Only the acts between them are generated. That is what makes them learnable, and what
makes "your best at the Big Frost" mean something.

---

## 4. Twelve boss jumps: four arenas, three laps, one finale

**Decided by the person (2026-11-30):** a boss jump at every biome change on every lap, and
they get "progressively more epic" so that "the final one should feel really, really, really
cool". A race is 3 laps (bots plan 8.1: 3 biome cycles) of 4 borders, so there are **12 boss
jumps per race**. The 12th is the finish.

### 4.1 How it's structured: promise, pass, conquer

Two ways to make 12 jumps were considered:

- **12 unrelated jumps**, each crazier than the last. Maximum novelty, but no promise and
  payoff, and three times the hero art to build and stream on phones.
- **One hero landmark per arena that changes role each lap** (the person's suggestion: "have
  the boss in the background in one lap, and then by the final lap ... jump over that boss").

**Chosen: the second, with a different jump every lap.** Each border is an arena with one hero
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
jump is proportionally, it becomes more and more epic"), not only every lap. Sizes per jump
(`SIZES` in `tools/boss/markers.mjs`). Air time is a LEGEND launch on skis at that lap's
cruise; boards hang about a third longer. The wingsuit jumps (3, 7, 11) have no kicker; they
grow by how tight the gap is and how big the thing around it is.

| # | Jump | LEGEND zone (m past lip) | LEGEND apex (m above lip) | Drop at LEGEND (m) | Air, skis | What makes it big |
|---|---|---|---|---|---|---|
| 1 | LIFT GAP | 120 | 8 | 13 | 1.7 s | A chairlift crossing at lip height |
| 2 | CANYON GAP | 130 | 9 | 15 | 1.8 s | The first jump you can fail: a 60 m gap over a 120 m deep canyon, revealed 2 s before the lip |
| 3 | THE CRACK | 140 | (wingsuit) | 17 | | A 14 m crack in a 70 m ice wall |
| 4 | STADIUM BOOTER | 150 | 11 | 19 | 2.1 s | A packed grandstand, top row 3 m under you |
| 5 | SHOULDER HIGH | 170 | 13 | 24 | 2.2 s | Level with BIG FROST's head (45 m) |
| 6 | FREIGHT GAP | 180 | 14 | 28 | 2.3 s | A 95 m gap and a train on a bridge right under you |
| 7 | KEYHOLE | 195 | (wingsuit) | 31 | | An 8 m hole, then a 6 m hole, in an 80 m fin |
| 8 | SKYHOOK | 205 | 17 | 35 | 2.7 s | A shipping container slung between two cargo helicopters, right across your line |
| 9 | THE GIANT'S BOARD | 230 | 19 | 44 | 2.8 s | Land on BIG FROST's board, 13 m above the snow |
| 10 | THE MOUTH | 250 | 22 | 52 | 3.0 s | Through a 40 m arch and off a 112 m drop |
| 11 | SUNGATE | 270 | (wingsuit) | 58 | | Through a 35 m arch in a 130 m ice mountain |
| 12 | THE APEX DROP | 340 | 35 | 80 | 4.1 s | A 60 m tower, the whole stadium, finish in the air |

Presentation per lap:

| | Lap 1: promise | Lap 2: pass | Lap 3: conquer | Finale (jump 12) |
|---|---|---|---|---|
| LEGEND apex (m above lip) | 8 to 11 | 13 to 17 | 19 to 25 | 35 |
| Windup | 2 s | 2.5 s | 3 s | 3.5 s, roll-in from a tower |
| Footprint across the border | about 380 m | about 500 m | about 600 m | about 650 m |
| Camera | Light (Full the first time you ever meet it) | Full | Full, bigger crowd, fireworks, `FINAL LAP` | Full, plus true slow motion after you cross the finish |

(Speeds also rise by 4.5 m/s per lap
(`PHYSICS.tierSpeedBonus`), and the bands follow each lap's cruise, so later laps are faster
and bigger at once.)

### 4.2 The line-up

Biome order per lap is alpine, canyon, chasm (the Rift), sunset. All landmarks are original
designs in our graffiti style. Every jump follows the one-straight-line rule (section 2.6):
run-up, landmark and landing on one line.

| Arena | Hero landmark | Lap 1: promise | Lap 2: pass | Lap 3: conquer |
|---|---|---|---|---|
| Frost Park (alpine to canyon) | **BIG FROST**: a 45 m snow sculpture of a chunky toy rider with a screen face, holding a snowboard over its head | 1. **LIFT GAP** | 5. **SHOULDER HIGH** | 9. **THE GIANT'S BOARD** |
| The Rim (canyon to Rift) | **THE MOUTH**: a huge sandstone arch on the canyon rim, painted as a roaring graffiti mouth, over the Rift's 112 m drop | 2. **CANYON GAP** | 6. **FREIGHT GAP** | 10. **THE MOUTH** |
| Rift Out (Rift to sunset) | **SUNGATE**: a natural arch right through an ice mountain at the Rift's mouth, with the sun setting exactly inside it | 3. **THE CRACK** | 7. **KEYHOLE** | 11. **SUNGATE** |
| Summit Stadium (sunset to alpine) | **THE APEX TOWER**: a mega-ramp roll-in tower on the summit above the stadium | 4. **STADIUM BOOTER** | 8. **SKYHOOK** | 12. **THE APEX DROP** (finale) |

| # | Boss jump | What you jump over or fly through | Where the landmark is | Inspired by |
|---|---|---|---|---|
| 1 | LIFT GAP | A kicker over the chairlift: the cable crosses 30 m out, level with the lip, chairs swinging just below it | BIG FROST far down the line, framed dead centre | Hardline's road gap; the clip's approach |
| 2 | CANYON GAP | A 60 m gap between two rock fins over a 120 m deep slot canyon, hidden until the last 2 s of the run-in. The first jump you can come up short on. Big backflip bonus (about three times McGarry's 22 m gap, because we're going over 220 km/h) | THE MOUTH glowing on the rim far ahead | Kelly McGarry's canyon-gap backflip |
| 3 | THE CRACK | (wingsuit) A narrow crack in an ice wall, then out of the Rift | SUNGATE far ahead, the sun inside it | Corliss's Crack and Flying Dagger |
| 4 | STADIUM BOOTER | A booter over packed grandstands that fill the dip, top row 3 m below the lip | THE APEX TOWER on the summit above the stadium | SSX big air |
| 5 | SHOULDER HIGH | A big kicker beside BIG FROST: at the apex you're level with its head and shoulders | Right beside you, its face turning to follow you | The person's clip |
| 6 | FREIGHT GAP | A 95 m canyon gap with a graffiti freight train crossing a trestle bridge 40 m out, its roof level with the lip | THE MOUTH filling the view ahead as you land | Descenders' Highlands train |
| 7 | KEYHOLE | (wingsuit) A small hole through an ice fin; LEGEND takes a second, smaller hole | SUNGATE looming close, filling the sky | Uli Emanuele's 2 m hole |
| 8 | SKYHOOK | Two cargo helicopters hover either side of the line, carrying a graffiti shipping container slung between them, 70 m out with its roof 3 m above the lip. You fly over the container and between the helicopters; LEGEND passes level with them, in their rotor wash | THE APEX TOWER beside the stadium | Helicopter tandem lifts; Descenders' helicopter jumps, done our own way (D12) |
| 9 | THE GIANT'S BOARD | One kicker. BIG FROST leans in from beside the landing, holding its board out flat over the line. ROOKIE lands in front, PRO flies under the board, LEGEND lands on the board and its boost pads fire you off the tail | You land on it | The person's "land on his snowboard" |
| 10 | THE MOUTH | Through the arch, off the rim and over the Rift's 112 m drop; the wingsuit opens at the apex | You go through it | Maddison's Corinth Canal; Thovex's arch |
| 11 | SUNGATE | Through the arch in the ice mountain, into the sunset | You fly through it | Heaven's Gate (Tianmen Mountain) |
| 12 | THE APEX DROP | Roll in from the tower, over the whole stadium, through a jet-smoke arch, across the finish line hung between two helicopters | You drop from it | Danny Way's Great Wall jump; Red Bull's sky tunnel |

### 4.3 The finale: THE APEX DROP

The game is called APEX DROP, so the last boss jump is the apex drop. On the final lap the
stadium arena becomes the finish:

1. **The climb.** THE APEX TOWER, a mega-ramp roll-in on the summit ridge above the stadium
   (Danny Way scale), with both SKYHOOK helicopters hovering beside it holding the finish
   banner. You've seen it on every lap: from the stadium on lap 1, beside you on lap 2.
2. **The drop-in.** A 3.5 s roll-in straight at the setting sun. The crowd fills both sides,
   and the gauge has a fourth band, `APEX`, above LEGEND.
3. **The launch.** Up to 37 m above the lip, with up to 6.8 s of air. Two jets cross
   overhead laying a graffiti-coloured smoke arch, and you fly through it (Red Bull's "painted
   sky tunnel"). At the apex the camera pulls out wide: the whole mountain you've just raced is
   laid out below you (BIG FROST, THE MOUTH, SUNGATE and the stadium), in the low sun.
4. **The finish line is in the sky.** The finish arch hangs between the two helicopters,
   under the arc. Your race time is taken as you pass it in the air (section 9.3).
5. **Bullet time.** Once you've crossed the finish your race is over, so the sim can really
   slow down for you: 0.3x for the rest of the descent while the camera orbits you, with
   fireworks going off and the field still flying past. Then you land into the snowpark
   (the start of lap 4 that nobody rides), and the results come in.
6. **APEX tier** (fourth tier, finale only). Hit the APEX band with a perfect pop, hold your boss
   pose through the arch, and land sweet. You get a gold `APEX` stamp, and your tag is sprayed
   across the finish banner. The game's title becomes your trick.

### 4.4 Notes

- **BIG FROST reacts.** Its screen face follows the nearest rider, shows "!!" as you fly past,
  a heart on a LEGEND landing and "x_x" on a bail. That costs one emissive texture swap, using
  the toy riders' screen-face technique.
- **The Rim and Rift Out wrap the Rift.** The Rift (course plan section 8) already starts with
  an Exit and ends with an Out. THE MOUTH is the full Exit. CANYON GAP and FREIGHT GAP are
  earlier, smaller jumps that land on the far rim, with THE MOUTH in view. THE CRACK, KEYHOLE
  and SUNGATE are versions of the Out. Their tiers are measured as in section 7.4.
- **You can see what you jump** (the person: the chairlift "has to be almost like in line
  with your lip ... so you feel like you're jumping over something"). On the run-in the camera
  looks along the kicker, so anything well below the lip hides behind it until you're already
  in the air. Lift gaps, bus jumps and Descenders' boss jumps solve it the same way, and every
  jump here follows four rules: (1) the thing you clear sits at about lip height, from 3 m below
  to 1 m above; (2) it sits 10 to 40 m past the lip, so it passes under you on the way up while
  you're still looking at it; (3) it crosses your line (a cable, a train, a row of fans), so it
  reads as something you jump over; (4) even the ROOKIE path clears it by 3 to 5 m. That's why
  the chairlift is level with the lip, the train runs on a trestle bridge instead of the canyon
  floor, and the grandstand's top row starts just under the lip. (Image sites were blocked
  from the research session, so this comes from the geometry and how these jumps are generally
  built, not from frame-by-frame study. Worth checking against reference footage in the art
  pass.)
- **Collision matches what you see.** Players' top complaint about flying in games is
  invisible geometry. The holes and gaps (KEYHOLE, SUNGATE, the nose of BIG FROST's board) use
  collision shapes slightly *smaller* than the art, never bigger, and a glancing touch is a
  scrape, not a crash (course plan 8.3).
- **Moving set pieces** (the chairlift, the train, the helicopters and the jets) are deterministic, so every client sees
  them in the same place. The train and the jets are timed so that it's under the gap when the leading rider
  arrives, and it has no collision. The helicopters hover in place with a little bob. Riders
  who fall short land on the knuckle deck, never on the train or the helicopters. The SKYHOOK
  container and its cables have soft collision: a touch is a scrape (course plan 8.3), never a
  crash. The chairlift
  cable and chairs have no collision either.
- **One kicker, skill decides.** Every boss jump has a single kicker. Entry speed (line, tuck,
  pump, saved Nitro) and, for LEGEND, a perfect pop pick the tier (section 6.3). Nobody picks a
  ramp.
- **Wingsuit riders at ground arenas** fly through a gap in the landmark (section 7.4).

### 4.5 Walkthrough: what each jump looks like

This is the shot list for the art and level work: what you see, what you jump over and how
it lands, in race order. Heights are LEGEND apex heights from the table in 4.1. Every jump is
one straight line from the run-up through the landmark to the landing.

**Lap 1: promise** (about 8 m high, around 2 s in the air, Light camera). The landmarks are
far away, framed at the end of each line.

1. **LIFT GAP** (alpine to canyon). A straight groomer runs up to a kicker over the chairlift.
   The cable crosses 30 m out, level with the lip, so on the run-in you see it cutting across
   the sky right at the top of the kicker, with chairs (and toy riders on them) swinging just
   below and a 22 m dip under them. The lift towers stand either side of the line like
   goalposts. Even ROOKIE clears the cable by about 4 m. Dead ahead, far
   down the line on a snowy rise, stands BIG FROST: a 45 m toy-rider statue holding a
   snowboard over its head. You fly over the lift and through the cloud front, and land on the
   first red mesa of the canyon.
2. **CANYON GAP** (canyon to Rift). The chairlift was about something moving past under you;
   this one is about nothing under you. It's the first jump in the race you can fail.
   - **The stakes.** Come up short and you fall into the canyon (about 3 s lost, section 8.4).
     The tier gauge shows a red `MAKE IT` line, and the chicken line around it is the only
     way out.
   - **The reveal.** The run-in is a narrow slot canyon, so walls hide the gap until the last
     2 s. Then they open and the far fin is right there, level with the lip, with nothing in
     between.
   - **The depth.** The canyon is about 120 m deep (the chairlift dip is 22 m), sheer and
     narrow, with a river glinting at the bottom. Mid-air the camera tilts down for about
     0.4 s to show the drop under you, then comes back up for the landing.
   - **The witnesses.** Spectators line the rim and the far fin, with a flag on top, like
     Red Bull Rampage. Wind howls and dust blows off the edge as you launch.
   - **The trick.** A backflip over the gap scores a big bonus (McGarry's backflip).

   On the far rim ahead you can see THE MOUTH, a giant arch painted as a roaring face, glowing
   in the haze. You land on the far fin.
3. **THE CRACK** (Rift to sunset). In the wingsuit, at the end of the Rift. A 70 m ice wall
   closes the canyon except for one 14 m crack, and you dive down it (the Death Star trench feeling), then burst
   out over the sunset plateau. Far ahead, SUNGATE: an ice mountain with a hole right through
   it and the sun inside. Rim-trail riders drop off the cliff onto the runway below.
4. **STADIUM BOOTER** (sunset to alpine). Golden hour. Packed grandstands on both sides, flags
   and an air horn. A big booter launches you over a grandstand that fills the dip under the
   jump; its top row starts just under the lip, so you skim about 4 m over the fans' heads.
   The main grandstand fills the bowl at the foot of the landing, facing you, so you come down
   toward a wall of fans, as at a real big air event. High on the summit above the
   stadium you can see THE APEX TOWER, a mega-ramp with helicopters parked beside it. You land
   in the snowpark's blue morning.

**Lap 2: pass** (about 14 m high, 2.6 to 3.6 s in the air, Full camera from here on). You get
close enough to the landmarks to feel their size.

5. **SHOULDER HIGH** (alpine to canyon). This time the line runs right past BIG FROST, and the
   kicker is much bigger. This is the person's clip: at the apex you're level with the
   statue's head and shoulders, its screen face turns to follow you and shows "!!", and the
   canyon is spread out below.
6. **FREIGHT GAP** (canyon to Rift). A 95 m canyon gap with an old trestle rail bridge across
   it, 40 m out. A graffiti freight train rolls across the bridge as you fly over it, horn
   blaring. Its roof is level with the lip, so you see it sliding across your line on the
   run-in, and the canyon floor is 70 m below it. Even ROOKIE clears the roof by 5 m. As you come down, THE
   MOUTH fills the view ahead: you're landing right at its feet.
7. **KEYHOLE** (Rift to sunset). An 80 m ice fin stands across the Rift's mouth with an 8 m
   hole through it, just wide enough for a wingsuit. Thread it. LEGEND takes a second, smaller hole just
   behind it. SUNGATE now looms close, filling half the sky.
8. **SKYHOOK** (sunset to alpine). Two cargo helicopters hover over the stadium, one either
   side of your line, 32 m apart, carrying a graffiti shipping container slung between them on
   cables. It hangs across your line 70 m out, with its roof 3 m above the lip, swaying
   slightly in the downwash. On the run-in it fills the gap between the helicopters like a
   gate. You launch, skim over the container (ROOKIE by about 5 m) and fly out between the
   helicopters. LEGEND passes level with their cabins, deep in the rotor wash and the noise.
   THE APEX TOWER is right beside the stadium now, and on the final lap the same two
   helicopters carry the finish banner.

**Lap 3: conquer** (about 22 m high, 3.7 to 5 s in the air, bigger crowds, fireworks, `FINAL
LAP` call-outs). Now you go over, through or onto each landmark.

9. **THE GIANT'S BOARD** (alpine to canyon). The biggest kicker in the park, aimed down the
   landing. BIG FROST stands in a hollow 16 m beside the landing and leans in, holding its
   snowboard out flat over your line, 13 m above the snow (a 38 m board, 9 m wide, tilted like
   a landing). ROOKIE lands in front of it. PRO flies under the board and lands in its shadow.
   Only a LEGEND launch carries high enough to land on the board itself: its boost pads fire
   you off the upturned tail, and you land 70 m further down, ahead of everyone. Its screen
   shows a heart.
10. **THE MOUTH** (canyon to Rift). The canyon ends at the arch. You ride straight into the
    roaring mouth, launch through it and out over the Rift's 112 m drop into ice. At the apex
    the wingsuit snaps open and you dive into the Rift.
11. **SUNGATE** (Rift to sunset). You fly straight through the hole in the ice mountain, with
    the sun setting exactly inside it. You come out the far side into gold light with the
    stadium blazing ahead, and flare onto the runway. The finale is announced.
12. **THE APEX DROP** (the finale and the finish). You drop into THE APEX TOWER's roll-in
    straight at the setting sun, with the crowd roaring on both sides and the gauge showing a
    fourth tier, APEX. Two jets cross overhead, laying a graffiti-coloured smoke arch across the
    sky. You launch up to 37 m high, over the whole stadium and through the smoke arch, for 5 to
    7 s. At the apex the camera pulls wide: BIG FROST, THE MOUTH, SUNGATE and the stadium, the
    whole mountain you just raced, are all below you. The finish line hangs between the two
    helicopters, so you finish in mid-air. Then bullet time: the camera circles you, fireworks
    go off and the field flies past, until you land and the results come in.

**How it builds:**

| | Lap 1: promise | Lap 2: pass | Lap 3: conquer | Finale |
|---|---|---|---|---|
| Height | 8 to 11 m | 13 to 17 m | 19 to 25 m | 35 m |
| The landmark | Far away, framed at the end of the line | Right beside you | You land on it, fly through it or drop off it | All four landmarks below you |
| What you jump | A gap or ramp in the arena | Something huge under you or a hole to thread | The landmark itself | A tower, a stadium, a smoke arch and the finish line |
| Presentation | Light camera | Full cinematic cut | Fireworks, crowds, `FINAL LAP` | Mid-air finish and bullet time |

---

## 5. Anatomy of one boss jump (timeline)

Times are relative to the lip, at the home vehicle's design speed.

| Phase | Time | What happens |
|---|---|---|
| **Reveal** | From the start of biome A | The landmark's silhouette is on the horizon. A small HUD chip shows `BOSS · BIG FROST · 0:12` with your best tier on this vehicle |
| **Swap gate** | about -5 s | The course plan's swap gate, in the calm before the windup. The chip shows which vehicle is home for this boss |
| **Windup** | -3.0 to 0 s | A straight, calm, steepening corridor aimed at the landmark. No other features. The **tier gauge** appears (section 8.1). The landmark's name slams on screen as a graffiti tag. Thin letterbox bars come in. Music filters down and an audio riser follows your speed |
| **Chicken split** | -2.5 s | The chicken line peels off to one side through a gap marked `CHICKEN` in spray paint. It is ordinary riding: no boss score and about 0.3 to 0.6 s slower (section 8.4) |
| **Lip** | 0 | Pop. A perfect pop is needed for LEGEND. 50 ms of hitstop (the existing `hitstopT` mechanism), then the audio drops to near silence: "the breath" |
| **Hero cam** | 0.1 s to apex + 0.5 s | A camera cut to a low, behind-and-below crane shot that frames the rider against the sky with the landmark beside them (the clip's second frame). It orbits slowly. Particles, flags and crowds animate at 0.35x speed. The beat drops |
| **Apex and front** | apex ± 0.6 s | The WS11 weather front peaks at the apex: you punch through a cel-shaded cloud wall and the biome swaps behind it. **Pose window**: hold your vehicle's boss pose (section 7.2) |
| **Landing cam** | apex + 0.5 s to touchdown | Blend back (0.35 s) to a high chase camera looking down at the landing, with the three zones visible and a predicted-touchdown marker. It is always on screen at least 1.0 s before touchdown |
| **Touchdown** | about 2.7 to 4.7 s | Landing grade (course plan 6.1) and tier zone. A graffiti sticker slaps on screen (`PRO`, `LEGEND` and so on). Camera shake, a bass hit, and Android haptics. The letterbox goes out over 0.4 s |
| **Run-out** | +2 s | A calm run-out that becomes the intro of the next act. The course plan's release rule applies: a small chained feature, then calm |

**Camera rules for mobile.** The hero cam stays within 35 degrees of the rider's heading, so
left and right still mean left and right. The cut lands after the lip, never before it. The
landing cam is always back at least 1.0 s before touchdown, so the landing can be read. A
setting, `Boss cam: Full / Light / Off`, is next to the existing camera options. Light keeps
the letterbox, audio and slowed particles, but no camera cut.

**Escalation.** The presentation grows with the laps (section 9.2). Lap 1 uses Light, except
the first time you ever meet each jump or when your entry speed is in the LEGEND band. Lap 2
and lap 3 use Full. The finale adds bullet time. That keeps the biggest moments biggest.

---

## 6. Physics: tiers, float and sizing

### 6.1 Three landing zones, one landing

A boss landing is one long landing with three painted zones, off one kicker. The numbers
below are jump 10's (THE MOUTH); every jump scales them by its own size (section 4.1). They are design
inputs. `tools/boss/boss-table.mjs` computes the rest.

| Zone | Centre (m past lip) | Apex (m above lip) | Drop at centre (m below lip) | Paint |
|---|---|---|---|---|
| (knuckle) | before 140 | n/a | 10 | none. Safe but no tier: sketchy, -15% speed |
| ROOKIE | 170 | 12 | 22 | white |
| PRO | 210 | 16 | 36 | kicker yellow `#ffd21f` |
| LEGEND | 250 | 22 | 52 | star pink `#ff2e88` |

The landing slope at each zone matches the descent angle of its arc (33, 38 and 42 degrees),
minus 3 to 5 degrees, so the landing steepens a little from zone to zone. The course plan's
landing rules (6.3 there) apply. A transition of at least 0.4 s follows into the run-out.

Compare: today's biggest designed jump (`sunset-XL-stadium`) peaks 4.5 m above the lip with
1.8 s of air. A LEGEND boss peaks 22 m above the lip with 3.4 to 4.7 s of air.

### 6.2 Boss float: hang time without slowing time

At the sim's gravity (31 m/s², x1.15 falling, plus the long-air pull after 1.15 s), a 3 s
jump needs 80 to 120 m of drop and comes down at 55 to 65 degrees. That is a cliff, not a
landing, and it is over too fast to feel cinematic. So boss air uses a **float profile**:

- From the lip to touchdown, gravity is `k x 31` with no fall multiplier and no long-air
  term.
- At the lip the sim reads the rider's tier band from their entry speed. Then it solves both
  `vy` and `k` so the arc peaks at the tier's apex and comes down on the tier's zone centre.
  The solve is closed-form (see the header of `boss-table.mjs`), with `k` clamped to
  [0.4, 1.0]. When the clamp bites, the apex is re-solved by bisection with a fixed iteration
  count.
- The descent angle depends only on the zone's geometry, so it is the same for every vehicle
  and one landing slope serves all of them.
- The result is a vehicle identity for free. The board floats (k about 0.41 to 0.53, the
  longest hang). Skis and the bike fly heavier and faster (k about 0.74 to 0.97).

`node tools/boss/boss-table.mjs`:

| vehicle | tier | entry v (m/s) | zone X (m) | apex (m) | drop H (m) | air (s) | float k | launch vy | descent (deg) |
|---|---|---|---|---|---|---|---|---|---|
| board | ROOKIE | 46.1 | 170 | 12.0 | 22 | 3.69 | 0.41 | 17.5 | 33 |
| board | PRO | 49.9 | 210 | 16.0 | 36 | 4.21 | 0.46 | 21.3 | 38 |
| board | LEGEND | 53.7 | 250 | 22.0 | 52 | 4.66 | 0.53 | 26.8 | 42 |
| ski | ROOKIE | 61.8 | 170 | 12.0 | 22 | 2.75 | 0.74 | 23.4 | 33 |
| ski | PRO | 66.9 | 210 | 16.0 | 36 | 3.14 | 0.82 | 28.6 | 38 |
| ski | LEGEND | 72.0 | 250 | 22.0 | 52 | 3.47 | 0.95 | 35.9 | 42 |
| bike | ROOKIE | 62.6 | 170 | 12.0 | 22 | 2.72 | 0.75 | 23.7 | 33 |
| bike | PRO | 67.7 | 210 | 16.0 | 36 | 3.10 | 0.84 | 28.9 | 38 |
| bike | LEGEND | 72.9 | 250 | 22.0 | 52 | 3.43 | 0.97 | 36.4 | 42 |

Why float and not slow motion: in live multiplayer each client runs its own fixed-step sim
and sends state at 15 Hz. If one client slowed its sim, it would fall behind real-time
riders and every other screen would see it stall. Float keeps the sim at real time: horizontal
speed is unchanged, only the vertical arc is stretched. It is deterministic and identical on
every client. The "slow motion" the player feels comes from the arc, the camera and the
presentation (section 5). Real time dilation is an option only where every rider is local
(decision D3).

### 6.3 Tier bands are relative to your vehicle

Each vehicle's bands are fractions of its own cruise speed (from `constants.js`): ROOKIE
0.93 to 1.01, PRO 1.01 to 1.09, LEGEND 1.09 and above, plus a perfect pop. Below 0.93 the
rider lands on the knuckle. Above the LEGEND band the launch is clamped to the band-edge
solution, so the rider still lands in LEGEND and can't overshoot to the flat.

So every vehicle faces the same challenge: ride a clean line, then add about 5% (PRO) or about
12% (LEGEND) on top of your own cruise. The tools to do that are each vehicle's own
(section 7.1). The home vehicle's advantage is score and a home-only target, never easier
physics (section 7.3).

A LEGEND-band entry without a perfect pop is solved to the PRO zone, and the gauge says so
(`POP IT!` flashes during the last 0.6 s).

### 6.4 Length budget

Footprints per lap are in section 4.1: about 380 m across the border on lap 1, about 500 m on
lap 2, about 600 m on lap 3, and about 650 m for the finale. With today's 840 m biomes, the two
boss jumps at a biome's ends take about 45% of it on lap 1, about 60% on lap 2 and about 70% on
lap 3. Lap 1's bosses are about the size of the course plan's act climax (Build, then an XL),
which they replace, so lap 1 keeps its rhythm. By lap 3 each biome is mostly build-up and boss
jump, which suits a final lap that should feel like one long crescendo.

The cost is frequency: 12 boss jumps in a race of about 2 minutes is one every 10 s or so.
Two things keep that from wearing thin. Lap 1 is small, and the presentation only goes Full
from lap 2 (section 5). If the course plan's longer phase 2 biomes land (1,400 to 1,900 m),
every boss gets a full act of normal riding between them, and the escalation reads even more
clearly. The boss plan works on either length.

---

## 7. Per-vehicle versions

### 7.1 How each vehicle prepares in the windup

The windup is straight and steepening (grade -0.04 or more over its length, as in the course
plan's pacing gate), so every vehicle gains speed. The verbs come from the handling plan, and
no new buttons are added.

| Vehicle | Speed tools in the windup | Lip | In the air | Landing |
|---|---|---|---|---|
| Board | Hold a straight line (slashing scrubs 6%), a ground Nitro burst | Preload ollie (press, hold, release) for a perfect pop. Board `kickerMul` (1.12) raises its apex a little within its tier (tunable, start at +1.5 m) | Slow, big spins (510 deg/s): the long float suits a 1080. Boss pose: **FROST SALUTE**, an arms-out method grab | Standard landing grade |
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
  "shines", and the stadium's scoreboard shows your pose live.
- Risk: the pose must be released at least 0.4 s before touchdown, or the landing is graded
  one step worse (sweet to deep, deep to knuckle). That is the no-hander's real risk: your
  hands have to get back to the bars.
- Pose clips: four new held poses with intro, hold and outro, built in the rider animation
  thread's clip format (PR #10).

### 7.3 Home vehicle

Riding the arena's home vehicle (board at Frost Park, bike at the Rim, wingsuit at Rift Out,
skis at Summit Stadium) gives:

- x1.25 boss score.
- **The Crown**: a home-only target at the LEGEND apex, such as the frame of BIG FROST's raised
  board, a ring in the Mouth's arch, the Sungate's centre or a gap in the scoreboard's frame.
  Only the home vehicle's arc passes through it (the realiser puts it on the home vehicle's
  LEGEND arc). It's worth +2,000 and a Crown stamp in the Boss Book.

Off-vehicle riders face the same tiers and physics and can earn every tier. They just can't
take the Crown.

### 7.4 The wingsuit versions

- **CANYON GAP and FREIGHT GAP** are ordinary ground boss jumps with tiered landings on the far
  fin. **THE MOUTH** (ground in, wing out) is measured on the exit, not on a landing.
  ROOKIE: a clean exit and deploy. PRO: thread the Tongue Gate, a ring 60 m out in the Mouth's
  shadow. LEGEND: PRO plus a proximity heat of 3x or more on the Wall Dive within 2 s of the
  deploy. A ground rider without a perfect pop doesn't deploy. They take the rim trail, as in
  the course plan, and score ROOKIE at most.
- **Rift Out: THE CRACK, KEYHOLE and SUNGATE** (wing in, skis out). ROOKIE: fly through the crack, hole or arch and land anywhere on the
  runway. PRO: land in the yellow box. LEGEND: land in the pink box with a flare that brings
  vertical speed under 4 m/s at touchdown. Rim-trail riders take the Rim Huck (a 30 m
  step-down) onto the same runway zones, sized by the same solver.
- **A wingsuit at a ground boss** (Frost Park or Summit Stadium, if the rider is flying there):
  the landmark has a fly-through gap. ROOKIE: through it. PRO: through it with proximity heat
  of 2x or more. LEGEND: heat 4x plus the STARFISH pose. The landing is the normal ground
  landing for whatever vehicle the rider lands on.

### 7.5 Wingsuit boss jumps: the camera reveal (decided by the person, 2026-11-30)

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
- A build-up of about 4 to 5 s.
- A tower ramp 10 or more times the rider's height. It is still about 20 m wide, because 64
  players share it.
- A built landing you can see from the lip.
- The camera stays behind you and rises over the drop.

---

## 8. Preparation and risk

### 8.1 The tier gauge

This extends the course plan's speed-check gauge (section 6.4 there, `course.speedChecks`).
From the start of the windup until the lip, the arc gauge shows three coloured bands for your
current vehicle (white, yellow, pink), a needle for your speed, and a tick where your entry
speed was the last time you hit this boss in this race. Labels: `ROOKIE`, `PRO`, `LEGEND`,
then `POP IT!` in the last 0.6 s if you're in the LEGEND band. It hides at the lip.

### 8.2 Line choice

The windup corridor has one launch line, straight at the landmark, plus the chicken line.
Under handling v2 the speed tools (tuck, pedal, pump) work best on a straight line, and slash
and drift scrub speed (-6% and -8%), so the fastest windup is a straight one. The course plan's lane forks stay out of the windup: a calm, committed run-in is
the point.

### 8.3 Nitro: save it or spend it

- Nitro on the ground in the windup is the main way to move up a tier. Bots plan C7 asks the
  handling thread to bring Nitro uptime down from 83% to 40 to 60%, which makes saving some for
  the windup a real choice.
- **Nitro payback (decision D4).** Nitro spent during the windup is refunded on a PRO or
  LEGEND landing graded sweet or deep. If you send it and stick it, it was free. If you case it
  or bail, the Nitro is gone along with your speed. This is the only in-race effect beyond the
  normal landing speed rules and the LEGEND boost pads (section 10.1). Everything else is score
and cosmetics.

### 8.4 The chicken line and failure

- **Chicken line.** Every boss jump has one, painted `CHICKEN`. It's a normal ground line around
  the kicker and down a side ramp to the run-out, about 0.3 to 0.6 s slower at design speed,
  with no boss score. It shows as `CHICKEN` in the results (a nod to Descenders' 1-point
  "Chicken" trick). It exists so a nervous or new player is never forced into a jump. On
  THE MOUTH the chicken line is the rim trail.
- **Under ROOKIE speed** you land on the knuckle: sketchy, -15% speed, no tier. The gap jumps
  (CANYON GAP, FREIGHT GAP) have no knuckle: under the `MAKE IT` speed you fall into the gap
  and respawn on the far rim, about 3 s lost. They're the only boss jumps you can fail, and
  the gauge's red line makes the minimum speed obvious.
- **A bail** (rotation crash, or a held pose into the ground) uses the race wipeout rule from
  the bots plan (C2: about 2 s lost, the race continues). A boss jump never ends a race.

### 8.5 Something to plan

- **Before the race.** The lobby's course card shows the four landmarks with your best tier
  per vehicle (a 4 x 4 grid of stamps).
- **In the race.** The HUD chip counts down to the next boss. The tier gauge shows your last
  entry speed on this boss in this race. The last cycle's boss jumps are announced as `FINAL`.
- **Across races.** The Boss Book (section 10) shows which tiers and Crowns are still open, and
  goals point at them ("LEGEND at THE MOUTH on a bike").

---

## 9. Bots, the race and multiplayer

### 9.1 Bots

Bots follow the bots plan's brain v2. Additions:

| Bot tier | Boss choice | Lands it (before mistakes) | Pose | Chicken |
|---|---|---|---|---|
| Named rivals | LEGEND, and the Crown on home | 85 to 95% (by `consistency`) | Always their signature pose | Never |
| Contenders | PRO, or LEGEND if `risk` is 0.6 or more | 85 to 90% | 50% | Never |
| Midpack | ROOKIE or PRO | about 80% | 20% | 10% |
| Filler | ROOKIE | about 75% | rarely | 25% |

- Every boss outcome is drawn from `hash32(seed, botId, borderId, cycle)`, so it's
  deterministic and the same on every client.
- **Nitro reserve**: bots with `nitroIQ` of 0.6 or more hold 35% of their gauge for the
  windup and spend it there. This gives the player a readable model to copy.
- **Near bots** (within 300 m of the player) fly the real arc from the same closed-form solve
  (a few multiplies per tick), with poses. So the pack is in the air around you. **Far bots**
  use the outcome's expected time cost, as in the bots plan's level of detail.
- **Callouts**: a named rival within 150 m who lands LEGEND gets a toast: `ZARA SENT IT ·
  LEGEND`. A rival who chickens gets `REX CHICKENED`.

### 9.2 How many per race

A race is 3 laps of 4 borders: 12 boss jumps, escalating lap by lap (section 4). Each lap's
geometry is fixed, so every jump can be learned. On top of the bigger jumps, the presentation
escalates: lap 1 uses Light (Full the first time you ever meet each jump), lap 2 goes Full,
lap 3 adds a bigger crowd, fireworks and `FINAL LAP` call-outs, and the finale adds bullet
time after the finish.

**Endless** (`ENDLESS DROP`) cycles the lap 3 versions after lap 3. From lap 4 on, each arena
switches to a **Neon** night variant: emissive neon tags and a neon hoop on the LEGEND line
(Descenders' ring-of-fire idea, in our art direction). There's a separate Neon stamp in the
Boss Book. THE APEX DROP is race-only, so it stays special.

### 9.3 The final boss is the finish line

On the final lap, the finish (bots plan 8.1: the end of a sunset section) is THE APEX DROP
(section 4.3). The finish arch hangs between the two helicopters, under the arc, about 90 m
past the lip. Your finish
time is taken when your `s` crosses the arch, in the air. So the race is decided by the
windup and the lip, and the landing decides your style score. The bots plan's 6 s slow-motion
run-out starts at the arch, as bullet time for the rest of the flight (section 4.3). After
the finish the sim isn't racing anyone, so real slow motion is fine there. A rider who chickens crosses a second arch on the chicken line at the
same `s`.

### 9.4 Multiplayer (64 players)

- **Deterministic.** Boss geometry is authored and the same for every seed. Tier, float `k`
  and `vy` are a pure function of entry state. Remote riders are synced by world `y` (course
  plan 7.6), so every client sees every arc in the same place.
- **No contact in boss air.** Rider-to-rider contact (rival bumps, `applyNetworkShove`) is off
  from the lip until 0.3 s after touchdown. A 64-rider pack in the air must not knock each
  other out of the sky.
- **Wider landings in Mass Drop.** Boss landings are 60 m wide in Mass Drop (the course plan
  widens landings by 20%), and the kicker has two launch lanes, so a pack can send it together.
- **One protocol addition, later (BJ6).** The first rider in a room to land LEGEND on a boss
  gets their tag sprayed on the landmark for everyone for the rest of the race. That's one
  small message (`bossLegend {borderId, cycle, riderId}`) relayed by the server. Until then,
  your own LEGEND tag shows on your own screen only.
- **`COURSE_VERSION`** goes up when boss jumps are turned on, so mixed versions don't share a
  room.

---

## 10. Scoring and rewards

### 10.1 What each tier earns (decided by the person, 2026-11-30)

The person: LEGEND "should be rewarded ... boost pads that increase your speed by heaps, gives
you points", PRO "some sort of points ... maybe no speed boost", and ROOKIE "just normal, no
extra bonus points". So:

| Tier | On landing |
|---|---|
| ROOKIE | A normal landing. No boss bonus (tricks still score as usual) |
| PRO | 2,500 points. No boost |
| LEGEND | 5,000 points, and pink **boost pads** painted in the LEGEND zone: +25% of your cruise speed, fading over 3 s (decision D11). With the FOV kick and speed lines it feels huge, and it's worth about a third of a second each time, so a run of LEGENDs adds up to a few seconds over a race |
| APEX (finale) | 10,000 points. No boost: you've already finished |

The risk side: LEGEND needs the top speed band, which usually means spending saved Nitro in
the windup, plus a perfect pop, and its zone is the smallest and steepest landing (on jump 9,
a 9 m wide board). A bail there costs about 2 s (section 8.4). Bots earn boosts on their own
LEGEND rolls (section 9.1), so the boost is part of the race for everyone.

### 10.2 Boss score

```
boss score = tier base (ROOKIE 0 · PRO 2,500 · LEGEND 5,000 · APEX 10,000)
           x landing grade (sweet 1.0 · deep 0.8 · knuckle 0.5 · flat 0.3 · bail 0)
           + air tricks x 1.5 (the existing trick system; repeats score less, as today)
           + MIRROR pose 1,500 + Crown 2,000
           then x 1.25 on the home vehicle
```

Boss score goes into run score, so it feeds the style half of Drop Points (bots plan 8.2,
`score / 1500` capped at 60). A great boss run can lift a mid-table finish, but can't buy a win.

### 10.3 The Boss Book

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
| APEX tier on THE APEX DROP | A gold title, `APEX`, and your tag on the finish banner (section 4.3) |

Also:

- **Your tag on the landmark.** On a LEGEND landing, your name is sprayed on the landmark in
  graffiti lettering for the rest of the race (section 9.4 for showing it to everyone). It's
  one decal from a small pool, and it reuses the name-tag text atlas.
- **Apex snapshot.** On a PRO or LEGEND landing, one frame from the hero cam at the apex is kept
  as a share card on the results screen. It's copied once to a 540p 2D canvas right after that
  frame renders (no `preserveDrawingBuffer`), at about 3 to 6 ms, once per boss. It's off on
  the low tier.
- **Goals and the Daily Drop** (bots plan 9.x). New goal types: "LEGEND at a named boss on a
  named vehicle", "3 boss jumps PRO or better in one race", "MIRROR at 2 landmarks", "take a
  Crown". The Daily Drop features one boss with a target tier.

Nothing here changes speed, grip, Nitro capacity or shields, and nothing is for sale. The
in-race effects are the LEGEND boost pads (10.1) and the Nitro payback, if the person
chooses it (D4).

---

## 11. Presentation details

### 11.1 Camera (`src/render/camera.js`)

- A new camera mode, `boss`, with three sub-shots: `windup` (chase, FOV narrows by 6 degrees
  over the first 2 s so the landmark looms, then widens by 10 degrees in the last 0.6 s for the
  rush), `hero` (the crane shot in section 5) and `landing` (high chase looking down, with the
  predicted-touchdown marker).
- Hero cam framing: the rider in the upper-centre third, the landmark's head and shoulders in
  the lower third, the horizon low. This is the clip's second frame.
- `chaseCam.snap()` is used for the cut. The blend back is a 0.35 s ease.
- It respects the `Boss cam: Full / Light / Off` setting, and the per-lap presentation (section 9.2).

### 11.2 HUD (`src/ui/hud.js`)

- Boss chip (countdown and best tier), the tier gauge, the landmark name slam, letterbox bars
  (taped-edge graffiti style), the tier sticker on landing, the rival callout toasts. During
  the hero cam, the HUD fades everything except the gauge and, after the apex, the touchdown
  marker.
- The predicted-touchdown marker is a closed-form solve of the float arc against the landing
  profile, so it costs nothing per frame.

### 11.3 Audio (`src/audio/synthAudio.js`, procedural, no new assets)

A filtered riser in the windup, its pitch following your speed through the tier bands. At the
lip, near silence with a heartbeat thump. At the apex, a crowd swell, plus the stadium's air
horn. On touchdown, a bass hit and the music back to full. The tier sticker has its own sting
(three pitches for the three tiers).

### 11.4 Visual thread (PR #4)

- **Weather front.** Each boss border gets a `TRANSITION_BORDERS` override, so `swapAt` sits
  at the apex of the PRO arc, with a shorter `rise` (0.25) so the landmark stays clear on the
  way up. WS10 adds a cel-shaded cloud-burst puff wall at the apex that the rider punches
  through.
- **Landmarks** are part of the outgoing biome's kit (WS5 to WS8), so WS11's lazy streaming
  loads them a whole biome early.
- **Art direction**: graffiti cel shading, thick ink, halftone coloured shadows, chunky
  shapes. Each landmark carries a big wildstyle piece with its name. Lane colours stay as
  agreed: the boss kicker is kicker yellow with hazard stripes, and the zones use white, kicker
  yellow and star pink.

---

## 12. Mobile performance (64 riders)

| Item | Budget | How |
|---|---|---|
| Landmark mesh | 1 draw call (+1 shadow on high). 8k tris high, 3k medium, 1k low | One mesh, the biome's shared toon palette material, outlines from the existing depth-ink post pass. A low LOD beyond 300 m. Drawn from 900 m away |
| Zone paint and chicken signs | 1 call | Instanced quads |
| Crowds | 1 call, medium and high only | Instanced billboards, up to 200, only within 300 m |
| Fireworks, cloud burst, confetti | Inside WS10's pool | At most 300 particles (80 on low) |
| Course props during a boss | Net zero | The windup and landing have no other props, so the course stays inside its 18 + 8 calls on high and 14 + 4 on medium (course plan 7.7) |
| Riders in the hero cam | Wider shot, more riders in view | Full detail for the 8 nearest riders only, the rest at WS9 LOD2. Keep the clustered shadow proxy |
| Sim cost | Negligible | Float and tier solve once at the lip (closed form, at most 60 bisection steps). The touchdown marker is closed form. Near bots reuse the same solve |
| Apex snapshot | About 3 to 6 ms, once per boss | Skipped on the low tier |
| Streaming | Already budgeted | Landmarks are lazy-loaded with the outgoing biome's kit (WS11, 2 ms sliced jobs) |
| Hitstop | 50 ms | Uses the existing `hitstopT`, as kickers do today |

**Gate**: on the medium tier, the worst frame from 1 s before the lip to 1 s after touchdown
stays within the visual plan's frame budget, measured with `tools/visual/load.mjs` and a new
boss shot in `src/render/shots.js` (`B-frost-apex` and so on).

---

## 13. Work order

Everything is behind `?boss=1` (remembered on the device; `?boss=0` turns it off). With the
flag off, the game is unchanged and the existing tests pass unchanged.

| Step | Work | Depends on | Done when |
|---|---|---|---|
| BJ0 | Grow `tools/boss/boss-table.mjs` into the sizing tool. Add `tools/boss/flyover.mjs` (the visual harness, driving the camera along each tier's arc) | none | Tier table and arc contact sheets committed |
| BJ1 | Sim: `bossJumps` list and `bossJump` anchors, border reservation in the planner (`planBorder(seed, lap, b)`, pure, with per-lap footprints), boss kicker and tiered landing landforms, float flight, tier solve, tier grading, tier rewards and boost pads, chicken line, contact off in boss air, `COURSE_VERSION` bump. Frost Park's three jumps first (LIFT GAP, SHOULDER HIGH, THE GIANT'S BOARD, including the board deck and boost pads), replacing alpine's climax | Course plan C2 (world-space air) and C3 (planner) | Tests in 14.1 pass |
| BJ2 | Presentation: boss camera, tier gauge, chip, letterbox, name slam, audio, haptics, the `Boss cam` setting, the touchdown marker | Handling PR #6 camera code | Person's playtest of the Frost Park arena (14.3) |
| BJ3 | Art: the four landmarks, zone paint, crowds, cloud burst, the WS11 border overrides | Visual WS5 to WS8, WS10 | Hero-cam contact sheets reviewed with the critic loop |
| BJ4 | The other three arenas: the Rim (CANYON GAP, FREIGHT GAP, THE MOUTH), Rift Out (THE CRACK, KEYHOLE, SUNGATE, wing tiers, rim drops, runway), Summit Stadium (STADIUM BOOTER, SKYHOOK); home Crowns, boss poses | Course plan C5 (the Rift), rider animation clips | All 11 non-finale jumps in a flyover |
| BJ4b | THE APEX DROP finale: roll-in tower, helicopters and finish banner, APEX tier, bullet time after the finish, the wide apex shot of the whole mountain | BJ4, bots phase 2 (finish line) | Finale flyover video reviewed by the person |
| BJ5 | Bots: boss tiers, Nitro reserve, near-bot arcs, callouts | Bots phase 1 (brain v2) | Bot tier and landing rates match 9.1 within ±5% in the race harness |
| BJ6 | Race and meta: the final boss as the finish, the Boss Book, rewards, goals, apex snapshot, the room-wide LEGEND tag | Bots phases 2 and 5 | Results show the boss rows. Boss Book saved locally |
| BJ7 | Endless Neon variants, tuning from telemetry, and re-fitting footprints if the course plan's phase 2 lengths land | Course plan C7 (optional) | Pacing gates hold, playtest done |

---

## 14. Verification

### 14.1 Unit tests (`node --test`)

- **Tier solve.** For each vehicle and tier, at the band centre and both band edges, the
  rider lands inside the tier zone with an angle mismatch under 12 degrees (`sweet`). Below
  ROOKIE they land on the knuckle. Above LEGEND they still land in LEGEND.
- **Float clamp.** `k` stays in [0.4, 1.0]. When clamped, the re-solved arc still hits the
  zone centre within 1 m.
- **Determinism.** Boss geometry hashes the same for seeds 1337, 229 and 77, for laps 0 to 2,
  and for the course plan's three update step patterns.
- **Chicken line.** It's 0.3 to 0.6 s slower than a ROOKIE landing at design speed, and never
  faster than any tier.
- **Safety.** No rider who makes no input (no pop, no pose) bails at any speed from 0.85 to
  1.25 times cruise.
- **Pacing.** The course plan's gates still pass with boss jumps on: the windup stays below
  0.5 intensity for 2.5 s, and the release after the boss holds.
- **Finish.** Crossing the arch in the air records the finish time. Chicken-line finishes are
  timed at the same `s`.
- **Weather front.** The WS11 continuity test passes with the per-border overrides.
- **Flag off.** Bit-identical to `main` (the same check the handling and bots threads use).

### 14.2 Harnesses

- `tools/boss/flyover.mjs`: for each border, a contact sheet at reveal, windup start, lip,
  hero cam, apex, touchdown and run-out, for each tier. Plus a 10 s WebM to project files.
- The race harness (`tools/bots/race-sim.mjs`) reports the tier, chicken and bail rate per bot
  tier, plus the player profiles' boss tiers.
- Telemetry (`?telemetry=1`): per boss, entry speed against bands, pop timing, tier, grade,
  pose time, Nitro spent and refunded, chicken, bail cause.

### 14.3 Playtest (for the person)

Three races with boss jumps on (Frost Park only in BJ2; all four arenas later):

1. Did you see the landmark coming, and did you look forward to it?
2. In the windup, did you know what you needed to do to get PRO or LEGEND?
3. Did the hero cam feel cinematic, or did it get in the way of landing?
4. Did the hang feel floaty in a good way, or too slow?
5. Did you ever take the chicken line? Why?
6. After the race, did you want to go back for a tier or a Crown you missed?

---

## 15. Risks

| Risk | Mitigation |
|---|---|
| 12 boss jumps in about 2 minutes could wear thin | Lap 1 jumps are small and use Light presentation, so the race builds. Longer phase 2 biomes would add breathing room. Telemetry tracks whether players chicken more on later laps |
| The float feels like moon gravity | It's tunable per tier (`FLOAT_MIN`, apex heights). The board floats most by design. The playtest asks about it |
| The camera cut makes the landing hard on a phone | The cut comes after the lip, the landing cam is back 1.0 s before touchdown, and there's the `Boss cam` setting |
| Biome lengths and acts are owned by the course thread | A boss border is a reserved span that the planner skips (`planBorder`), and BJ1 waits for C3 |
| The Rift exit and out change twice | The Rim and Rift Out arenas are built in BJ4, after course plan C5, on its anchors |
| A pack of 64 in the air | No contact in boss air, wide landings, two launch lanes in Mass Drop |
| LEGEND boosts snowball the leader | The boost fades in 3 s and is worth about 0.3 s. Bots earn it too. D11 sets the size, and telemetry checks the gap it opens |
| Riders can't see what they jump | The four visibility rules in section 4.4, checked from the chase camera in the playtest |
| Visual budget on low-end phones | One mesh per landmark, nothing else in the windup, particles inside WS10's pool, the snapshot off on low |

---

## 16. Decisions for the person

Recommended answers in brackets.

| # | Decision | Options | Recommended |
|---|---|---|---|
| D1 | How many and how they grow | A boss jump at every biome change on every lap, 12 per race, each lap more epic, with a huge finale | **Decided by the person on 2026-11-30.** Section 4 |
| D2 | Big cinematic on every pass | (a) Full hero cam the first time per race, on LEGEND attempts and on the final boss, Light otherwise. (b) Full every time | **(a)**, so it stays special |
| D3 | Slow motion | (a) Float gravity everywhere (real time, multiplayer-safe), plus a little real slow motion (0.6x around the apex) in solo races where every rider is local. (b) Float only. (c) Real slow motion everywhere | **(a)**. (c) breaks live multiplayer sync |
| D4 | Nitro payback on PRO or LEGEND landings | (a) Yes. (b) No: score and cosmetics only | **(a)**. It makes saving Nitro a plan, and sticking it pays it back |
| D5 | Chicken line | (a) Every boss has one (slower, no score). (b) No escape: everyone jumps | **(a)**. Nobody gets forced into it |
| D6 | Final boss is the finish | (a) The finish arch hangs under THE APEX DROP's arc and you finish in the air, then bullet time. (b) The finish is after the landing | **(a)** |
| D7 | Arenas and names | The line-up in section 4.2: BIG FROST, THE MOUTH, SUNGATE and THE APEX TOWER as the four hero landmarks, with 12 named jumps | **Keep these** as working titles. Rename them freely |
| D10 | How the laps vary | (a) One hero landmark per arena that goes from the horizon (lap 1) to beside you (lap 2) to over or through it (lap 3), with a different jump each lap. (b) 12 unrelated jumps, each crazier | **(a)**. It's a promise and a payoff, it keeps the awe fresh by changing the view each lap, and it needs 4 hero pieces instead of 12 (section 4.1)
| D12 | SKYHOOK is close to Descenders' Peaks boss jump (a ramp hung under a helicopter) | **Decided by the person on 2026-11-30:** change it. A normal kicker, and two cargo helicopters carry a shipping container slung between them across your line (section 4.5). Two helicopters instead of one keep the space above the container clear of cables | |
| D9 | Moving set pieces | (a) Chairlift chairs, a freight train, helicopters and jets (no collision, deterministic). (b) Static landmarks only | **(a)**. Moving set pieces are what players remember most (section 2.5) |
| D11 | LEGEND boost size | (a) +25% of cruise, fading over 3 s (about 0.3 s gained). (b) +15% (about 0.2 s). (c) +40% (about 0.5 s) | **(a)**. It feels like "heaps" without deciding races on its own. One kicker per jump and the tier rewards in 10.1 are **decided by the person on 2026-11-30** |
| D8 | Room-wide LEGEND tag | (a) The first LEGEND in a room is sprayed on the landmark for everyone (a small server message, BJ6). (b) Only on your own screen | **(a)**, later |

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
- Repository plans: `plans/course-redesign/` (PR #7), `plans/vehicle-handling/` (PR #6),
  `plans/bots-and-progression/` (PRs #8, #9), `plans/aaa-visual-overhaul/` (PRs #3, #4),
  `plans/rider-animation/` (PR #10)
