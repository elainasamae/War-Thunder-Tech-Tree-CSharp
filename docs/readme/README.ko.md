# WTWIKI · War Thunder 툴킷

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
  <a href="../../docs/readme/README.ja.md"><img src="https://img.shields.io/badge/JA-%E6%97%A5%E6%9C%AC%E8%AA%9E-6e7781?style=flat" alt="JA: 日本語"></a>
  <a href="../../docs/readme/README.ko.md"><img src="https://img.shields.io/badge/KO-%ED%95%9C%EA%B5%AD%EC%96%B4-0e8a16?style=flat" alt="KO: 한국어"></a>
</p>

<p align="center">
  <a href="../../docs/images/mio.png"><img src="../../docs/images/mio.png" width="240" alt="WTWIKI 마스코트 미오(Mio) 일러스트"></a>
</p>

[WTWIKI](https://wtwikiapp.com)([wtwiki.pw](https://wtwiki.pw) 에서도 접속 가능)는 Vite + React 멀티 페이지 프론트엔드와 셀프 호스팅 Node.js 백엔드로 구성된 War Thunder 커뮤니티 도구입니다.

## 개요

이 브랜치는 **2.63.0.32** 공개 데이터, 온라인 [스킨 에디터](https://wtwikiapp.com/paint/), [채팅 서비스](../../services/chat), [읽기 전용 장비 API](../../services/vehicle-api), [로컬 실행 안내](../../docs/LOCAL-SERVICES.md)를 포함합니다.

| 용도 | 바로가기 |
| --- | --- |
| 웹 앱 실행 | Node.js 22.12+ 설치 후 `npm ci`, `npm run dev` 실행 |
| 어시스턴트 체험 | [클라우드 인증 없이 로컬 실행](../../docs/LOCAL-SERVICES.md) |
| 장비 데이터 조회 | [독립 API](../../services/vehicle-api/server.py) 및 [OpenAPI](../../services/vehicle-api/openapi.json) |
| 프론트엔드·서비스 개발 | [디렉터리 및 데이터 범위](../../docs/LOCAL-SERVICES.md) |

## 소스 및 데이터

이 저장소에는 사이트 소스, 빌드 설정 및 개발용 인덱스가 포함되어 있습니다. 전체 3D 모델, 텍스처, 지도 및 상세 추출 데이터는 데이터 서버에서 제공합니다. 로컬에서 전체 기능을 쓰려면 `Data/shot/`, `Data/maps/`, `Data/datamine/`에 배치하세요.

## 로컬 실행

Node.js 22.12 이상을 설치한 뒤 저장소 루트에서 실행합니다:

```sh
npm ci
npm run dev
```

[http://127.0.0.1:5173/](http://127.0.0.1:5173/)를 엽니다. Windows에서는 루트의 `.cmd` 실행 스크립트를 더블 클릭해도 됩니다. `Ctrl+C`로 중지합니다.

기본 포트가 사용 중이라면 Windows에서 다른 포트를 지정할 수 있습니다:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools/start-local.ps1 -Port 5174
```

테크트리·장비 정보·탄도 계산은 `Data/`의 로컬 데이터를 사용합니다. 계정·블랙리스트·리플레이·전적 API는 운영 사이트로 프록시됩니다. 비밀번호나 쿠키는 저장소에 포함되지 않습니다.

## 페이지

| 경로 | 페이지 | 소스 |
| --- | --- | --- |
| `/` | 홈 | `src/home` |
| `/tree/` | 테크트리 및 연구 계획 | `src/tree` |
| `/replays/` | 전적 및 리플레이 | `src/replays` |
| `/player/` | 플레이어 장비 통계 | `src/player` |
| `/winrates/` | 국가별 승률 | `src/winrates` |
| `/market/` | 마켓 시세 | `src/market` |
| `/missiles/` | 미사일 탄도 (`?type=agm` / `?type=sam`) | `src/missiles` |
| `/missiles/3d/` | 3D 미사일 궤적 | `src/missiles3d` |
| `/models/` | 장비 모델 | `src/shot` |
| `/paint/` | 온라인 스킨 에디터 | `src/paint` |
| `/map/` | 전장 지도 (`?type=air`) | `src/maps` |
| `/gamedata/` | 추출 게임 데이터 | `src/datamine` |
| `/blacklist/` | UID 블랙리스트 | `src/uid` |
| `/account/` | 계정 | `src/accounts` |
| `/feedback/` | 피드백 | `src/feedback` |

## 빌드 및 테스트

```sh
npm run build            # Type-check and build to dist/client
npm run preview          # Preview at http://127.0.0.1:4173/
npm run preview:paint    # Preview the skin painter locally
npm test                 # Unit tests
npm run test:e2e         # Playwright browser tests
npm run build:self-host  # Bundle backend API to artifacts/self-host/server.mjs
```

## 문서

- [Deploy](../../docs/DEPLOY.md) · [Self-hosting](../../docs/SELF-HOSTING.md) · [Local services](../../docs/LOCAL-SERVICES.md)
- [Public API](../../docs/api/README.md) · [Replays](../../docs/REPLAYS.md) · [Replay timeline](../../docs/replay-timeline.md)
- [Datamine](../../docs/DATAMINE.md) · [Missiles](../../docs/MISSILES.md) · [Accounts](../../docs/ACCOUNTS.md) · [UID blacklist](../../docs/UID-WEB.md)
- [Changelog archive](../../docs/CHANGELOG.md) · [Live changelog](https://wtwiki.pw/changelog.md) · [History](../../docs/HISTORY.md)

> 참고: `docs/` 아래의 상세 문서는 현재 주로 중국어로 관리되고 있습니다.
