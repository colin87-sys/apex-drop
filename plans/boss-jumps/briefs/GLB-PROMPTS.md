# Model prompt pack for the person

You offered to get ChatGPT to make competing GLB models, as you did for the pagoda. These are
the prompts, in the order the build threads will want them. None of them blocks the work: each
thread builds its own model in Blender first and swaps yours in if it wins the blind panel.

**How to use it.** Paste the shared block, then one model block, into ChatGPT. Ask for a `.glb`
file. Upload the result to the project (or drop it in `/mnt/project-files/boss-jumps/models/`)
and say which model it is. If you would rather send a picture than a model, the last line of
each block is an image prompt for the same thing.

## Shared block (paste first, every time)

```
Make a 3D model and give it to me as a single .glb file.

Style: chunky low-poly toy diorama, flat shaded, bold simple shapes, like a vinyl toy or a
painted wooden model. No realism, no fine detail, no thin wires.

Technical rules:
- One .glb file, Y axis up, 1 unit = 1 metre, the model standing on Y = 0, centred on X and Z.
- No textures and no images. Colour comes from a few flat materials (base colour only),
  8 materials at most. Name each material by what it is (for example "snow", "goggles").
- Under 20,000 triangles in total. Closed, clean meshes. No hidden faces inside.
- No animation, no armature, no lights, no camera, no ground plane.
- Anything that should glow gets its own material with an emissive colour.
- Tell me the final triangle count, the bounding box in metres, and the material list.
```

## 1. BIG FROST (Frost Park, wanted first)

```
Model: BIG FROST, a giant snow statue of a toy snowboarder, 80 metres tall.

- A chunky toy figure with a big round head, short thick arms and legs, and mitten hands,
  sculpted from packed snow: white with pale blue shadow planes.
- He wears a knitted beanie (bright pink) and big ski goggles (dark frame).
- His face is a flat rectangular screen set into the head under the goggles. Make the screen
  its own material named "face", flat, facing forward, with a dim cyan emissive colour. I will
  put expressions on it in the game.
- Pose A (make this one): standing upright, feet apart, a giant snowboard planted nose-down in
  the snow beside him with one hand resting on its tail. The board is bright orange with a pink
  stripe and is about 70 metres long.
- Facing +Z.

Image version: "A colossal snow statue of a chunky toy snowboarder, 80 m tall, beanie and
goggles, a glowing screen for a face, standing on a ski slope with tiny chairlifts and trees at
his feet, flat-shaded low-poly toy style, blue alpine daylight."
```

Follow-up for the lap 3 pose, in the same chat:

```
Now make Pose B as a second .glb, same model and materials: he leans forward from the waist
with both arms stretched out in front of him and down, hands open and palms up, as if holding a
long plank out over the ground in front of him. Do NOT include the snowboard in this file.
```

## 2. THE MOUTH (The Rim)

```
Model: THE MOUTH, a natural red sandstone rock arch shaped like a roaring mouth, 70 metres tall
and about 90 metres wide.

- It is a free-standing arch. The opening through it is the mouth: at least 34 metres wide and
  25 metres high, clear all the way through along the Z axis, with a flat floor at Y = 0 so
  something can be ridden through it.
- Stone fangs hang from the top of the opening and rise from its lower corners. Keep the middle
  of the opening completely clear.
- Two hollow eye sockets above the opening, glowing (emissive orange material named "glow").
  The inside surface of the throat uses the same glow material, dimmer.
- Layered canyon rock in two reds and a dark brown.
- Big graffiti across the "lips": bold blocky spray-paint shapes in pink, cyan and yellow, made
  from flat coloured polygons sitting just off the rock surface. No readable letters needed.

Image version: "A giant red sandstone arch in a desert canyon shaped like a roaring mouth with
stone fangs and glowing eyes, covered in bright wildstyle graffiti, a dirt track running into
its throat, flat-shaded low-poly toy style, hot afternoon light."
```

## 3. The galleon (The Rim, lap 3)

```
Model: a wrecked pirate galleon, 76 metres long, for a canyon scene.

- Hull along the X axis, deck up. Dark weathered timber hull, lighter deck, a raised stern
  castle with windows, a pointed bow with a bowsprit.
- Three masts. The middle mast is the shortest, about 30 metres above the deck, with a round
  crow's nest at its top. The front and rear masts are taller, about 54 metres above the deck,
  and stand 22 metres either side of the middle mast.
- Each tall mast has two horizontal yards: a lower one at 45% of its height and an upper one at
  75%. Torn black sails hang from the yards, ragged at the bottom, kept close to the masts.
- Leave the space between the two tall masts, above the crow's nest, completely empty: nothing
  crosses it. Something flies through there.
- Nine square cannon ports along each side of the hull with cannon muzzles poking out.
- A tattered black flag on each tall mast.

Then make a second .glb, "galleon-stern": only the stern castle, broken off the ship at a
jagged timber edge, about 24 metres long, lying so that its deck is a flat rectangle you could
land on.

Image version: "A huge wrecked pirate galleon wedged high between the walls of a red rock
canyon, torn black sails, cannons firing a broadside of smoke, a mountain biker flying between
its masts, flat-shaded low-poly toy style."
```

## 4. The festival main stage (The Summit, lap 2)

```
Model: a giant music festival main stage, 46 metres tall, 54 metres wide, 26 metres deep.

- Front faces -Z (toward the crowd). The back faces +Z.
- A big arched roof over the stage with a completely flat, clear top surface (something flies
  low over it).
- Front: a huge LED wall (its own emissive pink material named "screen"), hanging speaker
  arrays either side, a stage floor 4 metres up.
- Back: exposed scaffolding, a plain black back wall, cable ramps, two parked trucks.
- A square truss lighting tower at each front corner, rising 10 metres above the roof.
- Colours: black structure, silver truss, pink and cyan lights.

Image version: "Seen from behind and above: a colossal festival main stage at sunset, a skier
launching off a ramp built into its rear scaffolding and flying over the roof, a sea of phone
lights and lasers beyond, a smoking snow-capped volcano on the horizon, flat-shaded low-poly
toy style."
```

## 5. The shark (Frost Park, lap 2)

```
Model: a giant cartoon shark, 55 metres long, for a frozen-lake scene.

- Chunky and friendly-menacing, like a toy: fat body, short snout, big open mouth.
- Modelled swimming straight up: nose toward +Y, tail toward -Y, belly facing -Z, centred on
  the Y axis. (Ignore the "standing on Y = 0" rule for this one: put the tip of the tail at
  Y = 0.)
- Grey-blue back, white belly, dark red mouth interior, a row of white triangle teeth top and
  bottom, small black eyes.
- A tall dorsal fin, two side fins, a crescent tail.
- Under 6,000 triangles.

Image version: "A gigantic cartoon shark bursting straight up through the ice of a frozen
mountain lake, jaws open, ice slabs flying, a snowboarder in the air just above its nose, a
giant snow statue watching from the shore, flat-shaded low-poly toy style."
```

## What happens to a model you send

The build thread loads it in `tools/landmark-view/`, builds its own version, and runs a blind
panel of three reviewers (art, tech, play) on both. The winner becomes the base, the best parts
of the other are merged in with Blender, and the thread tells you which won and why. Models are
decimated, recoloured into the game's flat palette and exported without normals before they go
in the game, so yours does not need to be perfect.
