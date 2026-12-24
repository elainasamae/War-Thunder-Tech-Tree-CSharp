# WTWIKI 机器人查询接口

供机器人查询载具、武器资料，数据与 https://wtwiki.pw 网站一致（科技树、载具性能、主动防护、挂载、改装件、拆包数据），随网站发布和每日拆包更新自动刷新。

- 需要 API 密钥（见下），只支持 `GET`
- 返回 JSON（UTF-8）
- 每个来源每分钟最多 60 次请求
- 科技树图片另见《WTWIKI 科技树图片接口》（`/api/tree/image`）

| 接口 | 用途 |
| --- | --- |
| `GET /api/vehicles/search` | 按名称搜索载具 |
| `GET /api/vehicles/info` | 一个载具的完整资料 |
| `GET /api/weapons/search` | 按名称搜索武器 / 弹药（拆包数据） |
| `GET /api/maps/battle-ratings` | 陆战地图可遇到的对局权重 |
| `GET /api/stats/nation-winrates` | 陆战、空战历史各系胜率与 12.0 以上主战坦克胜率排行 |

## API 密钥

程序调用 `/api/` 下的接口（本文的接口、科技树图片、战斗回放 `/api/replays` 等）时，需要在请求头带上密钥：

```http
X-API-Key: wtk_…
```

也可以用 `Authorization: Bearer wtk_…`。密钥向网站维护者申请，每个程序一把，可以单独停用。请不要把密钥写进网页或公开的代码仓库。

- 网站自己的页面不需要密钥。
- 静态数据文件（科技树 `/<国家>-<兵种>.json`、`/datamine/…`、`/weapon-icons/…`、`/maps/…`）目前不需要密钥。
- 过渡期内，没带密钥的请求仍然可以用，但响应头会带 `X-API-Key-Notice` 提醒；切换为强制模式后，没带密钥返回 401。带了无效或已停用的密钥，无论是否过渡期都返回 401。

## 1. 搜索载具

```
GET https://wtwiki.pw/api/vehicles/search?q=梅卡瓦&type=ground&limit=10
```

| 参数 | 说明 |
| --- | --- |
| `q` | 中文名、英文名或编号（`unit_id`），不区分大小写，忽略空格和标点。最多 64 字 |
| `country` | 可选，国家：`usa` `germany` `ussr` `britain` `japan` `china` `italy` `france` `sweden` `israel` |
| `type` | 可选，兵种：`ground` 陆军、`aviation` 空军、`helicopter` 直升机、`ship` 蓝水舰队、`boat` 近海舰队；`naval` 同时查两支舰队 |
| `limit` | 返回条数，1–50，默认 10 |

`q`、`country`、`type` 至少提供一个。结果按匹配程度排序：完全相同 > 开头相同 > 包含。

```json
{
  "total": 2,
  "results": [
    {
      "id": "ussr_t_90m_2020",
      "name": "T-90M",
      "nameEn": "T-90M",
      "country": { "code": "ussr", "name": "苏联" },
      "type": "ground",
      "typeName": "陆军",
      "rank": 8,
      "rankRoman": "VIII",
      "battleRating": { "ab": 12.7, "rb": 12.7, "sb": 12.7 },
      "premium": null,
      "researchRp": 410000,
      "purchaseSl": 1100000,
      "group": null,
      "image": "https://static.encyclopedia.warthunder.com/slots/ussr_t_90m_2020.png",
      "wiki": "https://wiki.warthunder.com/unit/ussr_t_90m_2020"
    }
  ]
}
```

- `battleRating`：各模式分房。空军另有 `groundRb` / `groundSb`（飞机在陆战历史 / 全真中的分房）；海战没有全真模式，舰艇的 `sb` 为 `null`
- `role` / `roleName`：仅舰艇，舰种（`Destroyer` 驱逐舰、`Light cruiser` 轻巡洋舰、`Battleship` 战列舰、`Boat` 艇等）
- 有舰队的国家：`usa` `germany` `ussr` `britain` `japan` `italy` `france`
- `premium`：`null` 为研发载具；否则为 `premium` 金币、`squadron` 联队或 `special` 活动等特殊载具
- `group`：属于载具组时的组名

## 2. 载具资料

```
GET https://wtwiki.pw/api/vehicles/info?id=il_merkava_mk_4m
GET https://wtwiki.pw/api/vehicles/info?q=F-15E&sections=loadouts
```

| 参数 | 说明 |
| --- | --- |
| `id` | 载具编号（推荐，来自搜索结果的 `id`） |
| `q` | 没有 `id` 时按名称取最匹配的一个，其余候选放在 `alternatives` |
| `country` / `type` | 配合 `q` 缩小范围 |
| `sections` | 需要的资料，逗号分隔；默认 `specifications,aps,equipment,ammunition,loadouts` |

返回搜索结果中的全部字段，再加上请求的资料：

| section | 内容 | 适用 |
| --- | --- | --- |
| `specifications` | 载具性能：速度、重量、功率、炮塔转速、装填、俯仰角；防护（装甲、乘员、装甲特性）、光学、主武器。空军为飞行性能、结构限制、机载武器；舰艇见下 | 全部 |
| `aps` | 主动防护系统（拆包数据），没有则为 `null`，见下 | 陆军 |
| `equipment` | 辅助设备 | 陆军、空军、直升机 |
| `ammunition` | 弹药数据；空军、直升机为机载武器的弹链；舰艇为各门炮的炮弹和弹链，见下 | 有武器的载具 |
| `loadouts` | 挂载数据，武器带 `name_zh` 中文名，见下 | 空军、直升机 |
| `modifications` | 改装件（较大，需显式请求） | 全部 |

不适用的 section 不出现；没有数据时为 `null`。多数性能数值按模式分开：`{"ab": …, "rb": …, "sb": …, "unit": "km/h"}`，区间为 `{"minimum": …, "maximum": …}`。

另外返回 `gameVersion`：网站当前拆包数据的游戏版本。载具性能、弹药和挂载表来自官方 Wiki，可能比它晚几天更新。

### 中文字段

来自官方 Wiki 的英文内容旁边附带中文，英文字段保持不变：

| 位置 | 中文字段 |
| --- | --- |
| `specifications.protection.features` / `support` | `features_zh` / `support_zh` |
| `specifications.main_gun.name` / `features` | `name_zh` / `features_zh` |
| `specifications.optics.features` / `device` | `features_zh` / `device_zh`（按 `gunner` / `commander` / `driver`） |
| `specifications.armament[].name` | `name_zh` |
| 弹药 `characteristics[].label`、挂载 `parameters[].label` | `label_zh`（没有译名时不出现） |
| 穿深 `penetration_profiles[].mechanism` | `mechanism_zh`（动能 / 破甲射流 / 最大穿深） |
| 弹链 `belts[].name`、`belts[].rounds[].name` | `name_zh` |
| 舰艇装甲 `armour[].part`、武器组 `role`、附加武器 `setup` | `part_zh` / `role_zh` / `setup_zh` |
| 舰艇炮弹 `ammunition.weapons[].weapon`、`ammunition[].name` | `weapon_zh` / `name_zh` |

### 空军、直升机弹药 `ammunition`

```json
{
  "aircraft": true,
  "weapons": [
    {
      "role": "offensive",
      "name": "12.7 mm M2 Browning machine gun",
      "name_zh": "12.7 毫米 M2 勃朗宁 机枪",
      "count": 6,
      "ammunition": 1880,
      "fire_rate": 750,
      "belts": [
        {
          "name": "Default",
          "name_zh": "默认",
          "filling": "API-T/AP/AP/I",
          "rounds": [{ "code": "API-T", "name": "M20 Armor-piercing incendiary tracer bullet", "name_zh": "M20 穿甲燃烧曳光弹" }],
          "penetration_mm": [{ "distance_m": 10, "by_angle": { "0": 30, "30": 22, "60": 11 } }]
        }
      ],
      "rounds": [{ "name": "…", "type": "ap_i_ball", "muzzle_velocity_ms": 870, "mass_kg": 0.0487, "caliber_mm": 12.7 }]
    }
  ]
}
```

- `belts`：官方 Wiki 的弹链。`filling` 为弹链组成（缩写），`rounds` 为各缩写的全名，`penetration_mm` 为该弹链按距离和入射角的穿深（与陆军 `penetration_profiles[].penetration_mm` 结构相同：`distance_m` 和按角度的 `by_angle`）
- `rounds`：拆包中这门炮的各弹种（类型、初速、弹重）。只有部分机炮有，没有时不出现
- `role`：`offensive` 固定武器，`defensive` 自卫炮塔

### 舰艇 `specifications` 与 `ammunition`

```
GET https://wtwiki.pw/api/vehicles/info?q=USS Iowa
GET https://wtwiki.pw/api/vehicles/search?q=大和&type=naval
```

```json
{
  "specifications": {
    "naval": true,
    "features": ["Radar", "Scout plane"],
    "armour": [{ "part": "Citadel", "part_zh": "核心舱", "value": "287 / 307 / 178 mm" }],
    "sections": 11,
    "displacement": "57,540 t",
    "crew": 2788,
    "forward_speed": { "ab": { "minimum": 52, "maximum": 70 }, "rb": { "minimum": 52, "maximum": 60 }, "unit": "km/h" },
    "armament": [
      {
        "role": "primary",
        "role_zh": "主炮",
        "name": "16 inch/50 Mk.7 cannon",
        "name_zh": "406 毫米 16 英寸/50 Mk 7 舰炮",
        "mount": "3 × Turret",
        "mounts": 3,
        "per_mount": 3,
        "ammunition": 1170,
        "reload": { "basic": 38.9, "aces": 29.9, "unit": "s" },
        "vertical_guidance": { "minimum": -2, "maximum": 45, "unit": "°" },
        "turret_horizontal": { "ab": { "minimum": 3.4, "maximum": 4 }, "rb": { "minimum": 3.4, "maximum": 4 }, "unit": "°/s" }
      }
    ],
    "additional_armament": [
      { "setup": "Setup 1", "setup_zh": "方案 1", "items": [{ "name": "533 mm steam turbined Mk.15 torpedo", "count": 10, "characteristics": [{ "label": "Explosive Mass", "value": "224 kg" }] }] }
    ]
  },
  "ammunition": {
    "naval": true,
    "weapons": [
      {
        "role": "primary",
        "weapon": "16 inch/50 Mk.7 cannon",
        "weapon_zh": "406 毫米 16 英寸/50 Mk 7 舰炮",
        "mount": "3 × Turret",
        "distances_m": [1000, 2500, 5000, 7500, 10000, 15000],
        "ammunition": [
          {
            "name": "16 inch Mk.8 Mod.6 APCBC",
            "type": "APCBC",
            "projectile_mass": "1,225 kg",
            "muzzle_velocity": "762 m/s",
            "characteristics": [{ "label": "Explosive Mass", "label_zh": "装药量", "value": "18.5 kg" }],
            "fragmentation_penetration_mm": 64,
            "penetration_profiles": [{ "mechanism": "Kinetic", "mechanism_zh": "动能", "penetration_mm": [{ "distance_m": 1000, "by_angle": { "0": 857, "30": 657, "60": 300 } }] }]
          }
        ]
      },
      { "role": "anti_aircraft", "weapon": "40 mm Bofors L/60 Mark 2 gun", "belts": [{ "name": "Default", "filling": "HEFI-T", "rounds": [], "penetration_mm": [] }] }
    ]
  }
}
```

- 数据来自官方 Wiki（蓝水舰队 https://wiki.warthunder.com/ships、近海舰队 /boats 及各舰艇页面），示例为 USS Iowa（附加武器取自 USS Fletcher），数组已截短
- `armour`：各部位装甲（前 / 侧 / 后），`mount` / `mounts` / `per_mount`：炮塔数和每座炮塔的炮管数
- `armament[].role`：`primary` 主炮、`secondary` 副炮、`anti_aircraft` 防空武器、`special_armament` 特殊武器（火箭、导弹等）
- `additional_armament`：鱼雷、深水炸弹、水雷等可选方案（`setup`），每个方案的武器和数量
- `ammunition.weapons[]`：大口径炮为 `ammunition`（与陆军炮弹结构相同，含穿深），速射炮为 `belts`（与空军弹链结构相同）
- 舰艇没有 `aps`、`equipment`、`loadouts`
- `/api/weapons/search` 的舰炮炮弹同样返回使用它的舰艇和穿深（`penetration`）

### 主动防护 `aps`

```json
{
  "model": "trophy_hv",
  "horizontal": [-180, 180],
  "vertical": [-15, 35],
  "targetSpeed": [70, 1000],
  "reactionTime": 0.3,
  "reloadTime": 1.5,
  "shotCount": 6,
  "rearmTime": 45,
  "modules": [
    {
      "name": "LeftModule",
      "mount": "turret",
      "horizontal": [-185, 15],
      "vertical": [-15, 35],
      "shotCount": 3,
      "targets": [
        { "type": "fpv", "speed": [2, 200] },
        { "type": "lowspeed", "speed": [70, 1000] }
      ]
    }
  ],
  "gameVersion": "2.59.0.73"
}
```

- 角度单位为度：水平以炮塔（`mount: "hull"` 时为车体）正前方为 0°，负值向左；`[-180, 180]` 即全向
- 速度单位 m/s，是来袭弹药的飞行速度；`targets.type`：`fpv` FPV 无人机，`lowspeed` / `mediumspeed` / `highspeed` 低 / 中 / 高速弹药，`all` / `shells` 来袭弹药
- 时间单位秒：`reactionTime` 反应时间，`reloadTime` 再次拦截间隔，`rearmTime` 补充拦截弹
- `shotCount` 为 0 表示软杀伤（如 MUSS 干扰来袭导弹，不发射拦截弹）
- `model`：`trophy_hv` 战利品、`iron_fist` / `iron_fist_ld` 铁拳、`arena_e` / `arena_m` 竞技场、`drozd` 鸫、`amap_ads`、`gl_6`、`muss`

### 挂载 `loadouts.weapons[]`

每件武器：`name`（英文）、`name_zh`、`weight`、`available_slots`（可用挂点）、`parameters`（`{label, value}` 参数表，如 `Guidance` 制导方式、`Lock range` 锁定距离）。另外：

- `man_in_the_loop: true`：人在回路，投放后可切换弹体视角，通过数据链手动选择或修正目标（参数表里也有一行 `Man-in-the-loop`）
- `seeker_ranges`：电视 / 红外对地导引头的锁定距离（米）

挂载表是「每个挂点能挂什么」，不是一套可以同时装上的方案：每个挂点同时只能选其中一项，总重受 `maximum_load`、单侧机翼受 `wing_load_maximum`、左右差受 `maximum_imbalance` 限制。只有现成方案的老式飞机（B-17、B-29 等）没有这些上限，它们的 `maximum_load` 是最重一套方案的重量，此时带 `maximum_load_source: "heaviest_preset"` 和 `maximum_load_preset`（`name`、`name_zh`、`mass_kg`）。没有自定义挂载的老式飞机没有挂载表，而是 `fixed_armament`（固定武装）和 `presets`（游戏内的挂载方案，`items` 为方案内容，`required_mod` 为需要的改装件）。

有挂载表的飞机另有（来自拆包）：

- `game_presets`：游戏里现成的整套挂载方案，可以整套同时装上。每项 `{id, name, name_zh, required_mod?, weapons: [{slot, name, name_zh, count}]}`；`name` 按内容生成（游戏没有方案名），默认方案以「默认：」开头。挂架和吊舱已展开成实际弹药，如 TER 挂架上 3 个 LAU-131 吊舱写成 21 发 APKWS
- `slot_rules`：挂点之间的规则。每项是某个挂点的一个选项 `{slot, option, name, name_zh, requires: [...], excludes: [...]}`：`requires` 为挂这一项时必须同时挂的选项（如 GBU-12 需要 7 号挂点的狙击手吊舱），`excludes` 为不能同时挂的选项；其中每项也是 `{slot, option, name, name_zh}`。没有规则的选项不列出

## 3. 搜索武器 / 弹药

```
GET https://wtwiki.pw/api/weapons/search?q=GBU-15&limit=10
```

| 参数 | 说明 |
| --- | --- |
| `q` | 中文名、英文名或拆包文件名（如 `us_2000lb_gbu_15v1`），必填 |
| `group` | 可选，拆包分类，如 `bomb` 炸弹、`rocket` 火箭弹 / 导弹 |
| `limit` | 1–30，默认 10 |

```json
{
  "gameVersion": "2.59.0.73",
  "total": 4,
  "results": [
    {
      "id": "f5288a83002d4b622c3e21e2-0",
      "name": "GBU-15(V)1/B 制导炸弹",
      "nameEn": "GBU-15(V)1/B guided bomb",
      "group": "bomb",
      "type": "he_bomb",
      "caliberMm": 457,
      "massKg": 1123.1,
      "speedMs": null,
      "explosiveMassKg": 428.6,
      "guidanceType": "optical",
      "manInTheLoop": true,
      "file": "aces.vromfs.bin_u/gamedata/weapons/bombguns/us_2000lb_gbu_15v1.blkx",
      "page": "https://wtwiki.pw/gamedata/?id=f5288a83002d4b622c3e21e2-0",
      "data": "https://wtwiki.pw/datamine/ammunition/…/f5288a83002d4b622c3e21e2.json"
    }
  ]
}
```

- `manInTheLoop`：人在回路（拆包制导参数的目标指示来源含弹体视角 `shellFpv`）
- `page`：网站上的拆包详情页；`data`：原始拆包 JSON，需要完整参数时读取
- `dataPath`：这一弹种在 `data` 文件里的位置（键名和数组下标），如 `["120mm_DM_APDS_FS", "bullet"]`、`["bullet", 1]`
- `vehicles`：使用这件武器的载具 `[{id, name}]`（最多 100 个，总数为 `vehiclesTotal`）。按拆包里各载具引用的武器文件对应，空军挂载另按名称对应。没有对应到时为空数组
- `penetration`：陆军炮弹的穿深表（不需要指定载具），结构与载具 `ammunition[]` 相同：`muzzle_velocity`、`projectile_mass`、`fragmentation_penetration_mm`、`penetration_profiles`；`vehicle` 为取值的载具。没有时为 `null`
- `missile`：导弹 / 制导武器从 `dataPath` 那一块读出的常用参数：`machMax`、`loadFactorMax`、`maxDistance`、`timeLife`、`timeFire`、`mass`、`caliber`、`hasProximityFuse`、`proximityFuseRadius`、`opticalSeeker`、`radarSeeker`、`thrustVectoringAngle`；非制导武器为 `null`

## 4. 陆战地图对局权重

```
GET https://wtwiki.pw/api/maps/battle-ratings
```

各陆战地图在哪些对局权重（房间内最高分房权重）出现过。游戏按权重分配地图的规则在服务器上，拆包里没有；这里是网站从官网回放抽样统计的结果（近 60 天，每张地图每种模式最多约 80 场），不是游戏公开的配置，边缘权重可能没被抽到。样本少于 5 场时不应当作范围使用。

```json
{
  "updated_at": "2026-10-21T02:10:00.000Z",
  "window_days": 60,
  "samples": 1234,
  "maps": {
    "Stalingrad": {
      "realistic": { "n": 40, "min": 2.7, "max": 7.7, "bands": { "2": 3, "3": 8, "4": 10, "5": 9, "6": 6, "7": 4 } },
      "arcade": { "n": 12, "min": 1.3, "max": 6.3, "bands": { "1": 2, "2": 3, "4": 4, "6": 3 } }
    }
  }
}
```

- `maps` 的键是官网回放里的英文地图名（与 `/maps/ground.json` 的 `name.en` 相同，比较时不区分大小写）
- 模式：`realistic` 历史、`arcade` 街机、`simulation` 全真
- `n` 场数，`min` / `max` 抽到的最低 / 最高对局权重，`bands` 按整数段（如 `"7"` 表示 7.0–7.7）的场数

## 5. 各系胜率与主战坦克胜率（陆战历史、空战历史）

```
GET https://wtwiki.pw/api/stats/nation-winrates
GET https://wtwiki.pw/api/stats/nation-winrates?month=2026-10
GET https://wtwiki.pw/api/stats/nation-winrates?mode=air
GET https://wtwiki.pw/api/stats/nation-winrates?mode=air&month=2026-10
```

陆战历史（RB）各系胜率，按自然月统计（CET 中欧时间，夏季为 CEST，每月 1 日 00:00 起），按对局权重（房间内最高分房权重）分段。`mode=air` 为空战历史（RB），格式相同（`mode` 字段为 `air_realistic`，没有主战坦克排行，`tanks` 为空）。不带 `month` 为当月（1 日至今天）；`month=YYYY-MM` 查以往月份（每月结果长期保存在数据库中），格式不对或未来的月份按当月返回。网站从官网回放中随机抽取刚结束的历史对局，每局约 30 名玩家按各自阵容所属国家计入：所在队伍获胜记 1 胜，双方票数都归零算双方失败，无法判断胜负的对局不计入。网页 https://wtwiki.pw/winrates/ 展示同一份数据。

```json
{
  "updated_at": "2026-10-21T06:00:00.000Z",
  "mode": "ground_realistic",
  "month": "2026-10",
  "months": ["2026-10", "2026-09"],
  "from": "2026-10-01",
  "to": "2026-10-21",
  "brackets": [
    {
      "id": "all", "label": "全部", "min": 1, "max": 99, "battles": 480,
      "nations": [
        { "nation": "ussr", "wins": 2050, "games": 3900, "winRate": 0.5256 },
        { "nation": "usa", "wins": 1880, "games": 3820, "winRate": 0.4921 }
      ]
    },
    { "id": "1-3", "label": "1.0–3.7", "min": 1, "max": 3, "battles": 60, "nations": [] }
  ],
  "tanks": {
    "battles": 95,
    "vehicles": [
      {
        "id": "germ_leopard_2a7v", "name": "豹 2A7V", "nation": "germany", "br": 12.7,
        "image": "https://static.encyclopedia.warthunder.com/slots/germ_leopard_2a7v.png",
        "wins": 61, "games": 112, "winRate": 0.5446
      }
    ]
  }
}
```

- `month` 本次统计的月份，`months` 有数据的月份（新到旧，当月总在其中），`from` / `to` 统计的 CET 日期范围
- `brackets`：`all` 全部，`1-3` 1.0–3.7，`4-6` 4.0–6.7，`7-9` 7.0–9.7，`10+` 10.0 及以上（`min` / `max` 为整数权重）
- `battles` 该段抽到的对局数；`nations` 按胜率从高到低：`wins` 胜的人次，`games` 参战人次，`winRate` = wins / games
- 国家代码：`usa` 美国、`germany` 德国、`ussr` 苏联、`britain` 英国、`japan` 日本、`china` 中国、`italy` 意大利、`france` 法国、`sweden` 瑞典、`israel` 以色列
- 服务器负载不高时每 3 分钟抽 1 局，繁忙时最多每 10 分钟 1 局；样本少（`games` 少于 300）的系仅供参考
- `tanks`：12.0 及以上主战坦克（中型、重型坦克；不含轻型坦克、坦克歼击车和防空车）的胜率排行。抽到 12.0 以上的对局时，网站另外读取整局回放，玩家这局出击过的每辆主战坦克各计一次该局胜负（同一辆车多次出击只算一次）。`battles` 计入的对局数；`vehicles` 按胜率从高到低：`id` 载具代码，`name` 中文名，`nation` 所属国家，`br` 最近一次统计到的匹配权重，`image` 官方百科载具小图（可能缺失），`wins` 获胜局数，`games` 出击局数，`winRate` = wins / games。网页只给 `games` 不少于 30 的坦克排名
- `premiums.vehicles`：11.7 及以上金币（礼包）陆战车辆的胜率排行，字段与 `tanks.vehicles` 相同，另有英文名 `english`；包括所有车型，不含活动载具和联队载具。RDF/LT、BMPT-72 等 11.7 或非主战坦克的车辆从 2026-12-24 起开始统计。

## 错误

失败时返回 `{"code": "...", "error": "..."}`，`error` 是可以直接展示给用户的中文说明。

| code | 状态码 | 说明 |
| --- | --- | --- |
| `INVALID_QUERY` | 400 | 参数无效或缺少 |
| `API_KEY_REQUIRED` | 401 | 没有提供 API 密钥 |
| `API_KEY_INVALID` | 401 | API 密钥无效或已停用 |
| `NOT_FOUND` | 404 | 没有找到载具，或接口地址错误 |
| `METHOD_NOT_ALLOWED` | 405 | 只支持 GET |
| `RATE_LIMITED` | 429 | 每分钟超过 60 次，按 `Retry-After` 秒数等待 |
| `LOOKUP_FAILED` | 500 | 查询失败，稍后重试 |
| `DATA_UNAVAILABLE` | 503 | 数据暂时读不到，稍后重试 |

## 示例（Python）

```python
import requests

API = "https://wtwiki.pw/api"

def vehicle(name):
    r = requests.get(f"{API}/vehicles/info", params={"q": name, "sections": "specifications,aps"}, timeout=15)
    if r.status_code != 200:
        return r.json()["error"]
    v = r.json()
    text = f"{v['name']}（{v['country']['name']} {v['typeName']} {v['rankRoman']}）历史 BR {v['battleRating']['rb']}"
    aps = v.get("aps")
    if aps:
        h, (lo, hi) = aps["horizontal"], aps["vertical"]
        text += f"\n主动防护：水平 {'全向' if h == [-180, 180] else f'{h[0]}°~{h[1]}°'}，垂直 {lo}°~{hi}°，拦截 {aps['targetSpeed'][0]}–{aps['targetSpeed'][1]} m/s"
    return text

print(vehicle("梅卡瓦 Mk.4M"))
```

---

WTWIKI 战争雷霆中文工具站 · https://wtwiki.pw
