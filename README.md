# Rawasin Master Plan — local snapshot

This repository contains a runnable, local copy of the public website at **https://dama-developments.com/**, captured on **2026-12-16**.

The live site is a **Vue 3 + Vite single-page app**. This snapshot keeps the original production HTML, JavaScript chunks, CSS, fonts, images, master-plan geometry, building/floor/unit data, galleries, floor plans, and 360° panoramas, then serves them with a small zero-dependency Node server that reproduces the public `/api/v1` responses.

## Run it

No `npm install` and no build step are required:

```bash
npm start
```

Then open `http://localhost:3000/`.

Useful routes:

- `/` — New Sohag location map
- `/master-plan` — interactive master plan
- `/master-plan/building/:buildingCode` — building elevations and floors
- `/master-plan/building/:buildingCode/floor/:floorSlug` — floor plans and units
- `/admin/*` — the captured admin UI loads, but its private backend returns `401`

Other commands:

```bash
npm run verify       # check that every required captured asset is present
npm run fetch:hires  # optionally download the 21 omitted 8192px panorama files
```

## What is included

- Original `site/index.html` entry point and every Vite JS/CSS chunk.
- All public `/api/v1` JSON snapshots in `site/api/v1/`:
  - project metadata
  - master-plan geometry, regions, amenities, points of interest, and photos
  - all 13 buildings
  - per-building elevations, floors, floor-plan templates, photos, and unit inventory
  - a local implementation of unit search
- All public media in `site/media/`:
  - brand logos and loading background
  - 3200/6400px location maps
  - 1920/3840px master-plan renders
  - 800/1280/1600/2560px gallery, elevation, and compound images
  - floor plans and roof plans
  - 4096px 360° panoramas
- Self-hosted Cairo variable-font files.
- `site/capture-manifest.tsv` — the full probe manifest of every asset URL and size.
- `site/hires-assets.txt` — the optional 8192px panorama URLs.

## What is not included

Only the **public front-end** can be extracted from a live website. This repository does **not** contain:

- the original Vue/TypeScript source files (the site publishes compiled, minified bundles only)
- the private server/database implementation
- admin accounts, sessions, or authenticated admin API data
- a real enquiry/CRM backend — `POST /api/v1/enquiries` returns a local success response and sends nothing anywhere
- the 21 optional `-8192.webp` panorama files, to keep the workspace under its size limit

The 4096px panorama versions **are** included, so 360° views work normally. On high-end devices the app may additionally request an 8192px version; if it is absent, it simply keeps the 4096px texture. Run `npm run fetch:hires` with internet access to add them.

## Layout

```text
server.mjs                  zero-dependency static server + public API emulator
package.json                start / verify / fetch:hires scripts
scripts/verify.mjs          verifies captured assets
scripts/download-hires.mjs   downloads optional 8192px panoramas
site/
  index.html                 original Vite entry HTML
  master-plan/index.html     SPA entry for the /master-plan route
  assets/                    original JS, CSS, and font bundles
  media/                     all captured images and panoramas
  api/v1/                    captured public API JSON responses
  capture-manifest.tsv       asset provenance
  hires-assets.txt           optional high-resolution asset list
```

## Notes

- The local server binds to `0.0.0.0` by default and accepts SPA deep links, so it works in hosted preview environments.
- API responses are served verbatim from the captured JSON files; query strings are ignored except for `/units/search`.
- All static assets are same-origin, so WebGL panorama textures do not depend on cross-origin CORS headers.
- This is a faithful functional snapshot for local use and inspection, not a replacement for DAMA's private production backend.
