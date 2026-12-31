# SIMANT.EXE - design notes

## 1. What the references actually do

**Reference 1 (world).** The picture works because of one rule: *everything in shade is cool, everything touched by light is hot.*
Grass is teal, never leaf-green, and dark at the root with a bright cyan-teal tip. Shadows are violet-navy, not black.
Timber is thick, bent and hand-cut. Windows are the most saturated thing in frame (red-orange). Pines are teal, broadleaf trees
are crimson/magenta so they separate from the pines. Mountains are pale peach and sit behind lavender haze.
A big dark foreground shape frames the shot.

**Reference 2 (entry).** Layer order is the trick: sky, then giant serif title, then the figure *in front of* the title,
then foliage in the lower corners. One centred figure, minimal corner navigation, one warm button.

## 2. One visual identity

The entry artwork is **rendered from the game world itself** (`tools/` + `?capture`). The island, the character and the
light on the entry screen are the same meshes you then walk around in. The plates are separated into
world / figure / foreground so the title can sit between them, and the live camera starts from the exact pose the plates
were rendered from. The hand-off is a cross-fade and a camera move, not a page change.

| Token | Hex | Use |
|---|---|---|
| Abyss | `#0b1230` | veil, panels |
| Dusk violet | `#3a2566` | shadows, sky top |
| Orchid | `#c2508f` | broadleaf trees, sky band |
| Lagoon | `#12766f` | grass body |
| Foam | `#5fe0c4` | grass tips, UI accent |
| Ember | `#ff8a3c` | windows, buttons |
| Lamplight | `#ffc46b` | highlights |
| Paper | `#fff0dc` | type |

Type: **Gloock** (high-contrast display serif) for titles; **Albert Sans** for everything functional.

## 3. Architecture

```
tools/  (Node, offline)          src/  (browser)
  models/*.mjs  modelling  -->     components/  entry screen (DOM + one tiny raw-WebGL veil)
  blender/*.py  character, cinema, renders
  lib/bake.mjs  AO + lamps -->     scenes/      R3F world, lazily imported
  *.glb (meshopt)          -->     systems/     store, input, player, camera, collision, audio, quality
                                   player/      character controller, follow camera
                                   lab/         the four working prototypes
                                   ui/          HUD, panels, quick travel, portfolio page
                                   data/        ALL editable copy and links
                                   world/       pure maths shared by both sides (terrain height, layout, noise)
```

The entry bundle contains no Three.js. The world bundle is a separate chunk.

## 4. How the world is made

No Tripo and no paid modelling service. Buildings, plants and props are modelled as code and built offline by `npm run assets`:
planks with bent, bevelled, jittered edges; shingles laid one at a time over a curved roof profile; rocks carved from
displaced spheres by clipping planes; trees made from hundreds of leaf cards with spherical normals; a character sculpted as a
signed-distance field, meshed and smooth-skinned to a skeleton.

Every mesh then goes through a **voxel light baker**: ambient occlusion and the warm glow of each window and lantern are
ray-marched per vertex and stored in vertex colours. Result: one real-time shadow light, no real-time point lights, and
one or two draw calls per building.

**Blender** holds the assembled project, `blender-projects/simant-exe.blend`, organised under `SIMANT_EXE` in the collections
`01_WORLD_ENVIRONMENT` to `11_EXPORT_ASSETS`. It owns the character (mesh, rig and the Idle, Walk, Run, Jump and Land actions),
the gameplay-reel cinema, and every rendered image on the site. The scripts in `tools/blender/` rebuild each part.
Buildings and plants are edited in `tools/models/`, not in Blender: the `.blend` imports them for layout, lighting and renders.

## 5. Assets

Everything is original and generated in this repository: no third-party models, textures or audio.
Audio is synthesised in the browser with Web Audio. Fonts are SIL OFL 1.1 (Gloock, Albert Sans) via Fontsource.
Still needed from Simant: project screenshots, gameplay video, links, resume PDF.

## 6. Layout and cameras

```
                 CONTACT TOWER (cliff, N)
        STUDIO (NW)              ARCADE (NE)
                  \            /
 HALL (W) ------  SPAWN PLAZA  ------ LABORATORY (E)
                       |
                 entry camera (S), looking north
```

The entry camera sits low in the grass south of the plaza: grass close to the lens, figure in the centre, studio left,
arcade right, tower and peach mountains behind. Title occupies the violet upper sky.
