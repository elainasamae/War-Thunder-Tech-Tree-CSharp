# WTWIKI · Herramientas para War Thunder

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
  <a href="../../docs/readme/README.es.md"><img src="https://img.shields.io/badge/ES-Espa%C3%B1ol-e16f24?style=flat" alt="ES: Español"></a>
  <a href="../../docs/readme/README.pt.md"><img src="https://img.shields.io/badge/PT-Portugu%C3%AAs-6e7781?style=flat" alt="PT: Português"></a>
  <a href="../../docs/readme/README.pl.md"><img src="https://img.shields.io/badge/PL-Polski-6e7781?style=flat" alt="PL: Polski"></a>
  <a href="../../docs/readme/README.ja.md"><img src="https://img.shields.io/badge/JA-%E6%97%A5%E6%9C%AC%E8%AA%9E-6e7781?style=flat" alt="JA: 日本語"></a>
  <a href="../../docs/readme/README.ko.md"><img src="https://img.shields.io/badge/KO-%ED%95%9C%EA%B5%AD%EC%96%B4-6e7781?style=flat" alt="KO: 한국어"></a>
</p>

<p align="center">
  <a href="../../docs/images/mio.png"><img src="../../docs/images/mio.png" width="240" alt="Ilustración de Mio, la mascota de WTWIKI"></a>
</p>

[WTWIKI](https://wtwikiapp.com) (también en [wtwiki.pw](https://wtwiki.pw)) es un conjunto de herramientas comunitarias para War Thunder con frontend multipágina Vite + React y backend Node.js autoalojado.

## Resumen

Esta rama incluye datos públicos **2.63.0.32**, el [editor de camuflajes](https://wtwikiapp.com/paint/), el [servicio de chat](../../services/chat), una [API de vehículos de solo lectura](../../services/vehicle-api) y la [guía local](../../docs/LOCAL-SERVICES.md).

| Caso de uso | Punto de entrada |
| --- | --- |
| Abrir la web | Instala Node.js 22.12+ y ejecuta `npm ci` y `npm run dev` |
| Probar el asistente | [Inicio local sin credenciales en la nube](../../docs/LOCAL-SERVICES.md) |
| Consultar vehículos | [API](../../services/vehicle-api/server.py) y [OpenAPI](../../services/vehicle-api/openapi.json) |
| Desarrollar frontend y servicios | [Estructura y alcance de datos](../../docs/LOCAL-SERVICES.md) |

## Código y datos

Este repositorio contiene el código del sitio, la configuración de compilación e índices de datos. Los modelos 3D completos, texturas, mapas y extracciones detalladas residen en el servicio de datos. Colócalos en `Data/shot/`, `Data/maps/` y `Data/datamine/` para uso local completo.

## Ejecución local

Instala Node.js 22.12 o superior y ejecuta desde la raíz:

```sh
npm ci
npm run dev
```

Abre [http://127.0.0.1:5173/](http://127.0.0.1:5173/). En Windows también puedes abrir el lanzador `.cmd` de la raíz. Pulsa `Ctrl+C` para detener.

Si el puerto está ocupado, elige otro en Windows:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools/start-local.ps1 -Port 5174
```

Los árboles, fichas y balística usan `Data/` localmente. Las APIs de cuenta, lista negra, repeticiones y estadísticas se redirigen al sitio en producción. No se almacenan contraseñas ni cookies en este repositorio.

## Páginas

| Ruta | Página | Código |
| --- | --- | --- |
| `/` | Inicio | `src/home` |
| `/tree/` | Árboles tecnológicos y planificación | `src/tree` |
| `/replays/` | Historial y repeticiones | `src/replays` |
| `/player/` | Estadísticas de vehículos del jugador | `src/player` |
| `/winrates/` | Victorias por nación | `src/winrates` |
| `/market/` | Precios del mercado | `src/market` |
| `/missiles/` | Balística de misiles (`?type=agm` / `?type=sam`) | `src/missiles` |
| `/missiles/3d/` | Trayectorias 3D de misiles | `src/missiles3d` |
| `/models/` | Modelos de vehículos | `src/shot` |
| `/paint/` | Editor de camuflajes | `src/paint` |
| `/map/` | Mapas (`?type=air`) | `src/maps` |
| `/gamedata/` | Datos extraídos | `src/datamine` |
| `/blacklist/` | Lista negra UID | `src/uid` |
| `/account/` | Cuenta | `src/accounts` |
| `/feedback/` | Comentarios | `src/feedback` |

## Compilación y pruebas

```sh
npm run build            # Type-check and build to dist/client
npm run preview          # Preview at http://127.0.0.1:4173/
npm run preview:paint    # Preview the skin painter locally
npm test                 # Unit tests
npm run test:e2e         # Playwright browser tests
npm run build:self-host  # Bundle backend API to artifacts/self-host/server.mjs
```

## Documentación

- [Deploy](../../docs/DEPLOY.md) · [Self-hosting](../../docs/SELF-HOSTING.md) · [Local services](../../docs/LOCAL-SERVICES.md)
- [Public API](../../docs/api/README.md) · [Replays](../../docs/REPLAYS.md) · [Replay timeline](../../docs/replay-timeline.md)
- [Datamine](../../docs/DATAMINE.md) · [Missiles](../../docs/MISSILES.md) · [Accounts](../../docs/ACCOUNTS.md) · [UID blacklist](../../docs/UID-WEB.md)
- [Changelog archive](../../docs/CHANGELOG.md) · [Live changelog](https://wtwiki.pw/changelog.md) · [History](../../docs/HISTORY.md)

> Nota: la documentación detallada en `docs/` se mantiene actualmente principalmente en chino.
