# WTWIKI · Ferramentas para War Thunder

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
  <a href="../../docs/readme/README.pt.md"><img src="https://img.shields.io/badge/PT-Portugu%C3%AAs-1a7f37?style=flat" alt="PT: Português"></a>
  <a href="../../docs/readme/README.pl.md"><img src="https://img.shields.io/badge/PL-Polski-6e7781?style=flat" alt="PL: Polski"></a>
  <a href="../../docs/readme/README.ja.md"><img src="https://img.shields.io/badge/JA-%E6%97%A5%E6%9C%AC%E8%AA%9E-6e7781?style=flat" alt="JA: 日本語"></a>
  <a href="../../docs/readme/README.ko.md"><img src="https://img.shields.io/badge/KO-%ED%95%9C%EA%B5%AD%EC%96%B4-6e7781?style=flat" alt="KO: 한국어"></a>
</p>

<p align="center">
  <a href="../../docs/images/mio.png"><img src="../../docs/images/mio.png" width="240" alt="Ilustração de Mio, mascote da WTWIKI"></a>
</p>

[WTWIKI](https://wtwikiapp.com) (também em [wtwiki.pw](https://wtwiki.pw)) é um kit comunitário para War Thunder com frontend multipágina Vite + React e backend Node.js auto-hospedado.

## Visão geral

Esta branch inclui tabelas públicas **2.63.0.32**, o [editor de camuflagens](https://wtwikiapp.com/paint/), o [serviço de chat](../../services/chat), uma [API de veículos somente leitura](../../services/vehicle-api) e o [guia local](../../docs/LOCAL-SERVICES.md).

| Uso | Ponto de entrada |
| --- | --- |
| Abrir o site | Instale Node.js 22.12+ e execute `npm ci` e `npm run dev` |
| Testar o assistente | [Início local sem credenciais em nuvem](../../docs/LOCAL-SERVICES.md) |
| Consultar veículos | [API](../../services/vehicle-api/server.py) e [OpenAPI](../../services/vehicle-api/openapi.json) |
| Desenvolver frontend e serviços | [Estrutura e escopo de dados](../../docs/LOCAL-SERVICES.md) |

## Código e dados

Este repositório inclui o código do site, configuração de build e índices de dados. Modelos 3D completos, texturas, mapas e extrações detalhadas ficam no servidor de dados. Coloque-os em `Data/shot/`, `Data/maps/` e `Data/datamine/` para suporte local completo.

## Executar localmente

Instale Node.js 22.12 ou superior e execute na raiz:

```sh
npm ci
npm run dev
```

Abra [http://127.0.0.1:5173/](http://127.0.0.1:5173/). No Windows também é possível abrir o script `.cmd` na raiz. Pressione `Ctrl+C` para parar.

Se a porta estiver em uso, escolha outra no Windows:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools/start-local.ps1 -Port 5174
```

Árvores tecnológicas, fichas e balística usam `Data/` localmente. APIs de conta, lista negra, replays e estatísticas são encaminhadas ao site online. Nenhuma senha ou cookie está salvo neste repositório.

## Páginas

| Rota | Página | Código |
| --- | --- | --- |
| `/` | Início | `src/home` |
| `/tree/` | Árvores tecnológicas e planejamento | `src/tree` |
| `/replays/` | Histórico e replays | `src/replays` |
| `/player/` | Estatísticas de veículos do jogador | `src/player` |
| `/winrates/` | Vitórias por nação | `src/winrates` |
| `/market/` | Preços de mercado | `src/market` |
| `/missiles/` | Balística de mísseis (`?type=agm` / `?type=sam`) | `src/missiles` |
| `/missiles/3d/` | Trajetórias 3D de mísseis | `src/missiles3d` |
| `/models/` | Modelos de veículos | `src/shot` |
| `/paint/` | Editor de camuflagens | `src/paint` |
| `/map/` | Mapas (`?type=air`) | `src/maps` |
| `/gamedata/` | Dados extraídos | `src/datamine` |
| `/blacklist/` | Lista negra UID | `src/uid` |
| `/account/` | Conta | `src/accounts` |
| `/feedback/` | Feedback | `src/feedback` |

## Build e testes

```sh
npm run build            # Type-check and build to dist/client
npm run preview          # Preview at http://127.0.0.1:4173/
npm run preview:paint    # Preview the skin painter locally
npm test                 # Unit tests
npm run test:e2e         # Playwright browser tests
npm run build:self-host  # Bundle backend API to artifacts/self-host/server.mjs
```

## Documentação

- [Deploy](../../docs/DEPLOY.md) · [Self-hosting](../../docs/SELF-HOSTING.md) · [Local services](../../docs/LOCAL-SERVICES.md)
- [Public API](../../docs/api/README.md) · [Replays](../../docs/REPLAYS.md) · [Replay timeline](../../docs/replay-timeline.md)
- [Datamine](../../docs/DATAMINE.md) · [Missiles](../../docs/MISSILES.md) · [Accounts](../../docs/ACCOUNTS.md) · [UID blacklist](../../docs/UID-WEB.md)
- [Changelog archive](../../docs/CHANGELOG.md) · [Live changelog](https://wtwiki.pw/changelog.md) · [History](../../docs/HISTORY.md)

> Nota: a documentação detalhada em `docs/` é mantida atualmente principalmente em chinês.
