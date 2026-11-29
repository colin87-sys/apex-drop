# Course redesign: research notes

What was read for this plan, what each source actually says, and what this plan takes
from it. Every source below is marked:

- **Read**: fetched and read in full (or the readable part) on 2026-11-29.
- **Thin**: the page loaded but held little usable content.
- **Failed**: the page returned no article text (JavaScript-only or gated).
- **Prior knowledge**: not re-read today; stated from general knowledge of the game or
  field. Treat these as informed inference, not citations.

Short quotes are verbatim. Everything else is paraphrase.

---

## 1. Highly rated player-made levels and tracks

The person asked for community-made maps that players love. Public, per-track ratings
are scarce for extreme-sports games (Riders Republic's Event Creator has no public
leaderboard of rated events), so the strongest evidence is editorial "best of" picks from
rated community hubs (Trials Track Central, Super Mario Maker) and the hand-built bike
parks Descenders promoted into the base game because players liked them.

| Source | Status | What it says |
|---|---|---|
| [Xbox Wire, 9 user-created Trials Fusion tracks (2014)](https://news.xbox.com/en-us/2014/05/01/games-9-trials-fusion-tracks/) | Read | Picks from 4,000+ creations. **Canyon Run** (MARK THE GAMER): evenly spaced big-air jumps give "a lovely sense of rhythm", with a late geyser surprise. **Rocky Mountain High** (TeamWhat), called "the total package": opens with big air and vistas, "slowly builds", ends on floating platforms and a near-vertical wall. **Blimp Madness**: accessible big air with "a smart sense of pacing and spectacle". **Ruby**: gentle ramp, jungle into cavern, a "gut-levitating jump", then harder jumps. |
| [GamesRadar, best Trials Rising custom tracks (2019)](https://www.gamesradar.com/trials-rising-custom-tracks) | Read | **Quickly Temple** (kronenb): waterfall opener into a jungle shrine, "the flow of the track is incredibly satisfying". **Lynx Bros. Circus**: "multiple paths to incentivize repeat playthroughs". **Jeepers Creepers**: rich foreground and background set pieces that "will demand multiple rides". **Ninja for Beginners** and **Shang Tsung's Courtyard**: "forgiving checkpoints" make hard content approachable. |
| [Kotaku, most popular Super Mario Maker levels (2015)](https://kotaku.com/the-most-popular-levels-in-super-mario-maker-so-far-1730170457) | Read | The most-starred levels at launch were "automatic" and roller-coaster levels where you mostly hold forward: players wanted "bombast" (spectacle you ride through) more than difficulty. The author warns popularity snowballs with visibility. |
| [Game Developer, lessons from Super Mario Maker (2015)](https://www.gamedeveloper.com/design/lessons-of-game-design-learned-from-super-mario-maker) | Read | Difficulty is not greatness; "every element should have a function"; don't let players skip the design; know when to end. |
| [Thumbsticks, Descenders adds hand-crafted bike parks (2020)](https://www.thumbsticks.com/descenders-adds-hand-crafted-bike-parks-02272020/) and [Descenders wiki, Bike Parks](https://descenders.fandom.com/wiki/Bike_Parks?oldid=2919) | Read | The procedural downhill game added hand-built parks because "players loved the crafted bike parks that modders were creating"; several community parks (Megapark, Jump City, Mt. Rosie and others) were promoted into the base game. The reviewer: "there's no substitute for the hand of the creator." |
| [Ubisoft, Riders Republic Event Creator (Mar 2024)](https://www.ubisoft.com/en-gb/game/riders-republic/news-updates/3lHjtLdCY58L289Vkyaqnk/event-creator) and [park update (Nov 2024)](https://www.ubisoft.com/zh-tw/game/riders-republic/news-updates/4tnjFcgawt1GIF0YaHNdhb/enhancing-the-event-creator-or-riders-republic-with-a-park-update) | Read | Tools, not rated tracks: checkpoints, "ramps, platforms, grind rails, and more", Area Mode (score zones with no preset line), and Create Line that mixes sports (for example bike then ski) in one track. Events must be validated (completed) before sharing. |
| [Pinkbike, Joyride 2012 coursewalk](https://m.pinkbike.com/news/Crankworx-2012-Joyride-Slopestyle-Coursewalk.html) | Thin | "a big line with 7 features, and the tech line with 11 features", shaped so "riders can achieve a similar score on either line". |
| [Crankworx, Red Bull Joyride 2018 course](https://www.crankworx.com/news/worlds-most-prestigious-slopestyle-mountain-bike-competition-takes-shape-in-whistler/) | Read | Feature order: start drop with two options (flat drop or step-down), Cannon Log into a berm, Four-Pack into a berm, Cabin Whale Tail (step up, step down, trick on and off for combos), large step-up into a berm, step-up to flat drop. Two hips were replaced with berms "allowing for more flow and giving riders some time to regroup in two spots". Goal: challenge riders "but give them a good chance of putting down a clean run." |

**What this plan takes from the player-made evidence** (inference, grounded in the rows above):

1. The best-loved tracks have an **arc**: open with spectacle, settle, build, climax
   (Rocky Mountain High, Ruby, Quickly Temple). Today every APEX DROP set has the same
   intensity. The plan builds every biome visit as an act with that arc (PLAN section 5).
2. **Even rhythm on big jumps is praised** (Canyon Run's evenly spaced big air), but
   the evenness is between big moments with room around them, not a feature every 0.6 s.
3. **Spectacle you ride through** (Mario Maker's top levels, Trials set pieces) is what
   players share. Each biome gets authored set pieces (PLAN section 4).
4. **Two or more lines** with comparable reward (Joyride big line vs tech line, Lynx
   Bros' multiple paths) beat three props in three lanes.
5. **Berms as regroup points between big features** (Joyride 2018) is the real-world
   version of the "calm" the person asked for.
6. **Hand-authored pieces inside a procedural run** (Descenders) is the model: the
   generator assembles authored modules and set pieces; it does not invent geometry
   freely.
7. **Validate before shipping** (Riders Republic, Mario Maker): every generated segment
   is driven by a simulated rider before it is used (PLAN section 7.4).

---

## 2. Real-world course building

| Source | Status | Key content |
|---|---|---|
| [IMBA Canada, 15 tips for building excellent downhill trails](https://imbacanada.com/building-excellent-downhill-trails/) | Read | "Downhill riding is all about rhythm and flow." Alternate tight/technical with open/flowing sections with "smooth transitions"; a steep section after a technical one lets riders accelerate. Short uphill grade reversals every several hundred feet (jumps or rollers can serve). "Longer uphills should be preceded by a fast section." Landings "long, wide, and gradual"; jump lips visible so riders can choose. Drop-off landings "wide and sloped downhill" so riders can hit at speed without overshooting. "The faster a rider enters the corner, the taller, longer, and wider the berm should be." "There should always be an easier, alternate route around a technical feature or jump." Downhill jumps 10 to 60 ft long, lips 2 to 10 ft. |
| [IMBA Canada, Trail flow](https://imbacanada.com/trail-flow/) | Thin | Three trail types only. |
| [Trek, dirt jumps](https://www.trekbikes.com/gb/en_GB/your-key-to-dominating-dirt-jumps/) | Read | Rollers "maintain speed without pedaling". Progress from tabletops, which have "low consequences if you case it", to gaps. "Start small." |
| [UCI, what makes a great action sports park](https://uci.org/bmx-freestyle/news/2019/what-makes-a-great-action-sports-park) | Read | Takeoff steeper than landing. Step-up: "a lower take-off ramp sends riders to a landing that is placed higher up." |
| [Burton, backyard terrain park](https://www.burton.com/en-au/blogs/the-burton-blog/backyard-terrain-park) | Read | A tall steep in-run gives more speed, a short mellow one "more control". Bigger transitions give a "gentler compression zone." |
| [Red Bull, designing MTB lines (Hardline)](https://www.redbull.com/gb-en/how-to-design-a-new-line-mtb-trails), [building turns](https://www.redbull.com/gb-en/how-to-build-turns-into-mtb-trails), [motocross layouts](https://redbull.com/us-en/motocross-track-designs-layouts) | Failed | No article text returned. |
| Constant equivalent-fall-height landing design (McNeil, Hubbard and others, Sports Engineering and ASTM work on [freestyle terrain jump design](https://www.astm.org/membership-participation/technical-committees/workitems/workitem-wk95801)) | Prior knowledge | Landing surfaces can be shaped from the family of takeoff trajectories so impact is bounded whatever the speed; knuckles and flat bottoms are where impact spikes. The ASTM link only confirms the work item exists. |

**Taken into the plan:** landings shaped from trajectories (section 6 of PLAN), lips
steeper than landings, tabletops before gaps (progression), alternating flow and tech,
berms sized by entry speed, an easier line beside every big feature, grade reversals and
rollers as speed tools, and a fast section before every uphill or step-up.

---

## 3. Game level-design practice

| Source | Status | Key content |
|---|---|---|
| [Smith, Treanor, Whitehead, Mateas: Rhythm-based level generation for 2D platformers (FDG 2009)](https://expressiveintelligence.github.io/papers/smith-fdg-09.pdf) | Read | Two tiers: a rhythm of timed actions first, then a geometry grammar that realises it under physics constraints, which "ensures that the intended rhythm is always present". Rhythm groups are "small, non-overlapping sections" with a length (5 to 20 s), a density (low/medium/high) and a beat type (regular, random, swing). Groups are joined by **rest areas**. Jump gap sizes come from the physics model's air time. Many candidates are generated and **critics** pick the best (fit to a designer path, match to a style frequency). Admits global constraints need critics, not the grammar. |
| [D. M. Gregory, Path-first platformer generation](https://dmgregory.github.io/path-first.html) | Read | Simulate the game's own controller to produce a feasible path first, then build geometry around it: "Because the level is generated from a feasible path, it gives strong guarantees of playability." Vary parameters per region. |
| [Nintendo Life on Nintendo's four-step stage design (GMTK)](https://www.nintendolife.com/news/2015/03/video_nintendos_four_step_stage_design_is_why_you_love_super_mario_games_so_much) | Read | Introduce a mechanic safely, develop it, twist it, then a final test (kishotenketsu). |
| [GameSpot, SSX 3 postmortem](https://gamespot.com/articles/ssx-3-postmortem/1100-6085212/) | Read | Players dropped onto an open mountain were confused; fixes were signage and "as much information as possible about where they were". Half the players raced, half did tricks. |
| [GDC Vault, Asking the Impossible on SSX (2012)](https://gdcvault.com/play/1015965/Asking-the-Impossible-on-SSX) | Thin | Members-only; the abstract says procedural tools cut track production from over a year to "thirty days". |
| [EA, SSX level design blog (2011)](https://www.ea.com/uk/news/ssx-level-design) | Thin | Environment descriptions; "the first goal is to survive. The second... is to look good doing it." |
| [PC Gamer on Shredders and Grand Mountain Adventure (2022)](https://www.pcgamer.com/forget-ssx-indie-snowboarders-are-carving-the-freshest-mountain-lines), [TheGamer, Shredders review](https://www.thegamer.com/shredders-review/) | Read | Praise for "slaloming to build and manage momentum"; Grand Mountain Adventure's lift rides lend "a sense of scale and pacing" so you can "recover and plan your next route". Shredders' jump/spin controls called imprecise; little trick depth. |
| SSX Tricky / SSX 3 track design, Riders Republic and Steep zones, Tony Hawk lines, Alto's Adventure chunks | Prior knowledge | SSX tracks: long sightlines to a telegraphed big jump; shortcuts behind breakable or hidden entrances; signature set pieces per track (for example Tricky's Elysium Alps and Garibaldi have repeated "hero" kickers separated by fast carving sections). Riders Republic: biomes map to sports (Bryce Canyon bike, Mammoth snow, Zion and Yosemite wingsuit); wingsuit races follow canyons with rings and proximity. Alto's Adventure builds runs from hand-made chunks with rare "events" and long calm stretches. |

**Taken into the plan:** a rhythm tier above a geometry tier (PLAN section 7), rest
areas between rhythm groups, a validator that drives each segment with the real sim
before it ships (path-first), a four-step arc per biome act, telegraphing and signage.

---

## 4. Wingsuit terrain flying

| Source | Status | Key content |
|---|---|---|
| [Matt Gerdes, Thoughts on terrain flying (Skydive Mag)](https://www.skydivemag.com/new/thoughts-on-terrain-flying/) | Read | "Never try to fly 'over' something, always fly down to it." Lateral moves near walls are "not a wingsuit's strong point"; suits "drift" rather than "carve", so "never put yourself into a position that will require a turn to miss an object." A steeper dive builds speed that buys a pull-up. "Plenty of proximity fun can be had with straight lines." "if you have to react to a problem, it's usually too late." |
| [National Geographic, low-level flights in Moab](https://www.nationalgeographic.com/science/article/150526-wingsuit-base-jump-moab-national-parks-blm-potter) | Read | Suits up to 5:1 glide. Moab flights "20 and 30 seconds at most" off 300 to 400 ft exits over slopes with "up to another 1,500 vertical feet of relief", rock passing "just a few dozen feet below" at about 100 mph. Pilots mapped each exit with a rangefinder to check it was "mathematically survivable." |
| [Red Bull, what is a wingsuit](https://www.redbull.com/us-en/what-is-a-wingsuit-and-how-does-it-work) | Read | About 3 m forward per 1 m down in ideal conditions; over 155 mph. |
| [TGR, proximity wingsuiting in the Alps](https://www.tetongravity.com/video-proximity-wingsuiting-in-the-alps) | Thin | A pilot "scrapes snowy ridges and winds through narrow canyons." |

**Taken into the plan (section 8 of PLAN):** a canyon route made of long straight or
gently curving proximity lines rather than tight turns; terrain that drops away so the
player dives down to a ridge and rolls over it; obstacles telegraphed early because the
suit cannot dodge late; dive-to-build-speed then pull-up as the core energy loop; a
20 to 30 s signature flight, which matches the real Moab line length.
