# Rider select and the rigged riders

## Flow
- First load of a visit (title mode): the rider select opens over the title. RIDE saves the pick (`localStorage` key `junkyard-jam-rider`) and starts the run. TITLE goes back to the title card, where a **RIDER** chip (bottom right, next to MAPS) opens it again.
- It opens once per browser session (`sessionStorage` `jj-riders-seen`), so a map switch (a page reload) does not show it again.
- Tools: it never opens on its own for webdriver, `?drive=1`, `?play=1` or fast-forwards. `?riders=1` forces it open, `?riders=0` keeps it shut.
- `?rigged=0` rides the procedural rider in the chosen rider's colours, to compare. `?skin=` still overrides the colours and is not saved.

## Screen (`src/ui/riderSelect.js`, `src/render/riderPreview.js`)
- Turntable: the static Tripo HD mesh (about 30k triangles, meshopt) with its texture cut from 4K to 1024 (`public/assets/riders/<id>_preview.glb`, about 0.45 MB each). It loads on demand: the shown rider, then its two neighbours.
- It is drawn by the game's own renderer instead of the world while the screen is open, so there is no second WebGL context and no world frame under an opaque screen. Every model is disposed on close.
- Name, tag, a one-line story, the rider's three colours, five face chips, and RIDE in the rider's accent colour. Swipe the stage (or the arrows, chips or arrow keys) to change rider, and drag slowly to turn the model. Enter rides and Esc goes back.
- Portrait: the rider sits above the card. Landscape: the card is on the right.

## In the run (`src/render/riggedRider.js`)
- `public/assets/riders/<id>_rigged.glb`: the rigged game GLBs from the character thread (65-bone Mixamo skeleton, facing -Z, hips at 0.84 m), with the 4K texture cut to 1024 (about 1.4 MB each).
- Every frame, the toy skeleton's pose is copied onto the Mixamo bones. Each mapped joint gets D = Rt · Rt0⁻¹, applied to the Mixamo rest pose after a correction that turns the Mixamo bone's rest direction onto the toy bind's direction. That correction absorbs the T-pose against the toy's A-pose. The hips follow the toy hips' position. The unmapped bones (Spine1, Neck, shoulders, fingers, toes) stay at rest.
- Because the poses come from the toy skeleton, carves, pops, spins, flips, grabs, rail stances, knockdowns and landings all come through unchanged. The sim is untouched.
- The board is the game's own: a board-only geometry on the toy skeleton's board bones, in the rider's colours. The shadow is still the procedural rider's projected silhouette.
- Shading: the texture is unlit (it is already cel painted), with fog and a 7 mm skinned ink hull.
- Until the model has loaded, or if it fails, the procedural rider is shown in the rider's colours. The paint trail, air streak, LAND circle and HUD always take the rider's colours.
- Contact sheet: `?view=rider&rigged=<id>` (with `&set=rails`, `&set=moves` or `&cam=face`).

## Cost (measured in headless Chromium with a software GPU, not on a phone)
- Rider draw calls: the classic rider uses 2 (body and ink). A rigged rider uses 4 (model, ink hull, board, board ink). The shadow is unchanged.
- Triangles: the classic rider is about 12.6k (body and board) drawn twice (body and ink), so about 25k. A rigged rider is about 30k for the model, 30k for the hull and 3.3k for the board drawn twice, so about 66k: roughly 40k more per frame. On the same chase frames the scene total went from about 180-195k to 220-230k.
- GPU memory: 1024² texture with mips is 5.3 MB, plus about 1.5 MB of vertex data. At 4K the texture alone would be about 85 MB.
- CPU: 16 joints retargeted per frame (a few matrix decompositions each).
- Skinning: about 19k vertices on 65 bones, in two passes (model and hull).

## If phones drop frames
1. Drop the ink hull on the low tier (halves the rigged triangles).
2. A 10-12k triangle LOD of each rigged mesh (decimate in Blender before rigging, or meshopt-simplify keeping skin weights), with the HD mesh kept for the select screen.
3. A 512 texture on the low tier.

Nothing here has been measured on a real phone.
