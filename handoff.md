# APEX DROP — Agent Handoff (`handoff.md`)

**Repo:** `/home/antigravity/colin87-sys/apex-drop`  
**Stack:** Three.js `^0.187.0`, Vite `^8.4.0`, Node `--test`, Blender `4.0.2` (installed on VM), REA (`rea-agents`, installed globally on VM).  
**Current Status:** All `10 × 10 × 10 × 10` BFCM-style modular wearables, 4 vehicles, 3D Character Customization Lobby/Hub, multiplayer outfit sync, and FPS headroom upgrades are **wired, built, and passing 35/35 unit tests** (`npm test`). Changes are **uncommitted** in the working tree.

---

## 1. What Is Already Complete & Verified

### A. REA Analysis of `bfcm.shopify.com/skate`
We reverse-engineered `https://bfcm.shopify.com/skate` with REA (`rea-agents`) and adopted its key architecture patterns:
- **4-slot modular `.glb` wearables** (`head`, `top`, `bottom`, `feet`) + `vehicle`, all using **7 standardized material names** (`mat_primary`, `mat_secondary`, `mat_accent`, `mat_dark`, `mat_emissive`, `mat_metal`, `mat_white`).
- **Runtime geometry merging** (`mergeOutfitBucketLists` in `src/render/wearables.js`) combining `head @ Y=1.44 + top + bottom + feet` into a single `wear:body` group cached by outfit key (`"head.top.bottom.feet"`), sharing **one pooled material map per colourway** (`getColourwayMaterials`) → **0 extra GPU materials across 32+ multiplayer riders**.
- **FPS Headroom Optimizations** (`src/render/perfConfig.js`, `src/render/post.js`, wired in `src/main.js`):
  - Eliminated double-MSAA (`getRendererOptions` sets `antialias: false` when `PostPipeline` is active; adaptive HalfFloat target MSAA `2×` desktop / `0×` mobile).
  - Half-res `UnrealBloomPass` (4× fewer bloom fragment invocations).
  - Pixel-budget dynamic DPR (`computeOptimalDpr`: `4.98M px` / max `2.0` desktop, `2.07M px` / max `1.5` mobile).
  - Tight texel-snapped hero shadows (`getShadowConfig` + `snapShadowTargetToTexels`: `1024² ±22m` desktop, `768² ±18m` mobile — 4× faster shadow pass, 2.3× sharper rider shadow, zero shimmer).

### B. Blender 4.0.2 Asset Library (`tools/blender/` → `public/assets/`)
All `.glb` assets share strict anatomical seams (`facing -Z` in glTF / `+Y` in Blender, `+Y` up, grounded `Y = 0`, leg centers `X = ±0.135m`, ankle seam `Y = 0.18–0.28`, waist seam `Y = 0.72–0.84`, neck/head pivot `Y = 1.44`):

| Category | Generator Script | Exported `.glb` Count | Visual-Critic Status |
|---|---|---|---|
| **Original 8 Headgear** (+ 6 legacy whole bodies) | `tools/blender/build_characters.py` | 8 heads (`head_pro_helmet`, `head_marshmello`, `head_shark`, `head_crt_tv`, `head_cat_cyber`, `head_bear_beanie`, `head_viking`, `head_crown_flame`) | **PASS — 8.5 / 10** (Headgear `8.9/10`, v3) |
| **2 New Headgear** (completing 10 Heads) | `tools/blender/build_heads_extra.py` | 2 heads (`head_yeti_horned`, `head_oni_samurai`) | **PASS — 8.7 / 10** (v2) |
| **10 Modular Tops** | `tools/blender/build_tops.py` | 10 tops (`top_alpine_shell`, `top_street_hoodie`, `top_dj_bomber`, `top_shark_parka`, `top_cyber_mech`, `top_varsity_jacket`, `top_yeti_vest`, `top_viking_armor`, `top_samurai_haori`, `top_puffer_down`) | **FAIL — 7.8 / 10** (v2 — **NEXT PRIORITY!**) |
| **10 Modular Bottoms** | `tools/blender/build_bottoms.py` | 10 bottoms (`bottom_alpine_pants`, `bottom_baggy_cargo`, `bottom_dj_track`, `bottom_shark_joggers`, `bottom_cyber_legs`, `bottom_denim_cuff`, `bottom_yeti_fur`, `bottom_viking_breeches`, `bottom_samurai_hakama`, `bottom_puffer_pants`) | **PASS — 8.3 / 10** (v2) |
| **10 Modular Footwear** | `tools/blender/build_feet.py` | 10 feet (`feet_snow_boots`, `feet_skate_kicks`, `feet_led_hightops`, `feet_shark_stompers`, `feet_cyber_thrusters`, `feet_retro_runners`, `feet_yeti_paws`, `feet_viking_boots`, `feet_samurai_tabi`, `feet_moon_boots`) | **PASS — 8.7 / 10** (v2) |
| **4 Modular Vehicles** | `tools/blender/build_vehicles.py` | 4 vehicles (`board.glb`, `ski.glb`, `bike.glb`, `wingsuit.glb` in `public/assets/vehicles/`) | **PASS — 8.4 / 10** (v2) |

### C. Wired Game Code & 3D Customization Lobby
- `src/meta/customization.js`: Full data-driven `HEADGEAR` (10), `TOPS` (10), `BOTTOMS` (10), `FEET` (10), `COLOURWAYS` (8), `OUTFIT_SETS` (10 1-tap full themed sets), `localStorage` persistence, `randomWackyOutfit()`, and compact 5-part multiplayer serializer `encodeOutfit`/`decodeOutfit` (backward-compatible with legacy 3-part format).
- `src/render/wearables.js`: `GLTFLoader` caching, `mergeOutfitBucketLists` 4-slot merging into `wear:body`, `getColourwayMaterials` shared pooling, hitch-free atomic swaps.
- `src/render/lobbyStage.js` & `src/ui/lobby.js`: Interactive 3D Alpine Festival turntable stage (360° drag-to-rotate, swap bounce, neon rings, grounded AO shadow, side-by-side MTB diorama) + glassmorphic `RIDER LOCKER` drawer (`SETS`, `HEAD`, `TOP`, `BOTTOM`, `FEET`, `STYLE`, `VEHICLE`, `"🎲 GO WACKY"`, `"DROP IN ▶"`). Earlier lobby passed `visual-critic` at **8.7 / 10 (PASS)**; updated modular lobby screenshot is at `scratch/critic/lobby_modular_v1.png`.
- `src/render/rider.js`, `src/render/rivals.js`, `src/net/multiplayer.js`, `src/ui/hud.js`, `src/main.js`, `style.css`: Fully wired for local rider, remote human multiplayer sync, and varied bot outfits.
- **Tests:** `npm test` → **35 / 35 passing** (`tests/sim.test.mjs`, `tests/perf.test.mjs`, `tests/customization.test.mjs`).

---

## 2. Immediate Next Steps for the Next Agent

### Priority 1: Polish `tools/blender/build_tops.py` → v3 PASS (`>= 8.0 / 10`)
`tops_10_v2.png` scored **7.8 / 10 (FAIL)** — just 0.2 points shy. Apply these exact 5 fixes in `tools/blender/build_tops.py`:
1. **Add sculpted back-hood volume** to `top_street_hoodie` (#4) and `top_shark_parka` (#2): chunky folded 3D cowl/hood wrapping the back & sides of the neck/shoulders (visible from 3/4 front view).
2. **Rework `top_street_hoodie` (#4) chest**: Remove the horizontal white/yellow cross-bar colliding with the drawstrings; shorten/thicken drawstrings with metal aglets; place a bold graphic badge/chevron cleanly below them; puff out kangaroo pocket & rib-knit waist/wrist cuffs.
3. **Rework `top_shark_parka` (#2)**: Ditch the fiddly tiny zipper-tooth triangles; replace with a bold chunky center zipper + oversized tooth/fin pull tab, broader anorak chest/shoulder taper, larger dorsal fin peeking above the back/shoulder, and bold recessed side gill slashes.
4. **Upgrade `top_samurai_haori` (#7)**: Replace flat white Y/X chest tape with beveled, layered dark-gunmetal `do` lamellar chest armor plates trimmed in gold (`mat_metal`) + accent (`mat_accent`) + recessed glowing cyan core (`mat_emissive`) matching `head_oni_samurai.glb` and `feet_samurai_tabi.glb`.
5. **Break stiff tube sleeves** on loose streetwear tops (`top_street_hoodie`, `top_shark_parka`, `top_varsity_jacket`): add subtle elbow-bend/drape volume + oversized rib-knit/velcro cuff overhangs above fuller gloved hands.

Then:
- Run `blender --background --python tools/blender/build_tops.py` to overwrite the 10 `public/assets/wearables/top_*.glb` files and render `tops_10_v3.png`.
- Run a harsh `visual-critic` pass on `tops_10_v3.png` until **PASS (>= 8.0 / 10)**.
- Since filenames (`top_*.glb`) are unchanged, running `npm run build` automatically copies the upgraded tops into `docs/assets/wearables/` — zero JS rewiring needed!

### Priority 2: Optional Quick Visual Polish (Already Passed, Nice-to-Have)
- `bottom_yeti_fur.glb` (`tools/blender/build_bottoms.py`): `visual-critic` noted it looks slightly pinecone-like; opening inner-thigh separation and using downward-tapered fur tufts (matching `head_yeti_horned.glb`) will make it match the Yeti set even better.
- `head_yeti_horned.glb` (`tools/blender/build_heads_extra.py`): tiny orange goggle strap poke-through on back-left fur tuft.

### Priority 3: Live Mix-and-Match Lobby Critic Verification & Commit
1. Inspect `lobby_modular_v1.png` (and capture a `v2` screenshot after the v3 tops rebuild) via `visual-critic` to verify the 7-tab `RIDER LOCKER` UI and cross-set mix-and-match seams (`head` + `top` + `bottom` + `feet`) score **>= 8.0 / 10**.
2. Run `npm test` (confirm 35/35 pass), `npm run build`, ensure `docs/.nojekyll` exists (`touch docs/.nojekyll`), and commit/push to `colin87-sys/apex-drop` once the user approves.

---

## 3. Useful Commands & Paths

```bash
# Run all tests
cd /home/antigravity/colin87-sys/apex-drop && npm test

# Build production bundle (outputs to docs/ for GitHub Pages)
cd /home/antigravity/colin87-sys/apex-drop && npm run build && touch docs/.nojekyll

# Re-export tops in headless Blender
blender --background --python /home/antigravity/colin87-sys/apex-drop/tools/blender/build_tops.py
```

- **Critic renders folder (previous session):** `/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/6b4eeb67-5a15-43e7-8554-f83ced5b27d8/scratch/critic/`
- **Tip on quota:** Keep concurrent subagents to **≤ 2** at a time (avoid nesting critic subagents inside 4 parallel builder subagents).
