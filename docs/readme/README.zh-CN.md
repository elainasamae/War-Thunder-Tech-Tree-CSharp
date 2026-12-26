# WTWIKI · 战争雷霆工具站

<p align="center">
  <a href="https://wtwikiapp.com/gamedata/"><img src="https://img.shields.io/badge/game%20data-2.63.0.32-4c1?style=flat" alt="game data: 2.63.0.32"></a> <a href="https://wtwikiapp.com"><img src="https://img.shields.io/badge/stack-Vite%20%C2%B7%20React%20%C2%B7%20Node-007ec6?style=flat" alt="stack: Vite · React · Node"></a> <a href="../../LICENSE"><img src="https://img.shields.io/badge/license-MIT-97ca00?style=flat" alt="license: MIT"></a> <a href="https://wtwikiapp.com"><img src="https://img.shields.io/badge/site-wtwikiapp.com-0969da?style=flat" alt="site: wtwikiapp.com"></a> <a href="https://wtwiki.pw"><img src="https://img.shields.io/badge/mirror-wtwiki.pw-2da44e?style=flat" alt="mirror: wtwiki.pw"></a>
</p>

<p align="center">
  <a href="../../README.md"><img src="https://img.shields.io/badge/EN-English-6e7781?style=flat" alt="EN: English"></a>
  <a href="../../docs/readme/README.zh-CN.md"><img src="https://img.shields.io/badge/ZH-%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-cf222e?style=flat" alt="ZH: 简体中文"></a>
  <a href="../../docs/readme/README.zh-TW.md"><img src="https://img.shields.io/badge/TW-%E7%B9%81%E9%AB%94%E4%B8%AD%E6%96%87-6e7781?style=flat" alt="TW: 繁體中文"></a>
  <a href="../../docs/readme/README.ru.md"><img src="https://img.shields.io/badge/RU-%D0%A0%D1%83%D1%81%D1%81%D0%BA%D0%B8%D0%B9-6e7781?style=flat" alt="RU: Русский"></a>
  <a href="../../docs/readme/README.de.md"><img src="https://img.shields.io/badge/DE-Deutsch-6e7781?style=flat" alt="DE: Deutsch"></a>
  <a href="../../docs/readme/README.fr.md"><img src="https://img.shields.io/badge/FR-Fran%C3%A7ais-6e7781?style=flat" alt="FR: Français"></a>
  <a href="../../docs/readme/README.es.md"><img src="https://img.shields.io/badge/ES-Espa%C3%B1ol-6e7781?style=flat" alt="ES: Español"></a>
  <a href="../../docs/readme/README.pt.md"><img src="https://img.shields.io/badge/PT-Portugu%C3%AAs-6e7781?style=flat" alt="PT: Português"></a>
  <a href="../../docs/readme/README.pl.md"><img src="https://img.shields.io/badge/PL-Polski-6e7781?style=flat" alt="PL: Polski"></a>
  <a href="../../docs/readme/README.ja.md"><img src="https://img.shields.io/badge/JA-%E6%97%A5%E6%9C%AC%E8%AA%9E-6e7781?style=flat" alt="JA: 日本語"></a>
  <a href="../../docs/readme/README.ko.md"><img src="https://img.shields.io/badge/KO-%ED%95%9C%EA%B5%AD%EC%96%B4-6e7781?style=flat" alt="KO: 한국어"></a>
</p>

<p align="center">
  <a href="../../docs/images/mio.png"><img src="../../docs/images/mio.png" width="240" alt="WTWIKI 看板娘澪（Mio）挥手打招呼的全身立绘"></a>
</p>

[WTWIKI](https://wtwikiapp.com)（备用域名 [wtwiki.pw](https://wtwiki.pw)）是一个战争雷霆（War Thunder）社区工具站，采用 Vite + React 多页面前端和自建 Node.js 后端。

## 概览

本分支包含 **2.63.0.32** 公开游戏数据、在线[涂装编辑器](https://wtwikiapp.com/paint/)、[AI 助手服务](../../services/chat)、[只读载具 API](../../services/vehicle-api) 及 [本地运行说明](../../docs/LOCAL-SERVICES.md)。助手可在无云凭据下回答目录查询问题。

| 用途 | 入口 |
| --- | --- |
| 浏览网页 | 安装 Node.js 22.12+，执行 `npm ci` 和 `npm run dev` |
| 试用助手 | [无云凭据本地启动](../../docs/LOCAL-SERVICES.md) |
| 查询载具数据 | [独立 API](../../services/vehicle-api/server.py) 与 [OpenAPI](../../services/vehicle-api/openapi.json) |
| 修改前端与服务 | [目录与数据范围](../../docs/LOCAL-SERVICES.md) |

## 源码与数据

本仓库包含网站源码、构建配置和开发用数据索引。完整载具模型、贴图、地图资源、拆包明细及历史发布文件由站点数据服务托管。本地如需完整模型与地图功能，请将对应资源放入 `Data/shot/`、`Data/maps/` 和 `Data/datamine/`。

## 本地运行

安装 Node.js 22.12 或更高版本，在仓库根目录执行：

```sh
npm ci
npm run dev
```

打开 [http://127.0.0.1:5173/](http://127.0.0.1:5173/)。Windows 上也可直接双击根目录的 `.cmd` 启动脚本，缺少依赖时会自动运行 `npm ci`，按 `Ctrl+C` 停止。

若默认端口被占用，可在 Windows 上指定其他端口：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools/start-local.ps1 -Port 5174
```

科技树、载具资料和弹道计算直接使用 `Data/` 本地数据并在浏览器完成计算；账户、黑名单、回放、战绩与胜率接口会代理到线上站点。仓库不包含任何服务器密码、数据库凭据或 Cookie。

## 页面

| 路径 | 页面 | 源码 |
| --- | --- | --- |
| `/` | 首页 | `src/home` |
| `/tree/` | 科技树与研发规划 | `src/tree` |
| `/replays/` | 战绩查询与回放 | `src/replays` |
| `/player/` | 玩家载具数据 | `src/player` |
| `/winrates/` | 系别胜率 | `src/winrates` |
| `/market/` | 市场行情 | `src/market` |
| `/missiles/` | 导弹弹道（`?type=agm` / `?type=sam`） | `src/missiles` |
| `/missiles/3d/` | 三维导弹弹道 | `src/missiles3d` |
| `/models/` | 载具模型 | `src/shot` |
| `/paint/` | 在线涂装编辑器 | `src/paint` |
| `/map/` | 战场地图（`?type=air`） | `src/maps` |
| `/gamedata/` | 拆包数据 | `src/datamine` |
| `/blacklist/` | UID 黑名单 | `src/uid` |
| `/account/` | 账户 | `src/accounts` |
| `/feedback/` | 反馈 | `src/feedback` |

## 构建与测试

```sh
npm run build            # Type-check and build to dist/client
npm run preview          # Preview at http://127.0.0.1:4173/
npm run preview:paint    # Preview the skin painter locally
npm test                 # Unit tests
npm run test:e2e         # Playwright browser tests
npm run build:self-host  # Bundle backend API to artifacts/self-host/server.mjs
```

## 文档

- [Deploy](../../docs/DEPLOY.md) · [Self-hosting](../../docs/SELF-HOSTING.md) · [Local services](../../docs/LOCAL-SERVICES.md)
- [Public API](../../docs/api/README.md) · [Replays](../../docs/REPLAYS.md) · [Replay timeline](../../docs/replay-timeline.md)
- [Datamine](../../docs/DATAMINE.md) · [Missiles](../../docs/MISSILES.md) · [Accounts](../../docs/ACCOUNTS.md) · [UID blacklist](../../docs/UID-WEB.md)
- [Changelog archive](../../docs/CHANGELOG.md) · [Live changelog](https://wtwiki.pw/changelog.md) · [History](../../docs/HISTORY.md)

> 详见 `docs/` 目录下的各项说明文档。
