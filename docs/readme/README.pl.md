# WTWIKI · Narzędzia War Thunder

<p align="center">
  <a href="https://wtwikiapp.com/gamedata/"><img src="https://img.shields.io/badge/game%20data-2.63.0.32-4c1?style=flat" alt="game data: 2.63.0.32"></a> <a href="https://wtwikiapp.com"><img src="https://img.shields.io/badge/stack-Vite%20%C2%B7%20React%20%C2%B7%20Node-007ec6?style=flat" alt="stack: Vite · React · Node"></a> <a href="../../LICENSE"><img src="https://img.shields.io/badge/license-MIT-97ca00?style=flat" alt="license: MIT"></a> <a href="https://wtwikiapp.com"><img src="https://img.shields.io/badge/site-wtwikiapp.com-0969da?style=flat" alt="site: wtwikiapp.com"></a> <a href="https://wtwiki.pw"><img src="https://img.shields.io/badge/mirror-wtwiki.pw-2da44e?style=flat" alt="mirror: wtwiki.pw"></a>
</p>

<p align="center">
  <a href="../../README.md"><img src="https://img.shields.io/badge/EN-English-6e7781?style=flat" alt="EN: English"></a>
  <a href="../../docs/readme/README.zh-CN.md"><img src="https://img.shields.io/badge/ZH-%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-6e7781?style=flat" alt="ZH: 简体中文"></a>
  <a href="../../docs/readme/README.zh-TW.md"><img src="https://img.shields.io/badge/TW-%E7%B9%81%E9%AB%94%E4%B8%AD%E6%96%87-6e7781?style=flat" alt="TW: 繁體中文"></a>
  <a href="../../docs/readme/README.ru.md"><img src="https://img.shields.io/badge/RU-%D0%A0%D1%83%D1%81%D1%81%D0%BA%D0%B8%D0%B9-6e7781?style=flat" alt="RU: Русский"></a>
  <a href="../../docs/readme/README.de.md"><img src="https://img.shields.io/badge/DE-Deutsch-6e7781?style=flat" alt="DE: Deutsch"></a>
  <a href="../../docs/readme/README.fr.md"><img src="https://img.shields.io/badge/FR-Fran%C3%A7ais-6e7781?style=flat" alt="FR: Français"></a>
  <a href="../../docs/readme/README.es.md"><img src="https://img.shields.io/badge/ES-Espa%C3%B1ol-6e7781?style=flat" alt="ES: Español"></a>
  <a href="../../docs/readme/README.pt.md"><img src="https://img.shields.io/badge/PT-Portugu%C3%AAs-6e7781?style=flat" alt="PT: Português"></a>
  <a href="../../docs/readme/README.pl.md"><img src="https://img.shields.io/badge/PL-Polski-bf3989?style=flat" alt="PL: Polski"></a>
  <a href="../../docs/readme/README.ja.md"><img src="https://img.shields.io/badge/JA-%E6%97%A5%E6%9C%AC%E8%AA%9E-6e7781?style=flat" alt="JA: 日本語"></a>
  <a href="../../docs/readme/README.ko.md"><img src="https://img.shields.io/badge/KO-%ED%95%9C%EA%B5%AD%EC%96%B4-6e7781?style=flat" alt="KO: 한국어"></a>
</p>

<p align="center">
  <a href="../../docs/images/mio.png"><img src="../../docs/images/mio.png" width="240" alt="Ilustracja Mio, maskotki WTWIKI"></a>
</p>

[WTWIKI](https://wtwikiapp.com) (również pod [wtwiki.pw](https://wtwiki.pw)) to społecznościowy zestaw narzędzi dla War Thunder z wielostronicowym frontendem Vite + React oraz własnym backendem Node.js.

## Przegląd

Ta gałąź zawiera publiczne dane **2.63.0.32**, internetowy [edytor malowań](https://wtwikiapp.com/paint/), [usługę asystenta](../../services/chat), [API pojazdów (tylko odczyt)](../../services/vehicle-api) oraz [instrukcję uruchomienia lokalnego](../../docs/LOCAL-SERVICES.md).

| Zastosowanie | Punkt wejścia |
| --- | --- |
| Uruchom stronę | Zainstaluj Node.js 22.12+, następnie `npm ci` i `npm run dev` |
| Wypróbuj asystenta | [Start lokalny bez poświadczeń chmury](../../docs/LOCAL-SERVICES.md) |
| Zapytania o pojazdy | [API](../../services/vehicle-api/server.py) i [OpenAPI](../../services/vehicle-api/openapi.json) |
| Rozwój frontendu i usług | [Struktura i zakres danych](../../docs/LOCAL-SERVICES.md) |

## Kod i dane

Repozytorium zawiera kod strony, konfigurację buildu i indeksy danych. Pełne modele 3D, tekstury, mapy i szczegółowe dane są hostowane przez serwer danych. Dla pełnego wsparcia lokalnego umieść je w `Data/shot/`, `Data/maps/` i `Data/datamine/`.

## Uruchomienie lokalne

Zainstaluj Node.js 22.12 lub nowszy i uruchom w katalogu głównym:

```sh
npm ci
npm run dev
```

Otwórz [http://127.0.0.1:5173/](http://127.0.0.1:5173/). W systemie Windows możesz też uruchomić skrypt `.cmd` w katalogu głównym. Naciśnij `Ctrl+C`, aby zatrzymać.

Jeśli port jest zajęty, wybierz inny w Windows:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools/start-local.ps1 -Port 5174
```

Drzewka badań, opisy i balistyka korzystają lokalnie z `Data/`. API konta, czarnej listy, powtórek i statystyk są przekazywane do serwisu online. W repozytorium nie ma haseł ani plików cookie.

## Strony

| Ścieżka | Strona | Źródło |
| --- | --- | --- |
| `/` | Strona główna | `src/home` |
| `/tree/` | Drzewka badań i planowanie | `src/tree` |
| `/replays/` | Historia bitew i powtórki | `src/replays` |
| `/player/` | Statystyki pojazdów gracza | `src/player` |
| `/winrates/` | Skuteczność według nacji | `src/winrates` |
| `/market/` | Ceny rynkowe | `src/market` |
| `/missiles/` | Balistyka rakiet (`?type=agm` / `?type=sam`) | `src/missiles` |
| `/missiles/3d/` | Trajektorie 3D rakiet | `src/missiles3d` |
| `/models/` | Modele pojazdów | `src/shot` |
| `/paint/` | Edytor malowań | `src/paint` |
| `/map/` | Mapy (`?type=air`) | `src/maps` |
| `/gamedata/` | Wyodrębnione dane gry | `src/datamine` |
| `/blacklist/` | Czarna lista UID | `src/uid` |
| `/account/` | Konto | `src/accounts` |
| `/feedback/` | Opinie | `src/feedback` |

## Budowanie i testy

```sh
npm run build            # Type-check and build to dist/client
npm run preview          # Preview at http://127.0.0.1:4173/
npm run preview:paint    # Preview the skin painter locally
npm test                 # Unit tests
npm run test:e2e         # Playwright browser tests
npm run build:self-host  # Bundle backend API to artifacts/self-host/server.mjs
```

## Dokumentacja

- [Deploy](../../docs/DEPLOY.md) · [Self-hosting](../../docs/SELF-HOSTING.md) · [Local services](../../docs/LOCAL-SERVICES.md)
- [Public API](../../docs/api/README.md) · [Replays](../../docs/REPLAYS.md) · [Replay timeline](../../docs/replay-timeline.md)
- [Datamine](../../docs/DATAMINE.md) · [Missiles](../../docs/MISSILES.md) · [Accounts](../../docs/ACCOUNTS.md) · [UID blacklist](../../docs/UID-WEB.md)
- [Changelog archive](../../docs/CHANGELOG.md) · [Live changelog](https://wtwiki.pw/changelog.md) · [History](../../docs/HISTORY.md)

> Uwaga: szczegółowa dokumentacja w `docs/` jest obecnie prowadzona głównie po chińsku.
