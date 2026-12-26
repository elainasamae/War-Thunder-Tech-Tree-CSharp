# WTWIKI · Набор инструментов War Thunder

<p align="center">
  <a href="https://wtwikiapp.com/gamedata/"><img src="https://img.shields.io/badge/game%20data-2.63.0.32-4c1?style=flat" alt="game data: 2.63.0.32"></a> <a href="https://wtwikiapp.com"><img src="https://img.shields.io/badge/stack-Vite%20%C2%B7%20React%20%C2%B7%20Node-007ec6?style=flat" alt="stack: Vite · React · Node"></a> <a href="../../LICENSE"><img src="https://img.shields.io/badge/license-MIT-97ca00?style=flat" alt="license: MIT"></a> <a href="https://wtwikiapp.com"><img src="https://img.shields.io/badge/site-wtwikiapp.com-0969da?style=flat" alt="site: wtwikiapp.com"></a> <a href="https://wtwiki.pw"><img src="https://img.shields.io/badge/mirror-wtwiki.pw-2da44e?style=flat" alt="mirror: wtwiki.pw"></a>
</p>

<p align="center">
  <a href="../../README.md"><img src="https://img.shields.io/badge/EN-English-6e7781?style=flat" alt="EN: English"></a>
  <a href="../../docs/readme/README.zh-CN.md"><img src="https://img.shields.io/badge/ZH-%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-6e7781?style=flat" alt="ZH: 简体中文"></a>
  <a href="../../docs/readme/README.zh-TW.md"><img src="https://img.shields.io/badge/TW-%E7%B9%81%E9%AB%94%E4%B8%AD%E6%96%87-6e7781?style=flat" alt="TW: 繁體中文"></a>
  <a href="../../docs/readme/README.ru.md"><img src="https://img.shields.io/badge/RU-%D0%A0%D1%83%D1%81%D1%81%D0%BA%D0%B8%D0%B9-8250df?style=flat" alt="RU: Русский"></a>
  <a href="../../docs/readme/README.de.md"><img src="https://img.shields.io/badge/DE-Deutsch-6e7781?style=flat" alt="DE: Deutsch"></a>
  <a href="../../docs/readme/README.fr.md"><img src="https://img.shields.io/badge/FR-Fran%C3%A7ais-6e7781?style=flat" alt="FR: Français"></a>
  <a href="../../docs/readme/README.es.md"><img src="https://img.shields.io/badge/ES-Espa%C3%B1ol-6e7781?style=flat" alt="ES: Español"></a>
  <a href="../../docs/readme/README.pt.md"><img src="https://img.shields.io/badge/PT-Portugu%C3%AAs-6e7781?style=flat" alt="PT: Português"></a>
  <a href="../../docs/readme/README.pl.md"><img src="https://img.shields.io/badge/PL-Polski-6e7781?style=flat" alt="PL: Polski"></a>
  <a href="../../docs/readme/README.ja.md"><img src="https://img.shields.io/badge/JA-%E6%97%A5%E6%9C%AC%E8%AA%9E-6e7781?style=flat" alt="JA: 日本語"></a>
  <a href="../../docs/readme/README.ko.md"><img src="https://img.shields.io/badge/KO-%ED%95%9C%EA%B5%AD%EC%96%B4-6e7781?style=flat" alt="KO: 한국어"></a>
</p>

<p align="center">
  <a href="../../docs/images/mio.png"><img src="../../docs/images/mio.png" width="240" alt="Иллюстрация Мио, маскота WTWIKI"></a>
</p>

[WTWIKI](https://wtwikiapp.com) (также доступно на [wtwiki.pw](https://wtwiki.pw)) — это сообщество-проект для War Thunder с многостраничным фронтендом на Vite + React и собственным бэкендом на Node.js.

## Обзор

Ветка включает открытые таблицы данных **2.63.0.32**, онлайн-[редактор камуфляжей](https://wtwikiapp.com/paint/), [сервис ассистента](../../services/chat), [API техники (только чтение)](../../services/vehicle-api) и [инструкцию локального запуска](../../docs/LOCAL-SERVICES.md).

| Задача | Точка входа |
| --- | --- |
| Открыть сайт локально | Установите Node.js 22.12+, выполните `npm ci` и `npm run dev` |
| Попробовать ассистента | [Запуск без облачных ключей](../../docs/LOCAL-SERVICES.md) |
| Запросы данных техники | [API](../../services/vehicle-api/server.py) и [OpenAPI](../../services/vehicle-api/openapi.json) |
| Разработка фронтенда и сервисов | [Структура и состав данных](../../docs/LOCAL-SERVICES.md) |

## Исходный код и данные

Репозиторий содержит исходный код сайта, конфигурацию сборки и индексы данных для разработки. Полные 3D-модели, текстуры, карты и подробные выгрузки хранятся на сервере данных. Для полной работы локально поместите ресурсы в `Data/shot/`, `Data/maps/` и `Data/datamine/`.

## Локальный запуск

Установите Node.js 22.12 или новее и выполните в корне репозитория:

```sh
npm ci
npm run dev
```

Откройте [http://127.0.0.1:5173/](http://127.0.0.1:5173/). В Windows также можно запустить `.cmd`-скрипт в корне репозитория. Для остановки нажмите `Ctrl+C`.

Если порт занят, укажите другой в Windows:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools/start-local.ps1 -Port 5174
```

Деревья развития, характеристики техники и баллистика используют локальные данные из `Data/`. Запросы аккаунта, чёрного списка, повторов и статистики проксируются на рабочий сайт. В репозитории нет паролей, ключей и cookie.

## Страницы

| Маршрут | Страница | Исходник |
| --- | --- | --- |
| `/` | Главная | `src/home` |
| `/tree/` | Деревья развития и расчёт прокачки | `src/tree` |
| `/replays/` | История боёв и повторы | `src/replays` |
| `/player/` | Статистика игрока по технике | `src/player` |
| `/winrates/` | Винрейт наций | `src/winrates` |
| `/market/` | Цены на рынке | `src/market` |
| `/missiles/` | Баллистика ракет (`?type=agm` / `?type=sam`) | `src/missiles` |
| `/missiles/3d/` | 3D-траектории ракет | `src/missiles3d` |
| `/models/` | 3D-модели техники | `src/shot` |
| `/paint/` | Онлайн-редактор камуфляжей | `src/paint` |
| `/map/` | Карты боёв (`?type=air`) | `src/maps` |
| `/gamedata/` | Выгрузки игровых данных | `src/datamine` |
| `/blacklist/` | Чёрный список UID | `src/uid` |
| `/account/` | Аккаунт | `src/accounts` |
| `/feedback/` | Обратная связь | `src/feedback` |

## Сборка и тесты

```sh
npm run build            # Type-check and build to dist/client
npm run preview          # Preview at http://127.0.0.1:4173/
npm run preview:paint    # Preview the skin painter locally
npm test                 # Unit tests
npm run test:e2e         # Playwright browser tests
npm run build:self-host  # Bundle backend API to artifacts/self-host/server.mjs
```

## Документация

- [Deploy](../../docs/DEPLOY.md) · [Self-hosting](../../docs/SELF-HOSTING.md) · [Local services](../../docs/LOCAL-SERVICES.md)
- [Public API](../../docs/api/README.md) · [Replays](../../docs/REPLAYS.md) · [Replay timeline](../../docs/replay-timeline.md)
- [Datamine](../../docs/DATAMINE.md) · [Missiles](../../docs/MISSILES.md) · [Accounts](../../docs/ACCOUNTS.md) · [UID blacklist](../../docs/UID-WEB.md)
- [Changelog archive](../../docs/CHANGELOG.md) · [Live changelog](https://wtwiki.pw/changelog.md) · [History](../../docs/HISTORY.md)

> Примечание: подробная документация в `docs/` сейчас ведётся преимущественно на китайском языке.
