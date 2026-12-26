# 独立服务器入口

2026-10-08 导引头距离：补充电视／红外制导挂载及陆战弹药的“锁定距离”“动目标锁定距离”，区分导引头上限、地面目标识别基准和发射距离；保留数据来源，实际锁定受目标特征、天气及遮挡影响。运行 `node tools/update-loadout-seeker-ranges.mjs` 可从本站拆包版本重新生成，再构建单车详情。已覆盖 142 辆载具的 303 条挂载及 14 条陆战弹药。

2026-10-08 挂载投放速度：从本站固定版本的载具拆包数据读取 `machLimit`，在挂载表格和详情合并显示“投放极速”。同一挂载已知数值一致时，对其全部可用挂点统一显示该值；不同数值保留挂点区别，完全无数据仍显示“—”。已补充 364 辆载具、3506 条挂载记录。更新拆包数据后运行 `node tools/update-loadout-release-limits.mjs`，再构建生成对应单车详情。

2026-10-08 科技树详情加载优化：挂载、弹药、辅助设备和技术参数按单辆载具生成 JSON，版本号随数据内容变化；Nginx 直接提供预压缩文件，并缓存带版本号的详情和带内容哈希的挂载图标。373 个外部挂载图标已缓存到本站。F-15E 挂载由约 9.8 MB 全量索引改为约 30 KB 单车数据，武器和挂点完整保留。构建和本地启动自动运行 `tools/prepare-vehicle-details.mjs`；更新图标时显式运行 `node tools/cache-weapon-icons.mjs`。不增加每次详情读取的 MySQL 查询。

独立网址：`https://wtwiki.pw/`。网站页面、数据和 API 均由用户自己的服务器提供，不转发到 `chatgpt.site`。原 Sites 地址可能在 Worker 运行前直接返回静态页面，所以全部 HTML 入口先加载 `legacy-redirect.js`，只对旧域名进行页面跳转，保留路径、查询参数及片段；服务器和本地预览不跳转。Worker 仍对收到的 HTML 请求返回 302。被平台拦截的访客无法接收页面或跳转，应直接使用服务器地址。

科技树、黑名单、导弹弹道、三维弹道、回放和账户路径与原来一致。账户、权限、登录会话共用现有 MySQL。网站新增黑名单保存到同一 MySQL 的 `blacklist_players`，迁移时先导出原 D1 公开记录，原 D1 保留存档。旧页面中仍停留的添加请求会明确提示新入口，避免迁移后写入旧库。

静态页面 `/var/www/war-thunder-tech-tree/current` 指向独立发布目录；Nginx 在标准 443 端口提供域名 HTTPS，80、www 和旧 IP 9443 页面跳转到主域名并保留路径。DNS 使用仅 DNS 解析，直接连接独立服务器。443 TCP 按 TLS SNI 分流：wtwiki.pw / www.wtwiki.pw 进入本机网站监听，其他连接进入原 Trojan 服务；443 UDP 仍由原 Hysteria2 服务提供。网站转发携带 PROXY 协议并只信任本机转发地址，保留客户端 IP。域名证书由现有续期任务自动续期。

`wt-site.service` 在 `127.0.0.1:3108` 运行独立 API，复用原有回放与权限校验代码；账号接口由本机 `wt-accounts` 提供。配置 `/etc/wt-site.env` 仅 root 可读，含官方回放登录态。数据库只监听本机，不公开给浏览器。账号会话 Cookie 绑定当前访问主机，第一次打开新入口需要重新登录；用户数据和原密码保持有效。

正式站账户入口使用以下配置。Nginx 需保留请求的 `Host`。每个入口只接受从自身页面提交的账户操作，登录状态按主机隔离。`www.wtwiki.pw` 继续跳转至 `wtwiki.pw`。

```ini
PUBLIC_ORIGIN=https://wtwikiapp.com
PUBLIC_ORIGIN_ALIASES=https://www.wtwikiapp.com,https://wtwiki.pw,https://wtwiki.loc.cc
```

构建：`npm run build` 和 `npm run build:self-host`。第二项生成 `artifacts/self-host/server.mjs`，部署时复制到账号服务目录并使用其 MySQL 依赖；Node 输出不打包到 Sites 中。运行账号保持现有 SELECT、INSERT、UPDATE、DELETE 权限，建表迁移使用维护账号。

回放授权持久文件位于 `/var/lib/wt-site/replay-session.json`，部署前创建 wtaccounts 属主的 0700 目录，服务通过 `ReadWritePaths=/var/lib/wt-site` 获得该目录写入权限。每个发布版本复用此路径，禁止复制到网站根目录。固定 admin 在账户页验证/更新专用账号授权，见 [回放说明](REPLAYS.md)。

已移除科技树对 Google Fonts 的实时请求，字体与页面一起提供。官网载具图片、GitHub 公开名单及第三方申请邮件仍各自由原提供方提供；公开名单有本地快照回退。具体中国网络能否访问新入口需要客户实际测试，部署成功不能代替中国三网验证。

2026-10-03 独立部署验证：HTTPS 科技树、原管理员登录、黑名单添加权限、导弹和三维页面、移动端账户布局通过浏览器检查；HTTP 入口返回保留路径的 302。迁移前原 Sites 查询和新入口查询均返回 `AUTH_EXPIRED`，回放需要维护者更新官网登录态，不能将此状态视为成功返回回放。

2026-10-03 域名迁移：正式入口 https://wtwiki.pw/；回放同步助手 1.0.1 改用此域名，旧版已连接助手的 API 仍兼容，重新配对需下载并加载新版。
回放接口网关等待时间：`location = /api/replays` 单独设置 `proxy_read_timeout 75s`，大于时间线服务的 65 秒读取上限以及战绩查询的 45 秒上限。原先通用 `/api/` 的 25 秒等待会提前返回 HTML 504 页，导致 Safari 的 `Response.json()` 报 `The string did not match the expected pattern.`。账户、授权及其他接口继续使用原来的等待设置。修改 nginx 配置前保留备份，`nginx -t` 成功后 reload。

前端回放查询与详细战绩统一检查 HTTP 状态和 JSON 内容类型；HTML 超时页显示中文超时信息，原有 JSON 登录过期/繁忙提示保持可见，并保留重试功能。

## Node.js 版本

服务器上的 Node.js 用官网发布的 Linux 版（2026-10-22 起为 26.12.1），解压在 `/opt/node-v<版本>-linux-x64`，`/opt/node` 指向当前版本；`/usr/bin/node`、`npm`、`npx` 是指向 `/opt/node/bin/` 的链接，所有服务和定时任务都通过 `/usr/bin/node` 运行。系统仓库的 nodejs 包已卸载（版本落后于安全修复），不要再用 dnf 安装，否则会改回 `/usr/bin/node`。官方版需要系统库 `libatomic`（已安装）。

升级：从 https://nodejs.org/dist/ 下载新版本的 `node-v<版本>-linux-x64.tar.xz` 和 `SHASUMS256.txt`，核对 SHA256 后解压到 `/opt`，用新版本对 `/opt/wt-accounts/app/site-server.mjs` 等脚本执行 `node --check`，再把 `/opt/node` 指向新目录，重启 `wt-accounts.service` 和 `wt-site.service`。旧目录保留到确认无误后再删除，回滚只需改回链接并重启。

## 回放下载服务器（2026-11-20 迁至东京）

回放文件（`*.wrpl`）的下载和解析放在单独的服务器 34.84.135.50（Google Cloud 东京，Rocky Linux 10）上做，主站 64.83.49.96 只取官网的回放详情（带登录），把详情交给下载服务器，拿回读出的结果。用到它的有：系别胜率（`readBattleTeams`）、地图分房采样和战绩查询（`readBattlePerformance`）、战斗时间线（`readBattleTimeline`，接口 `/timeline`）和地图回放轨迹（`/api/replays/track`，接口 `/tracks` 以 NDJSON 逐段回传进度）。轨迹不需要官网详情，只把回放编号交给下载服务器。

- 代码：`src/self-host/replay-worker.ts`（下载服务器）、`src/self-host/replay-worker-client.ts`（主站客户端），`src/replays/performance.ts` 里的 `useRemoteReplayReader`。`npm run build:self-host` 同时生成 `artifacts/self-host/replay-worker.mjs`。
- 下载服务器：`/opt/wt-replay-worker/replay-worker.mjs`，`wt-replay-worker.service`（用户 wtreplay，只监听 127.0.0.1:3120），令牌在 `/etc/wt-replay-worker.env`；每天下载量记在 `/var/lib/wt-replay-worker/usage.json`（按 CET 分日，`GET /status` 也能看）。它只会请求公开的回放文件地址，拿不到登录信息。两个服务都使用已校验的 Node 26.12.1，路径为 `/opt/node-v26.12.1-linux-x64/bin/node`。
- 主站的 `wt-replay-tunnel.service` 通过 `40-tokyo.conf` 将本机的 `3120` 和 `3121` 转发到东京服务器的同名环回端口。`wttunnel` 的公钥仅允许转发到这两个端口。东京主机公钥固定在 `/var/lib/wt-replay-tunnel/known_hosts.tokyo-20261120`。
- 每日备份使用专用账号 `wtbackup@34.84.135.50`。授权命令仅接受 `worker` 和 `worker-data` 两种快照。更新 `tools/backup/site-snapshot.py` 或 `data-snapshot.py` 的 worker 打包逻辑时，同步更新东京的 `/usr/local/libexec/wtwiki-worker-backup/`。
- 主站配置：`/etc/wt-site.env` 里的 `REPLAY_WORKER_URL=http://127.0.0.1:3120` 和 `REPLAY_WORKER_TOKEN`（与下载服务器同一个令牌）。去掉这两项并重启 wt-site，就回到主站自己下载。
- 下载服务器连不上时，主站自动改为自己下载（受每日 10 GB 回放下载上限约束），一分钟后再试下载服务器。
- 更新下载服务器：上传新的 `replay-worker.mjs`（先 `node --check`），然后 `systemctl restart wt-replay-worker`。
- 回放原文件（2026-11-07 起）：下载服务器把读到的每场回放的完整原文件存在 `/var/lib/wt-replay-worker/replays/<会话十六进制>/<NNNN>.wrpl`（`src/self-host/replay-store.ts`）。每个分段整段下载一次，之后从硬盘读取，Range 请求也从硬盘响应。一场读完后，后台把它还没读到的分段补齐，保证存下的回放是完整的。可用空间少于硬盘的 20%（且至少 3 GB）时，先删最早存下的回放；正在读取或还在补分段的回放不会被删，也就是统计完才删。`GET /status` 的 `store` 一项显示已存场数、补分段队列和剩余空间。

## 数据库备份（2026-11-07）

主站 64.83.49.96 每天 00:00 CET（北京时间 7:00，欧洲夏令时期间 6:00）由 `wt-mysql-backup.timer` 运行 `/usr/local/sbin/wt-mysql-backup`：以 root 通过本机 socket 登录（不用密码文件），用 `mysqldump --single-transaction` 导出全部业务库（目前只有 `wt_accounts`），gzip 后存到 `/var/backups/wt-mysql/`（目录 700），保留最近 14 份；可用空间不足 2 GB 时不备份并报错。

恢复：`gunzip -c /var/backups/wt-mysql/wt-mysql-<时间>.sql.gz | mysql --no-defaults -uroot`（会重建 `wt_accounts`，先停 `wt-site`/`wt-accounts`）。备份只在本机，不防整台服务器损坏。

## 网站的“一天”：CET 0:00（2026-11-07 起）

网站所有按天、按月的划分都从 CET（中欧时间，夏季为 CEST，即 `Europe/Berlin`）0:00 开始：主站回放下载预算（`/opt/wt-accounts/app/replay-budget.mjs`，状态文件 `timezone: Europe/Berlin`）、下载服务器的每日流量统计、系别胜率的月份（此前为伦敦时间）、更新日志的日期、datamine 发布目录名、接口生成的科技树图片上的日期。代码里统一用 `src/shared/cet-day.ts`。页面上显示给用户的时间（战绩回放的对局时间、日期筛选“今天 / 近 3 天”等）按用户设备所在时区显示，不用 CET。

主站的定时任务都按 CET 时间触发（`OnCalendar=… Europe/Berlin`，服务器系统时区仍为 Asia/Shanghai，日志显示北京时间）：数据库备份 00:00、战队全量 周日 01:00、证书续期 03:00/15:00、战队每日 04:10、datamine 更新 05:30、更新日志 06:30 与 23:55、旧版本清理 07:10。改动前的 timer 文件备份在 `/root/wt-backups/20261107-cet-timers/`。


## 下载出口扩展（2026-11-11 苏黎世部署记录）

2026-11-20 起，回放服务和下载代理均在东京运行。以下保留苏黎世时期的部署、验证结果和回滚路径。

本节扩展上面的回放下载架构，不替换原有回放 worker。64.83.49.96 继续作为网站访问入口；以下服务器端 Node 下载业务优先经受限 SSH 通道从 16.18.177.78 访问源站，16 不可用时由 64 直接下载，恢复后自动回到 16。

### 已部署范围与文件

- 源码位于 `tools/download-routing/`：`policy.mjs` 定义精确源站白名单与公共 IPv4 校验，`connect-proxy.mjs` 提供 CONNECT 隧道，`routed-fetch.mjs` 实现重试与恢复，`preload.mjs` 包装 Node 全局 fetch。部署记录、校验值与本地测试结果位于 `artifacts/download-routing-20261111/`。
- 16：`/opt/wt-download-proxy/{connect-proxy,policy}.mjs`，服务 `wt-download-proxy.service`，仅监听 `127.0.0.1:3121`，使用 DynamicUser，内存上限 128M。
- 64：`/opt/wt-download-routing/`，依赖固定为 `undici@8.12.4`，安装时核对 npm 官方 registry 完整性值。
- 原 `wt-replay-tunnel.service` 通过 `30-download-proxy.conf` 新增本地 `127.0.0.1:3121` 到 16 同端口的转发。原回放 `3120` 转发及 wttunnel 的 `permitopen="127.0.0.1:3120"` 保留，仅增加 `3121` 目标权限。
- `wt-site.service`、`wt-datamine-update.service`、`wt-squadrons-daily.service`、`wt-squadrons-full.service` 使用 `60-download-routing.conf` 设置 NODE_OPTIONS 预加载模块；既有启动参数和回放预算预加载保留。部署只重启 wt-site 和现有隧道；定时器计划不变，也未强制触发完整 datamine 或战队同步。
- 浏览器直接请求的外部资源、CPA/VPN、未加载此模块的手动 Node 命令及其他 HTTP 客户端不属于此次迁移范围。原回放 worker、3120 通道及每天 10 GB 回退预算保持不变。

### 失败回退、恢复和安全边界

GET/HEAD 优先使用 16。连接、代理或响应头失败，以及 HTTP 403、408、429、5xx，会回退到 64。主通道响应头等待上限为 3.5 秒，回退通道为 20 秒，均受调用方原有 AbortSignal 约束；收到响应头后清除该阶段计时，不用短响应头超时截断正常的大文件流。每个源站失败后进入 15 秒冷却，随后自动重新尝试主通道。

POST 不做任意重放。仅允许已检查的小型只读请求：市场 `/web` 的 `cln_market_info`、`cln_market_search` 表单，以及 `https://warthunder.com/en/api/replay` 的已知 JSON 查询结构。未知操作或任意流式请求体只发送一次。响应体读取出错时，无论是否已交付部分字节，都向调用方报告错误并打开该源站的故障回退状态；由应用下一次重试走 64，不拼接不同响应的字节。调用方主动取消不会自动重试。

CONNECT 只允许精确白名单域名的 TLS 443 端口，拒绝私网、环回、元数据地址和非法 DNS 结果；解析后使用已校验的数字地址连接，防止第二次解析产生 DNS 重绑定。IPv6 出站暂不启用。初始本地账户请求继续直连本机，不经下载代理；源站跳转逐跳校验，不能跳转到内部账户服务或未知外部域名。

代理不解密 TLS，不读取或记录登录 Cookie、令牌、请求体、URL 路径或查询参数。日志仅包含源站主机名、状态、路由及流量计数。此次部署与验证未读取或输出登录秘密。代理未新增公网监听或共享令牌，信任边界为两端环回监听和已有受限、经认证的 SSH 通道；能够访问服务器环回端口的本机进程仍在该信任范围内。

### 部署验证与回滚资料

部署协调任务确认四个已复制模块与本地 SHA256SUMS 一致。本地 Node 26.12.1 测试 14 项全部通过。实际同进程测试验证：正常时出口为 16.18.177.78，仅停止新代理后出口变为 64.83.49.96，重启代理后回到 16；24 次测试结束时主通道字节数 221、回退字节数 84、恢复计数 2。

临时出口验证域名 `checkip.amazonaws.com` 已从有效白名单移除，之后 CONNECT 返回 403。上线后 wt-site 的一个 60 秒统计窗口为：主通道 36 次、回退 0 次、本地 5 次、阻止 0 次、主通道失败 0 次、主通道响应体 1,353,412 字节、响应体错误 0 次。

公开首页、回放、市场、游戏数据、地图评分和系别胜率页面均返回 200。源站探测中 GitHub API、raw 版本、Wiki、战队页和科技树 PNG 均经 16 返回 200，回放 Range 返回 206 和 128 字节；服务自动工作中的已认证市场和官方回放列表请求也经主通道返回 200。未执行完整定时 datamine/战队任务，不将这些探测等同于完整同步成功。

回滚资料保留于 16 的 `/var/backups/wt-download-routing-20261111T055126Z`（原 authorized_keys）和 64 的 `/root/wt-backups/download-routing-20261111T055216Z`（原服务单元）。回滚应仅撤销本次 3121 和下载预加载增量，保留原 3120 回放通道；按相应备份恢复后再重载受影响的服务。此次未删除旧发布目录。

