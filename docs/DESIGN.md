# Simant's Arcade - design notes

## 1. What the references actually do

**Reference 1 (world).** The picture works because of one rule: *everything in shade is cool, everything touched by light is hot.*
Grass is teal, never leaf-green, and dark at the root with a bright cyan-teal tip. Shadows are violet-navy, not black.
Timber is thick, bent and hand-cut. Windows are the most saturated thing in frame (red-orange). Pines are teal, broadleaf trees
are crimson/magenta so they separate from the pines. Mountains are pale peach and sit behind lavender haze.
A big dark foreground shape frames the shot.

**Reference 2 (entry).** A white, cloudy sky; a giant name split by a central object; a portal that shows the
world behind the clouds; small objects drifting at different depths; one clear button.

## 2. One visual identity

The entry is bright and the world is dusk: the portal joins them. The picture inside it is a still of the live world, taken from
the exact pose the live camera starts from, so opening the portal turns the still into the game without a cut. Then he drops onto
the plaza. To retake the still, open `?look&quality=high` in development and save `await __shot(1920, 1080)` as
`public/images/entry/world.webp` and `await __depth(960, 540)` as `depth.webp`.

| Token | Hex | Use |
|---|---|---|
| Ink | `#151a3f` | type |
| Paper | `#fbfcff` | cards, prompts, the title sky |
| Raspberry | `#d81e5b` | the main action, the second half of a title |
| Cobalt | `#2f45e6` | large shapes, whatever is selected, focus |
| Sun | `#ffb52e` | loose lines and small marks |
| Mist | `#dfe7ff` | quiet surfaces |

The interface is a white card with rounded paper shapes in its corners. A picture stands on two more of those shapes on the left, the
words are on the right. All of the shapes are in `src/components/Shapes.jsx`; each section mixes the same colours its own way
(`src/styles/content.css`). They open once and lean a few pixels towards the pointer, and stay still when reduced motion is on.

The minimap and the travel map draw from one source, `src/ui/chart.js`: sea, beach, land, edged paths, building outlines and pins.
Icons that would touch are eased apart, so every one stays whole.

Each section also has one colour, used by its sign, map pin and panel seal (`src/data/locations.js`).
Type: **Outfit** for names and titles, **Archivo** for everything functional. The building signs are Outfit, extruded.

## 3. Architecture

```
tools/  (Node, offline)          src/  (browser)
  models/*.mjs  modelling  -->     components/  entry screen (DOM, sky shader), icons
  blender/*.py  character, cinema, renders
  lib/bake.mjs  AO + lamps -->     scenes/      R3F world, lazily imported
  lib/pack.mjs  *.glb      -->     systems/     store, input, collision, doors, scooter, rooms, audio
                                   player/      character controller, follow camera
                                   climb/       the Sky Climb: run, checkpoints, moving parts
                                   wheel/       the Ferris wheel: ride states, cabins, bulbs
                                   ui/          HUD, minimap, map, panels, no-3D fallback
                                   data/        ALL editable copy and links
                                   world/       pure maths shared by both sides (terrain height, layout, noise)
```

The sky shader and the text draw first without Three.js; the entry objects and the world are separate chunks loaded after it.

**Models are packed for the wire** by `tools/lib/pack.mjs` and unpacked by `src/systems/planes.js`: each list of numbers is stored as steps from one point to the next, split into byte planes, and the whole file is deflated once. The packer unpacks every list again with the site's own code before it writes the file.

**Rooms nobody can see into come last** (`src/systems/later.js`, `src/scenes/Rooms.jsx`): the workshop with its light pictures and the insides of the hall and the tower are fetched once the rest is in. Until then the workshop's windows are closed warm panes, and a door that is asked to open waits and opens by itself. A room is brought in over many frames: pictures, shaders, then its models drawn behind their own walls.

**The inside of the contact tower** (`tools/models/tower-inside.mjs`, `src/scenes/Tower.jsx`, `src/scenes/towerMaterial.js`) is built from modules: a wall bay, a pillar, a floor segment, a porthole, a lantern, a letter and so on, each modelled once and drawn with `InstancedMesh` wherever its node lists a place in `extras.at`. The light is baked for the whole room at once. Nine materials (brick, oak, glazed tile, brass, iron, leather, wool, marble, painted wood) come from `tools/blender/33_tower_surfaces.py`, which paints colour, height and roughness; `node tools/pack-textures.mjs tower` packs them into `public/textures/tower.webp` and a half-size `tower-s.webp` for phones. They load with the room. Six app icons hover over the pedestals, one for each link in `src/data/links.js`.

## 4. How the world is made

No Tripo and no paid modelling service. Buildings, plants and props are modelled as code and built offline by `npm run assets`:
planks with bent, bevelled, jittered edges; shingles laid one at a time over a curved roof profile; rocks carved from
displaced spheres by clipping planes. The character, the workshop, trees, flowers, mountains and floating islands are modelled in Blender by the scripts in `tools/blender/`.

Every mesh then goes through a **voxel light baker**: ambient occlusion and the warm glow of each window and lantern are
ray-marched per vertex and stored in vertex colours. Result: one real-time shadow light, no real-time point lights, and
one or two draw calls per building.

**Blender** holds the assembled project, `blender-projects/simant-exe.blend`, organised under `SIMANT_EXE` in the collections
`01_WORLD_ENVIRONMENT` to `18_INTERACTIVE`. It holds the character (mesh, rig and fourteen actions), the workshop as separate pieces that can be moved
(`14_ROOM_ARCHITECTURE` to `17_ROOM_PROPS`), plants, mountains and islands, the gameplay-reel cinema, and the controller and treasures of the entry screen (scene `ENTRY_Objects`).
The scripts in `tools/blender/` rebuild each part, and `70_assemble.py` puts them all together.
The controller on the title screen is edited in its own file, `blender-projects/controller.blend`, built by `07_controller.py`.
The live character (`public/models/character.glb`) comes from `12_hero_rig.py`: 21 bones, three of them in each hand, so the fingers close around what he holds. The `.blend` still has the earlier rig without fingers.
The lap bar on the wheel and the clip of him sitting share their numbers through `WHEEL.bar` in `src/data/wheel.js`: change one and make the other again.
The scooter and the game cabinets start in `tools/models/` and are finished in Blender by `09_props.py`.
Building shells are edited in `tools/models/`, not in Blender: the `.blend` imports them for layout, lighting and renders.

**Keeping it smooth.** The sun's shadow map has two layers (`src/scenes/shadows.js`): what stands still is drawn only when the sun's frame moves,
what moves is drawn every frame. Mark anything new that moves with `userData={moving}`. The world is drawn once behind the loading screen, so
nothing is compiled during play. If the browser drops the graphics context, `src/systems/graphics.js` waits for it and the world is built again where he stood. Behind an open window only every fourth frame is drawn. `__profile` and `__tour` measure frames in development.

## 5. Assets

Everything is original and generated in this repository: no third-party models, textures or audio.
Footsteps, doors, wind and water are synthesised in the browser with Web Audio. The music is one original piece composed and rendered by
`tools/music/lanterns_at_dusk.py`. Ambient occlusion on High uses the `n8ao` package (CC0). The link icons are from Simple Icons (CC0). Fonts are SIL OFL 1.1 (Outfit, Archivo) via Fontsource.
Still needed from Simant: project screenshots, gameplay video, resume PDF.

## 6. Layout and cameras

```
                 CONTACT (lighthouse, N)
        SKILLS (NW)            PROJECTS (NE)
                  \            /
 ACHIEVEMENTS (W) -- FOUNTAIN, ABOUT ME -- SKY CLIMB (E)
                       |
                 entry camera (S), looking north
                       |
                 SUNSET WHEEL (far S)
```

The entry camera looks north over the plaza: fountain in the centre, Skills left, Projects right, the Contact lighthouse behind.

## 7. Only drawing what can be seen

- **Rooms** are drawn only when their door is open, the visitor is inside, or the building has open windows. From inside a closed room the outdoors is not drawn.
- **Occlusion culling**: buildings more than 42 m away are tested with WebGL 2 occlusion queries and skipped while something hides them. This is in addition to three.js frustum culling. See `src/scenes/visibility.js`.
- Trees switch to light versions with distance, small plants drop out, and grass, plants, leaves and birds are instanced. Models load after the entry screen.
- **Materials**: twelve painted materials for the world and its buildings (`tools/blender/34_world_surfaces.py`, `public/textures/world.webp`) and nine for the contact tower, each with colour, slopes and roughness. Which one a triangle wears is its material number (`tools/lib/kit.mjs`). Vertex colours tint them. On Low they are drawn without relief or reflections.
- **Repeated pieces**: what a building has more than one of is stored once and drawn with `InstancedMesh` (`tools/lib/copies.mjs`, `src/scenes/copies.js`). The exporter stops if the file would draw more or fewer triangles than were modelled. The workshop furniture and the game cabinets are not shared: each is one of a kind.
- **Depth first**: the building he is in or near first writes only its depth, so each pixel of it is shaded once (`src/scenes/first.js`).
- **Edge smoothing** on Medium happens inside the last pass (`Smooth` in `src/scenes/PostFX.jsx`). High uses multisampling.
- Textures are not GPU-compressed (KTX2).
- In development, `__cost(position, target)` measures a view and `__cullTest()` compares pictures with culling on and off.

## 8. Character contact

Feet, hands and head are solved after the animation with two-bone IK. Feet follow the ground and stairs, hands hold the scooter bar, the ledge being climbed and the cabin rail, and the head turns to what can be used.

## 9. References studied

Used for construction and proportion, not copied.

- Props: [stylized minecart](https://80.lv/articles/how-to-make-a-stylized-game-ready-minecart-prop-using-hand-painted-textures), [stylized coffin](https://80.lv/articles/how-to-turn-the-concept-of-a-coffin-into-a-stylized-and-detailed-3d-prop)
- Buildings: [hand-painted tavern](https://80.lv/articles/using-hand-painting-techniques-to-texture-a-d-d-inspired-tavern), [fantasy town](https://80.lv/articles/making-a-stylized-fantasy-town-in-blender-substance-3d-unreal-engine), [stylized cottage](https://80.lv/articles/building-wayfinder-inspired-stylized-french-cottage-environment/)
- Ferris wheel: [mechanism](https://www.firgelliauto.com/blogs/mechanisms/ferris-wheel)
- Jump feel: [coyote time and buffering](https://uhiyama-lab.com/en/notes/unity/unity-jump-feel-coyote-time-buffer/), [Celeste's forgiving jumps](https://www.gamespot.com/articles/celeste-dev-explains-how-they-made-their-game-feel/1100-6474775/)
