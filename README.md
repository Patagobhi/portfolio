# Simant's Arcade

*A little world. A lot of imagination.*

**Live: https://patagobhi.github.io/portfolio/**

An explorable 3D portfolio for **Simant Pandit**, gameplay programmer. The island is the navigation: walk or ride a kick scooter to each building, open its door, and press E on what is inside. There is also a 31-metre climb to try and a Ferris wheel to ride.

![The Devgrounds](docs/renders/hero.webp)

## Run it

```
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
npm run preview  # serve the production build
```

Requires Node 20.19 or newer.

| Control | Action |
| --- | --- |
| W A S D or arrows | Move |
| Mouse (click the world first) | Look, scroll to zoom |
| Shift / Space | Sprint / jump |
| E | Interact |
| R | Get on or off the scooter |
| M / Esc | Map / menu |
| Touch | Left stick to move, or tap the ground to walk there; drag to look; buttons for jump, sprint, scooter and interact; tap the minimap to travel |
| Gamepad | Left stick to move, right stick to look |

## Add your links

Open [`src/data/config.js`](src/data/config.js) and paste each address between the quotes. Empty values are marked "coming soon" in the Contact building, never a dead link.

## Add the gameplay reel

Set `GAMEPLAY_TRAILER_URL` in the same file to any of these:

- a YouTube link (`https://youtu.be/...`, `watch?v=...` or a Short)
- a Vimeo link
- a file you put in `public/video/`, written as `/video/reel.mp4`

It then plays at the open-air cinema. Nothing loads until someone presses play. To change the poster, replace `public/images/reel/poster.webp` (16:9).

## Edit the content

| What | File |
| --- | --- |
| Name, about, education, skills | `src/data/profile.js` |
| Games: text, role, tech, screenshots, play links | `src/data/projects.js` |
| Achievements | `src/data/achievements.js` |
| Places, map colours and names | `src/data/locations.js` |

Put project screenshots in `public/images/projects/` and photos of achievements in `public/images/achievements/`.

## Music

*Lanterns at Dusk* is an original piece written for this site. It plays once after you enter the world, then stops and leaves the wind and water; it never loops. Sound, music volume and world volume are in the settings menu.

- `public/audio/`: the finished piece as OGG, with an MP3 for browsers that need it.
- `tools/music/lanterns_at_dusk.py`: the score and the instruments. Run it with any Python that has numpy to render a WAV.

## Tuning

- Hover on the title screen: `HOVER` in `src/data/entry.js` (`distance` is how close the pointer must be, in pixels).
- Low, Medium and High graphics: `tiers` in `src/systems/quality.js`. Auto picks one from the device; resolution then follows the frame rate and how evenly frames arrive (`Governor` in `src/scenes/WorldCanvas.jsx`).
- Near things are drawn before far ones: `src/scenes/order.js`. Give anything large and distant a late turn there.

## 3D assets

- `blender-projects/simant-exe.blend`: the full scene with the character, his rig and fourteen clips, the workshop piece by piece, buildings, plants, mountains and islands. Scene `ENTRY_Objects` holds the title screen.
- `blender-projects/controller.blend`: the title-screen controller. Rebuild it with `tools/blender/07_controller.py`, then run `node tools/blender/finish-export.mjs entry`.
- `tools/blender/09_props.py`: rounds the edges of the scooter and game cabinets. Its first lines list the steps, starting from `npm run assets -- scooter machines`.
- To bring the Blender project up to date after a change to the buildings, the climb or the planting: run `node tools/blender/prepare-import.mjs`, then `06_refresh_places.py` in Blender with the project open and `ROOT` set to the project folder, and save.
- To put the whole Blender project together again: `70_assemble.py`. It starts from the version in commit `06b6482`, not from a finished one. Its first lines say which part files it needs.
- Collections: character `06`, rig `07`, room architecture `14`, the tree in the room `15`, room furniture `16`, room props `17`, plants `04`, buildings `03`, surroundings `01`, props `05`, machinery `13`, things he can use `18`.
- `tools/models/`: buildings with their interiors, doors, the fountain, the scooter, the climb and the Ferris wheel, built with `npm run assets`. It takes in the detailed pieces made by `tools/blender/50_places.py`.
- `tools/blender/`: scripts for everything modelled in Blender: character (`10` to `12`), plants (`20`), surface pictures (`21`), flowers (`22`), workshop and its light (`30`, `31`), mountains (`40`), islands (`41`), building details (`50`), title-screen treasures (`60`), painted materials of the contact tower (`33`) and of the world (`34`; then `node tools/pack-textures.mjs`). After a script has exported, `node tools/blender/finish-export.mjs <name>` compresses the result into `public/models/`.
- The files in `public/models/` use a packing of their own (see `docs/DESIGN.md`), which Blender and other viewers cannot open. `node tools/blender/prepare-import.mjs` writes plain copies to `blender-projects/_import/`. `hall-in`, `tower-in` and `panes` are split off from `hall`, `tower` and `workshop` automatically.

## Publish on GitHub Pages

In the repository, open Settings > Pages and set Source to **GitHub Actions** (once). Every push to `main` then builds and publishes the site at `https://<username>.github.io/<repository name>/`. The path follows the repository name automatically.

## Or deploy to Vercel

Import the GitHub repository in Vercel. It detects Vite: build command `npm run build`, output folder `dist`. No environment variables are needed.

See [docs/DESIGN.md](docs/DESIGN.md) for the art direction and architecture.
