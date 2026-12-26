# 拆包数据

入口 `/gamedata/`，已加入首页、所有页面导航和 sitemap。首批提供陆战、航空机炮/机枪、海战、导弹/火箭弹、航空炸弹及鱼雷。

点击“查看数据”跳转到独立详情卡片（`/gamedata/?id=...`），不再并列显示目录。返回目录、浏览器前进/后退及直接刷新详情链接均保留 URL 中的搜索、分类、类型和页码。

目录名称搜索兼容大小写、全角字符、空格、连字符及不可见分隔字符；支持混合中文与型号检索（例如 `祖尼Mk32`、`FB10A`）。祖尼 / Zuni / 阻尼别名仅关联 Zuni 家族，包含没有中文名称的内部记录。当前分类或类型隐藏全部名称匹配时，显示实际匹配数量并提供“查看全部匹配”，由访问者选择解除筛选。

目录类型和概要单位显示中文；字段说明优先显示中文参数名，并保留原始字段。已识别的制导、锁定、炸药、伤害等枚举及布尔值附带中文说明，支持按中文名称搜索。来源资源名及没有可靠对应说明的值保持原样；原始 JSON 和下载内容不翻译、不改写。

数据来自 gszabi99/War-Thunder-Datamine。页面显示的游戏版本、快照日期和来源提交读取自各索引文件；仓库中的初始快照为提交 `277035c4005078f5d142ec6717e416bbb2300fd4`（游戏版本 `2.59.0.46`），线上由下面的自动更新保持最新。

- `Data/datamine/ammunition/index.json` 保存 11,714 个弹药块的轻量查询索引。
- `Data/datamine/ammunition/<commit>/<file-hash>.json` 保存 2,960 个武器原始文件。列表加载索引，点击详情才下载对应文件；同名弹药按来源文件和块路径分别保留。
- `tools/datamine-ammunition.mjs` 只提取 bullet/rocket/bomb/torpedo 块，不合并、改写原始数值。
- `tools/update-datamine-ammunition.mjs` 从固定提交读取目录与中文名称，在所有下载成功后替换索引。默认复用导弹数据版本，可通过 DATAMINE_COMMIT 指定其他完整提交。目录达到 GitHub API 上限时中止，避免静默截断；缓存位于 artifacts/datamine/cache。
- 中文字段说明只辅助阅读，原始 JSON、数组、布尔值、0 值均保留。概要口径由米转为毫米，原始字段仍保留米；射程和存活时间等内部参数不能当成实战测试结论。
- 27 个没有可识别弹药块的辅助武器文件记录在 index.excludedFiles；不虚构弹药记录。

本地刷新：`node tools/update-datamine-ammunition.mjs`。确认数据后执行 `npm run build`。

## 载具和爆反（2026-10-07）

拆包页增加“载具数据”和“爆反数据”入口，URL 分别为 `/gamedata/?dataset=vehicles`、`/gamedata/?dataset=era`。搜索、分类、类型、分页及独立详情继续使用 URL 保存；返回目录、刷新和分享均可恢复。列表只下载当前类别索引，原始文件及飞行模型在详情按需下载。

- 载具数据：同一固定快照中 3,742 个原始载具配置，包含 1,360 个陆战、1,649 个航空、733 个海战配置；保留辅助、AI、活动及测试配置，不能把记录数当作可研发载具数量。航空载具另提供引用的飞行模型文件。原始配置的速度等单位保持原样，不套用百科单位。
- 爆反数据：从 `armor_classes.blkx` 提取 21 种明确的 ERA 材质，再按坦克 `DamageParts` 中显式 `armorClass` 引用提取 220 个模块配置，共 241 条记录。模块组中的具体模型继承、数量与子模块覆盖保留在原始数据中；不把 NERA 或仅名字带 era 的钢板算作爆反。
- 模块显示源文件实际记录的 `kineticProtectionEquivalent`、`cumulativeProtectionEquivalent`，缺少时显示“—”。公共材质详情显示品质系数与倍率；它们不是固定的毫米等效值。模块可跳转到对应材质预设，不合并不同载具或位置的参数。
- `Data/datamine/vehicles/index.json` 与 `Data/datamine/era/index.json` 保存索引；原始文件在相应固定提交目录。爆反模块引用载具原始文件，避免重复下载和保存。
- 导入通过 Git tree API 获取完整目录，检查 `truncated`，绕开 Contents 接口的 1,000 条上限。飞行模型引用按真实路径处理大小写及缺省扩展名；快照唯一未包含的 DJI Mavic 2 飞行模型明确提示缺失，载具原始配置仍可查看。
- 来源仍为游戏版本 2.59.0.46、提交 `277035c4005078f5d142ec6717e416bbb2300fd4`；所有参数和下载 JSON 保真。中文字段和值说明仅用于阅读。

更新：`node tools/update-datamine-vehicles.mjs`。所有已存在的引用文件下载完成才更新索引；辅助文件排除情况保存在索引 `excludedFiles`。

托管包：Sites 的展开包上限为 256 MiB。源码和自建服务器保留全部原始文件；Sites 构建后运行 `node tools/prepare-sites-datamine.mjs`，将三类原始 JSON 无损 gzip 压缩后保存在输出目录，索引保持普通 JSON。脚本逐文件验证解压后字节一致；Worker 为原始 JSON 请求返回包内的压缩文件及正确的 Content-Encoding，浏览器自动解压。请求限定为快照及哈希文件路径，无外部读取，显示、复制和下载内容不变。

验证：`npx tsx --test tests/datamine.test.ts` 验证所有记录能够定位原始块及字段保真；`npx playwright test tests/browser/datamine.spec.ts tests/browser/seo.spec.ts` 验证分类、搜索、详情、原始 JSON 下载、手机/夜间模式与 SEO 入口。

## 自动更新（2026-11-13 更新）

服务器每 30 分钟（`wt-datamine-update.timer`，随机延迟 2 分钟内）检查 datamine 仓库 `master` 的最新提交。提交变化即更新，包括版本号不变的热更新；同一提交下的数据规则升级也会触发重建。原始快照与 `SITE_DATA` 的全部 31 个步骤固定到同一提交，整批通过后自动发布，无需重建前端。来源优先级与限制见文末。

- 脚本 `tools/datamine-auto-update.mjs`（服务器上位于 `/opt/wt-datamine-update/tools/`，与 `update-datamine-ammunition.mjs`、`update-datamine-vehicles.mjs`、`datamine-ammunition.mjs`、`datamine-vehicles.mjs`、`missile-catalog.mjs` 放在一起），工作目录 `/var/lib/wt-datamine-update/run-<提交>`。
- 发布前检查：三个索引都指向新提交；记录数和文件数不少于当前线上的 90%；索引引用的每个 `/datamine/...` 文件都存在。任一不满足则不发布，线上保持旧数据，工作目录保留到下次运行以便排查。
- 发布方式与手动部署相同：复制 `current`（XFS 下为 reflink，不额外占空间）为新发布目录 `releases/<日期>-datamine-<版本>`，放入新快照目录并替换三个 `index.json`，删除除新旧两个之外的更早快照目录，再原子切换 `current`。若期间 `current` 被手动部署改变，则放弃切换。
- 服务与手动部署共用锁 `/run/wt-release.lock`（`flock`），两者不会同时切换。
- 手动部署应沿用当前线上数据，不要用本地历史 `Data` 或 `datamine/` 覆盖线上新数据。自动程序不会改写开发机工作区；原始数据与所有生成文件都在服务器临时目录校验后发布。
- 日志：`journalctl -u wt-datamine-update.service`；手动检查：`systemctl start wt-datamine-update.service`；只构建和检查、不发布：`DRY_RUN=1 node /opt/wt-datamine-update/tools/datamine-auto-update.mjs`；版本未变也强制更新：`FORCE=1`。
- 部署单元在 `deploy/systemd/wt-datamine-update.service` 和 `.timer`。

### 载具类型（2026-11-10）

`tools/update-vehicle-classes.mjs` 在每次科技树同步后，从同一快照的 `unittags.blkx`、客户端 `unitinforoles.nut` 和 `menu.csv` 生成每车的 `classification`（类型代码、中英文名称）。分类随各国科技树已有 JSON 一起加载，不需要额外下载全量分类表。轻型与中型坦克、飞机、直升机和舰种使用游戏标签；近海舰艇使用游戏实际显示的具体舰种。模型配置中的 `type` 和经济分类 `unitClass` 不用作这里的显示类型。

脚本先检查全部树的标签与翻译，再写文件；有缺失时报告载具 ID 并停止，自动更新保留此前的数据。单独刷新时使用 `node tools/update-vehicle-classes.mjs --data-dir <数据目录>`，快照来自该目录的 `datamine/vehicles/index.json`，也可用 `DATAMINE_COMMIT` 指定。

`classification.icon` 单独按游戏基础类型及 `unitRoleFontIcons` 生成，不能由具体舰种的显示文字反推。图标使用官方 Wiki 的原始 SVG，保存在 `Data/vehicle-class-icons/`，同目录 `manifest.json` 记录来源与哈希。卡片左上角及详情分房旁显示图标，类型名称保留在悬停提示与无障碍名称中；金币、联队、活动身份继续显示文字。缺失图标的旧数据回退准确的类型文字。

`classification.color` 使用同一游戏快照 `globals/style/csscolors.nut` 的原始色值，按 `getUnitRole` 的规则选择首个匹配 `unitRoleByTag` 的启用标签。细分战斗机、轰炸机和共用图标的直升机可能颜色不同，因此不从图标文件名推算颜色。颜色仅作用于类型图标，保留特殊载具身份文字的原配色；浅色主题增加细微暗边，深浅主题中的原始色值相同。颜色来源缺失或格式变化时停止该步骤，保留之前的数据。

### 改装件位置（2026-11-10）

`tools/update-modifications.mjs` 每次更新都会按游戏客户端 `modstree.nut` 的排列规则重建全部改装件位置：读取单车与共享定义中的类别、`reqModification` 研发前置和 `prevModification` 排列前项，保留跨层链条的空位，并处理同层分支。排列前项不会产生研发依赖箭头。单车类别覆盖共享定义；载具 ID 查找忽略大小写。Wiki 读取器独立解析按钮属性，避免漏掉带前置条件的改装件。

维护已有快照时可执行 `node tools/update-modifications.mjs --layout-only --data-dir <数据目录>`，只修正分类与列位置，保留等级、价格、名称和依赖。需要该目录的 `datamine/vehicles/index.json`；不匹配的载具会列入 `skipped` 供检查，发布前必须核实。日常自动更新仍运行完整更新步骤。

### 外语页面的改装件与武器名称（2026-12-22）

`Data/mod-names-<语言>.json`（含简体中文，共 11 种）由 `tools/build-mod-names.mjs` 从游戏的 `units_modifications.csv`、`units_weaponry.csv` 生成，全部是官方译名：`mods` 按英文名、`ids` 按改装件 ID（同名但译名不同时）、`terms` 按中文名（改装件详情里的武器、弹链、弹种和挂载，数据中只有中文）。同一弹种名常被多种口径的舰炮共用，生成时按口径匹配并去掉名称自带的口径。没有官方译名的保留英文。出现新种类的改装件后也可单独运行：`node tools/build-mod-names.mjs [CSV 所在目录]`。 每晚站点数据步骤，紧接 `update-loadout-names.mjs`。

界面词条在 `src/shared/site-messages.<语言>.json`。`uiText` 找不到整句时，会把用“、”“，”“；”“ · ”“ + ”“（）”等连接的内容拆开逐段翻译。`tests/site-text.test.ts` 检查 `vehicle-auxiliary-equipment.json` 的每段文字都有译文：辅助设备步骤加入新的中文文字时，要同时补词条。

### 繁体页面的载具与武器名称（2026-12-22）

`Data/names-<语言>.json`（en、de、es、fr、ja、ko、pl、pt、ru）由 `tools/build-language-names.mjs` 生成（每晚站点数据步骤，可选），取自游戏语言表 `units*.csv`、`missions*.csv`、`menu.csv` 的对应列：`vehicles` 按载具 ID，`names` 按英文名（en 只收中文名）。拒收的译名：指向另一型号的（HJ-8L → HJ-8H）、文字体系不对的（德文列里的西里尔字母）、会让两辆载具重名的；这些显示英文名。页面端 `src/shared/site-names.ts`。市场物品名由后端 `src/self-host/market-names.ts` 每天按语言向 Gaijin 市场查询，`GET /api/market/names?lang=ru` 返回 `{ names: { 物品编号: 名称 } }`。

`Data/names-zh-TW.json` 由 `tools/build-traditional-names.mjs` 生成（每晚站点数据步骤，可选步骤，失败时保留线上文件），名称取自游戏语言表 `units.csv`、`units_weaponry.csv`、`units_modifications.csv`（地图名另取 `missions_*.csv`）的 `TChinese` 列：`names` 按简体名，`vehicles` 按载具 ID（简体名不含汉字或同名的，如 B-17E → B-17E 空中堡壘），`countries` 用于“名称（瑞典）”，`characters` 用于把繁体搜索词换回简体再请求接口。规则：国籍符号沿用简体名的；纯字母型号不变（官方两列只差点号和空格，偶有错误）；同一棵树里会变成重名的，改为按字转换以保留区别；官方没有的名称按字转换，单字对应限定在 `tools/traditional-characters.json` 之内。`KEEP` 是页面代码用来比较的词，不能替换。

页面端 `src/shared/traditional-names.ts` 只在繁体页运行：读取 JSON 时把名称换成繁体，因此列表、搜索和弹窗一致；数据里没有的名称保持简体。

### 自定义挂载（2026-11-11）

`tools/update-custom-loadouts.mjs` 从与载具索引相同的游戏快照生成 `custom-loadouts/index.json` 及按内容哈希命名的单车文件。页面只读取当前载具的规则，不把全部挂载详情合并进新的全量 JSON。自动更新在现成挂载方案之后生成这些文件，先写完整单车文件再发布索引；失败时保留已有索引。

挂点使用 `WeaponSlots` 的实际 `index`、零基 `tier` 与 `weaponsSlotCount`，保留禁用的空位置；界面编号为 `tier + 1`。依赖、互斥直接使用原始 `(slot, preset)` 引用。更换挂载按客户端 `editSlotInPreset` 计算相关挂点调整，影响已有挂载时展示调整前后和原因，确认后一次应用；超重、单侧翼载、左右偏载在编辑时提示并阻止保存。质量包含游戏菜单计算的弹药、挂架、容器和附属设备；缺少可靠质量数据时明确提示，不能当成零重量。

方案保存在当前浏览器，载入时按当前游戏数据重新校验。全部相关改装件视为已解锁，不读取游戏账号的库存或解锁状态。原有挂载资料与武器参数仍可切换查看。

### 固定方案的最大挂载（2026-12-22）

有自定义挂载的飞机，最大挂载是游戏写明的上限（`maxloadMass`）。只有现成方案的飞机（B-17E、B-29A 等 434 架）没有这个上限，由 `tools/update-preset-maximum-load.mjs` 按游戏客户端的算法累加每套方案的弹药、挂架和容器重量，取最重的一套：`maximum_load`（整数千克）、`maximum_load_source: "heaviest_preset"`、`maximum_load_preset`（方案与精确重量）。方案表每行的 `weight` 同时补上，并标 `weight_source: "game_preset"`。某套方案有重量未知的武器时，该机整体保持原样，避免给出偏低的“最大值”。没有任何外挂方案的飞机（257 架）不填。

### 挂载图标（2026-10-22）

Wiki 上老式飞机只有“预设方案”（Setup 1 …），没有武器图标。`tools/update-loadout-icons.mjs`（每晚站点数据步骤，在挂载相关步骤之后）给 `aircraft-loadouts.json` 里缺图标的武器补游戏的挂载图标（`gui_skin/<iconType>.png`）：优先用其他飞机上同名武器的图标（数量相同的优先，因为“2 ×”可能是成对图标）；没有同名武器时按名称判断类别：炸弹按重量（≤113 kg 小、≤340 kg 中、≤500 kg 大、≤1000 kg 重中、更重为重型）、火箭、鱼雷、水雷、空空 / 反坦克 / 空地导弹、机炮（按 1/2/4 门）、机枪。补上的图标带 `icon_inferred`（“same weapon” / “weapon kind”），看不出类别的保持无图标。

### 载具折扣（2026-12-23）

`tools/update-sales.mjs` 每半小时（`wt-sales.timer`）生成 `/sales.json`，科技树卡片和资料卡据此划掉原价、显示现价。来源：

- **Gaijin 商店**：礼包的原价、现价和截止时间。服务器看到的是日元价，所以只取折扣百分比，再按 `storePacks.json` 的美元原价计算（分位四舍五入，与商店一致）。`storePacks.json` 始终保存原价。
- **官方公告（英文新闻）**：单车金鹰折扣和“全场折扣”。游戏内商店需要登录，没有公开接口。单车折扣必须同时满足：公告点名、国家和兵种一致、公告价＝原价×（1−折扣）；对不上的不显示，只写进日志（`journalctl -u wt-sales`）。全场折扣按公告排除联队载具和最近几个大版本的载具（上线日期取自 `unittags.blkx` 的 `releaseDate`，一天新增 20 辆以上视为大版本）。

研发计划的银狮总数也按现价计算（`silverTotal`）。全场折扣包含改装件时（`all.mods`），改装件的购买费用和合计同样按现价；“金鹰替代费用”（`openCostGold`）不打折。每条折扣都带起止时间，页面按当前时间判断，到期自动恢复原价；读取失败时保留上次结果。测试：`tests/sales.test.ts`。

### 科技树同步（2026-10-22）

科技树数据（`Data/<国家>-<类型>.json`）最初来自 Wiki，现在随上面的自动更新与游戏文件保持一致：`tools/update-tech-trees.mjs` 是站点数据（`SITE_DATA`）的第一步，读取该快照的 `char.vromfs.bin_u/config/shop.blkx`（游戏内科技树）、`wpcost.blkx`（分房、研发与价格）和 `lang.vromfs.bin_u/lang/units.csv`（中英文名）。

- 游戏科技树显示而网站没有的载具会加到游戏中的位置（列、等级、行、折叠组、前置载具）；只有购买后才显示的载具（`showOnlyWhenBought`：活动奖励、测试载具）不加。
- 游戏调整了等级的载具移到新等级，保留 Wiki 资料；原位置下面的行上移。
- 所有载具的分房按 `wpcost` 更新；研发与购买价格取游戏明确给出的数值，包括修复 Wiki 原先缺失而存为 0 / null 的项目；缺少游戏数值时保留已有来源，避免把未知写成免费。
- 不删除载具；游戏已移除的在日志首行列出。排列、前置载具、折叠组和分区每次按 `shop.blkx` 以客户端的方式重新推导；仅老玩家可见的载具（A7V、R2Y2 等）不带价格，研发规划不使用它们。名称取自 `units.csv`，折叠组名取 `shop/group/<id>`；每级解锁所需载具数取自 `rank.blkx`。
- 第二步 `tools/update-new-vehicles-wiki.mjs` 给缺资料的载具（即上一步新加的）抓 Wiki 载具页，按已有格式写入：陆战的机动、防护、光学、主炮与主炮弹药；飞机、直升机的飞行性能、机炮与挂载；舰船规格与弹药；改装件及其前置关系。已有资料也按轮询顺序刷新；每页记录尝试与成功时间，失败保留旧补充值；每次最多 80 个页面。之后的拆包步骤（改装件解锁数量、导弹参数等）照常覆盖新载具。
- 第三步 `tools/update-auxiliary-equipment.mjs` 从游戏文件重建所有陆战、飞机、直升机的辅助设备（`vehicle-auxiliary-equipment.json`）：读快照里的载具 / 飞行模型（含改装件效果、挂点吊舱），以及它们引用的传感器文件（`gameData/sensors/*.blk`，按快照提交从 datamine 仓库读取并缓存）。
  - 陆战：火炮稳定器（双向 / 单向）、激光测距仪、烟雾弹（每次发射数 / 总数，多组分开列）、引擎烟幕、车长超越控制、主动防御、激光告警；炮长、车长热成像。
  - 飞机 / 直升机：红外干扰弹/箔条与投放器（“4×120”或“共 N”）、导弹逼近告警、IRCM / DIRCM、雷达/光电探测、直升机火控雷达、雷达告警接收机（用游戏里的型号名）、激光告警、弹道计算机、头盔瞄准、夜视仪、热成像（瞄具和吊舱取更清晰的）、语音告警、激光目标指示器。
  - 2026-10-22 起替换了原先来源不明的一次性数据；与旧数据对比，陆战逐项一致，飞机的差异主要是旧数据之后新加入的载具、告警机改用游戏型号名、几处旧数据里游戏文件中找不到的热成像分辨率。干扰弹数量由随后的 `update-countermeasure-calibers.mjs` 计算。
- 手动运行：`node tools/update-tech-trees.mjs`（默认用 `Data/datamine/vehicles/index.json` 的提交，`DATAMINE_COMMIT` 可指定）。

### 资料卡数据从游戏文件生成（2026-11-04）

科技树资料卡原先的弹药、改装件、性能数据抓自官方 Wiki（2026-09 冻结，新载具次日补抓）：地面载具弹药页只有 Wiki 上的第一件武器（FK-2000 没有导弹、2S6 没有机炮），改装件价格随游戏调整而过时，礼包 / 活动载具因 Wiki 没有页面而整页缺失。现在由夜间站点数据步骤从拆包生成：

- `tools/update-aircraft-ground-ratings.mjs`（科技树同步之后）：飞机的陆战权重 TRB / TSB 取 wpcost 的 `economicRankTankHistorical` / `economicRankTankSimulation`，没有时同空战权重；原文件来自 Wiki 列表，233 架已过时、新飞机缺失。
- `tools/update-ground-ammunition.mjs`：每辆地面载具的全部武器（主炮、机炮、导弹发射器、机枪；跳过 dummy 和烟雾发射器）及可用弹药——武器文件的默认弹药（`notUseDefaultBulletInGui` 时不列，除非没有别的）加上载具改装件（坦克文件 ∪ wpcost，后者含 NATO_APDS_FS 等免费弹药）对应的弹药块；发射器的导弹在顶层 `rocket`。弹药组名称取 `units_modifications.csv` 的 `<改装件>/name`（".50 API"），弹链类别取后缀的 `<后缀>/name/short`（"Universal"），否则取首发弹名；自动武器（`bulletsCartridge` 且射速 ≥ 1 发/秒）按弹链显示，列出每发弹。穿深按数据卡公式：长杆弹 Lanz-Odermatt，全口径弹 de Marre（装药系数），带 armorpower 表的用表，破甲 / 碎甲为固定值，倾角穿深为 T·slope(T)=P 的根（二分法；不动点迭代在 APBC 表上会振荡）。游戏文件没有给出计算方式的情况——次口径弹（APCR / APDS）、没有或有两个阻力系数的弹、2 km 内降到约 1.3 马赫以下的慢速弹（数据卡的阻力随马赫数减小）、导弹的动能穿深——采用官方 Wiki 同一发弹（名称、质量、初速一致）的表，没有时不显示。与原 Wiki 表对照 4093 张中 3926 张误差 ≤ 1 mm；碎甲弹现在显示碎甲穿深（原解析只保留了弹体动能穿深）。没有 Wiki 页面的舰船也用这一脚本生成；TADS 雷达车标 `no_weapons`。
  - 弹链显示其中最强一发的穿深，所以含次口径弹芯的弹链必须用官方的表（2026-12-22）。依次取：本车条目里的官方表、子弹组合（名称、弹种、质量、初速）完全相同的其他车的表、官方 Wiki 页面（`official-ammunition-tables.mjs`，读取页面上的全部武器；BMP-2、布雷德利的第一件武器是导弹，以前只读第一件）。同一组合只需读一页，读到后写入数据，之后不再重复读取。官方表必须与游戏文件能算出的部分相符才采用；都没有时弹链不显示穿深，不会用同一弹链里高爆弹的数值代替。Wiki 打不开时更新照常完成。
  - `build-weapon-usage.mjs` 按名称给单种炮弹找穿深时，混合弹链的数值只归其中穿甲能力最强的那种弹（`ownTable`）。
- `tools/update-modifications.mjs`：所有载具改装件的层级与研发点 / 银狮 / 金鹰价格按 wpcost（修正 949 处价格、71 处层级），补上游戏新增的、去掉游戏已删除的；没有 Wiki 页面的载具按 modifications.blkx 的类别和 wpcost 的顺序与前置关系生成整棵树（中文名取游戏本地化，界面优先显示）。前置关系写入 `modification-dependencies.json`。
- `tools/update-missing-specifications.mjs`（辅助设备之后）：没有 Wiki 页面的载具的性能页。与树内某车物理 / 飞行模型完全相同的直接沿用其性能（`performance_from`）；否则只写游戏文件能精确给出、并已与全部 Wiki 条目核对过的项目：地面——战斗全重（TakeOff）、满改功率、由变速箱算出的前进 / 倒车极速、炮塔转速、俯仰角、乘员、炮手镜倍率（74° / 视场，取一位小数截断）、热成像、主武器；飞机——乘员、机长、翼展、起落架限速；舰船——最高航速、武器。只有历史 / 全真模式数值，街机模式下界面注明。
- `update-tech-trees.mjs` 给游戏文件里用占位图（`image_in_progress`）的载具标 `in_development`（开发服载具，尚未上线），资料卡显示“未上线”；舰船不写全真权重。`update-new-vehicles-wiki.mjs` 把 `source: "datamine"` 的条目视为缺失，Wiki 有页面后替换。`update-missile-thrust-vectoring.mjs` 跳过游戏文件生成的条目（推力矢量已直接读导弹文件）。`update-loadout-names.mjs` 遇到游戏改名的武器保留原译名，不再整步失败。
- 击穿模拟（`build-shot-data.mjs`）随之得到各车全部武器的弹药（步枪口径机枪除外，除非只有机枪）；阻力系数为数组的弹取第一个（原先算出 NaN）。
- 地面载具缺口（2026-12-22）：Wiki 没给的装甲与装填由游戏文件补，只填空缺（`mergeGameRecord` 的 `gaps`），Wiki 有值后自动让位。
  - 装甲取 `char.vromfs.bin_u/config/unittags.blkx` 的 `Shop.armorThicknessHull` / `armorThicknessTurret`，截成整数毫米；与 2093 处官方卡片全部一致。没有这张表的载具（卡车、雪橇车）才读损伤模型，且只在同一面的装甲厚度唯一时采用；结构钢、木板、玻璃不算装甲（官方卡片也记为 0）。
  - 装填是单发主炮射速（载具自己的 `shotFreq`，否则武器文件的）的倒数，且必须与 `wpcost.blkx` 的 `reloadTime_cannon` 一致才采用，借此排除导弹发射架和弹链机炮；基础乘员为王牌的 1.3 倍，自动装弹机（`autoLoader`）两者相同。
  - Wiki 页面会把导弹、火箭弹排在主炮前面，`mainWeapon` 按游戏里的主炮名找对应武器，找不到时取第一门炮。以前读的是第一件武器，所以这类载具缺装填，或把导弹的装填写在主炮旁边；读错武器的旧条目（65 辆）和 6 辆数值过时的已在当天重读改正。弹药全在弹链或弹舱里的武器（BMPT、2S6 等）官方不给装填时间，留空。
- 测试：`tests/detail-card-datamine.test.ts` 核对弹药公式与击穿模拟一致、APBC 倾角、导弹制导写法、改装件价格与布局，以及“每辆已上线载具的每个标签页都有数据”。


### 动态权重（2026-11-11）

科技树与资料卡按当前战斗模式显示最低–最高 BR；没有动态权重的载具仍显示单一数值。改装件网格标出「需 BR」，详情列出各模式的最低所需档位。游戏中是选择 BR 档位后限制可用武器；仅研发解锁不强制提高 BR，网站上的勾选仍然只用于研发资源规划。

`tools/dynamic-battle-ratings.mjs` 读取同一快照 `wpcost.blkx` 的 `modifications.<id>.addMrank`，由 `update-tech-trees.mjs` 写入原有树 JSON 的 `dynamic_battle_rating`，不新增整站加载请求。保存整数基础经济等级与每项改装件增量，显示时才按 `(rank + addMrank) / 3 + 1` 保留一位小数，避免四舍五入累积错误。多项要求取最高增量，不相加；`isEnabledByDefaultForAddMrank: false` 不排除可选上限。AB/RB/SB 各用自身基础等级，TRB/TSB 使用陆战基础等级，缺省回退对应空战模式。

客户端依据：固定提交 `7897e5c17bfb66ed6582772f4bba3ab1db1de9f3` 的 `scripts/unit/unitmrankselectionstate.nut`、`scripts/weaponry/weaponryinfo.nut` 和 `globals/ranks_common_shared.nut`。2.61.0.9 共 41 架飞机/直升机、80 项改装件包含该机制。日常同步会替换或移除旧规则；无法识别的非整数/负增量会停止同步步骤并保留旧文件，不推测数值。回归测试：`tests/dynamic-battle-ratings.test.ts`。

### 直升机红外对抗分类（2026-11-11）

辅助设备不再依据文件名是否含 `dircm` 分类。`tools/update-auxiliary-equipment.mjs` 从载具引用的同一提交的 `gamedata/countermeasures/*.blkx` 读取参数；只有同时为正数的 `visibilityBandN` 与 `deceptionBandN` 才表示该对抗通道存在。普通 IRCM 为 band3，DIRCM 增加 band6，激光 LDIRCM 增加 band8；按最高已确认通道显示。它们是游戏内部信号类别，不是物理波长或实际有效射程。

- 普通 IRCM：主要针对早期、不能滤除普通干扰的红外导引头。
- DIRCM：可影响部分能抑制普通 IRCM、具备 IRCCM 的导引头。
- LDIRCM：增加激光干扰通道，也能影响部分成像红外导引头。
- 不把“有 IRCCM”当作对所有设备免疫，也不承诺某类设备对所有导弹有效。效果还受导引头参数、有效方向、距离及接战限制影响。`enableOnTurretEngage` 明确为 true 时，说明定向转塔接战条件；未知类型显示待核实，生成步骤不发布无法分类的设备。

校验快照为 `2.61.0.9` / `7897e5c17bfb66ed6582772f4bba3ab1db1de9f3`。该版本 Ka-52 的 `l_370v52` 有 band6；Mi-28NM、Mi-8AMTSh-VN、AH-64E 各型、Z-10ME 和 AW249 的配置有 band8。例如同快照 FIM-92E、TY-90、R-73 的 `rangeBand3` 为 0、`rangeBand6` 为 1000，IRIS-T SL 则有 `rangeBand8`；这些参数解释分类差异，不是实战成功率。

维护某次较新快照时，可用 `node tools/update-auxiliary-equipment.mjs --infrared-only Data <快照Data目录>` 只替换直升机和已有红外对抗飞机的对应卡片，保留全部其他设备、投放器与热像数据。需要匹配该索引的载具原始文件。单车 `infrared_countermeasures` 和卡片 `source_files` 记录分类来源，不改写整份旧设备数据的来源版本。正常完整同步会读取新定义并重新分类，不会恢复旧的文件名判断。

2026-11-13：卡片的“可干扰目标 / 能力限制 / 作用条件”通用说明改为游戏参数。按 `counterMeasures` 的节点或损伤部件匹配 `ActiveProtectionSystem` 中的实际干扰模块，去除基础配置、改装与可选吊舱的重复模块，再汇总 `maxTargets`。显示 `reactionTime`（反应时间）、`targetHoldTime`（目标保持时间）、`sensorDistance`（接战距离上限）、目标速度和角速度上限，以及对抗文件的照射扇区/波束宽度。只有显式配置 `reloadTime` 时才显示冷却时间，不把缺省值写为 0，也不把目标保持时间当作冷却。

数值校验快照为 `2.61.0.15` / `e350f3d2fc129917cab8cc40ca978c873af1653c`：AH-64E 各型、Ka-52、Z-10ME、Mi-8AMTSh-VN 为两套、最多同时干扰两个目标；Mi-28NM、AW249 为一套、一个目标。反应时间 0.3 秒、目标保持时间 1.5 秒；这批定向设备没有单列冷却时间。测试固定保留 AH-64E、可选吊舱型 AH-64E 中国、Ka-52（含停用基础模块）、Mi-28NM 的原始参数子树，确保日常更新按载具配置提取。

依据：[官方机制说明](https://wiki.warthunder.com/mechanics/4773-infrared-counter-measures-ircm)、[2026-10-23 定向对抗机制公告](https://warthunder.com/en/news/10279-development-improvements-to-dircm-en)、[同提交的对抗配置](https://github.com/gszabi99/War-Thunder-Datamine/tree/7897e5c17bfb66ed6582772f4bba3ab1db1de9f3/aces.vromfs.bin_u/gamedata/countermeasures)。单元测试覆盖缺失/零值、错误文件名、改装及重复引用，浏览器测试覆盖三类设备、桌面/手机、重复点选、切换标签页和关闭重开。


## 自动同步：游戏文件优先，官方 Wiki 补充（2026-11-13）

线上 `wt-datamine-update.timer` 每 30 分钟检查公开拆包仓库的新提交（含版本号不变的热更新）。所有生成步骤固定到同一提交；游戏文件有可核实参数时覆盖 Wiki，未能可靠提取的性能继续使用官方 Wiki。没有可靠来源的项目不猜测。公开拆包仓库可能晚于游戏客户端更新。

只有地图底图取自启动器安装包，需要启动器版本与游戏数据一致。启动器落后于热更新时（2026-12-22 起曾因此停更近两天），其余数据照常更新，地图步骤以 `MAP_IMAGES_KEEP=1` 运行：写入新的地图数据、沿用已有底图，并在 `maps/images.json` 记为 `kept`；版本一致后自动重做底图。同一大版本内两次重建至少间隔 3 小时（`UPDATE_MIN_HOURS`），新的大版本立即更新。

载具详情不显示来源脚注、雷达原始配置链接和拆包版本；仍保留单位、模式及参数含义说明。数据文件内部的来源记录继续用于优先级、更新校验和回退。

自定义挂载不再显示四格重量汇总，但保留重量约束和保存校验。`update-custom-loadouts.mjs` 同步读取该提交的 `wpcost`、`warpoints`、`explosive` 和 `armor_classes`。显示伤害 `battle_zone_damage` 累计完整武器映射；收益输入 `battle_zone_reward_damage` 单独保留游戏客户端读取映射首个标量的规则，避免混装的显示合计改变收益系数。已存在的经济配置 `weaponDamage` 优先，按经济映射中的数量累计，不再重复乘内部弹数。

缺少经济伤害时，`physical-explosion.mjs` 根据真实炸药质量、当量、爆炸伤害与穿透曲线，以及 `bombing_zone` 的装甲和爆炸衰减配置计算估算伤害。容器递归解析到弹体，应用实际弹数覆盖，按同一经济键累加原始伤害后取整。标准成形装药、独立动能/破片通道和几何偏移已校准；不额外把聚能射流伤害加入爆炸值。AGM-122、LD-10 虽沿用空空弹体类型，但通过实际被动对地雷达导引参数识别。未知爆炸幅度覆盖、特殊弹头或曲线外参数保持未确认，不伪造为零。估算值在网页保留“≈”；这不是命中位置、破片、燃烧等完整引擎仿真。

前端按当前选择累计伤害，并复用 `bombing-rewards.mjs` 的客户端奖励公式实时计算系数。游戏文件中战斗机上限为 8.0、其他相关空战类别上限为 10.0，类别以配置为准；已确认能造成伤害但客户端没有独立收益数值的挂载显示该上限，纯油箱等无伤害装备不显示系数。金币和高伤害分段规则仍来自游戏配置。该数值是挂载奖励系数，不是银狮或研发点总收益。

`2.61.0.17` / `ecbd610ff9aa0248bee3095db0cf28bde9ea5aee` 全量验证覆盖 761 辆、32,152 个选项：补齐 1,850 个原缺失值、65 个反辐射导弹误判零值，并按衰减/分组取整修正 278 个旧估算值；当前快照伤害与收益输入均无未完成项。保留 3,276 个估算标记。验证报告在 `artifacts/remaining-zone-20261113`；未来快照仍须通过相同生成校验，目标配置结构变化会中止发布。

战区摧毁判定使用 `battle_zone_targets`，仅给普通空战历史模式的战斗机、攻击机、轰炸机提供对照。`bombing-zone-targets.mjs` 从同提交的标准四基地模板 `enduring_confrontation/bdt_bases_destroy_template.blkx` 提取平衡等级分支的满血值。v303 修正 v302 的范围过宽问题：旧三基地和特殊 JIP 模板不能直接混入每架飞机的正常对照，特别是高级权重的旧 12,000 血量。当前标准六档为 4,000、6,000、10,000、16,000、22,000、25,900，房间最高 BR 8.0 以上统一进入最后一档。每架飞机按 `economicRankHistorical` 加各个可选 `addMrank` 分别计算正常房间最高等级 `[R,R+3]`，与标准血量分支取交集，并以同快照游戏上限和飞机最高可选等级封顶；动态改装取不同配置的并集，不能相加或只取最高配置。相同血量合并，`room_br_min/max` 保留实际交集。未来出现不连续可达区间、未知写入或规则变化时中止并要求核对；字面血量及飞机权重改变可自动同步。当前 659 架飞机中 484 架只有一档，175 架跨两档。

每档依据原生自烧条件 `0 < 剩余血量 < 满血 × hpFireMult` 判断预计可摧毁，直接达到满血伤害也判定成功；达标绿色、不足红色，总伤害以可能遇到的最高血量判定。v304 用已核实条件替换先前过于保守的 5% 估算：标准模板目前 `hpFireMult=0.1`，因此 25,900 血量需要伤害严格超过 23,310；等于该数值不触发，用户截图两枚 FAB-1500M-54 的 24,376 应标绿，收益仍为 ×7.7。生成器从同快照两队的轰炸区域参数读取比例，校验两队一致、比例在 `(0,1)` 且 `fireSpeed>0`，输出 `burnout_requires_strictly_below:true`；仅比例或正数自烧速度改变可以自动同步，停用或异常参数会中止发布。旧缓存没有该标志且比例为 `.05` 时保留旧估算法，其余不明组合显示未知。

页面继续仅显示伤害与收益系数，不添加说明或表格；只有多个血量候选时才显示 `伤害（血量1 / 血量2）`，括号内按血量升序排列并独立着色，原有 `≈` 保留。原生判断证据在 `artifacts/base-burnout-20261114/native-burnout.md`：本机 2.61.0.11 的参数设置、同一战区对象的严格比较和扣血调用已连通，未声称检查过 .17 或线上服务器原生程序。当前 .17 配置参数和用户实测与该规则一致。原生运算是 float32，界面全精度 double 估算不承诺任意临界小数或实际命中的逐位复刻；当前六档血量配 `.1` 的整数量级门槛一致。BR 桥证据仍在 `artifacts/base-br-20261113/native-bridge.md`。四基地是本工具的对照范围，队友拉高权重、特殊活动及旧任务不在此模型内；直升机及没有对照数据的旧缓存保留原伤害显示。当前审计与发布记录在 `artifacts/base-burnout-20261114`。

- 载具性能不再只补新载具：所有现有载具均参与刷新。每个模式的 `maximum` 是全部改装件、王牌乘员时的数值，`minimum` 是未改装时的（飞机的盘旋时间、起飞滑跑距离和基础重量相反，数值小的是全改装）。陆战与海战由 `tools/update-missing-specifications.mjs` 按改装件效果推导；飞机的历史、全真性能取自 `unittags.blkx` 的 `Shop` 与飞行模型（`tools/update-aircraft-specifications.mjs`），街机与未改装性能只有 Wiki 提供。被覆盖的 Wiki 原值保存在 `game_overrides` 中，游戏字段消失时可回退。
- 挂载的弹体参数、可选挂点、重量和限制按当前游戏更新；`game_parameter_source.wiki_fallback` 保留补充来源。旧战区伤害会被清除，仅恢复能按精确游戏引用确认的数值。
- 官方 Wiki 页面的读取顺序：先是缺资料的载具，再是游戏文件有变化或与资料卡矛盾的载具（最多 240 页），最后按时间最旧轮询 80 页；超过 15 分钟或连续失败 5 次即停。`wiki_refresh` 记录每页尝试和成功时间；抓取失败保留上次有效补充数据。
- 任何核心步骤失败或数据明显缩水，都中止整次发布。保持正在使用的版本，并在下次检查时重试。发布后核对实际 HTTPS 返回内容；不一致时回退。
- 同步更新压缩文件与载具详情缓存；挂载文件保留当前与上一份目录索引引用的版本，清除更早的缓存。验证成功后仅保留当前与上一版发布目录，临时工作目录随成功任务删除。同一提交失败重试复用已下载的游戏文件，Wiki 页面仍重新抓取。
- `/game-data-sync.json` 公布提交、版本、优先级、生成步骤、输出摘要和来源覆盖数。服务器 `/var/lib/wt-datamine-update/status.json` 保存最近检查结果；日志由 systemd 管理。
- 账号、玩家战绩、市场等实时服务不属于游戏配置文件，保持各自更新渠道。Wiki 是补充来源，并非每 30 分钟重新抓取全站。

运行：`systemctl start wt-datamine-update.service`。查看：`systemctl status wt-datamine-update.timer` 和 `journalctl -u wt-datamine-update.service`。`DRY_RUN=1` 可只生成并校验；部分步骤仅允许诊断运行，避免误发布混合版本。

### 回放与玩家页的游戏数据表（2026-12-24）

`tools/update-replay-tables.mjs`（每晚步骤）生成 `/replay-tables.json`（载具类别、国家、任务名称）和 `/replay-weapons.json`（武器名称、导弹挂架）。网站后端与回放下载程序每 5 分钟检查一次文件变化，玩家页打开时读取；内置的旧表只作后备，新载具不必重新构建程序。陆战角色分组只在服务器端推导，不写入公开文件。

`tools/update-class-icons.mjs` 为新出现的载具类别补图标（首次用于潜艇）。
