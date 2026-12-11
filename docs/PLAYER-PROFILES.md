# 官网公开玩家资料

`GET /api/player-profile?nickname=<完整昵称>` 返回官网玩家页的公开头像、等级、联队标签/名称/链接和采集时间。昵称必须保留大小写，官方存在仅大小写不同的独立账号。本站的 API 密钥网关同样适用。

来源：`https://warthunder.com/zh/community/userinfo/?nick=...`。2026-11-11 已用浏览器核对 `popPower`（有联队）与 `OnTheRocks`（无联队）页面。仅解析 `user-profile__data-list` 身份区及头像，不读取账号 Token、浏览器 Cookie、封禁信息或私有字段。该页面不提供稳定 UID，不可用作账号归属验证。

成功：HTTP 200，`{ status: "available", profile: { nickname, avatarUrl, level, squadron, sourceUrl, fetchedAt } }`。`squadron` 有 `tag`、`name`、`url`；未显示为 null。联队名称来自官方联队链接的可读路径，不发出额外联队查询。头像仅允许 HTTPS `avatars.warthunder.com/img/`，联队链接仅允许官方域名。

失败：HTTP 503，`{ status: "unavailable", profile: null, error: "..." }`。验证页、登录要求、403、404、超时、结构变化及昵称不符均视为暂不可用，不能推断玩家不存在。无凭据抓取遇到官网验证就停止，不重用浏览器会话或尝试绕过。

服务端按精确昵称缓存成功 1 小时、失败 2 分钟，最多 1000 项；并发上限 4，同一请求合并。每次读取限时 8 秒、1 MB，不跟随重定向。不做后台批量抓取或额外持久化。当前头像通过官方图片 URL 展示，并设置 `referrerPolicy="no-referrer"`。

`/replays/` 与 `/player/` 单独请求该接口，不阻塞战绩。资料卡展示来源与最近同步时间，旧昵称请求会取消；失败保留官网入口，头像载入失败显示默认图标。

非流式 `/api/replays` 的 `player` 可获得 `avatarUrl`、`level`、`profileUrl`、`profileFetchedAt` 与当前 `squadron`。冷缓存补充最多等待 1.2 秒，失败保持原战绩结果；既有 `id`、`verified`、`exists` 不因该页面改变。历史每场 `clanTag` 不修改。流式结果仍通过独立资料接口展示。

## 发布与限制

需同时发布 `npm run build` 的前端与 `npm run build:self-host` 的 API，并更新生产 `/opt/wt-download-routing/routed-fetch.mjs`。新增的局部保护让此公开资料页返回 403 时保留拒绝响应，不切换出口重试；其他既有下载行为不变。当前本地无凭据 HTTP 请求返回 Cloudflare 403，正常浏览器页面可读取；生产环境自动同步须发布后另行验证，不能把测试夹具或浏览器结果当作服务端同步成功。

检查：`node --import tsx --test tests/official-player-profiles.test.ts`，`npx playwright test tests/browser/official-player-profile.spec.ts`，以及项目完整构建与单元测试。
