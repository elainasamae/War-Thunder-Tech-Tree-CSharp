# WTWIKI · Boîte à outils War Thunder

<p align="center">
  <a href="https://wtwikiapp.com/gamedata/"><img src="https://img.shields.io/badge/game%20data-2.63.0.32-4c1?style=flat" alt="game data: 2.63.0.32"></a> <a href="https://wtwikiapp.com"><img src="https://img.shields.io/badge/stack-Vite%20%C2%B7%20React%20%C2%B7%20Node-007ec6?style=flat" alt="stack: Vite · React · Node"></a> <a href="../../LICENSE"><img src="https://img.shields.io/badge/license-MIT-97ca00?style=flat" alt="license: MIT"></a> <a href="https://wtwikiapp.com"><img src="https://img.shields.io/badge/site-wtwikiapp.com-0969da?style=flat" alt="site: wtwikiapp.com"></a> <a href="https://wtwiki.pw"><img src="https://img.shields.io/badge/mirror-wtwiki.pw-2da44e?style=flat" alt="mirror: wtwiki.pw"></a>
</p>

<p align="center">
  <a href="../../README.md"><img src="https://img.shields.io/badge/EN-English-6e7781?style=flat" alt="EN: English"></a>
  <a href="../../docs/readme/README.zh-CN.md"><img src="https://img.shields.io/badge/ZH-%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-6e7781?style=flat" alt="ZH: 简体中文"></a>
  <a href="../../docs/readme/README.zh-TW.md"><img src="https://img.shields.io/badge/TW-%E7%B9%81%E9%AB%94%E4%B8%AD%E6%96%87-6e7781?style=flat" alt="TW: 繁體中文"></a>
  <a href="../../docs/readme/README.ru.md"><img src="https://img.shields.io/badge/RU-%D0%A0%D1%83%D1%81%D1%81%D0%BA%D0%B8%D0%B9-6e7781?style=flat" alt="RU: Русский"></a>
  <a href="../../docs/readme/README.de.md"><img src="https://img.shields.io/badge/DE-Deutsch-6e7781?style=flat" alt="DE: Deutsch"></a>
  <a href="../../docs/readme/README.fr.md"><img src="https://img.shields.io/badge/FR-Fran%C3%A7ais-1f6feb?style=flat" alt="FR: Français"></a>
  <a href="../../docs/readme/README.es.md"><img src="https://img.shields.io/badge/ES-Espa%C3%B1ol-6e7781?style=flat" alt="ES: Español"></a>
  <a href="../../docs/readme/README.pt.md"><img src="https://img.shields.io/badge/PT-Portugu%C3%AAs-6e7781?style=flat" alt="PT: Português"></a>
  <a href="../../docs/readme/README.pl.md"><img src="https://img.shields.io/badge/PL-Polski-6e7781?style=flat" alt="PL: Polski"></a>
  <a href="../../docs/readme/README.ja.md"><img src="https://img.shields.io/badge/JA-%E6%97%A5%E6%9C%AC%E8%AA%9E-6e7781?style=flat" alt="JA: 日本語"></a>
  <a href="../../docs/readme/README.ko.md"><img src="https://img.shields.io/badge/KO-%ED%95%9C%EA%B5%AD%EC%96%B4-6e7781?style=flat" alt="KO: 한국어"></a>
</p>

<p align="center">
  <a href="../../docs/images/mio.png"><img src="../../docs/images/mio.png" width="240" alt="Illustration de Mio, la mascotte de WTWIKI"></a>
</p>

[WTWIKI](https://wtwikiapp.com) (également sur [wtwiki.pw](https://wtwiki.pw)) est une boîte à outils communautaire pour War Thunder, basée sur un frontend multi-pages Vite + React et un backend Node.js auto-hébergé.

## Aperçu

Cette branche inclut les données publiques **2.63.0.32**, l'[éditeur de camouflages](https://wtwikiapp.com/paint/), le [service de chat](../../services/chat), une [API véhicules en lecture seule](../../services/vehicle-api) et le [guide d'installation locale](../../docs/LOCAL-SERVICES.md).

| Usage | Point d'entrée |
| --- | --- |
| Lancer le site | Installer Node.js 22.12+, puis exécuter `npm ci` et `npm run dev` |
| Tester l'assistant | [Démarrage local sans identifiants cloud](../../docs/LOCAL-SERVICES.md) |
| Interroger les véhicules | [API](../../services/vehicle-api/server.py) et [OpenAPI](../../services/vehicle-api/openapi.json) |
| Développer le frontend et les services | [Structure et périmètre des données](../../docs/LOCAL-SERVICES.md) |

## Source et données

Ce dépôt contient le code source du site, la configuration de build et les index de données. Les modèles 3D complets, textures, cartes et extractions détaillées sont hébergés sur le serveur de données. Placez-les dans `Data/shot/`, `Data/maps/` et `Data/datamine/` pour un support local complet.

## Exécution locale

Installez Node.js 22.12 ou plus récent, puis exécutez à la racine :

```sh
npm ci
npm run dev
```

Ouvrez [http://127.0.0.1:5173/](http://127.0.0.1:5173/). Sous Windows, vous pouvez aussi double-cliquer sur le lanceur `.cmd` à la racine. Appuyez sur `Ctrl+C` pour arrêter.

Si le port est occupé, choisissez-en un autre sous Windows :

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools/start-local.ps1 -Port 5174
```

Les arbres technologiques, fiches et calculs balistiques utilisent `Data/` en local. Les requêtes de compte, liste noire, replays et statistiques sont relayées vers le site en ligne. Aucun mot de passe ni cookie n'est stocké ici.

## Pages

| Route | Page | Source |
| --- | --- | --- |
| `/` | Accueil | `src/home` |
| `/tree/` | Arbres technologiques et planification | `src/tree` |
| `/replays/` | Historique et replays | `src/replays` |
| `/player/` | Statistiques joueur par véhicule | `src/player` |
| `/winrates/` | Taux de victoire par nation | `src/winrates` |
| `/market/` | Prix du marché | `src/market` |
| `/missiles/` | Balistique des missiles (`?type=agm` / `?type=sam`) | `src/missiles` |
| `/missiles/3d/` | Trajectoires 3D des missiles | `src/missiles3d` |
| `/models/` | Modèles de véhicules | `src/shot` |
| `/paint/` | Éditeur de camouflages | `src/paint` |
| `/map/` | Cartes (`?type=air`) | `src/maps` |
| `/gamedata/` | Données extraites | `src/datamine` |
| `/blacklist/` | Liste noire UID | `src/uid` |
| `/account/` | Compte | `src/accounts` |
| `/feedback/` | Retours | `src/feedback` |

## Build et tests

```sh
npm run build            # Type-check and build to dist/client
npm run preview          # Preview at http://127.0.0.1:4173/
npm run preview:paint    # Preview the skin painter locally
npm test                 # Unit tests
npm run test:e2e         # Playwright browser tests
npm run build:self-host  # Bundle backend API to artifacts/self-host/server.mjs
```

## Documentation

- [Deploy](../../docs/DEPLOY.md) · [Self-hosting](../../docs/SELF-HOSTING.md) · [Local services](../../docs/LOCAL-SERVICES.md)
- [Public API](../../docs/api/README.md) · [Replays](../../docs/REPLAYS.md) · [Replay timeline](../../docs/replay-timeline.md)
- [Datamine](../../docs/DATAMINE.md) · [Missiles](../../docs/MISSILES.md) · [Accounts](../../docs/ACCOUNTS.md) · [UID blacklist](../../docs/UID-WEB.md)
- [Changelog archive](../../docs/CHANGELOG.md) · [Live changelog](https://wtwiki.pw/changelog.md) · [History](../../docs/HISTORY.md)

> Note : la documentation détaillée dans `docs/` est actuellement maintenue principalement en chinois.
