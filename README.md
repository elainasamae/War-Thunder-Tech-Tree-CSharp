# WTWIKI 战争雷霆中文工具站（本地项目）

https://wtwiki.pw 的源码和数据。前端是 Vite + React 多页面网站，后端是部署在自建服务器上的 Node 服务。

## 获取源码

此分支包含网站源码、构建配置和开发用数据索引。完整车辆模型、贴图、地图资源、拆包明细和历史发布文件由网站数据服务保存。本地若需完整的模型与地图功能，请将对应版本的资源放入 `Data/shot/`、`Data/maps/` 和 `Data/datamine/`。

## 启动

双击根目录的 **启动本地网站.cmd**，等待终端显示地址，再打开 **http://127.0.0.1:5173/**。

保持启动窗口开启，按 Ctrl+C 停止。也可在当前目录执行：

```powershell
npm.cmd run dev
```

需要 Node.js 22.12 或更高版本，缺少依赖时启动脚本自动执行 npm ci。端口占用时使用：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools/start-local.ps1 -Port 5174
```

科技树、载具资料和弹道参数使用 Data 里的本地数据，计算在浏览器完成。账号、黑名单、回放、战绩和胜率接口由 Vite 代理到 **https://wtwiki.pw**，需要联网，登录状态由本地浏览器保存。项目目录不包含服务器密码、数据库密码或官网 Cookie。

## 页面

`pages/` 里每个文件夹就是同名网址的页面入口，页面代码在 `src/` 的对应文件夹。

所有页面共用 `src/shared/SiteHeader.tsx`。顶部导航按「载具资料」「战绩查询」「作战工具」分组，首页、市场行情和账户保留直接入口。新增功能时，在 `src/shared/SiteNavigation.tsx` 的 `groups` 中加入对应分类的链接、图标和说明，桌面下拉菜单与手机分组面板会同步更新。

| 网址 | 页面 | 代码 |
| --- | --- | --- |
| `/` | 首页 | `src/home` |
| `/tree/` | 科技树与研发规划 | `src/tree` |
| `/replays/` | 战绩查询与战斗回放 | `src/replays` |
| `/player/` | 玩家载具数据 | `src/player` |
| `/winrates/` | 系别胜率 | `src/winrates` |
| `/missiles/` | 导弹弹道（`?type=agm` 空对地，`?type=sam` 地对空） | `src/missiles` |
| `/missiles/3d/` | 三维导弹弹道 | `src/missiles3d` |
| `/models/` | 载具模型 | `src/shot` |
| `/map/` | 战场地图（`?type=air` 全真空战） | `src/maps` |
| `/gamedata/` | 拆包数据 | `src/datamine` |
| `/blacklist/` | UID 黑名单 | `src/uid` |
| `/account/` | 账户 | `src/accounts` |

以前的一字母网址（`/t/`、`/r/`、`/p/`、`/m/`、`/m/3d/`、`/s/`、`/d/`、`/u/`、`/a/`）在线上由 nginx 301 永久跳转到新网址（`deploy/nginx/wtwiki-domain.conf`），保留 `?` 参数和 `#` 部分；构建时也在旧网址生成跳转页作为备用，开发服务器同样跳转。对应关系在 `vite.config.ts` 的 `movedPages`。

## 目录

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

## 构建与检查

```powershell
npm.cmd run build            # 类型检查 + 前端构建，输出 dist/client
npm.cmd run preview          # 预览构建结果 http://127.0.0.1:4173/
npm.cmd test                 # 单元测试
npm.cmd run test:e2e         # 浏览器测试
npm.cmd run build:self-host  # 打包网站 API，输出 artifacts/self-host/server.mjs
```

不要直接双击 HTML，请通过启动脚本或预览命令访问。本地修改需通过网站的发布流程上线。

## 文档

- [docs/api/](docs/api/README.md)：对外接口文档，全部接口的总览和机器人查询、科技树图片接口说明
- [REPLAYS.md](docs/REPLAYS.md)、[replay-timeline.md](docs/replay-timeline.md)、[REPLAY-AUTO-SORTIES.md](docs/REPLAY-AUTO-SORTIES.md)：回放与战绩
- [DATAMINE.md](docs/DATAMINE.md)：拆包数据；[MISSILES.md](docs/MISSILES.md)：导弹弹道
- [ACCOUNTS.md](docs/ACCOUNTS.md)：账户；[UID-WEB.md](docs/UID-WEB.md)：UID 黑名单
- [CHANGELOG.md](docs/CHANGELOG.md)：10 月 18 日及以前的更新日志，之后的见 https://wtwiki.pw/changelog.md
- [HISTORY.md](docs/HISTORY.md)：早期版本与验证记录（原 README）
