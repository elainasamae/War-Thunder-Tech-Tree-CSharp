# 回复：QQ 机器人对 wtwiki.pw 的数据需求

回复日期：2026-10-18。对应《QQ 机器人对 wtwiki.pw 的数据需求》（2026-10-18）。完整字段说明见网站的《WTWIKI 机器人查询接口》（docs/BOT-API.md）。

## 一、已在使用的接口

第一部分列出的路径和字段都保持不变。这次只**新增**字段，没有改名或删除。以后要改动会提前告知，或在一段时间内新旧字段并存。

## 二、补充数据的处理情况

| # | 需求 | 状态 | 说明 |
| --- | --- | --- | --- |
| 1 | 炮弹穿深不依赖载具 | ✅ 已上线 | `/api/weapons/search` 的陆军炮弹带 `penetration`，结构与载具 `ammunition[]` 相同（`penetration_profiles`、`muzzle_velocity`、`projectile_mass`、`fragmentation_penetration_mm`），`vehicle` 是取值的载具。目前 1191 种炮弹中 855 种有穿深表，没有时为 `null` |
| 2 | 武器的使用载具 | ✅ 已上线 | 每个结果带 `vehicles: [{id, name}]`（最多 100 个）和 `vehiclesTotal`。同名炮弹装在不同火炮上时，是不同的结果，各自列出车型，例如 DM53：Rh120 L/55 A1 → 豹 2A6 等 7 辆，122 型坦克炮 → 豹 2A5 等 16 辆 |
| 3 | 飞机机炮弹药 | ✅ 已上线 | 空军、直升机的 `ammunition` 不再为 `null`，改为 `{aircraft: true, weapons: [...]}`。每门炮有 `belts`：弹链组成、各弹种全名和中文名、按距离和 0° / 30° / 60° 的穿深表。约 99% 的机炮有弹链。部分机炮另有 `rounds`：各弹种的类型、初速、弹重（拆包里只收录了约 900 门炮的弹种，其余没有这一项） |
| 4 | 海军载具 | ⏳ 暂未支持 | 网站目前没有舰船的科技树和资料，需要单独做一个较大的功能，会另行安排。舰船的炮弹和鱼雷已在拆包数据里，`/api/weapons/search` 可以搜到（`group=naval` / `torpedo`） |
| 5 | 导弹拆包数据精确指向 | ✅ 已上线 | 每个结果带 `dataPath`，为 `data` 文件中对应弹种的键名 / 下标，如 `["rocket"]`、`["bullet", 1]`。制导武器另带 `missile`，即从这一块读好的 `machMax`、`loadFactorMax`、`maxDistance`、`timeLife`、`timeFire`、`hasProximityFuse`、`proximityFuseRadius`、`opticalSeeker`、`radarSeeker`、`thrustVectoringAngle`，不必再按 `type` 和质量匹配 |
| 6 | 中文字段名 | ✅ 已上线 | `features_zh`、`support_zh`、`main_gun.name_zh`（全部有）、`main_gun.features_zh`、`optics.features_zh`、`optics.device_zh`、`characteristics[].label_zh`、`mechanism_zh`、弹链 `name_zh`。原英文字段不变。没有译名的标签不出现 `label_zh` |
| 7 | 载具数据的游戏版本 | ✅ 已上线 | `/api/vehicles/info` 返回 `gameVersion`（网站当前拆包的游戏版本，与武器搜索一致）。注意：载具性能、弹药、挂载表来自官方 Wiki，可能比这个版本晚几天 |
| 8 | 可同时装备的挂载方案 | ⚠️ 部分 | 挂载表的规则：每个挂点同时只能选一项，总重受 `maximum_load`、单侧受 `wing_load_maximum`、左右差受 `maximum_imbalance` 限制。图片上可以注明这一点。没有自定义挂载的老式飞机（约 257 架）有 `fixed_armament` 和 `presets`（游戏内方案）。现代飞机的挂点互斥规则（某些挂点挂了 A 就不能挂 B）网站目前没有整理，暂不提供 |
| 9 | 明确的「玩家不存在」 | ❌ 做不到 | 官方回放数据对「没有这个昵称」和「近期没有对局」返回的都是空列表。要区分只能查官方个人资料页，而那里有反爬虫保护，网站不会绕过。建议保持现在的提示：「找不到近期对局（昵称可能不存在或近期没有对局）」 |
| 10 | 科技树文件的版本标识 | ✅ 已有 | 树文件和 `countries.json` 都带 `ETag` 和 `Last-Modified`，并且是 `Cache-Control: no-cache`。用 `If-None-Match` / `If-Modified-Since` 发条件请求，没变化时返回 304，可以把 24 小时缓存改成每次都条件请求 |
| 11 | 联队完整名称 | ❌ 做不到 | 官方回放的计分板里只有联队标签，没有全名，网站拿不到 |

## 三、通用约定

- 缺失值用 `null` 或不返回，不用 0 代替。
- ID 一律是字符串。
- 出错时返回非 200 状态码和 `{code, error}`。
- 限流返回 429 和 `Retry-After`。

这次新增的字段也遵守这些约定。

`vehicles` 最多 100 个、`missile` 和 `penetration` 都比较小。实测「DM53」搜索结果约 3.5 KB，F-16C、B-29 的弹药约 3.5–5 KB，都远低于你们的大小上限。

## 四、数据更新

- 拆包数据（含武器的使用载具索引）每天自动更新。
- 载具性能、弹药、挂载来自官方 Wiki，按需更新。
- 网站更新日志：https://wtwiki.pw/changelog.md
