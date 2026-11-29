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

---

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

### 4.1 How it's structured

Each border is an **arena** with one landmark that stays put. Each lap, the arena's boss jump
is a different, bigger jump built around the same landmark. So you meet each landmark three
times, and each time it asks more of you. The four arenas are authored set pieces, identical
in every race and every seed, so all 12 jumps can be learned.

| | Lap 1: warm-up | Lap 2: send it | Lap 3: legends | Finale (jump 12) |
|---|---|---|---|---|
| LEGEND zone (m past lip) | 130 | 180 | 250 | 340 |
| LEGEND apex (m above lip) | 8 to 9 | 14 | 22 | 35 to 37 |
| Air time (ski or bike / board) | 1.9 / 2.6 s | 2.6 / 3.6 s | 3.7 / 5.0 s | 5.0 / 6.8 s |
| Windup | 2 s | 2.5 s | 3 s | 3.5 s, roll-in from a tower |
| Footprint across the border | about 380 m | about 500 m | about 600 m | about 650 m |
| Set piece | A landmark beside the jump | Something under the jump, or moving | Through, onto or over the landmark | Everything at once |
| Camera | Light (Full the first time you ever meet it) | Full | Full, bigger crowd, fireworks, `FINAL LAP` | Full, plus true slow motion after you cross the finish |

(Air times from `node tools/boss/boss-table.mjs`. Speeds also rise by 4.5 m/s per lap
(`PHYSICS.tierSpeedBonus`), and the bands follow each lap's cruise, so later laps are faster
and bigger at once.)

### 4.2 The line-up

Biome order per lap is alpine, canyon, chasm (the Rift), sunset. All landmarks are original
designs in our graffiti style. The "inspired by" column names the real jump or game moment
each one borrows its idea from (section 2.5).

| # | Lap | Arena (border) | Boss jump | What happens | Inspired by |
|---|---|---|---|---|---|
| 1 | 1 | Frost Park (alpine to canyon) | **FROST STEP** | A kicker beside BIG FROST, a 45 m snow sculpture of a toy rider. You fly past its knees and land on the first red mesa | The clip's statue |
| 2 | 1 | The Rim (canyon to Rift) | **CANYON GAP** | A 22 m (72 ft) gap between two rock fins, with a flip bonus | Kelly McGarry's 72 ft canyon-gap backflip |
| 3 | 1 | Rift Out (Rift to sunset) | **ICE RING** | Fliers thread a small ice ring and flare onto the plateau runway. Rim-trail riders drop off the rim onto the same runway | Descenders' ring-of-fire variants |
| 4 | 1 | Summit Stadium (sunset to alpine) | **STADIUM BOOTER** | A big booter between packed grandstands, into the snowpark morning | SSX big air; the course plan's Stadium Line |
| 5 | 2 | Frost Park | **SHOULDER HIGH** | A bigger kicker straight at BIG FROST. At the apex you're level with its head and shoulders, with the canyon spread out below. This is the clip's shot | The clip |
| 6 | 2 | The Rim | **FREIGHT GAP** | A wider canyon gap with a graffiti-bombed freight train rolling through underneath on the canyon road | Descenders' Highlands train jump; Hardline's road gap ("the Hollywood feature") |
| 7 | 2 | Rift Out | **BRIDGE BOLT** | An ice bridge across the Rift's exit, split in the middle with both halves raised like a drawbridge. Fliers thread the slot between the halves. Rim riders jump from one half to the other | Robbie Maddison's backflip over the raised Tower Bridge |
| 8 | 2 | Summit Stadium | **SKYHOOK** | A cargo helicopter hovers over the stadium holding the last section of the ramp. You launch off the hanging ramp. LEGEND clears the helicopter itself (`ARE YOU INSANE?` bonus) | Descenders' Peaks helicopter jump, the most talked-about boss |
| 9 | 3 | Frost Park | **ARM DROP** | The biggest kicker in the park. ROOKIE and PRO fly under BIG FROST's outstretched arm. LEGEND lands **on** the arm (a wide deck), rides it, and drops off the hand onto the canyon landing | Maddison's jump up onto the Arc de Triomphe replica and the drop off the far side; Cam Zink's record drops |
| 10 | 3 | The Rim | **THE MOUTH** | Through a giant sandstone arch painted as a roaring mouth, off the rim and out over the Rift's 112 m drop. The wingsuit deploys at the apex (the full Rift Exit) | Maddison's Corinth Canal jump; Candide Thovex's arch jump |
| 11 | 3 | Rift Out | **SUNGATE** | A giant frozen ring painted as a sun, at the mouth of the Rift, with the sunset blazing through it. Fly through it and flare onto the runway | Thread-the-needle wingsuit lines (course plan section 8) |
| 12 | 3 | Summit Stadium | **THE APEX DROP** (finale) | See 4.3 | Danny Way's Great Wall jump, the Peaks helicopter, McGarry's flip |

### 4.3 The finale: THE APEX DROP

The game is called APEX DROP, so the last boss jump is the apex drop. On the final lap the
stadium arena becomes the finish:

1. **The climb.** A mega-ramp roll-in tower stands on the summit ridge above the stadium
   (Danny Way scale), with both SKYHOOK helicopters hovering beside it holding the finish
   banner. You've seen it from the start of the sunset biome.
2. **The drop-in.** A 3.5 s roll-in straight at the setting sun. The crowd fills both sides,
   and the gauge has a fourth band, `APEX`, above LEGEND.
3. **The launch.** Up to 37 m above the lip, with up to 6.8 s of air. At the apex the camera
   pulls out wide: the whole mountain you've just raced is laid out below you (BIG FROST, the
   Rim, the Rift and the stadium), in the low sun.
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
  the toy riders' screen-face technique. On lap 3 it holds its arm out for ARM DROP.
- **The Rim and Rift Out wrap the Rift.** The Rift (course plan section 8) already starts with
  an Exit and ends with an Out. THE MOUTH is the full Exit. CANYON GAP and FREIGHT GAP are
  earlier, smaller versions that land on the far fin, with a short ridge before the Exit. The
  three Rift Out jumps are versions of the Out. Their tiers are measured as in section 7.4.
- **Moving set pieces** (the train and the helicopters) are deterministic, so every client sees
  them in the same place. The train is timed so that it's under the gap when the leading rider
  arrives, and it has no collision. The helicopters hover in place with a little bob. Riders
  who fall short land on the knuckle deck, never on the train or the helicopter.
- **Wingsuit riders at ground arenas** fly through a gap in the landmark (section 7.4).

### 4.5 Walkthrough: what each jump looks like

This is the shot list for the art and level work: what you see, what you jump over and how
it lands, in race order. Heights are LEGEND apex heights from the table in 4.1.

**Lap 1: the warm-up** (about 8 m high, around 2 s in the air, Light camera)

1. **FROST STEP** (alpine to canyon). BIG FROST has been visible all through the snowpark:
   a 45 m snow sculpture of a chunky toy rider, holding a snowboard over its head, with a
   glowing screen face. The run-in is a short groomer between graffiti-tagged lift towers.
   The kicker sits beside the statue, so you fly past its knees while its eyes follow you.
   You punch through the cloud front, the red canyon appears below, and you land on the
   first red mesa.
2. **CANYON GAP** (canyon to Rift). A slot canyon funnels you to two tall rock fins with a
   22 m gap between them and dusty red air below. A clean gap jump with a flip bonus. You
   land on the far fin, with the Rift's ice ridge ahead.
3. **ICE RING** (Rift to sunset). In the wingsuit, coming out of the Rift's ice walls. A
   small frozen ring, about a house wide, hangs at the canyon mouth. You thread it, the
   canyon opens into warm sunset light, and you flare onto a runway painted on the
   plateau. Rim-trail riders drop off the cliff edge onto the same runway.
4. **STADIUM BOOTER** (sunset to alpine). Golden hour. The run-in goes between packed
   grandstands with flags and an air horn. One big booter launches you over the crowd and
   through the cloud front, and you land in the snowpark's blue morning. Lap 2 starts.

**Lap 2: send it** (about 14 m high, 2.6 to 3.6 s in the air, Full camera from here on)

5. **SHOULDER HIGH** (alpine to canyon). The same statue, a much bigger kicker aimed
   straight at it. This is the person's reference clip: at the apex you're level with BIG
   FROST's head and shoulders, its screen shows "!!", and the hero cam frames you against
   the sky with the canyon mesas spread below. The landing is a long red step-down.
6. **FREIGHT GAP** (canyon to Rift). A much wider canyon gap with a road at the bottom. A
   graffiti-covered freight train rolls through as you arrive, horn blaring under you. The
   LEGEND arc goes high enough that the train looks like a toy. You land on the far rim,
   the last stretch before the Rift.
7. **BRIDGE BOLT** (Rift to sunset). An ice bridge spans the Rift's exit, split in the
   middle with both halves tilted up like an opening drawbridge. Fliers thread the slot
   between the raised halves. Rim-trail riders jump from one raised half to the other. Then
   the sunset plateau and the runway.
8. **SKYHOOK** (sunset to alpine). A cargo helicopter hovers above the stadium, holding the
   last section of the ramp on cables, with rotor wash and swinging cables. You ride up the
   ramp and launch off the section it's carrying. LEGEND clears the helicopter itself (the
   `ARE YOU INSANE?` bonus). Then into the snowpark for the final lap.

**Lap 3: legends** (about 22 m high, 3.7 to 5 s in the air, bigger crowds, fireworks,
`FINAL LAP` call-outs)

9. **ARM DROP** (alpine to canyon). BIG FROST now holds one arm straight out over the drop.
   On the biggest kicker in the park, ROOKIE and PRO fly under the arm. LEGEND lands on the
   arm (a wide deck), rides along it, and drops off the statue's hand down to the canyon.
10. **THE MOUTH** (canyon to Rift). The canyon ends at a huge sandstone arch on the rim,
    painted as a roaring graffiti mouth. You launch through the mouth and out over the
    Rift's 112 m drop into ice. At the apex the wingsuit snaps open and you dive into the
    Rift. Without a perfect pop you stay on the rim trail.
11. **SUNGATE** (Rift to sunset). A giant frozen ring at the mouth of the Rift, painted as a
    blazing graffiti sun, with the real sunset shining through it. You fly through the
    middle, burst out over the plateau with the stadium lit up ahead, and flare onto the
    runway. The finale is announced here.
12. **THE APEX DROP** (the finale and the finish). A mega-ramp roll-in tower on the summit
    above the stadium, with two helicopters hovering beside it, visible for the whole
    sunset biome. A long drop-in at the setting sun, the crowd on both sides, and a fourth
    band on the gauge, APEX. You fly up to 37 m high, over the whole stadium and past the
    helicopters, for 5 to 7 s. At the apex the camera pulls wide and the whole mountain you
    just raced is below you. The finish line hangs between the helicopters, so you finish in
    mid-air. Then bullet time: the camera circles you, fireworks go off and the field flies
    past, until you land and the results come in.

**How it builds:**

| | Lap 1 | Lap 2 | Lap 3 | Finale |
|---|---|---|---|---|
| Height | about 8 m | about 14 m | about 22 m | up to 37 m |
| The set piece | The landmark beside the jump | Something huge under or around you (a train, a helicopter, a splitting bridge) | Through, onto or off the landmark itself | Everything at once |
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

A boss landing is one long landing with three painted zones. The numbers below are design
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
- **Rift Out: ICE RING, BRIDGE BOLT and SUNGATE** (wing in, skis out). ROOKIE: fly through the ring (or the bridge slot) and land anywhere on the
  runway. PRO: land in the yellow box. LEGEND: land in the pink box with a flare that brings
  vertical speed under 4 m/s at touchdown. Rim-trail riders take the Rim Huck (a 30 m
  step-down) onto the same runway zones, sized by the same solver.
- **A wingsuit at a ground boss** (Frost Park or Summit Stadium, if the rider is flying there):
  the landmark has a fly-through gap. ROOKIE: through it. PRO: through it with proximity heat
  of 2x or more. LEGEND: heat 4x plus the STARFISH pose. The landing is the normal ground
  landing for whatever vehicle the rider lands on.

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
  normal landing speed rules. Everything else is score and cosmetics.

### 8.4 The chicken line and failure

- **Chicken line.** Every boss jump has one, painted `CHICKEN`. It's a normal ground line around
  the kicker and down a side ramp to the run-out, about 0.3 to 0.6 s slower at design speed,
  with no boss score. It shows as `CHICKEN` in the results (a nod to Descenders' 1-point
  "Chicken" trick). It exists so a nervous or new player is never forced into a jump. On
  THE MOUTH the chicken line is the rim trail.
- **Under ROOKIE speed** you land on the knuckle: sketchy, -15% speed, no tier.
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

## 10. Scoring and rewards (cosmetic only)

### 10.1 Boss score

```
boss score = tier base (ROOKIE 1,000 · PRO 2,500 · LEGEND 5,000)
           x landing grade (sweet 1.0 · deep 0.8 · knuckle 0.5 · flat 0.3 · bail 0)
           + air tricks x 1.5 (the existing trick system; repeats score less, as today)
           + MIRROR pose 1,500 + Crown 2,000
           then x 1.25 on the home vehicle
```

Boss score goes into run score, so it feeds the style half of Drop Points (bots plan 8.2,
`score / 1500` capped at 60). A great boss run can lift a mid-table finish, but can't buy a win.

### 10.2 The Boss Book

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

Nothing here changes speed, grip, Nitro capacity or shields, and nothing is for sale. The only
in-race effect is the Nitro payback, if the person chooses it (D4).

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
| BJ1 | Sim: `bossJumps` list and `bossJump` anchors, border reservation in the planner (`planBorder(seed, lap, b)`, pure, with per-lap footprints), boss kicker and tiered landing landforms, float flight, tier solve, tier grading, chicken line, contact off in boss air, `COURSE_VERSION` bump. Frost Park's three jumps first (FROST STEP, SHOULDER HIGH, ARM DROP), replacing alpine's climax | Course plan C2 (world-space air) and C3 (planner) | Tests in 14.1 pass |
| BJ2 | Presentation: boss camera, tier gauge, chip, letterbox, name slam, audio, haptics, the `Boss cam` setting, the touchdown marker | Handling PR #6 camera code | Person's playtest of the Frost Park arena (14.3) |
| BJ3 | Art: the four landmarks, zone paint, crowds, cloud burst, the WS11 border overrides | Visual WS5 to WS8, WS10 | Hero-cam contact sheets reviewed with the critic loop |
| BJ4 | The other three arenas: the Rim (CANYON GAP, FREIGHT GAP, THE MOUTH), Rift Out (ICE RING, BRIDGE BOLT, SUNGATE, wing tiers, rim drops, runway), Summit Stadium (STADIUM BOOTER, SKYHOOK); home Crowns, boss poses | Course plan C5 (the Rift), rider animation clips | All 11 non-finale jumps in a flyover |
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
| D7 | Arenas and names | The 12-jump line-up in section 4.2. The person liked BIG FROST and asked to replace BIG SCREEN, which is now the STADIUM BOOTER, SKYHOOK and THE APEX DROP | **Keep these** as working titles. Rename them freely |
| D9 | Moving set pieces | (a) A freight train under FREIGHT GAP and helicopters at SKYHOOK and the finale (no collision, deterministic). (b) Static landmarks only | **(a)**. Moving set pieces are what players remember most (section 2.5) |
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
