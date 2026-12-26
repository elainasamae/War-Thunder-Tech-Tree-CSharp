# WTWIKI · War Thunder ツールキット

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
  <a href="../../docs/readme/README.pl.md"><img src="https://img.shields.io/badge/PL-Polski-6e7781?style=flat" alt="PL: Polski"></a>
  <a href="../../docs/readme/README.ja.md"><img src="https://img.shields.io/badge/JA-%E6%97%A5%E6%9C%AC%E8%AA%9E-bc4c00?style=flat" alt="JA: 日本語"></a>
  <a href="../../docs/readme/README.ko.md"><img src="https://img.shields.io/badge/KO-%ED%95%9C%EA%B5%AD%EC%96%B4-6e7781?style=flat" alt="KO: 한국어"></a>
</p>

<p align="center">
  <a href="../../docs/images/mio.png"><img src="../../docs/images/mio.png" width="240" alt="WTWIKI のマスコット澪（Mio）のイラスト"></a>
</p>

[WTWIKI](https://wtwikiapp.com)（[wtwiki.pw](https://wtwiki.pw) でも利用可能）は、Vite + React のマルチページフロントエンドとセルフホスト Node.js バックエンドによる War Thunder コミュニティツールです。

## 概要

このブランチには **2.63.0.32** の公開データ、オンライン[スキンエディタ](https://wtwikiapp.com/paint/)、[チャットサービス](../../services/chat)、[読み取り専用車両 API](../../services/vehicle-api)、[ローカル起動ガイド](../../docs/LOCAL-SERVICES.md) が含まれます。

| 用途 | 入口 |
| --- | --- |
| Web アプリを開く | Node.js 22.12+ を導入後、`npm ci` と `npm run dev` を実行 |
| アシスタントを試す | [クラウド認証なしで起動](../../docs/LOCAL-SERVICES.md) |
| 車両データを照会 | [独立 API](../../services/vehicle-api/server.py) と [OpenAPI](../../services/vehicle-api/openapi.json) |
| フロント・サービス開発 | [ディレクトリとデータ範囲](../../docs/LOCAL-SERVICES.md) |

## ソースとデータ

本リポジトリにはソースコード、ビルド設定、開発用インデックスが含まれます。完全な 3D モデル・テクスチャ・マップ・詳細抽出データはデータサーバー側で配信しています。ローカルで完全表示する場合は `Data/shot/`、`Data/maps/`、`Data/datamine/` に配置してください。

## ローカル実行

Node.js 22.12 以上をインストールし、ルートディレクトリで実行します：

```sh
npm ci
npm run dev
```

[http://127.0.0.1:5173/](http://127.0.0.1:5173/) を開きます。Windows ではルート直下の `.cmd` 起動スクリプトも使えます。停止は `Ctrl+C` です。

ポートが使用中の場合は Windows で別ポートを指定できます：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools/start-local.ps1 -Port 5174
```

技術ツリー・車両情報・弾道計算は `Data/` のローカルデータで動作します。アカウント・ブラックリスト・リプレイ・戦績 API は本番サイトへプロキシされます。パスワードや Cookie は含まれていません。

## ページ

| パス | ページ | ソース |
| --- | --- | --- |
| `/` | ホーム | `src/home` |
| `/tree/` | 技術ツリー・開発計画 | `src/tree` |
| `/replays/` | 戦績・リプレイ検索 | `src/replays` |
| `/player/` | プレイヤー車両統計 | `src/player` |
| `/winrates/` | 国家別勝率 | `src/winrates` |
| `/market/` | マーケット相場 | `src/market` |
| `/missiles/` | ミサイル弾道（`?type=agm` / `?type=sam`） | `src/missiles` |
| `/missiles/3d/` | 3D ミサイル弾道 | `src/missiles3d` |
| `/models/` | 車両モデル | `src/shot` |
| `/paint/` | スキンエディタ | `src/paint` |
| `/map/` | マップ（`?type=air`） | `src/maps` |
| `/gamedata/` | 抽出ゲームデータ | `src/datamine` |
| `/blacklist/` | UID ブラックリスト | `src/uid` |
| `/account/` | アカウント | `src/accounts` |
| `/feedback/` | フィードバック | `src/feedback` |

## ビルドとテスト

```sh
npm run build            # Type-check and build to dist/client
npm run preview          # Preview at http://127.0.0.1:4173/
npm run preview:paint    # Preview the skin painter locally
npm test                 # Unit tests
npm run test:e2e         # Playwright browser tests
npm run build:self-host  # Bundle backend API to artifacts/self-host/server.mjs
```

## ドキュメント

- [Deploy](../../docs/DEPLOY.md) · [Self-hosting](../../docs/SELF-HOSTING.md) · [Local services](../../docs/LOCAL-SERVICES.md)
- [Public API](../../docs/api/README.md) · [Replays](../../docs/REPLAYS.md) · [Replay timeline](../../docs/replay-timeline.md)
- [Datamine](../../docs/DATAMINE.md) · [Missiles](../../docs/MISSILES.md) · [Accounts](../../docs/ACCOUNTS.md) · [UID blacklist](../../docs/UID-WEB.md)
- [Changelog archive](../../docs/CHANGELOG.md) · [Live changelog](https://wtwiki.pw/changelog.md) · [History](../../docs/HISTORY.md)

> 注：`docs/` 配下の詳細ドキュメントは現在主に中国語で管理されています。
