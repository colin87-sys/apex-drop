# Flight variety: what other flying games teach us

A follow-up to `PLAN.md`. The flight is built and playable (PR #33). The person's verdict on
it: a good base, but "there's not a whole lot to do besides fly through the circles ... it can
get quite repetitive", and "the whole idea is to go faster".

This document is the research into what players and critics found exciting in other flying
games, and a plan that turns it into more things to do in our flight.

Written 2026-12-01. Sections 1 and 2 are research. Sections 3 to 7 are the plan. **Section 8 is
the audit**: every claim was checked a second time against its source, and the plan against the
code. Sixteen things changed because of it, and the things that could not be confirmed are
listed there, not hidden.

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
beats, each with a different thing to do, all flown with the same two inputs** (steer and
pitch), **and make every one of them pay in speed.**

One fact from the code matters as much as the research: **today all three laps fly the
identical flight**, with the same 61 pickups in the same order, and a ring is the target in
every section of it (18 rings, a flare ring and a bullseye).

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
| Pay for closeness in more than one way | A1 to A7 | We already pay for staying close (skim). Add paying for **passing** close (kiss) and keep a **small opening** as each flight's climax |
| Rings are one thing to do among several | B1, B2, B3, B4 | The beat rules in section 3 |
| Pay the dive and pull-up in speed, and pay more for doing it in rhythm | A8, A9 | Round 2 already adds speed for porpoising. Add a timing grade and a fever for three in a row |
| New things to do, no new controls | A10 | Every beat uses steer and pitch only |
| A stream you ride, not a point you hit | A6, A11 | Wind streams. They push forward only and never lift you (B8) |
| Gates with a shape, so the question changes | A14, A18 | Half-arches (round 2). Section 4 keeps them forgiving because of B5, B6, B7 |
| Other riders make it a race | A15 | Drafting and overtakes |
| Going faster should be the risk you choose | A12, A7, B3 | Reward sits beside danger and is paid in speed |
| End on a scored landing, and make the change of vehicle a moment | A3, A16, A17 | The landing in section 4 |
| Never send the player back to the start | B5 | Scrapes, never crashes. This is already true and stays true |
| Small goals give a reason to fly it differently next time | A6 | Optional: three goals per flight (section 6) |

## 3. The plan: a flight made of beats

**A beat is 3 to 5 seconds with one main thing to do.** The picture at the top shows today's
flight and the three planned laps.

Rules, each one a test in section 7:

- The same main verb never comes twice in a row.
- No beat is longer than 5 s, and rings lead at most 3 of a lap's 8 beats.
- Each lap has at least 6 different verbs. Laps 2 and 3 are not lap 1 with more of it: each has
  a different order and at least one thing the lap before did not have.
- Every verb is flown with steer and pitch. Nothing new to learn with your thumbs.
- Every verb pays in speed as well as boost, because going faster is the point.
- The first time a verb appears it is in its easiest form, alone in its beat.
- Nothing ends the run. The worst that happens is a scrape, as with the canyon walls today.
- Spires, balloons and streams are optional: a rider following the middle of the canyon passes
  clear of them, with no reward and no scrape. Only arches and the split ask something of
  you, and each is solved by holding one input.

### The verbs

| Verb | What you do | Status |
|---|---|---|
| RINGS | Steer through a chain | Built |
| SKIM | Hold low over the ground, or close to a canyon wall | Built |
| SWOOP | Dive into a dip and release at the crest. Builds speed | Round 2 adds the speed. This plan adds the grade and fever |
| ARCH | A half-arch off the cliff or ground: get low or get to one side | Round 2 |
| KISS | Pass a rock spire close without touching it | New |
| STREAM | Get into a wind stream and stay in it. The longer you hold it, the faster you go | New |
| SPLIT | Two routes for a few seconds: high and safe, or low and rich | New |
| RACE | Draft a rival, pass them, beat them to the gate | New |
| POP | Balloons that drift. Fly through them | New, lap 2 on |
| THREAD | The one tight gap of the flight: ice gate, rock arch or cave | Ice gate built. Rock arch and cave are on the build list |
| LAND | A scored touchdown that carries your speed into the ground run | Round 2 starts it. Section 4 gives the references |

### Beat sheets

Seconds are measured from today's lap 1 flight (27 s in the air, of which 24 s is after the
wingsuit opens).

| Section | Lap 1: learn them | Lap 2: mix them | Lap 3: everything, faster |
|---|---|---|---|
| Dive (4.9 s) | RINGS: 3 big rings | POP: 3 drifting balloons | RINGS: 3, off centre |
| Cliff face, first half (3.5 s) | SWOOP x2 | SKIM along the left wall | SWOOP x3 for fever |
| Cliff face, second half (3.5 s) | ARCH: one low arch, then a swoop | ARCH x2, left side then right | KISS: 3 spires, close together |
| Pull-out (3.7 s) | STREAM, straight, starting on the line | STREAM with one bend | SPLIT: high rings or the low slot |
| Canyon, first half (3.5 s) | KISS: 4 spires, wide apart | SPLIT: high rings or the low slot | STREAM through the S-bends |
| Canyon, second half (3.5 s) | RINGS: 5, with RACE | KISS: 5 spires, with RACE | RINGS: 6, closing fast, with RACE |
| Finale | THREAD: ice gate | THREAD: rock arch | THREAD: cave |
| Touchdown | LAND | LAND | LAND, smallest bullseye |

Lap 1 goes from 18 rings to 11, and from rings in every section to 8 different things to do.
Shards stay as the trail that shows the line through each beat.

Where round 2 puts an arch in a canyon pinch, treat it as punctuation between two beats, not as
a beat of its own.

## 4. Each new verb, concretely

All numbers are starting points for tuning. Everything goes into the existing
`flightSchedule(lap)` list in `src/sim/flight.js` as a new `kind` beside `ring`, `shard`, `gate`
and `bull`, placed from the canyon centre that `flightCorridor()` returns, so the existing reach
test (T5) and wall test (T5b) can be extended to cover it.

**One change underneath all of it:** `flightLapIx(lap)` returns 0 today, so every lap gets lap
1's flight and lap 1's schedule. Keep the flight's shape the same on every lap, which is cheap
and safe, and let only the schedule depend on the lap.

**One speed number.** Round 2 adds a speed bonus for porpoising. Every payment below should add
to that same bonus, not make its own, so there is one thing to tune and one cap
(`FLIGHT_SIM.maxReal`, 125 m/s).

**KISS (rock or ice spires).**
- A spire is a thin column, 2.5 m radius, standing through the whole height band, so you go
  round it, not over it.
- Pass with the suit within 2.5 m of it and not touching: KISS. It pays boost, flow and a short
  speed bump. Each kiss in a row pays a little more.
- Touch it: a scrape, exactly as a canyon wall does today.
- Spires stand 5 to 7 m to the side of the canyon centre, alternating sides, at least 0.7 s
  apart, and only where the canyon is at least 12 m wide each side, so never in the two pinches.
- Lap 1's four spires are 1.0 s apart.

**SWOOP grade and fever.** The cliff face already has five dive-then-ring cycles, and round 2
makes them build speed. Add a grade: reach the low line within 0.25 s of the bottom marker, then
take the ring at the crest, and it is a PERFECT SWOOP. Three in a row start FEVER for 4 s: more
speed, a gold trail, rings count double for flow. This is Tiny Wings' three perfect slides (A8),
and it gives "down and up should make you faster" a reward you can see and chase.

**STREAM (wind streams).**
- A visible ribbon of moving air, 5 m radius, 120 to 200 m long (about 1.5 to 2.5 s).
- Inside it the speed bonus climbs every half second you stay in. Leave it and the bonus fades
  over 2 s.
- It pushes forward only. It never moves you up, down or sideways. That is the thermal lesson.
- It may bend gently, so staying in it is smooth steering, the opposite feel to hitting rings.
- Lap 1's stream is straight and starts on the line just after the flare ring.

**SPLIT.** For about 3.5 s a rock fin divides the lane into high and low. You choose with
pitch. High: the normal line with rings. Low: a slot on the low line with speed pads and two
spires to kiss. They rejoin. The fin is in view for at least 1.5 s first, and touching it is a
scrape.

**RACE.**
- Draft: sit close behind a rival for a moment and a short stream trails off them that you can
  ride for speed.
- Pass a rival in flight: OVERTAKE, a small boost.
- First rider through the thread: a bonus.
- Bots get the same rules, and the existing `bots` and `balance` tests must still pass.

**POP (balloons, lap 2 on).** A balloon is a soft ring, 4 m radius, that drifts sideways at
about 2 m/s. Fly through it to pop it. It pays as a ring. They come in threes drifting apart or
together, so the right moment matters as well as the right place.

**ARCH (round 2), one request.** Tight checkpoints with twitchy handling are what reviewers
disliked (B5, B6, B7). So keep every arch solvable by holding one input: a low arch is cleared
by holding full dive, a side arch by holding full left or right. Keep it in view for 1.2 s or
more, and make a touch a scrape that carries you through.

**LAND (round 2), references to pick from.**
- **Score the touchdown.** Pilotwings and AaAaAA both score where you land (A17, A3). Mark the
  runway with bands. Touching down on the centre band while flaring is a PERFECT LANDING.
- **Make the change of vehicle a gate you pass through.** Sonic Transformed does it with a
  glowing gate (A16). Touch down through an arch and the suit folds into your vehicle as you
  pass under it.
- **Carry the speed.** A PERFECT LANDING keeps your flight speed for a few seconds on the ground
  and pays boost. A plain landing settles to ground speed as now. The flight already pays boost
  at touchdown by how well you flew (`FLOW.touchdownBoost`), so this adds to that.
- **Give the ground something to do at once.** A small kicker soon after touchdown, so a good
  landing flows straight into a jump.
- **Never fail it.** With no input the landing still happens by itself, as today (B5).

## 5. Build order

Rounds follow on from the build thread's round 2 (flicker fix, dive speed, half-arches, landing).

| Round | Work | Why this order |
|---|---|---|
| 3 | Schedule per lap. The beat rules as tests. KISS spires. SWOOP grade and fever. Lap 1 beat sheet | Cheapest, biggest change: two new verbs and 7 fewer rings, mostly schedule work and one new mesh |
| 4 | STREAM. RACE | One new effect, and the rivals already fly with you |
| 5 | SPLIT. POP. Lap 2 and 3 beat sheets. Rock arch and cave | Needs new rock shapes and the lap differences |
| 6 | Optional: goals (section 6) | Only if the person wants it |

Show the person after each round, on the same two links.

## 6. One optional idea: three goals per flight

Laya's Horizon gives you flight goals in threes (A6). We could show three at the top of the
Edge, during the look-down where there is nothing to do: for example "Kiss 4 spires", "2 perfect
swoops", "Thread the cave". Each one done pays APEX. They change every lap.

It costs a small card on screen for a couple of seconds, in a game the person wants kept clean.
So this is a question for the person, not a default.

## 7. Tests

Added beside the existing flight tests (T3 to T9 in `tests/flight-*.test.mjs`).

| # | Test |
|---|---|
| V1 | Beat rules on every lap's schedule: no verb twice in a row, no beat over 5 s, rings lead at most 3 of 8 beats, at least 6 verbs, each lap differs from the one before in order and by at least one verb |
| V2 | Optional things are optional: a pilot that follows the canyon centre and never pitches touches no spire or balloon, on every lap |
| V3 | Nothing ends the run: extend T9 (200 sloppy runs, no fail states) to every new kind |
| V4 | Reach: extend T5 (every consecutive pair reachable at 1.15 x pace) to every new kind |
| V5 | Each verb pays skill: a pilot scripted to do the verb well ends its beat with clearly more boost and speed than the centre pilot |
| V6 | Streams never lift: inside a stream the rider's height and sideways position change only by the rider's own input |
| V7 | Arches and the split are solved by one held input: full dive, full climb, full left or full right clears each one |
| V8 | Readable: every spire, fin, arch and balloon is on screen for at least 1.2 s before it arrives, with the real camera, in both phone orientations |
| V9 | Balance: the existing `bots` and `balance` tests pass with drafting on |
| V10 | Landing: no input lands safely. A flare on the centre band gives PERFECT LANDING and carries speed |
| V11 | Fever: three graded swoops in a row start it, a missed one ends the count, and real speed never passes the flight cap |

## 8. Audit

### How it was checked

- **Sources.** After the plan was drafted, every claim in section 2 was sent back to its page a
  second time by separate checkers that were told to trust only the page text and to quote it.
  60 pages were requested. 42 could be read. 18 could not (blocked, missing or cut off).
- **Code.** Every statement about what is built was checked against the build branch at commit
  `61eabdd` by running the flight code, not by reading the plan.
- **Round 2.** What round 2 contains was checked against the build thread's own checklist. Its
  code is not pushed yet, so nothing here depends on how it is written.

The checkers are AI readers, not people. Quotes are as they reported them from the pages.

### What changed because of the audit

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
15. **Our own flight.** The draft said lap 1 has 20 rings. It has 18, plus a flare ring and a
    bullseye. The draft's rule "rings under 40% of the time" would have changed nothing, because
    ring chains alone are already under that. It was replaced by the beat rules. And the code
    showed that all three laps are the same flight today, which the draft did not know.
16. **"Doing nothing is always safe"** was wrong for the built canyon, where the walls bend and
    you have to follow them, and wrong for arches by design. The rule now says what is true:
    nothing ends the run, and only spires, balloons and streams are optional.

Three links in the draft also pointed at the wrong address. Fixed.

### What could not be confirmed

- **Half-arch or semicircle gates in Riders Republic and Steep.** The person remembers these.
  Eight pages about the two games were checked for them and none describes them. One review
  describes Riders Republic's rocket wingsuit checkpoints as "floating". That does not mean the
  memory is wrong, only that no page read confirms it. The idea stands on its own: real air
  racing uses gates that force an attitude (A14), and Steep players build courses through rock
  holes (A18).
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
- **Whether any of this is fun in our game.** Research says what worked elsewhere. Only playing
  each round will say whether it works here.
