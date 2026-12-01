# Flight variety: what other flying games teach us

A follow-up to `PLAN.md`. The flight is built and playable (PR #33). The person's verdict on
it: a good base, but "there's not a whole lot to do besides fly through the circles ... it can
get quite repetitive", and "the whole idea is to go faster".

This document is the research into what players and critics found exciting in other flying
games, and a plan that turns it into more things to do in our flight.

Written 2026-12-01. **Updated the same evening** after the person sent two Riders Republic
screenshots (a half-circle gate and a bridge to fly under), asked that everything "actually look
artistically nice" and be made in Blender, and after the build's round 2 landed.

- Sections 1 and 2 are research.
- Sections 3 and 4 are the plan: beats, and each new thing to do.
- **Section 5 is how it must look**, and how it gets made.
- Sections 6 to 8 are build order, one optional idea, and tests.
- **Section 9 is the audit**: every claim was checked a second time against its source, and the
  plan against the code. What changed and what could not be confirmed is listed there, not
  hidden.

![One flight, beat by beat](variety-beats.png)

---

## 1. The short answer

Across 19 games and two real Red Bull events, the same five things come up:

1. **Being close to things is the thrill, and the well-liked games pay you for it.** Not only
   "low to the ground": close to rocks, walls, small openings. Six separate flying games score
   or boost you for closeness.
2. **Rings on their own get old.** The flying games that reviewed badly are the ones where
   rings or checkpoints are the whole job.
3. **Diving and pulling up is satisfying by itself** when good timing is paid in speed.
4. **Variety comes from the world, not from more buttons.** The makers of Alto's Odyssey found
   that any new touch input made their game "too hectic and frenzied".
5. **A flight needs an ending.** The well-liked ones finish on a gap to thread or a landing you
   are scored on.

So the plan is not "more rings in new patterns". It is: **make the flight a string of short
beats, each with a different thing to do, all flown with the steer and pitch you already have,
and make every one of them pay in speed.** And every one of them has to be a real, good-looking
object in the world, not a glowing line.

One fact from the code matters as much as the research: **today all three laps fly the
identical flight.** After round 2 that flight has 13 rings, 4 low arches, a flare ring, a
bullseye and a landing with lanes and a flare.

## 2. What the research found

"Checked" says how each row was verified in the audit:

- **Re-read** means the page was fetched again and the claim was matched to its words. Text in
  quotation marks is the page's own wording.
- **Search only** means it was seen in a search summary but the page could not be opened for
  the second check. Nothing in the plan rests on a "search only" row alone.

None of this is measured player data. It is what developers said and what reviewers and players
wrote.

### 2.1 What people found exciting

| # | Game or event | What it does, and what was said | Checked | Source |
|---|---|---|---|---|
| A1 | Steep (2016) | Wingsuit "scoring is based on how close you can glide above the ground without actually hitting it". "After snowboarding and skiing, using a wingsuit is the most exciting part of the game." Another review: "Steep's wingsuit is a standout of the four sports." | Re-read | [Worth Playing](https://www.worthplaying.com/article/2016/12/8/reviews/101606-xbox-one-review-steep/), [GamingTrend](https://gamingtrend.com/reviews/steep-review-fast-and-flurrious) |
| A2 | Riders Republic (2021) | "Wingsuit events adopt a different format, awarding points whenever you fly close to a surface." The publisher's own pitch: "hug the cliffside for extra points" | Re-read | [TheSixthAxis](https://www.thesixthaxis.com/2021/11/02/riders-republic-review/), [Ubisoft](https://www.ubisoft.com/en-us/game/riders-republic/news-updates/lDAhUlgBMDJ5RjmLcqvoR/riding-across-riders-republics-massive-social-playground) |
| A3 | AaAaAA!!! A Reckless Disregard for Gravity (2009) | BASE jumping scored by two kinds of closeness: "kissing" (flying very close to a building or obstacle) and "hugging" (staying close to it as you fall). Points for landing on a marked drop zone. Finalist for Excellence in Design at the 2010 Independent Games Festival | Re-read | [Wikipedia](https://en.wikipedia.org/wiki/AaAaAA!!!_%E2%80%93_A_Reckless_Disregard_for_Gravity) |
| A4 | Superflight | Wingsuit through rock worlds. Points for being near walls, more inside a tunnel, and "lump sum bonuses for near misses with rocks and slipping through small openings". Portals lead to new worlds. Rated "Overwhelmingly Positive" on Steam (96% of 7,950 English reviews). Kotaku: "beautiful and endlessly entertaining" | Re-read | [Antlion](https://antlionaudio.com/blogs/news/come-fly-with-me-superflight-review), [Kotaku](https://kotaku.com/superflight-is-super-great-and-cheaper-than-a-cup-of-c-1820555837), [Steam](https://store.steampowered.com/app/732430/SUPERFLIGHT/) |
| A5 | Rush VR | Wingsuit racing: "flying close enough to the ground that a meter begins to fill, giving you small boost in speed" | Re-read | [TheSixthAxis](https://www.thesixthaxis.com/?p=326905) |
| A6 | Laya's Horizon (2023) | A wingsuit game for phones by the studio behind Alto. Steer, dive, pull up. You "dip low and close to your environment to collect sparks and boost". Updrafts and wind tunnels speed you up. Goals come "in sets of three, such as flying near 30 trees". "Reviewers praised the flight experience and controls" | Re-read | [Wikipedia](https://en.wikipedia.org/wiki/Laya%27s_Horizon), [9to5Mac](https://9to5mac.com/2023/05/02/layas-horizon-flying-adventure-review/) |
| A7 | Burnout 3 (2004) | Not a flying game, but the best-known version of the idea. Boost is earned by "near miss, oncoming, drift and air", and "when the player crashes ... boost is lost" | Re-read | [VideoGamer](https://www.videogamer.com/reviews/burnout-3-takedown-review), [Wikipedia](https://en.wikipedia.org/wiki/Burnout_3:_Takedown) |
| A8 | Tiny Wings | One input: touch while going down, let go while going up. "Any time you complete three perfect slides in a row, you activate Fever Mode", and points are doubled until you miss one. A critic's summary: it worked "by reversing the jump button and offering instead the dive" | Re-read | [Pocket Gamer](https://www.pocketgamer.com/tiny-wings/touching-the-sky-tiny-wings-tips-and-hints/), [Gamezebo](https://www.gamezebo.com/walkthroughs/tiny-wings-walkthrough/), [Grantland](https://grantland.com/hollywood-prospectus/fun-with-gravity-the-video-game-arc-in-angry-birds-star-wars-time-surfer-and-ziggurat/) |
| A9 | Batman: Arkham City | Hold to "dive bomb towards the street", then "your increased speed will cause you to float back up into the air" | Re-read (a 2011 preview) | [Game Informer](https://gameinformer.com/games/batman_arkham_city/b/xbox360/archive/2011/06/09/batman-39-s-new-moves-make-traveling-around-arkham-city-a-breeze) |
| A10 | Alto's Odyssey (2018) | Added wall riding, balloon bouncing, tornadoes, water and falling platforms to Alto's Adventure, with the same controls. The team "spent a month toying with a series of new mechanics. More complex ones ended up on the cutting room floor." Eli Cymet of the team: "Any new touch inputs almost immediately made the game too hectic and frenzied" | Re-read | [Apple story](https://apps.apple.com/us/story/id1343913400), [Wikipedia](https://en.wikipedia.org/wiki/Alto%27s_Odyssey) |
| A11 | Marvel's Spider-Man 2 (2023) | Web wings glide, "with their speed and distance covered increasing when taking advantage of areas such as wind tunnels". A hands-on: hit a tunnel with the wings out and "you get an exhilarating boost of speed" | Re-read | [Wikipedia](https://en.wikipedia.org/wiki/Spider-Man_2_(2023_video_game)), [Gizmodo](https://gizmodo.com/spiderman-2-ps5-miles-morales-venom-gameplay-review-1850831867) |
| A12 | Race the Sun (2013) | Speed is the goal and the danger: "the more risks you take, the more likely it is you're going to do a supersonic faceplant into a mountain". Called "devilishly addictive". Portals lead to player-made worlds | Re-read | [Gamezebo](https://www.gamezebo.com/reviews/race-the-sun-review/) |
| A13 | Ace Combat series | Canyon flights, where the player is "forced to pilot their aircraft at very low altitude", are "a recurring gameplay feature". This shows the makers keep coming back to it. It does not show what players said | Re-read | [Ace Combat wiki](https://acecombat.wiki.gg/wiki/Canyon_flight) |
| A14 | Red Bull Air Race (real, ended 2019) | Gates come in types that ask for a different attitude: "Double cone gates must be crossed in level flight, single cone gates must be crossed in a 90° angle", and a chicane is flown as a slalom | Re-read | [Wikipedia](https://en.wikipedia.org/wiki/Red_Bull_Air_Race_World_Championship) |
| A15 | Red Bull Aces (real, reported 2015 and 2016) | "The world's first-ever wingsuit slalom competition": racers fly "four at a time through a mile-long aerial course" of 112-foot gates hung from helicopters. One report says three gates, the other five | Re-read | [AOPA](https://www.aopa.org/news-and-media/all-news/2015/october/27/red-bull-aces-crowns-wingsuit-race-champ), [Plane and Pilot](https://www.planeandpilotmag.com/red-bull-aces-brings-wingsuit-slalom-racing-tv/) |
| A16 | Sonic and All-Stars Racing Transformed (2012) | Car, boat and plane in one race: "Players alternate between these modes by driving through blue transformation gates." Certain tracks change shape between laps | Re-read | [Wikipedia](https://en.wikipedia.org/wiki/Sonic_%26_All-Stars_Racing_Transformed) |
| A17 | Pilotwings (1990), Pilotwings 64 (1996) | Skydive through rings, then "land in a target area made up of concentric circles". "Landing on moving platforms rewards players with a perfect score." The sequel adds "popping large balloons" and scores "softness of landing" | Re-read | [Wikipedia](https://en.wikipedia.org/wiki/Pilotwings_(video_game)), [Wikipedia 64](https://en.wikipedia.org/wiki/Pilotwings_64) |
| A18 | Steep, community challenges | A player describes wingsuit courses with "several gates placed close together and below each other or make a rock hole and then be low enough for the next one" | Re-read (one player's forum post) | [Steam forum](https://steamcommunity.com/app/460920/discussions/0/135509472116694910) |
| A19 | Riders Republic, the person's two screenshots | (1) A half-circle gate standing on a hillside with both ends on the ground, and a distance readout to it. It forces you close to the slope. (2) A bridge across a canyon, with the video's caption reading "Can I fly under these?". In both, score callouts stack beside the rider ("PROXIMITY FLYING / 800 PTS", "NEAR MISS LEFT / 300 PTS") and add into one running total | Seen in the screenshots | Project files, `flight-paths/refs/` |

### 2.2 What people did not like

| # | Game | What went wrong | Checked | Source |
|---|---|---|---|---|
| B1 | Superman 64 (1999) | "The outdoor stages consist of traveling to the next indoor mission while flying through rings." It is "widely regarded as one of the worst video games ever made", and critics singled out the ring flying | Re-read | [Wikipedia](https://en.wikipedia.org/wiki/Superman_64) |
| B2 | Rush VR | "One of the fastest things is how it gets old." Scores of 6/10 and 5/10 | Re-read | [Cubed3](https://www.cubed3.com/games/reviews/playstation-4/rush-vr), [TheSixthAxis](https://www.thesixthaxis.com/?p=326905) |
| B3 | Superflight | "I put an hour into Superflight and I know I have seen all I need to know about the game." The same reviewer wanted bigger rewards for taking risks | Re-read | [Antlion](https://antlionaudio.com/blogs/news/come-fly-with-me-superflight-review) |
| B4 | Skydive: Proximity Flight | "Fun at first, but it plummets." 4/10 | Re-read | [Push Square](https://pushsquare.com/reviews/psn/skydive_proximity_flight) |
| B5 | SSX (2012) | "Don't time the use of your wingsuit right, and you're stuck reloading and starting from the beginning" | Re-read | [Game Informer](https://gameinformer.com/games/ssx/b/ps3/archive/2012/02/27/ssx-review-fighting-for-survival-fighting-for-fun) |
| B6 | Riders Republic | On its courses in general: "the margin to clear some of those checkpoints feels razor-thin at points" | Re-read | [ComicBook](https://comicbook.com/gaming/news/riders-republic-review) |
| B7 | Riders Republic | A reviewer found wingsuits "a little unwieldy, particularly in races that require precision checkpointing" and steered away from them. To be fair to the game, Game Informer's review enjoyed its races | Search only (the Game Informer half was re-read) | [GamesRadar](https://www.gamesradar.com/riders-republic-review/), [Game Informer](https://www.gameinformer.com/review/riders-republic/riders-republic-review-a-missed-opportunity) |
| B8 | Our own game | "The thermal lift completely lifts the player up so can't collect rings" | The person, on an earlier build | `PLAN.md` section 1 |

### 2.3 What that means for us

| Lesson | From | What we do |
|---|---|---|
| Pay for closeness in more than one way | A1 to A7, A19 | We already pay for staying close (skim). Add paying for **passing** close (kiss), for going **under** things (bridge), and keep a **small opening** as each flight's climax |
| Rings are one thing to do among several | B1, B2, B3, B4 | The beat rules in section 3 |
| Pay the dive and pull-up in speed, and pay more for doing it in rhythm | A8, A9 | Round 2 built speed for diving. Add a fever for three perfect swoops in a row |
| New things to do, no new controls | A10 | Every new beat uses steer and pitch only |
| A stream you ride, not a point you hit | A6, A11 | Wind streams. They push forward only and never lift you (B8) |
| Gates with a shape, so the question changes | A14, A18, A19 | Low half-circles are built. Add half-circles on the walls. Keep them forgiving because of B5, B6, B7 |
| Things in the world you can choose to go under | A19 | Bridges, and later a rock overhang |
| Other riders make it a race | A15 | Drafting and overtakes |
| Going faster should be the risk you choose | A12, A7, B3 | Reward sits beside danger and is paid in speed. Getting it wrong is paid in speed too |
| End on a scored landing, and make the change of vehicle a moment | A3, A16, A17 | Built in round 2: landing lanes and a flare |
| Mistakes must cost something, but never the whole run | A7, A12, B3, B5 | A scrape costs speed and a hit costs a lot of it (section 4). Nothing restarts you |
| Small goals give a reason to fly it differently next time | A6 | Optional: three goals per flight (section 7) |

## 3. The plan: a flight made of beats

**A beat is 3 to 5 seconds with one main thing to do.** The picture at the top shows today's
flight and the three planned laps.

Rules, each one a test in section 8:

- The same main verb never comes twice in a row.
- No beat is longer than 5 s, and rings lead at most 3 of a lap's 8 beats.
- Each lap has at least 6 different verbs. Laps 2 and 3 are not lap 1 with more of it: each has
  a different order and at least one thing the lap before did not have.
- Every new verb is flown with steer and pitch. Nothing new to learn with your thumbs.
- Every verb pays in speed as well as boost, because going faster is the point.
- The first time a verb appears it is in its easiest form, alone in its beat.
- **Mistakes cost speed.** A scrape along a wall costs some. Flying into an obstacle costs a lot.
  Nothing sends you back to the start, but risk is real, so the reward for it means something.
- Spires, balloons and streams are optional: a rider following the middle of the canyon passes
  clear of them, with no reward and no penalty. Arches, bridges and the overhang ask something
  of you, and each is solved by holding one input.
- Every obstacle is a real object in the world that passes the art bar in section 5.

### The verbs

| Verb | What you do | Status |
|---|---|---|
| RINGS | Steer through a chain | Built |
| SKIM | Hold low over the ground, or close to a canyon wall | Built |
| SWOOP | Dive into a dip and release at the crest. Builds speed | Built in round 2. This plan adds fever |
| ARCH | A half-circle standing on the ground: get low to pass under it | Built in round 2 as a glowing line. Needs its real look (section 5) |
| WALL ARCH | A half-circle growing out of the cliff or canyon wall: move over to that wall to pass inside it | New. The person's screenshot |
| BRIDGE | A bridge across the canyon: dive under it for the reward, or climb over it | New. The person's screenshot |
| OVERHANG | A rock shelf out of one wall for a few seconds: fly under it, or stay out in the open | New, lap 3 |
| KISS | Pass a rock spire close without touching it | New |
| STREAM | Get into a wind stream and stay in it. The longer you hold it, the faster you go | New |
| RACE | Draft a rival, pass them, beat them to the gate | New |
| POP | Balloons that drift. Fly through them | New, lap 2 on |
| THREAD | The one tight gap of the flight: ice gate, rock window or cave | Ice gate built. Rock arch and cave are on the build list |
| LAND | Pick a landing lane, flare, keep your speed | Built in round 2 |

### Beat sheets

Seconds are measured from today's lap 1 flight (27 s in the air, of which 24 s is after the
wingsuit opens).

| Section | Lap 1: learn them | Lap 2: mix them | Lap 3: everything, faster |
|---|---|---|---|
| Dive (4.9 s) | RINGS: 3 big rings | POP: 3 drifting balloons | RINGS: 3, off centre |
| Cliff face, first half (3.5 s) | SWOOP x2 | SKIM along the left wall | SWOOP x3 for fever |
| Cliff face, second half (3.5 s) | ARCH: one low arch, then a swoop | WALL ARCH x2, left then right | KISS: 3 spires, close together |
| Pull-out (3.7 s) | STREAM, straight, starting on the line | STREAM with one bend | OVERHANG: under the shelf, or over |
| Canyon, first half (3.5 s) | KISS: 4 spires, wide apart | BRIDGE x2, the second one lower | STREAM through the S-bends |
| Canyon, second half (3.5 s) | BRIDGE, then 4 rings, with RACE | KISS: 4 spires, with RACE | BRIDGE, then 5 rings, with RACE |
| Finale | THREAD: ice gate | THREAD: rock window | THREAD: cave |
| Touchdown | LAND | LAND | LAND, smallest lanes |

Lap 1 has 10 rings (13 today, 18 before round 2) and 9 different things to do. Shards stay as
the trail that shows the line through each beat.

The low arch round 2 put in each canyon pinch is punctuation between two beats, not a beat of
its own. On lap 1 only the first pinch keeps its arch: the race rings run through the second.

## 4. Each new verb, concretely

All numbers are starting points for tuning. Everything goes into the existing
`flightSchedule(lap)` list in `src/sim/flight.js` as a new `kind` beside `ring`, `shard`,
`arch`, `gate`, `bull` and `land`, placed from the canyon centre that `flightCorridor()`
returns, so the existing reach test (T5) and wall test (T5b) can be extended to cover it.

**One change underneath all of it:** `flightLapIx(lap)` returns 0 today, so every lap gets lap
1's flight and lap 1's schedule. Keep the flight's shape the same on every lap, which is cheap
and safe, and let only the schedule depend on the lap.

**One speed number.** Round 2 built it: momentum (`FLIGHT_MOM`). Diving gains it, climbing
spends it, rings and arches add to it, a scrape takes it, and it tops out at 25% over the
authored pace. Every payment below adds to momentum. Nothing makes its own speed bonus.

**Scrapes and hits: the price of getting it wrong.** The person's rule: "high risk, high
reward", so a mistake has to cost. Today it barely does. A wall scrape takes a fifth of your
momentum and a little boost, and it can never take you below normal speed, so a rider with no
momentum loses nothing. Change it so momentum can go below zero:

| | What causes it | What it costs | Target |
|---|---|---|---|
| **Scrape** | Grazing a canyon wall or the ground | Momentum drops by 0.10 and can go to 10% under normal speed. It repeats every 0.4 s while you keep grinding. The close-call chain not yet banked is lost | About 0.2 to 0.5 s lost against flying it clean |
| **Hit** | Flying into an obstacle: a spire, a bridge deck, an arch, the overhang's lip, the edge of the rock window or cave | All momentum gone. Speed drops to about 55% for a second and comes back over the next 2.5 s. The chain and some boost are lost. A short tumble: the camera kicks and steering goes soft for 0.4 s | About 1 to 2 s lost against flying it clean |

- You are always carried past the obstacle. You never stop, bounce back or restart.
- After a hit there are 1.5 s of grace in which another hit only counts as a scrape, so one
  mistake cannot snowball into three.
- Rivals pay the same prices.
- The person offered two forms: lose speed, or be set back about 2 seconds. This plan uses lost
  speed, sized to cost about the same time, because a set-back is a jump on screen and a slow
  tumble is something you watch happen while rivals pull away. Switching to a set-back later is
  a small change if lost speed does not bite enough.
- The numbers are starting points. The targets in the last column are what the test holds.

**BRIDGE.** From the person's screenshot.
- A bridge spans the canyon from wall to wall. Its deck, with its rails or ropes, fills the
  height where the normal flight line runs: from about 5.5 m to 8.5 m above the canyon floor.
  Full dive (the low line, 2.5 m up) passes under with 3 m to spare. Full climb passes over.
- Dive under it: FLY UNDER. It pays momentum and boost. Passing within 2 m of the underside or
  of a pier pays a kiss on top.
- Climb over it: safe, pays nothing.
- Do nothing: you hit the deck, pay for a hit, and are carried under it.
- It is in view for at least 1.5 s, and the first one has a shard trail leading under it.
- It stands at least 1.2 s from any arch, and at least 1.0 s from a pinch that has no arch.
- Lap 2 has two, and the second leaves less room underneath. Lap 3 puts one straight into a
  ring chain.

**WALL ARCH.** From the person's screenshot.
- A half-circle whose flat side is the cliff or the canyon wall, about 6 m out from it.
- Move over to that wall and pass inside it. Holding full left or full right clears it.
- Inside it you are also wall skimming, so it pays both.
- Two in a row alternate sides, with enough time between them to cross (the reach test).

**OVERHANG (lap 3).** A rock shelf sticks out from one wall for about 3.5 s and covers half the
lane. Fly under it on the low line for momentum every second, or stay out on the open half.
It is open on one side the whole way, so it is never a tube.

**KISS (rock or ice spires).**
- A spire is a thin column standing through the whole height band, so you go round it, not
  over it.
- Pass with the suit within 2.5 m of it and not touching: KISS. It pays boost, flow and
  momentum. Each kiss in a row pays a little more.
- Touch it: a hit.
- Spires stand 5 to 7 m to the side of the canyon centre, each on the outside of its bend, so a
  rider who cuts the bend is clear of it and a kiss means choosing the wide line.
- They are at least 0.7 s apart, and at least 1.0 s apart where the side changes. They stand
  only where the canyon is at least 12 m wide each side, so never in the two pinches.
- Lap 1 has four, or three if four cannot keep that spacing.

**SWOOP fever.** The cliff face has five dive-then-ring-or-arch cycles, and round 2 made diving
build momentum. Add a grade: reach the low line within 0.25 s of the bottom marker, then take
the ring or arch at the end, and it is a PERFECT SWOOP. Three in a row start FEVER for 4 s: a
momentum burst, a gold trail, rings count double for flow. This is Tiny Wings' three perfect
slides (A8).

**STREAM (wind streams).**
- A visible ribbon of moving air, 5 m radius, 120 to 200 m long (about 1.5 to 2.5 s).
- Inside it momentum climbs every half second you stay in.
- It pushes forward only. It never moves you up, down or sideways. That is the thermal lesson.
- It may bend gently, so staying in it is smooth steering, the opposite feel to hitting rings.
- Lap 1's stream is straight and starts on the line just after the flare ring.

**RACE.**
- Draft: sit close behind a rival for a moment and a short stream trails off them that you can
  ride for momentum.
- Pass a rival in flight: OVERTAKE, a small boost.
- First rider through the thread: a bonus.
- Bots get the same rules, and the existing `bots` and `balance` tests must still pass.

**POP (balloons, lap 2 on).** A balloon is a soft ring, 4 m radius, that drifts sideways at
about 2 m/s. Fly through it to pop it. It pays as a ring. They come in threes drifting apart or
together, so the right moment matters as well as the right place.

**THREAD.** The ice gate is built. Lap 2 gets a rock window: a hole through a rock fin with sky
behind it. Everyone has to pass it, so the hole is centred on the line, a rider with no input
goes through clean, it starts generous (12 m wide by 8 m high), the bullseye sits inside it for
the bonus, and its edge is a hit. Lap 3 gets the cave: about 2 s inside, with daylight at the far end visible from the
moment you enter.

**Close-call chain.** Seen in both screenshots: each close call adds a line beside the rider and
they add into one running total. Ours: skim seconds, kisses, fly-unders and arches each add to
one running number. Keep them coming and it grows. Fly clean for 2 s and it banks. Scrape and
the part not yet banked is lost. It grows out of the toast the game already shows for skimming
(`WALL SKIM x3`), not a new panel.

**Keeping gates fair.** Tight checkpoints with twitchy handling are what reviewers disliked
(B5, B6, B7), and a real penalty makes fairness matter more. Every arch, wall arch, bridge and
overhang is cleared by holding one input and is in view for 1.2 s or more. The first time each
one appears it has a shard trail through it. A hit carries you through, slower.

**LAND.** Round 2 built it: three lanes over the runout choose the vehicle you land on, a tap in
the last second is the flare, and a PERFECT flare keeps your speed and adds a burst. If it still
feels abrupt after playing, the next thing to try is a small kicker soon after touchdown, so a
good landing flows straight into a jump.

## 5. How it must look

The bar, in the person's words: "It can't just be like a blob of pixels. It has to actually look
artistically nice."

**Where it stands.** The arches round 2 added are a thin glowing half-ring with a flat halo
(`src/render/flightPickups.js`). That is a marker, not a thing in the world. It does not pass.

**The rule.** Every obstacle is an object first and a marker second. A half-circle is a built
arch with feet in the ground and a lit inner edge. A bridge is a bridge you would recognise
from 150 m away. The glow is trim on the object that shows where to fly.

**How it gets made: Blender.** The repo already makes its landmarks this way: a Python script
per model drives Blender and exports a model file (`art/landmarks/*-build.py` into
`public/assets/landmarks`, viewed with `tools/landmark-view`). Checked for this plan: Blender's
Python module installs in the build environment (`pip install bpy`, version 5.3.0, about 430 MB)
and exported a test model. New scripts go in `art/flight/`.

| Piece | Variants | Must read as |
|---|---|---|
| Half-circle arch, on the ground | 2 | A built arch: ribs or blocks, feet set into the ground with rubble or snow at the base, a lit inner edge |
| Half-circle arch, on the wall | 2, mirrored | The same arch growing out of the rock face, braced against it |
| Bridge | 3: rope and plank, stone, ice span | A bridge at first glance. Hanging details (ropes, flags, icicles) that whip past as you go under |
| Spire | 4 | A rock or ice column with a wide base and a broken top. Never a plain cylinder |
| Rock window | 1 | A hole through a rock fin with bright sky showing through it |
| Cave | 1 | A mouth you can read from far off, and daylight at the far end |
| Overhang | 1 | A shelf of rock with a dark underside and a bright open side |
| Balloon | 1, in several colours | A balloon, with a basket or tail so its drift is easy to see |

The wind stream is an effect made in the game, not a model.

**Art rules, each one checked on every piece.**
1. **Silhouette first.** Filled in black against the sky, at the distance you first see it, you
   can still tell what it is.
2. **It sits in the world.** The base is buried. Nothing floats and nothing ends in a straight
   cut.
3. **It matches the game.** Flat-shaded, in the biome's colours, the same style as the existing
   landmarks.
4. **Glow is trim.** A lit edge marks the opening, in the colours the pickups already use.
5. **It is cheap to draw.** Each piece is instanced and small enough that phones hold their
   frame rate. Start at 3,000 triangles a piece.
6. **It is ours.** Riders Republic is the reference for what an obstacle asks of you, not for
   how it looks.

**The person approves the look before it goes in.** For each piece the build shows one sheet:
four views of the model, and two frames from the real game camera at flight speed, one phone
upright and one sideways. A piece is done when the person says it looks good, not when the
tests pass.

**If Blender does not get there.** The person has offered to have ChatGPT make images. If a
piece still does not look good after two tries, the build says so plainly and asks for them:
one image per piece, seen from the rider's view. An image is not a 3D model, so it is used as
the reference to model from, or painted onto the model, not dropped in as it is.

## 6. Build order

For a new build thread, starting from the flight build's branch (PR #33) with round 2 in it.

| Round | Work | Why this order |
|---|---|---|
| 3 | **Look first:** the half-circle arch and one bridge made in Blender, shown for approval, replacing the line arches. Then: schedule per lap, the beat rules as tests, BRIDGE, KISS spires, the close-call chain, the lap 1 beat sheet | Proves the art route on the two things the person asked for before anything else depends on it |
| 4 | WALL ARCH. STREAM. RACE. SWOOP fever. POP. The lap 2 beat sheet | New effects, and the rivals already fly with you |
| 5 | OVERHANG. Rock window. Cave. The lap 3 beat sheet | The biggest rock shapes come last |
| 6 | Optional: goals (section 7) | Only if the person wants it |

Show the person after each round, on the same two links, with the look sheets.

## 7. One optional idea: three goals per flight

Laya's Horizon gives you flight goals in threes (A6). We could show three at the top of the
Edge, during the look-down where there is nothing to do: for example "Kiss 4 spires", "Fly
under the bridge", "Thread the cave". Each one done pays APEX. They change every lap.

It costs a small card on screen for a couple of seconds, in a game the person wants kept clean.
So this is a question for the person, not a default.

## 8. Tests

Added beside the existing flight tests (`tests/flight-*.test.mjs`).

| # | Test |
|---|---|
| V1 | Beat rules on every lap's schedule: no verb twice in a row, no beat over 5 s, rings lead at most 3 of 8 beats, at least 6 verbs, each lap differs from the one before in order and by at least one verb |
| V2 | Optional things are optional: a pilot that follows the canyon centre and never pitches touches no spire or balloon, on every lap |
| V3 | Nothing ends the run: extend T9 (200 sloppy runs, no fail states) to every new kind. A hit slows you and never stops, reverses or restarts you |
| V4 | Reach: extend T5 (every consecutive pair reachable at 1.15 x pace) to every new kind |
| V5 | Each verb pays skill: a pilot scripted to do the verb well ends its beat with clearly more boost and momentum than the centre pilot |
| V6 | Streams never lift: inside a stream the rider's height and sideways position change only by the rider's own input |
| V7 | One held input clears each gate: full dive under every arch and bridge, full climb over every bridge, full left or right through every wall arch |
| V8 | Bridge: under pays, over pays nothing, no input takes one hit and comes out the far side still flying |
| V9 | Readable: every spire, arch, bridge, overhang and balloon is on screen for at least 1.2 s before it arrives, with the real camera, in both phone orientations |
| V10 | Balance: the existing `bots` and `balance` tests pass with drafting on |
| V11 | Fever: three perfect swoops in a row start it, a missed one ends the count, and momentum never passes its cap |
| V12 | Models: every file in `art/flight/` builds, loads in the game, is under its triangle budget and has its base below ground level |
| V13 | Penalties: against the same pilot flying clean, one scrape costs 0.2 to 0.5 s and one hit costs 1 to 2 s by touchdown. A pilot who takes every risk and makes them all beats a pilot who takes none, and a pilot who takes every risk and hits two obstacles loses to both |
| V14 | Look sheets: the four views and two game frames exist for every piece. The person's yes is recorded beside each. This one is not automatic |

## 9. Audit

### How it was checked

- **Sources.** After the plan was drafted, every claim in section 2 was sent back to its page a
  second time by separate checkers that were told to trust only the page text and to quote it.
  60 pages were requested. 42 could be read. 18 could not (blocked, missing or cut off).
- **Code.** Every statement about what is built was checked by running the flight code on the
  build branch: first at commit `61eabdd`, then again at `03bdcf0` after round 2 landed.
- **Blender.** The art route was tested, not assumed: the module was installed and a model was
  exported.

The checkers are AI readers, not people. Quotes are as they reported them from the pages.

### What changed in the first audit

1. **Alto's Odyssey.** The draft quoted the team as saying new inputs "made the game feel too
   hectic". The real words are "too hectic and frenzied". The draft also said they "kept only
   ideas that needed no new controls". The page says less: more complex mechanics were cut, and
   the controls stayed the same. Corrected.
2. **Alto's Odyssey.** "Moving grind rails" is not on the page checked. Removed.
3. **Race the Sun.** The draft said its boosts "make you more likely to crash" and that it was
   called "tense and hypnotic". Neither is in the review. Replaced with what it says.
4. **Rush VR.** The draft said its courses "look and feel alike". The review says close to the
   opposite about its routes. Removed. "Gets old" is real and stays.
5. **Riders Republic.** A search summary said Game Informer criticised wingsuit checkpoints. The
   review enjoys the races. Removed, and the review is now cited as the other side.
6. **Superflight.** "Reviewers praise speed and tension" was not in the pages. Replaced with
   their words.
7. **AaAaAA.** The definitions of hug and kiss, and the landing claim, were tightened to what
   the page says.
8. **Red Bull Aces.** "Ski-cross in the sky" and the years 2014 to 2016 were not on the pages.
   Removed. The two reports disagree on the number of gates, which is now stated.
9. **Ace Combat.** "Fans list the tunnel run among the best moments" could not be read. Removed.
   What remains only shows that the series keeps using canyon flights.
10. **Spider-Man 2.** "The developer built wind tunnels to push speed" could not be read.
    Removed. What the game does is confirmed from two other pages.
11. **Sonic Transformed.** A ramp-and-waterfall example could not be read. Removed. "Tracks
    change between laps" became "certain tracks".
12. **Tiny Wings.** "A game about rhythm and flow" was the draft's wording, not the critic's.
    Replaced with the quote.
13. **Laya's Horizon.** "Praised for the feel of speed" became "the flight experience and
    controls", which is what the page says. Sparks for flying close, which the first pass could
    not confirm, were confirmed.
14. **Steep.** Two of three links in the draft were dead or blocked. The claims were re-verified
    on two pages that open.
15. **Our own flight.** The draft said lap 1 had 20 rings. It had 18, plus a flare ring and a
    bullseye. The draft's rule "rings under 40% of the time" would have changed nothing, because
    ring chains alone were already under that. It was replaced by the beat rules. And the code
    showed that all three laps are the same flight, which the draft did not know.
16. **"Doing nothing is always safe"** was wrong for the built canyon, where the walls bend and
    you have to follow them, and wrong for arches by design. The rule now says what is true:
    nothing ends the run, and only spires, balloons and streams are optional.

Three links in the draft also pointed at the wrong address. Fixed.

### What changed in the second pass, the same evening

17. **Half-circle gates are confirmed.** The first audit could not find a page describing them
    in Riders Republic or Steep. The person's screenshot shows one, standing on a hillside. The
    person was right, and the wall arch is now in the plan.
18. **Round 2 landed while this was being written.** The code was run again. Lap 1 now has 13
    rings and 4 low arches. Arches, speed from diving and the landing are marked as built, the
    landing references were cut down to what is left to try, and "one speed number" now names
    the momentum that round 2 built.
19. **"Steer and pitch only" needed one exception.** The landing flare round 2 added is a tap.
    The rule now says every new beat uses steer and pitch.
20. **The split became the bridge.** The draft had a rock fin dividing the lane into high and
    low. A bridge asks the same choice, is what the person asked for, and is something you can
    recognise. The longer version is the lap 3 overhang.

### What changed after the person's note on penalties

21. **Mistakes now cost speed.** The plan said the worst that happens is a scrape. Checking the
    code showed how light that is today: a fifth of your momentum, a little boost, and never
    below normal speed. The person asked for high risk, high reward. Scrapes and hits now have
    prices (section 4), and test V13 checks that taking risks and failing is worse than playing
    safe.

### What changed once building started

22. **Fitted to the real canyon.** The builder found that lap 1's spires cannot strictly
    alternate sides (a rider cutting a bend would hit one), that the bridge cannot be 1.2 s
    from both pinches, and that only 4 spires fit on lap 2. The plan now says: spires on the
    outside of each bend, 1.0 s from an arch-less pinch is enough, and 4 spires on lap 2.

### What could not be confirmed

- **A Red Bull wingsuit video game.** None was found. Red Bull's wingsuit events are real ones.
- **The "unwieldy" quote about Riders Republic wingsuits (B7).** Seen word for word in two
  search summaries. The page itself would not open for the second check.
- **Just Cause 3.** A claim that players spend most wingsuit time skimming the ground came from
  a blocked page. Not used.
- **Blocked pages not used at all:** GameSpot's Spider-Man 2 developer interview, Eurogamer on
  web wings, TouchArcade's Laya's Horizon interview, GameRevolution, Stevivor and Red Bull's
  tips on Steep, Prima Games on Riders Republic, Giant Bomb on Superman 64, Destructoid and
  GamesRadar on AaAaAA, TV Tropes on Ace Combat, and Red Bull's aerial obstacle course page.
- **Release years** are given only where a page confirmed them.
- **Whether Blender will reach the art bar.** The route works. Whether the result looks good
  enough is for the person to judge on the look sheets, with the fallback in section 5.
- **Whether any of this is fun in our game.** Research says what worked elsewhere. Only playing
  each round will say whether it works here.
