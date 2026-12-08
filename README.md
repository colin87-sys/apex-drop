# APEX DROP

High-octane, endless multi-sport extreme mountain arcade game inspired by **Riders Republic**, **Steep**, **Shredders**, and **SSX Tricky**.

## Play Live
Open on mobile or desktop: **https://colin87-sys.github.io/apex-drop/**

## Key Features
- **3-Feature Tactical Forks**: Every feature setpiece presents 3 distinct, color-coded lanes (**Flow Rail**, **Mega Kicker**, plus a rotating 3rd utility feature: **Thermal Sky Rings**, **Smash Lane**, or **Star Wall**) with a live 3-lane radar.
- **4 Swappable Vehicles + Optimal Transitions**: Start on and morph mid-run between **Snowboard**, **Twin-Tip Skis**, **Downhill MTB**, and **Rocket Wingsuit** (`1–4`, `E`, or `Q` Smart Swap).
- **4 Seamless Biomes**: Bluebird Snowpark, Red Rock Canyon, Glacier Sky-Chasm, and Sunset Summit Stadium.
- **SSX-Style APEX Overdrive**: Fill the vertical APEX meter to ignite 2× score overdrive, invincible obstacle smashing, and vehicle-specific **ÜBER Tricks**.

## Controls
| Action | Desktop Keyboard | Mobile / Touch |
|---|---|---|
| **Carve** | `A / D` or `← / →` | Slide finger left / right anywhere |
| **Jump (pop)** | `Space` | Tap, or swipe up |
| **Air spin / flip** | Push `A / D` (spin) or `W / S` (flip) just after takeoff; hold to add rotations, let go to finish and land | Swipe and hold in the air; let go to land |
| **Cork / rodeo** | Add `W / S` while a spin is just starting | Slide the held thumb up or down early in the spin |
| **Grab** | Hold `J` (or `X / K`) in the air | Second finger held in the air |
| **Stomp** | `S` once the trick is done | Swipe down once the trick is done |
| **Butter / Tuck / Manual** | Hold `S` on the ground | Hold the thumb down |
| **Wingsuit pitch** | `W / S` | Thumb up / down |
| **Nitro Boost** | `Shift` | Second finger held on the ground, or hold **NITRO** |
| **Swap Ride** | `1 / 2 / 3 / 4` or `Q` (Smart Swap) | Tap any vehicle icon or **SWAP** pill |
| **APEX Overdrive / ÜBER Trick** | `F` | Tap the right-side **APEX** meter |

One trick per air: the takeoff picks spin or flip, holding sets how many, and letting go finishes it. Landings are graded
PERFECT, CLEAN, SKETCHY or BAIL. The older free-rotation rules are still there with `?air=1` (and the old handling
with `?handling=1`); `?air=2` and `?handling=2` switch back.

## Local Development & Tests
```bash
npm install
npm test
npm run dev
```

## Level Preview (fly-through)
Scrub through the course like a video timeline without playing: **https://colin87-sys.github.io/apex-drop/preview/**
- Renders the real course from the lap planner with the game's own world, sky, rider and post renderers. A design rider rides the racing line at each biome's design speed and flies every designed jump with the sim's flight model.
- **Timeline:** biomes, the pacing analyzer's calm / build / feature curve (`tools/course/pacing.mjs`), the planner's phrases, designed jumps, forks, the Rift and the boss jumps. Drag to scrub, tap a marker to jump to it, pinch or scroll to zoom.
- **Cameras:** Rider (the game camera), Side and Drone (drag to orbit, pinch to zoom), Free (stick or WASD/QE, drag to look).
- **Overlays:** racing line, jump arcs at the slowest, design and fastest speeds, landing zones (knuckle, short, sweet, deep, flat), boss jump zones and landmarks.
- **Links:** `?seed=1337&lap=1|2|3|race&s=650&cam=rider|side|drone|free`, and "Copy link to this spot" in the menu.
- **Keys:** Space play, J/K/L shuttle, ←/→ one second, `[`/`]` previous/next marker, 1–4 cameras.
```bash
npm run preview:dev     # http://localhost:4175/
npm run preview:build   # rebuilds docs/preview/ (run it after course or art changes land)
```
New markers: register a source in `src/preview/markers.js` (and a 3D drawer in `src/preview/overlays.js` if it needs a shape). Boss jumps come from `plans/boss-jumps/boss-jumps.json`. Note that `npm run build` empties `docs/`, so rebuild the preview pages afterwards.

## Rider & Vehicle Models
The character pieces (`public/assets/wearables/*.glb`) and vehicles (`public/assets/vehicles/*.glb`) are generated procedurally from code, modelled after the concept sheets:
```bash
node tools/models/build.mjs            # rebuild everything
node tools/models/build.mjs shark bike # rebuild only matching pieces
```
- `tools/models/vehicles.mjs` holds the snowboard, skis, downhill bike and wingsuit.
- `tools/models/wearables/<set>.mjs` holds each set's head, top, bottom and feet.
- Colours are baked into the meshes. The **SIGNATURE** colour style shows them as designed; the other styles recolour the standard material slots.
- Run `npm run dev` and open `/tools/preview/?mode=sets` (also `vehicles`, `heads`, `tops`, `bottoms`, `feet`, `ride`) for a contact sheet of the models under the game's lighting.
