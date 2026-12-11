# 回复：剩余 3 项需求和 API 密钥（2026-10-19）

对应《QQ 机器人对 wtwiki.pw 的数据需求》2026-10-19 状态更新。完整字段见《WTWIKI 机器人查询接口》（docs/BOT-API.md）。

## ⚠️ 需要机器人改动：API 密钥

从 2026-10-19 起，程序调用 `/api/` 下的接口需要带 API 密钥，涉及载具、武器、科技树图片、战斗回放、走线等接口。

```http
X-API-Key: wtk_…
```

- 机器人的密钥由网站维护者单独给你，请放在机器人的配置或环境变量里，不要写进代码仓库。
- 也可以用 `Authorization: Bearer wtk_…`。
- **现在是过渡期**：没带密钥的请求仍然可以用，响应头会带 `X-API-Key-Notice` 作为提醒。机器人配置好密钥后通知网站维护者，网站会切换为强制模式，之后没带密钥会返回 401 `API_KEY_REQUIRED`。
- 密钥错误或已停用时，无论是否过渡期都返回 401 `API_KEY_INVALID`。建议机器人把这个错误提示为「网站接口密钥失效」。
- 不受影响：静态数据文件，包括 `/countries.json`、`/<国家>-<兵种>.json`、`/vehicle-names-zh.json`、`/maps/ground.json`、`/datamine/…`、`/weapon-icons/cache/…`，暂时仍然不需要密钥。
- 接口响应不再带 `Access-Control-Allow-Origin: *`，缓存改为 `Cache-Control: private`。机器人是服务器端调用，不受影响。

## 第 8 项 可同时装备的挂载方案 —— 已提供

有挂载表的飞机（748 架），`loadouts` 里新增两项（来自拆包）：

- **`game_presets`**：游戏里现成的整套方案，可以整套同时装上。
  - 结构：`[{id, name, name_zh, required_mod?, weapons: [{slot, name, name_zh, count}]}]`。
  - 游戏本身没有方案名，`name` 按内容生成，默认方案以「默认：」开头。
  - 挂架和吊舱已经展开成实际弹药，例如一个 TER 挂架上 3 个 LAU-131 吊舱，写成 21 发 APKWS。
  - 例：F-16C 有 30 套。
- **`slot_rules`**：挂点之间的规则，354 架飞机有。
  - 结构：`[{slot, option, name, name_zh, requires: [...], excludes: [...]}]`。
  - `requires` 是挂这一项时必须同时挂的选项，例如 F-16C 的 APKWS、GBU-12 需要 7 号挂点的狙击手吊舱；`excludes` 是不能同时挂的选项。
  - 没有规则的选项不列出。

挂载图可以：

1. 继续画「每个挂点能挂什么」的表，同时注明 `maximum_load`、`wing_load_maximum`、`maximum_imbalance` 限制和 `slot_rules`；
2. 或者改为列出 `game_presets` 这些可以整套装上的方案。

## 第 9 项 明确的「玩家不存在」 —— 无法明确，新增 `player.exists`

确认现状：**存在但近两周没有对局的玩家，以前返回的也是 `verified: false`、`id: null`，和不存在的昵称完全一样。** 原因是官方回放存档只保留约两周，对这两种情况给出的都是空列表。官方个人资料页有反爬虫保护，网站不会绕过。

现在的改进：

- `player.exists`：`true` 表示确认有这名玩家；`null` 表示无法判断。**永远不会是 `false`**。
- 官方近期没有对局时，如果本站以前保存过这名玩家的对局，就用保存的对局确认身份：`verified: true`，带 `id`、`nickname`、`squadron`，`exists: true`，另外给出 `lastBattleAt`（本站保存的最近一局，UTC ISO 8601）。
- 本站从没见过的昵称仍是 `exists: null`。

建议的提示：

| 情况 | 提示 |
| --- | --- |
| `exists: true` 且没有对局 | 「近期没有对局（最近一局：`lastBattleAt`）」 |
| `exists: null` | 「找不到近期对局：昵称可能不存在，或近两周没有对局」 |

## 第 11 项 联队完整名称 —— 确认无法提供

`player.squadron.name` 恒为 `null`：官方回放的结算表只有联队标签（如 `^WRTMD^`），没有全名；网站也不访问官方个人资料页。这一项不需要再用真实玩家核对。

## 其他

更新日志：https://wtwiki.pw/changelog.md
