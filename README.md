# WTWIKI · 战争雷霆中文工具站 / War Thunder Toolkit

[中文](#中文) · [English](#english)

<p align="center">
  <a href="docs/images/mio.png"><img src="docs/images/mio.png" width="240" alt="WTWIKI 看板娘澪（Mio）挥手打招呼的全身立绘"></a>
  <br>
  <strong>WTWIKI 看板娘 · 澪（Mio）</strong>
</p>

## 中文

https://wtwiki.pw 的源码和数据。前端是 Vite + React 多页面网站，后端是部署在自建服务器上的 Node 服务。

### 2026-12-24 源码整理版

本分支使用游戏数据 **2.63.0.32**。可以在本地浏览科技树、计算研发路线、运行数据查询助手。详见 [本地运行与服务配置](docs/LOCAL-SERVICES.md)。

| 用途 | 入口 |
| --- | --- |
| 浏览网页 | 安装 Node.js 22.12+，依次执行 `npm ci`、`npm run dev` |
| 试用助手 | [无云凭据启动方式](docs/LOCAL-SERVICES.md#本地助手) |
| 载具查询 | [独立 API](services/vehicle-api/server.py) 与 [OpenAPI](services/vehicle-api/openapi.json) |
| 修改前端和服务 | [目录和数据范围](docs/LOCAL-SERVICES.md#源码范围) |

### 获取源码

此仓库包含网站源码、构建配置和开发用数据索引。完整车辆模型、贴图、地图资源、拆包明细和历史发布文件由网站数据服务保存。本地若需完整的模型与地图功能，请将对应版本的资源放入 `Data/shot/`、`Data/maps/` 和 `Data/datamine/`。

### 启动

双击根目录的 **启动本地网站.cmd**，等待终端显示地址，再打开 **http://127.0.0.1:5173/**。

保持启动窗口开启，按 Ctrl+C 停止。也可在当前目录执行：

```powershell
npm.cmd ci
npm.cmd run dev
```

需要 Node.js 22.12 或更高版本，缺少依赖时启动脚本自动执行 npm ci。端口占用时使用：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools/start-local.ps1 -Port 5174
```

科技树、载具资料和弹道参数使用 Data 里的本地数据，计算在浏览器完成。账号、黑名单、回放、战绩和胜率接口由 Vite 代理到 **https://wtwiki.pw**，需要联网，登录状态由本地浏览器保存。项目目录不包含服务器密码、数据库密码或官网 Cookie。

### 页面

`pages/` 里每个文件夹就是同名网址的页面入口，页面代码在 `src/` 的对应文件夹。

所有页面共用 `src/shared/SiteHeader.tsx`。顶部导航按「载具资料」「战绩查询」「作战工具」分组，首页、市场行情和账户保留直接入口。新增功能时，在 `src/shared/SiteNavigation.tsx` 的 `groups` 中加入对应分类的链接、图标和说明，桌面下拉菜单与手机分组面板会同步更新。

| 网址 | 页面 | 代码 |
| --- | --- | --- |
| `/` | 首页 | `src/home` |
| `/tree/` | 科技树与研发规划 | `src/tree` |
| `/replays/` | 战绩查询与战斗回放 | `src/replays` |
| `/player/` | 玩家载具数据 | `src/player` |
| `/winrates/` | 系别胜率 | `src/winrates` |
| `/market/` | 市场行情 | `src/market` |
| `/missiles/` | 导弹弹道（`?type=agm` 空对地，`?type=sam` 地对空） | `src/missiles` |
| `/missiles/3d/` | 三维导弹弹道 | `src/missiles3d` |
| `/models/` | 载具模型 | `src/shot` |
| `/map/` | 战场地图（`?type=air` 全真空战） | `src/maps` |
| `/gamedata/` | 拆包数据 | `src/datamine` |
| `/blacklist/` | UID 黑名单 | `src/uid` |
| `/account/` | 账户 | `src/accounts` |

以前的一字母网址（`/t/`、`/r/`、`/p/`、`/m/`、`/m/3d/`、`/s/`、`/d/`、`/u/`、`/a/`）在线上由 nginx 301 永久跳转到新网址（`deploy/nginx/wtwiki-domain.conf`），保留 `?` 参数和 `#` 部分；构建时也在旧网址生成跳转页作为备用，开发服务器同样跳转。对应关系在 `vite.config.ts` 的 `movedPages`。

### 目录

```
pages/        页面入口 HTML，文件夹即网址（Vite 的 root）
src/          页面代码，每个页面一个文件夹；shared/ 为共用组件和样式
  self-host/  自建服务器的网站 API（npm run build:self-host 打包）
Data/         网站数据，原样发布到网站根目录（Vite 的 publicDir）
tools/        数据更新与构建脚本（update-*、build-*、datamine-*）
tests/        单元测试；tests/browser/ 为 Playwright 浏览器测试
docs/         说明文档
  api/        对外接口文档（机器人查询、科技树图片、胜率等）
deploy/       服务器配置参考：nginx/ 与 systemd/
services/     账号服务 wt-accounts（独立 Node 服务）
extensions/   回放授权同步浏览器扩展
db/           SQLite 表结构与迁移（本地黑名单预览与测试）
artifacts/    本地缓存、截图、打包输出和本地凭据（Git 忽略）
dist/         构建输出（Git 忽略）
```

### 构建与检查

```powershell
npm.cmd run build            # 类型检查 + 前端构建，输出 dist/client
npm.cmd run preview          # 预览构建结果 http://127.0.0.1:4173/
npm.cmd test                 # 单元测试
npm.cmd run test:e2e         # 浏览器测试
npm.cmd run build:self-host  # 打包网站 API，输出 artifacts/self-host/server.mjs
```

不要直接双击 HTML，请通过启动脚本或预览命令访问。本地修改需通过网站的发布流程上线。

### 文档

- [网站发布](docs/DEPLOY.md)与[后端自托管](docs/SELF-HOSTING.md)
- [docs/api/](docs/api/README.md)：对外接口文档，全部接口的总览和机器人查询、科技树图片接口说明
- [REPLAYS.md](docs/REPLAYS.md)、[replay-timeline.md](docs/replay-timeline.md)、[REPLAY-AUTO-SORTIES.md](docs/REPLAY-AUTO-SORTIES.md)：回放与战绩
- [DATAMINE.md](docs/DATAMINE.md)：拆包数据；[MISSILES.md](docs/MISSILES.md)：导弹弹道
- [ACCOUNTS.md](docs/ACCOUNTS.md)：账户；[UID-WEB.md](docs/UID-WEB.md)：UID 黑名单
- [CHANGELOG.md](docs/CHANGELOG.md)：10 月 18 日及以前的更新日志，之后的见 https://wtwiki.pw/changelog.md
- [HISTORY.md](docs/HISTORY.md)：早期版本与验证记录（原 README）

## English

[WTWIKI](https://wtwiki.pw) is a community toolkit for War Thunder. The site uses a multi-page Vite and React frontend and a self-hosted Node.js backend.

### December 24, 2026 source snapshot

This branch includes public game tables for **2.63.0.32**, the [chat service](services/chat), a [read-only vehicle API](services/vehicle-api) and [local setup instructions](docs/LOCAL-SERVICES.md). The chat service can answer catalogue questions without cloud credentials. English instructions are included at the end of the setup guide.

### Source and data

This repository includes the website source, build configuration, and data indexes for development. Complete vehicle models, textures, map assets, detailed extracted game data, and historical releases are hosted by the site's data service. For full local model and map support, place the matching resources in `Data/shot/`, `Data/maps/`, and `Data/datamine/`.

### Run locally

Install Node.js 22.12 or later. From the repository root, run the following commands.

```sh
npm ci
npm run dev
```

Open [http://127.0.0.1:5173/](http://127.0.0.1:5173/). On Windows, you can also double-click `启动本地网站.cmd`. It installs missing dependencies with `npm ci` and prints the local URL. Keep the terminal open, and press Ctrl+C to stop the server.

If the default port is already in use, you can choose another port on Windows.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools/start-local.ps1 -Port 5174
```

The tech tree, vehicle details, and ballistics pages use local data in `Data/` and run calculations in the browser. The local Vite server proxies account, blacklist, replay, battle history, and win rate requests to the live site. These requests require an internet connection, and the browser stores the local sign-in state.

### Pages

| Route | Page | Source |
| --- | --- | --- |
| `/` | Home | `src/home` |
| `/tree/` | Tech trees and research planning | `src/tree` |
| `/replays/` | Battle history and replay search | `src/replays` |
| `/player/` | Player vehicle statistics | `src/player` |
| `/winrates/` | Win rates by nation | `src/winrates` |
| `/market/` | Market prices | `src/market` |
| `/missiles/` | Missile ballistics (`?type=agm` for air-to-ground, `?type=sam` for surface-to-air) | `src/missiles` |
| `/missiles/3d/` | 3D missile flight paths | `src/missiles3d` |
| `/models/` | Vehicle models | `src/shot` |
| `/map/` | Battle maps (`?type=air` for Simulator Battles) | `src/maps` |
| `/gamedata/` | Extracted game data | `src/datamine` |
| `/blacklist/` | UID blacklist | `src/uid` |
| `/account/` | Account | `src/accounts` |

Pages share `src/shared/SiteHeader.tsx`. For a new page, add its link, icon, and description to `groups` in `src/shared/SiteNavigation.tsx` to update both desktop and mobile navigation. Legacy routes are mapped in `movedPages` in `vite.config.ts`.

### Repository layout

| Path | Contents |
| --- | --- |
| `pages/` | HTML entry points, organized by route |
| `src/` | Page code, shared components, styles, and the self-hosted API |
| `Data/` | Static assets and development data served from the site root |
| `tools/` | Build and data update scripts |
| `tests/` | Unit tests and Playwright browser tests |
| `docs/` | Project and public API documentation |
| `deploy/` | Server configuration examples |
| `services/` | Standalone Node.js account service |
| `extensions/` | Browser extension for replay authorization sync |
| `db/` | SQLite schema and migrations for local blacklist previews and tests |
| `artifacts/`, `dist/` | Local verification artifacts and build output, ignored by Git |

### Build and test

```sh
npm run build            # Type-check and build the frontend to dist/client
npm run preview          # Serve the build at http://127.0.0.1:4173/
npm test                 # Run unit tests
npm run test:e2e         # Run Playwright browser tests against the build
npm run build:self-host  # Bundle the API to artifacts/self-host/server.mjs
```

Use the development or preview server to open pages locally. Publishing changes to the live website goes through the deployment process.

### Documentation

- [Website deployment](docs/DEPLOY.md) and [backend self-hosting](docs/SELF-HOSTING.md).
- [Public API](docs/api/README.md) covers bot queries, tech tree images, win rates, and other endpoints.
- [Replays](docs/REPLAYS.md), [replay timeline](docs/replay-timeline.md), and [automatic sortie tracking](docs/REPLAY-AUTO-SORTIES.md).
- [Extracted game data](docs/DATAMINE.md) and [missile ballistics](docs/MISSILES.md).
- [Accounts](docs/ACCOUNTS.md) and the [UID blacklist](docs/UID-WEB.md).
- [Changelog archive](docs/CHANGELOG.md), [current changelog](https://wtwiki.pw/changelog.md), and [project history](docs/HISTORY.md).
