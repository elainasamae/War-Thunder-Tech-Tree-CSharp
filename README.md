# WTWIKI · War Thunder Toolkit

<p align="center">
  <a href="docs/images/mio.png"><img src="docs/images/mio.png" width="240" alt="Full-body illustration of Mio, the WTWIKI mascot, waving hello"></a>
</p>

[WTWIKI](https://wtwikiapp.com) (also available at [wtwiki.pw](https://wtwiki.pw)) is a community toolkit for War Thunder. The site uses a multi-page Vite and React frontend and a self-hosted Node.js backend.

## Overview

This branch includes public game tables for **2.63.0.32**, the online [skin painter](/paint/), the [chat service](services/chat), a [read-only vehicle API](services/vehicle-api), and [local setup instructions](docs/LOCAL-SERVICES.md). The chat service can answer catalogue questions without cloud credentials.

| Use case | Entry point |
| --- | --- |
| Browse the web app | Install Node.js 22.12+, then run `npm ci` and `npm run dev` |
| Try the chat assistant | [Local startup without cloud credentials](docs/LOCAL-SERVICES.md) |
| Query vehicle data | [Standalone API](services/vehicle-api/server.py) and [OpenAPI spec](services/vehicle-api/openapi.json) |
| Develop frontend & services | [Repository layout and data scope](docs/LOCAL-SERVICES.md) |

## Source and data

This repository includes the website source, build configuration, and data indexes for development. Complete vehicle models, textures, map assets, detailed extracted game data, and historical releases are hosted by the site's data service. For full local model and map support, place the matching resources in `Data/shot/`, `Data/maps/`, and `Data/datamine/`.

## Run locally

Install Node.js 22.12 or later. From the repository root, run:

```sh
npm ci
npm run dev
```

Open [http://127.0.0.1:5173/](http://127.0.0.1:5173/). On Windows, you can also double-click the included `.cmd` launcher in the repository root; it installs missing dependencies with `npm ci` and prints the local URL. Keep the terminal open and press `Ctrl+C` to stop the server.

If the default port is already in use, choose another port on Windows:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools/start-local.ps1 -Port 5174
```

The tech tree, vehicle details, and ballistics pages use local data in `Data/` and run calculations in the browser. The local Vite server proxies account, blacklist, replay, battle history, and win rate requests to the live site. These requests require an internet connection, and the browser stores local sign-in state. No server passwords, database credentials, or cookies are stored in this repository.

## Pages

Each directory under `pages/` maps directly to its route, with the corresponding source under `src/`.

| Route | Page | Source |
| --- | --- | --- |
| `/` | Home | `src/home` |
| `/tree/` | Tech trees and research planning | `src/tree` |
| `/replays/` | Battle history and replay search | `src/replays` |
| `/player/` | Player vehicle statistics | `src/player` |
| `/winrates/` | Win rates by nation | `src/winrates` |
| `/market/` | Market prices | `src/market` |
| `/missiles/` | Missile ballistics (`?type=agm` air-to-ground, `?type=sam` surface-to-air) | `src/missiles` |
| `/missiles/3d/` | 3D missile flight paths | `src/missiles3d` |
| `/models/` | Vehicle models | `src/shot` |
| `/paint/` | Online skin painter | `src/paint` |
| `/map/` | Battle maps (`?type=air` Simulator Battles) | `src/maps` |
| `/gamedata/` | Extracted game data | `src/datamine` |
| `/blacklist/` | UID blacklist | `src/uid` |
| `/account/` | Account | `src/accounts` |
| `/feedback/` | Feedback | `src/feedback` |

Pages share `src/shared/SiteHeader.tsx`. To add a new page, register its link, icon, and description in `groups` inside `src/shared/SiteNavigation.tsx` to update both desktop and mobile navigation. Legacy one-letter routes (`/t/`, `/r/`, `/p/`, `/m/`, `/m/3d/`, `/s/`, `/d/`, `/u/`, `/a/`) redirect to the current routes via `movedPages` in `vite.config.ts` and Nginx 301 rules in production.

## Repository layout

| Path | Contents |
| --- | --- |
| `pages/` | HTML entry points, organized by route (Vite `root`) |
| `src/` | Page code, shared components, styles, and the self-hosted API (`src/self-host/`) |
| `Data/` | Static assets and development data served from the site root (Vite `publicDir`) |
| `tools/` | Build and data update scripts |
| `tests/` | Unit tests and Playwright browser tests (`tests/browser/`) |
| `docs/` | Project and public API documentation |
| `deploy/` | Server configuration templates (`nginx/`, `systemd/`) |
| `services/` | Standalone backend services (`accounts`, `chat`, `vehicle-api`) |
| `extensions/` | Browser extension for replay authorization sync |
| `db/` | SQLite schema and migrations for local blacklist previews and tests |
| `artifacts/`, `dist/` | Local verification artifacts and build output (ignored by Git) |

## Build and test

```sh
npm run build            # Type-check and build the frontend to dist/client
npm run preview          # Serve the production build at http://127.0.0.1:4173/
npm run preview:paint    # Preview the skin painter locally
npm test                 # Run unit tests
npm run test:e2e         # Run Playwright browser tests against the build
npm run build:self-host  # Bundle the API to artifacts/self-host/server.mjs
```

Use the development or preview server to open pages locally. Publishing changes to the live website goes through the deployment process.

## Documentation

- [Website deployment](docs/DEPLOY.md), [backend self-hosting](docs/SELF-HOSTING.md), and [local services](docs/LOCAL-SERVICES.md).
- [Public API](docs/api/README.md) covers bot queries, tech tree images, win rates, and other endpoints.
- [Replays](docs/REPLAYS.md), [replay timeline](docs/replay-timeline.md), and [automatic sortie tracking](docs/REPLAY-AUTO-SORTIES.md).
- [Extracted game data](docs/DATAMINE.md) and [missile ballistics](docs/MISSILES.md).
- [Accounts](docs/ACCOUNTS.md) and the [UID blacklist](docs/UID-WEB.md).
- [Changelog archive](docs/CHANGELOG.md), [current changelog](https://wtwiki.pw/changelog.md), and [project history](docs/HISTORY.md).
