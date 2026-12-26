# WTWIKI · 戰爭雷霆工具站

<p align="center">
  <a href="https://wtwikiapp.com/gamedata/"><img src="https://img.shields.io/badge/game%20data-2.63.0.32-4c1?style=flat" alt="game data: 2.63.0.32"></a> <a href="https://wtwikiapp.com"><img src="https://img.shields.io/badge/stack-Vite%20%C2%B7%20React%20%C2%B7%20Node-007ec6?style=flat" alt="stack: Vite · React · Node"></a> <a href="../../LICENSE"><img src="https://img.shields.io/badge/license-MIT-97ca00?style=flat" alt="license: MIT"></a> <a href="https://wtwikiapp.com"><img src="https://img.shields.io/badge/site-wtwikiapp.com-0969da?style=flat" alt="site: wtwikiapp.com"></a> <a href="https://wtwiki.pw"><img src="https://img.shields.io/badge/mirror-wtwiki.pw-2da44e?style=flat" alt="mirror: wtwiki.pw"></a>
</p>

<p align="center">
  <a href="../../README.md"><img src="https://img.shields.io/badge/EN-English-6e7781?style=flat" alt="EN: English"></a>
  <a href="../../docs/readme/README.zh-CN.md"><img src="https://img.shields.io/badge/ZH-%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-6e7781?style=flat" alt="ZH: 简体中文"></a>
  <a href="../../docs/readme/README.zh-TW.md"><img src="https://img.shields.io/badge/TW-%E7%B9%81%E9%AB%94%E4%B8%AD%E6%96%87-d93f0b?style=flat" alt="TW: 繁體中文"></a>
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
  <a href="../../docs/images/mio.png"><img src="../../docs/images/mio.png" width="240" alt="WTWIKI 看板娘澪（Mio）揮手打招呼的全身立繪"></a>
</p>

[WTWIKI](https://wtwikiapp.com)（備用網域 [wtwiki.pw](https://wtwiki.pw)）是一個戰爭雷霆（War Thunder）社群工具站，採用 Vite + React 多頁面前端與自建 Node.js 後端。

## 概覽

本分支包含 **2.63.0.32** 公開遊戲資料、線上[塗裝編輯器](https://wtwikiapp.com/paint/)、[AI 助手服務](../../services/chat)、[唯讀載具 API](../../services/vehicle-api) 及 [本地執行說明](../../docs/LOCAL-SERVICES.md)。助手可在無雲端憑證下回答目錄查詢。

| 用途 | 入口 |
| --- | --- |
| 瀏覽網頁 | 安裝 Node.js 22.12+，執行 `npm ci` 與 `npm run dev` |
| 試用助手 | [無雲端憑證本地啟動](../../docs/LOCAL-SERVICES.md) |
| 查詢載具資料 | [獨立 API](../../services/vehicle-api/server.py) 與 [OpenAPI](../../services/vehicle-api/openapi.json) |
| 修改前端與服務 | [目錄與資料範圍](../../docs/LOCAL-SERVICES.md) |

## 原始碼與資料

本儲存庫包含網站原始碼、建置設定與開發用資料索引。完整載具模型、貼圖、地圖資源、拆包明細及歷史發布檔由站點資料服務託管。本地如需完整功能，請將對應資源放入 `Data/shot/`、`Data/maps/` 與 `Data/datamine/`。

## 本地執行

安裝 Node.js 22.12 以上版本，在儲存庫根目錄執行：

```sh
npm ci
npm run dev
```

開啟 [http://127.0.0.1:5173/](http://127.0.0.1:5173/)。Windows 上也可雙擊根目錄的 `.cmd` 啟動腳本，按 `Ctrl+C` 停止。

若預設連接埠被佔用，可在 Windows 指定其他連接埠：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools/start-local.ps1 -Port 5174
```

科技樹、載具資料與彈道計算使用 `Data/` 本地資料並於瀏覽器完成；帳號、黑名單、重播、戰績與勝率 API 會代理至線上站點。儲存庫不包含任何伺服器密碼、資料庫憑證或 Cookie。

## 頁面

| 路徑 | 頁面 | 原始碼 |
| --- | --- | --- |
| `/` | 首頁 | `src/home` |
| `/tree/` | 科技樹與研發規劃 | `src/tree` |
| `/replays/` | 戰績查詢與重播 | `src/replays` |
| `/player/` | 玩家載具數據 | `src/player` |
| `/winrates/` | 系別勝率 | `src/winrates` |
| `/market/` | 市場行情 | `src/market` |
| `/missiles/` | 飛彈彈道（`?type=agm` / `?type=sam`） | `src/missiles` |
| `/missiles/3d/` | 3D 飛彈彈道 | `src/missiles3d` |
| `/models/` | 載具模型 | `src/shot` |
| `/paint/` | 線上塗裝編輯器 | `src/paint` |
| `/map/` | 戰場地圖（`?type=air`） | `src/maps` |
| `/gamedata/` | 拆包資料 | `src/datamine` |
| `/blacklist/` | UID 黑名單 | `src/uid` |
| `/account/` | 帳戶 | `src/accounts` |
| `/feedback/` | 回饋 | `src/feedback` |

## 建置與測試

```sh
npm run build            # Type-check and build to dist/client
npm run preview          # Preview at http://127.0.0.1:4173/
npm run preview:paint    # Preview the skin painter locally
npm test                 # Unit tests
npm run test:e2e         # Playwright browser tests
npm run build:self-host  # Bundle backend API to artifacts/self-host/server.mjs
```

## 文件

- [Deploy](../../docs/DEPLOY.md) · [Self-hosting](../../docs/SELF-HOSTING.md) · [Local services](../../docs/LOCAL-SERVICES.md)
- [Public API](../../docs/api/README.md) · [Replays](../../docs/REPLAYS.md) · [Replay timeline](../../docs/replay-timeline.md)
- [Datamine](../../docs/DATAMINE.md) · [Missiles](../../docs/MISSILES.md) · [Accounts](../../docs/ACCOUNTS.md) · [UID blacklist](../../docs/UID-WEB.md)
- [Changelog archive](../../docs/CHANGELOG.md) · [Live changelog](https://wtwiki.pw/changelog.md) · [History](../../docs/HISTORY.md)

> 詳細說明文件位於 `docs/` 目錄（目前主要為簡體中文）。
