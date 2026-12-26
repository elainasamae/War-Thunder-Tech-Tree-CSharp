# WTWIKI · War Thunder Toolkit

<p align="center">
  <a href="https://wtwikiapp.com/gamedata/"><img src="https://img.shields.io/badge/game%20data-2.63.0.32-4c1?style=flat" alt="game data: 2.63.0.32"></a> <a href="https://wtwikiapp.com"><img src="https://img.shields.io/badge/stack-Vite%20%C2%B7%20React%20%C2%B7%20Node-007ec6?style=flat" alt="stack: Vite · React · Node"></a> <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-97ca00?style=flat" alt="license: MIT"></a> <a href="https://wtwikiapp.com"><img src="https://img.shields.io/badge/site-wtwikiapp.com-0969da?style=flat" alt="site: wtwikiapp.com"></a> <a href="https://wtwiki.pw"><img src="https://img.shields.io/badge/mirror-wtwiki.pw-2da44e?style=flat" alt="mirror: wtwiki.pw"></a>
</p>

<p align="center">
  <a href="README.md"><img src="https://img.shields.io/badge/EN-English-0969da?style=flat" alt="EN: English"></a>
  <a href="docs/readme/README.zh-CN.md"><img src="https://img.shields.io/badge/ZH-%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-6e7781?style=flat" alt="ZH: 简体中文"></a>
  <a href="docs/readme/README.zh-TW.md"><img src="https://img.shields.io/badge/TW-%E7%B9%81%E9%AB%94%E4%B8%AD%E6%96%87-6e7781?style=flat" alt="TW: 繁體中文"></a>
  <a href="docs/readme/README.ru.md"><img src="https://img.shields.io/badge/RU-%D0%A0%D1%83%D1%81%D1%81%D0%BA%D0%B8%D0%B9-6e7781?style=flat" alt="RU: Русский"></a>
  <a href="docs/readme/README.de.md"><img src="https://img.shields.io/badge/DE-Deutsch-6e7781?style=flat" alt="DE: Deutsch"></a>
  <a href="docs/readme/README.fr.md"><img src="https://img.shields.io/badge/FR-Fran%C3%A7ais-6e7781?style=flat" alt="FR: Français"></a>
  <a href="docs/readme/README.es.md"><img src="https://img.shields.io/badge/ES-Espa%C3%B1ol-6e7781?style=flat" alt="ES: Español"></a>
  <a href="docs/readme/README.pt.md"><img src="https://img.shields.io/badge/PT-Portugu%C3%AAs-6e7781?style=flat" alt="PT: Português"></a>
  <a href="docs/readme/README.pl.md"><img src="https://img.shields.io/badge/PL-Polski-6e7781?style=flat" alt="PL: Polski"></a>
  <a href="docs/readme/README.ja.md"><img src="https://img.shields.io/badge/JA-%E6%97%A5%E6%9C%AC%E8%AA%9E-6e7781?style=flat" alt="JA: 日本語"></a>
  <a href="docs/readme/README.ko.md"><img src="https://img.shields.io/badge/KO-%ED%95%9C%EA%B5%AD%EC%96%B4-6e7781?style=flat" alt="KO: 한국어"></a>
</p>

<p align="center">
  <a href="docs/images/mio.png"><img src="docs/images/mio.png" width="240" alt="Full-body illustration of Mio, the WTWIKI mascot, waving hello"></a>
</p>

[WTWIKI](https://wtwikiapp.com) (also available at [wtwiki.pw](https://wtwiki.pw)) is a community toolkit for War Thunder. The site uses a multi-page Vite and React frontend and a self-hosted Node.js backend.

## Overview

This branch includes public game tables for **2.63.0.32**, the online [skin painter](https://wtwikiapp.com/paint/), the [chat service](services/chat), a [read-only vehicle API](services/vehicle-api), and [local setup instructions](docs/LOCAL-SERVICES.md). The chat service can answer catalogue questions without cloud credentials.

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

Open [http://127.0.0.1:5173/](http://127.0.0.1:5173/). On Windows, you can also double-click the included `.cmd` launcher in the repository root; it installs missing dependencies with `npm ci` and prints the local URL. Press `Ctrl+C` to stop.

If the default port is occupied, specify another port on Windows:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools/start-local.ps1 -Port 5174
```

The tech tree, vehicle details, and ballistics pages use local data in `Data/` and run calculations in the browser. Account, blacklist, replay, battle history, and win rate APIs are proxied to the live site. No server passwords, database credentials, or cookies are stored in this repository.

## Pages

| Route | Page | Source |
| --- | --- | --- |
| `/` | Home | `src/home` |
| `/tree/` | Tech trees & research planning | `src/tree` |
| `/replays/` | Battle history & replays | `src/replays` |
| `/player/` | Player vehicle stats | `src/player` |
| `/winrates/` | Win rates by nation | `src/winrates` |
| `/market/` | Market prices | `src/market` |
| `/missiles/` | Missile ballistics (`?type=agm` / `?type=sam`) | `src/missiles` |
| `/missiles/3d/` | 3D missile flight paths | `src/missiles3d` |
| `/models/` | Vehicle models | `src/shot` |
| `/paint/` | Online skin painter | `src/paint` |
| `/map/` | Battle maps (`?type=air`) | `src/maps` |
| `/gamedata/` | Extracted game data | `src/datamine` |
| `/blacklist/` | UID blacklist | `src/uid` |
| `/account/` | Account | `src/accounts` |
| `/feedback/` | Feedback | `src/feedback` |

## Build and test

```sh
npm run build            # Type-check and build to dist/client
npm run preview          # Preview at http://127.0.0.1:4173/
npm run preview:paint    # Preview the skin painter locally
npm test                 # Unit tests
npm run test:e2e         # Playwright browser tests
npm run build:self-host  # Bundle backend API to artifacts/self-host/server.mjs
```

## Documentation

- [Deploy](docs/DEPLOY.md) · [Self-hosting](docs/SELF-HOSTING.md) · [Local services](docs/LOCAL-SERVICES.md)
- [Public API](docs/api/README.md) · [Replays](docs/REPLAYS.md) · [Replay timeline](docs/replay-timeline.md)
- [Datamine](docs/DATAMINE.md) · [Missiles](docs/MISSILES.md) · [Accounts](docs/ACCOUNTS.md) · [UID blacklist](docs/UID-WEB.md)
- [Changelog archive](docs/CHANGELOG.md) · [Live changelog](https://wtwiki.pw/changelog.md) · [History](docs/HISTORY.md)

> Note: detailed documentation files under `docs/` are currently maintained primarily in Chinese.
