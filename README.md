# SIMANT.EXE

*A little world. A lot of imagination.*

**Live: https://patagobhi.github.io/portfolio/**

An explorable 3D portfolio for **Simant Pandit**, gameplay programmer. The island is the navigation: walk or ride a kick scooter to each building, open its door, and press E on what is inside.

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
| Touch | Tap to walk, drag to look, tap the prompt to interact, tap the minimap to travel |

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

Put project screenshots in `public/images/projects/`.

## 3D assets

- `blender-projects/simant-exe.blend`: the full scene, character rig and animations.
- `tools/models/`: buildings with their interiors, doors, the fountain, the scooter, plants and props, built with `npm run assets`.
- `tools/blender/`: scripts for the character, the cinema, the entry controller and its floating objects. After re-exporting from Blender, run `node tools/blender/finish-export.mjs character reel entry` to compress the results into `public/models/`.

## Publish on GitHub Pages

In the repository, open Settings > Pages and set Source to **GitHub Actions** (once). Every push to `main` then builds and publishes the site at `https://<username>.github.io/<repository name>/`. The path follows the repository name automatically.

## Or deploy to Vercel

Import the GitHub repository in Vercel. It detects Vite: build command `npm run build`, output folder `dist`. No environment variables are needed.

See [docs/DESIGN.md](docs/DESIGN.md) for the art direction and architecture.
