# Research: competitive-but-fair racing AI, and reasons to keep playing after a win

Each source is marked:

- **READ**: the page was fetched and read for this plan (2026-11-29).
- **THIN**: fetched, but little usable detail or partly garbled.
- **FAILED**: could not be fetched; only listed so nobody re-tries it.
- **PRIOR**: general genre knowledge, not checked against a page this session. Treat as a hypothesis.

Quotes are short and verbatim from the fetched page; everything else is paraphrase.

---

## 1. Making AI feel competitive but fair

### 1.1 Pure (Black Rock): skill offsets, pack groups, and a fair finish (READ)
<https://www.gamedeveloper.com/design/the-pure-advantage-advanced-racing-game-ai>

- AI skills are numbers in 0..1 that also encode personality (aggression, handling tendencies). Each AI has initial skills plus a bounded dynamic offset ("Dynamic Competition Balancing").
- Each AI aims for a target point some metres ahead of or behind the player; skill shifts in proportion to the distance from that point, capped at 150 m.
- The field is split into groups with staggered target windows (back group +0 to -500 m, middle +250 to -250 m, advanced +500 to +0 m, plus a close group that stays with the player), so the player passes groups in sequence.
- The balancing fades out: it applies to the first 80% of the race, and "We actually decrease the maximum skill modifier in that last 20% of the race so that it is 0 at the end."
- AI gets top skill for the first 10 to 20 s, then blends down over about 5 s (a lively start).
- Ability changes are bounded by the difficulty level, so the AI can't exceed those limits.
- Criticism of naive rubber-banding: "No matter how well a player does during the first 75% of the race, everything is decided by how they perform at the end."

**Used in:** sections 6 (effort offset, groups, fade-out in the final 20%) and 7 (difficulty bounds).

### 1.2 Game AI Pro ch. 38, architecture for racing AI (READ)
<https://www.gameaipro.com/GameAIPro/GameAIPro_Chapter38_An_Architecture_Overview_for_AI_in_Racing_Games.pdf>

- A persona layer maps exposed skill (0 to 100) to about 98 to 99% of the physical limit at the top; easier difficulties use a band around 80 to 82%. A 1% change compounds over a race.
- "Biorhythm": skill varies over time (for example a sine with a 100 s period, or near-max 90% of the time with short dips), so AI isn't metronomic.
- Secondary traits: aggression (closer following, smaller overtaking gaps), control, and a "mistake" trait that injects errors into corner-speed estimates.
- During an overtake the AI pushes to or beyond its normal limit; after an aborted attempt it waits a few seconds before re-trying.
- Recovery decisions are integrated over seconds, not triggered by a single frame.
- Balance goal: the AI leads early and the player reaches a winning spot in the last few hundred metres. Overall balance is done with physics, not only AI speed. A "race choreographer" can script mid-race events.

**Used in:** sections 5.2 (traits), 5.5 (mistakes and recovery), 6 (overtake push, biorhythm).

### 1.3 Forza Drivatar: rubber-band the cars, not the AI (READ)
<https://www.gamedeveloper.com/design/how-forza-s-drivatar-actually-works>

- Drivatars are learned driving models; aggression and bad habits are filtered out; rewinds don't train them.
- "They don't rubber band the AI, they rubber band the cars." When the player leads, cars get more weight and less torque or grip; when trailing, the reverse, within limits that don't break physics.

**Used in:** section 6. We take the opposite stance on hidden physics changes for named rivals (bots never exceed the player's caps), but keep the idea that balancing happens inside physical limits.

### 1.4 Rubber-banding perception (READ)
<https://www.gamedeveloper.com/design/rubber-banding-as-a-design-requirement> (Dave Mark, 2010)

- "If competitors are teleporting to keep up, that's a bit egregious." Also: "If you come to a dead stop in last place, and so do the other racers, that's way too obvious."
- Split/Second's banding keeps the pack "extremely close behind", which reviewers noticed.

<https://www.gamedeveloper.com/design/the-value-of-rubber-banding-an-engagement-driver-> (Nikhil Birla, 2015)

- Banding should "lie within a single level / game session"; "Hardcore players care about the rules of the game".

**Used in:** section 6.4 (what bots may never do).

### 1.5 Mario Kart catch-up by place (THIN / READ)
- <https://www.mariowiki.com/Mario_Kart_8_item_probability_distributions> (THIN: tables garbled in fetch; the page summary says odds depend on distance from the frontrunner, which conflicts with the next source. Unverified.)
- <https://medium.com/game-design-post/mario-kart-tours-rubber-banding-is-at-odds-with-its-monetisation-1f5b43909348> (READ): in Tour, item rolls depend on position when the box is picked; leaders get weak items. The author argues banding makes winning less meaningful, and Tour shifts the goal to "score the most points in a race".

**Used in:** section 6.3: we don't add position-based item odds (it reads as punishment for leading). The "score plus placement" idea feeds section 9.1.

### 1.6 Racing AI as personalities with names (READ / PRIOR)
- <https://www.strategywiki.org/wiki/Need_for_Speed:_Most_Wanted/Game_modes> (READ): a ladder of 15 named rivals, each with a specialty (sprint, drag, speedtrap...) and a bio; "You start off facing Blacklist driver #15, and work your way upwards." Requirements gate each challenge. Quick Race has a catch-up toggle.
- <https://www.gamedeveloper.com/design/core-system-analysis-of-middle-earth-shadow-of-war> (READ): nemesis captains have generated names, traits and weaknesses, and they remember you: "each orc captain will remember the player whether from a previous battle or killing their ally." A regular enemy that beats the player gets promoted.
- PRIOR: SSX, Burnout and Riders Republic all give AI riders callsigns and personalities; players remember the rival who beat them more than the race itself.

**Used in:** section 5.3 (ladder of named rivals with specialties and bios), 9.3 (nemesis memory and promotion).

### 1.7 Dynamic difficulty adjustment research (search only, PRIOR)
- <https://ojs.aaai.org/index.php/AIIDE/article/view/12504>, <https://arxiv.org/pdf/2007.07220.pdf>, <https://ouci.dntb.gov.ua/works/4Mn6Qzxl> (adaptive rubber-banding DDA in racing). Not read in full. General takeaway (PRIOR): model the player from several recent sessions rather than one race, and adjust between races more than within them.

**Used in:** section 7 (rating from recent races; small in-race offset).

---

## 2. What keeps players playing after a win

### 2.1 Medal ladders and target times (READ)
<https://tm.mania.exchange/blogs/entry/569/what-do-you-think-medal-times> (player/author community, not the developer)

- Four tiers: bronze, silver, gold ("the first medal that feels like an accomplishment for an average skill driver"), author time.
- Example: AT 46.8, Gold 48.0, Silver 50.0, Bronze 52.0. A month later about 20 players had gold and 4 had beaten the AT.
- A commenter cites default ratios Gold = AT x 1.06, Silver = AT x 1.2, Bronze = AT x 1.5.

**Used in:** section 9.4 (biome split medals with those ratios as starting values).

### 2.2 Goals per level, unlocks through play (READ)
<https://www.appunwrapper.com/2018/02/22/altos-odyssey-review/>

- Three goals per level; completing them levels you up and unlocks boards, abilities and characters. The reviewer's complaint: you must finish all three before getting new ones, and goals don't count retroactively.
- A Zen mode without goals is available from the start. No in-app purchases.

**Used in:** section 9.2 (three goals at a time, but any one can be swapped, and progress counts the moment it happens).

### 2.3 Missions, dailies, limited-time cosmetics (READ)
<https://gameworldobserver.com/2016/06/24/subway-surfers-gameplay-analysis>

- Missions in sets of three; each set adds a permanent score multiplier.
- Daily challenge takes "no more than five minutes"; reward grows with streaks.
- Limited-time hunts (collect 100 items in about 50 runs) for a cosmetic; monthly content updates; a live friends' board during runs is "a constant reminder" that you're behind.

**Used in:** section 9.2 (daily drop and streak), 9.5 (seasonal hunts, later).

### 2.4 Seasons and cosmetic-only reward tracks (READ / FAILED)
- <https://www.thegamer.com/rocket-leagues-new-rewards-system-wants-avoid-grind-unfair-pay-win-mechanics/> (READ, 2018 pre-launch article): time-limited pass separate from XP levels; rewards are visible up front and not loot-box luck; cosmetics only (items, banners, titles); "we don't want to disrupt the competitive balance of Rocket League."
- <https://www.epicgames.com/help/en-US/c-Category_RocketLeague/c-RocketLeague_Gameplay/what-are-rocket-league-season-rewards-a000084540> (FAILED).
- PRIOR: Rocket League's competitive season rewards are earned by winning games at or above a rank, and show the rank as a cosmetic for the next season.

**Used in:** section 9.5 (free-only season track, visible rewards, cosmetic only), 10 (no pay-to-win).

### 2.5 Riders Republic careers (THIN)
<https://progameguides.com/riders-republic/all-careers-in-riders-republic>

- Five sport-specific careers (bike race, bike tricks, snow race, snow tricks, air); progress in one doesn't advance another; career levels unlock gear and invitationals; stars raise an overall rank.

**Used in:** section 9.4 (per-vehicle mastery tracks).

### 2.6 Other sources searched but not read
- <https://www.mcvuk.com/development-news/black-rock-studio-blasts-arubber-bandinga/>, <https://gamesbeat.com/shadow-of-mordors-nemesis-system-draws-from-burnout-football-and-an-architecture-book/> (FAILED), <https://www.inmobi.com/blog/the-making-of-an-evergreen-title-subway-surfers>, <https://ggrecon.com/guides/trackmania-author-medals>.

---

## 3. What the research changes in our design (summary)

1. **Same rules as the player.** The most-cited complaint is AI that visibly breaks the rules (teleports, hidden speed). Our bots will run the player's own speed formula, synergy and Nitro economy, and the race harness asserts it every tick (section 11).
2. **Balance with effort, not speed, and fade it out.** Pure's bounded skill offset that goes to zero over the final 20% keeps the finish honest.
3. **Groups and a close group.** Staged pack groups give the player a sequence of overtakes; a few rivals stay near the player so there is always someone to race.
4. **Personality beats raw difficulty.** Named rivals with a specialty and a weakness make wins feel earned and losses feel explainable ("NOVA beat me in the Rift").
5. **After a win, show the next target.** Ladders (Blacklist), medal times (Trackmania) and three goals at a time (Alto, Subway Surfers) all answer "what now?" with a specific next thing.
6. **Cosmetic, visible, earnable.** Seasons and rewards are cosmetic only and shown up front.
