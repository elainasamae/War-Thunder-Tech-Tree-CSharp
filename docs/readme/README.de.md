# WTWIKI · War Thunder Toolkit

<p align="center">
  <a href="https://wtwikiapp.com/gamedata/"><img src="https://img.shields.io/badge/game%20data-2.63.0.32-4c1?style=flat" alt="game data: 2.63.0.32"></a> <a href="https://wtwikiapp.com"><img src="https://img.shields.io/badge/stack-Vite%20%C2%B7%20React%20%C2%B7%20Node-007ec6?style=flat" alt="stack: Vite · React · Node"></a> <a href="../../LICENSE"><img src="https://img.shields.io/badge/license-MIT-97ca00?style=flat" alt="license: MIT"></a> <a href="https://wtwikiapp.com"><img src="https://img.shields.io/badge/site-wtwikiapp.com-0969da?style=flat" alt="site: wtwikiapp.com"></a> <a href="https://wtwiki.pw"><img src="https://img.shields.io/badge/mirror-wtwiki.pw-2da44e?style=flat" alt="mirror: wtwiki.pw"></a>
</p>

<p align="center">
  <a href="../../README.md"><img src="https://img.shields.io/badge/EN-English-6e7781?style=flat" alt="EN: English"></a>
  <a href="../../docs/readme/README.zh-CN.md"><img src="https://img.shields.io/badge/ZH-%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-6e7781?style=flat" alt="ZH: 简体中文"></a>
  <a href="../../docs/readme/README.zh-TW.md"><img src="https://img.shields.io/badge/TW-%E7%B9%81%E9%AB%94%E4%B8%AD%E6%96%87-6e7781?style=flat" alt="TW: 繁體中文"></a>
  <a href="../../docs/readme/README.ru.md"><img src="https://img.shields.io/badge/RU-%D0%A0%D1%83%D1%81%D1%81%D0%BA%D0%B8%D0%B9-6e7781?style=flat" alt="RU: Русский"></a>
  <a href="../../docs/readme/README.de.md"><img src="https://img.shields.io/badge/DE-Deutsch-bf8700?style=flat" alt="DE: Deutsch"></a>
  <a href="../../docs/readme/README.fr.md"><img src="https://img.shields.io/badge/FR-Fran%C3%A7ais-6e7781?style=flat" alt="FR: Français"></a>
  <a href="../../docs/readme/README.es.md"><img src="https://img.shields.io/badge/ES-Espa%C3%B1ol-6e7781?style=flat" alt="ES: Español"></a>
  <a href="../../docs/readme/README.pt.md"><img src="https://img.shields.io/badge/PT-Portugu%C3%AAs-6e7781?style=flat" alt="PT: Português"></a>
  <a href="../../docs/readme/README.pl.md"><img src="https://img.shields.io/badge/PL-Polski-6e7781?style=flat" alt="PL: Polski"></a>
  <a href="../../docs/readme/README.ja.md"><img src="https://img.shields.io/badge/JA-%E6%97%A5%E6%9C%AC%E8%AA%9E-6e7781?style=flat" alt="JA: 日本語"></a>
  <a href="../../docs/readme/README.ko.md"><img src="https://img.shields.io/badge/KO-%ED%95%9C%EA%B5%AD%EC%96%B4-6e7781?style=flat" alt="KO: 한국어"></a>
</p>

<p align="center">
  <a href="../../docs/images/mio.png"><img src="../../docs/images/mio.png" width="240" alt="Ganzkörperillustration von Mio, dem WTWIKI-Maskottchen"></a>
</p>

[WTWIKI](https://wtwikiapp.com) (auch unter [wtwiki.pw](https://wtwiki.pw)) ist ein Community-Toolkit für War Thunder mit einem mehrseitigen Vite-+-React-Frontend und einem selbst gehosteten Node.js-Backend.

## Überblick

Dieser Branch enthält öffentliche Spieldaten für **2.63.0.32**, den Online-[Tarnungseditor](https://wtwikiapp.com/paint/), den [Chat-Dienst](../../services/chat), eine [schreibgeschützte Fahrzeug-API](../../services/vehicle-api) und eine [lokale Einrichtungsanleitung](../../docs/LOCAL-SERVICES.md).

| Anwendungsfall | Einstieg |
| --- | --- |
| Web-App lokal öffnen | Node.js 22.12+ installieren, dann `npm ci` und `npm run dev` |
| Assistenten testen | [Lokaler Start ohne Cloud-Zugangsdaten](../../docs/LOCAL-SERVICES.md) |
| Fahrzeugdaten abfragen | [API](../../services/vehicle-api/server.py) und [OpenAPI](../../services/vehicle-api/openapi.json) |
| Frontend & Dienste entwickeln | [Struktur und Datenumfang](../../docs/LOCAL-SERVICES.md) |

## Quellcode und Daten

Dieses Repository enthält den Website-Quellcode, Build-Konfiguration und Datenindizes. Vollständige 3D-Modelle, Texturen, Karten-Assets und Detailauszüge werden vom Datenserver bereitgestellt. Für vollständige lokale Unterstützung lege sie in `Data/shot/`, `Data/maps/` und `Data/datamine/` ab.

## Lokal ausführen

Installiere Node.js 22.12 oder neuer und führe im Projektstamm aus:

```sh
npm ci
npm run dev
```

Öffne [http://127.0.0.1:5173/](http://127.0.0.1:5173/). Unter Windows kann auch der `.cmd`-Starter im Stammverzeichnis genutzt werden. Beenden mit `Ctrl+C`.

Falls der Standardport belegt ist, wähle unter Windows einen anderen:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools/start-local.ps1 -Port 5174
```

Forschungsbäume, Fahrzeugdaten und Ballistik nutzen lokale Daten aus `Data/`. Anfragen für Konto, Sperrliste, Replays und Statistiken werden an die Live-Seite weitergeleitet. Das Repository enthält keine Passwörter oder Cookies.

## Seiten

| Pfad | Seite | Quelle |
| --- | --- | --- |
| `/` | Startseite | `src/home` |
| `/tree/` | Forschungsbäume & Planung | `src/tree` |
| `/replays/` | Gefechtsverlauf & Replays | `src/replays` |
| `/player/` | Spieler-Fahrzeugstatistiken | `src/player` |
| `/winrates/` | Siegquoten nach Nation | `src/winrates` |
| `/market/` | Marktpreise | `src/market` |
| `/missiles/` | Raketenballistik (`?type=agm` / `?type=sam`) | `src/missiles` |
| `/missiles/3d/` | 3D-Raketenflugbahnen | `src/missiles3d` |
| `/models/` | Fahrzeugmodelle | `src/shot` |
| `/paint/` | Online-Tarnungseditor | `src/paint` |
| `/map/` | Gefechtskarten (`?type=air`) | `src/maps` |
| `/gamedata/` | Extrahierte Spieldaten | `src/datamine` |
| `/blacklist/` | UID-Sperrliste | `src/uid` |
| `/account/` | Konto | `src/accounts` |
| `/feedback/` | Feedback | `src/feedback` |

## Build und Tests

```sh
npm run build            # Type-check and build to dist/client
npm run preview          # Preview at http://127.0.0.1:4173/
npm run preview:paint    # Preview the skin painter locally
npm test                 # Unit tests
npm run test:e2e         # Playwright browser tests
npm run build:self-host  # Bundle backend API to artifacts/self-host/server.mjs
```

## Dokumentation

- [Deploy](../../docs/DEPLOY.md) · [Self-hosting](../../docs/SELF-HOSTING.md) · [Local services](../../docs/LOCAL-SERVICES.md)
- [Public API](../../docs/api/README.md) · [Replays](../../docs/REPLAYS.md) · [Replay timeline](../../docs/replay-timeline.md)
- [Datamine](../../docs/DATAMINE.md) · [Missiles](../../docs/MISSILES.md) · [Accounts](../../docs/ACCOUNTS.md) · [UID blacklist](../../docs/UID-WEB.md)
- [Changelog archive](../../docs/CHANGELOG.md) · [Live changelog](https://wtwiki.pw/changelog.md) · [History](../../docs/HISTORY.md)

> Hinweis: Die ausführlichen Dokumente unter `docs/` werden derzeit überwiegend auf Chinesisch gepflegt.
