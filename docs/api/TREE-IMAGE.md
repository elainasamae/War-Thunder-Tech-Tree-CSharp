# 科技树图片接口

供机器人等程序直接获取科技树图片，与 `/tree/` 页面“导出图片”看到的样式一致（同一套布局计算、实测的颜色与字号）。图片由服务器绘制，不使用浏览器。

```http
GET https://wtwiki.pw/api/tree/image?country=usa&type=ground&mode=rb&selected=us_m2a4,us_m3_stuart
```

## 参数

| 参数 | 默认 | 说明 |
| --- | --- | --- |
| `country` | `usa` | 国家：`usa` `germany` `ussr` `britain` `japan` `china` `italy` `france` `sweden` `israel` |
| `type` | `ground` | 兵种：`ground` 陆军、`aviation` 空军、`helicopter` 直升机、`ship` 蓝水舰队、`boat` 近海舰队（舰队仅 `usa` `germany` `ussr` `britain` `japan` `italy` `france`） |
| `mode` | `rb` | 分房权重：`ab` 街机、`rb` 历史、`sb` 全真；空军另有 `trb` / `tsb`（陆战中的飞机）。陆军和直升机传 `trb` / `tsb` 时按 `rb` / `sb` 处理；海战没有全真，舰队传 `sb` 时按 `rb` 处理 |
| `selected` | 空 | 选中的载具编号（科技树数据中的 `unit_id`，如 `us_m2a4`），逗号分隔，最多 300 个；不在该科技树中的编号忽略。选中的载具显示勾选标记与强调色，相连的研发线高亮，底部统计数量、研发点和银狮 |
| `theme` | `dark` | `dark` 夜间、`light` 浅色 |
| `lang` | `zh` | `zh` 中文名称，`en` 英文名称 |
| `special` | `1` | `0` 时不显示金币、联队、活动等特殊载具 |
| `scale` | `1.5` | 像素倍率：`1`、`1.5`、`2`。完整陆军科技树在 1.5 倍下约 2085 × 8000 像素；图片超过 2000 万像素时自动降低倍率（服务内存有限） |
| `width` | `1390` | 布局宽度（900–2400），与网页一样决定列间距 |
| `format` | `jpeg` | `jpeg`（质量 90，约 1–2 MB）或 `png`（体积大很多） |

## 返回

- 成功：`200`，`Content-Type: image/jpeg` 或 `image/png`。响应头 `X-Selected-Count` 为实际选中的载具数量，`X-Cache` 为 `HIT`/`MISS`。相同参数当天内直接返回缓存（服务器保留最近 24 张），`Cache-Control: private, max-age=600`。需要 API 密钥，见《WTWIKI 机器人查询接口》。
- 失败：JSON `{ "code", "error" }`。`INVALID_QUERY`（400，参数无效）、`NOT_FOUND`（404，该国家没有这个兵种的科技树，如中国的舰队）、`RATE_LIMITED`（429，同一来源每分钟最多生成 10 张新图片，带 `Retry-After`）、`BUSY`（429，正在生成其他图片，带 `Retry-After`）、`DATA_UNAVAILABLE`（503）、`RENDER_FAILED`（500）。

首次生成某个科技树时需要下载载具图片，约数秒；之后图片保存在服务器上，通常一秒内返回。数据随网站发布更新；标题中的日期为北京时间。

## 价格与折扣

- 卡片价格与 `/tree/` 页面规则相同：研发载具和联队载具显示银狮，金币载具显示金鹰或商店礼包的美元价，没有出售的载具不显示价格。
- 打折时划掉原价并显示现价，合计也按现价计算；研发点、原价和现价放不下时改用短写法（“102万”，英文名称时为“1.02M”）。
- 折扣来自 `/var/lib/wt-sales/sales.json`（`SALES_FILE`，由 `tools/update-sales.mjs` 每半小时更新，见 `docs/DATAMINE.md`）。折扣变化后会重新绘制；文件缺失或损坏时显示原价。

## 实现

- `src/self-host/tree-image.ts`：参数校验、布局（复用 `src/tree/layout.ts` 的 `buildLayout`）、绘制（@napi-rs/canvas）与缓存。颜色、字号和卡片内各元素位置取自 `/tree/` 页面的计算样式。
- 字体：Noto Sans SC Regular / Bold（SIL OFL，来自 notofonts/noto-cjk）与 Barlow Condensed 500 / 600，放在服务器 `/opt/wt-accounts/fonts`（`TREE_FONT_DIR`）。本地测试放在 `artifacts/fonts`。
- 原生模块 `@napi-rs/canvas` 不打包进 `site-server.mjs`，安装在服务器 `/opt/wt-accounts/node_modules`（与账户服务的依赖分开，不会被其 `npm install` 清理）。
- 数据读取 `/var/www/war-thunder-tech-tree/current` 中的 `countries.json`、`<国家>-<兵种>.json`、`vehicle-names-zh.json`、`aircraft-ground-battle-ratings.json`（`TREE_DATA_DIR`）；`current` 切换后自动重新读取。载具图片缓存在 `/var/lib/wt-site/tree-slots`（`TREE_PICTURE_DIR`）。
- 测试：`tests/tree-image.test.ts`（`npm test` 通过 `tools/svg-text-loader.mjs` 把国旗 SVG 当作文本导入，与服务器打包方式一致）。
