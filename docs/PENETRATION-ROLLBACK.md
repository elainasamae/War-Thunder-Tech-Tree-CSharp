# 击穿模拟：2026-11-11 版本

2026-11-28 按用户要求，仅将 `/penetration/` 回退到 2026-11-11 的版本。

## 当前入口

`pages/models/index.html` 直接加载已验证的历史构建文件，依赖保存在 `Data/assets/`。`src/shot/` 中较新的实现仍保留，但不再作为该页面入口；不要在后续整站构建时重新接回 `src/shot/main.tsx`，除非用户要求更新模拟器。

历史文件来自服务器的 `20261112-aircraft-radar-details-v277.tar.zst`，其 SHA-256 为 `1ab3fec647bed0d5bacaf3a1a4d149c701a580f8c0c80c8925ace57449fb6723`。该版本的发布清单以 `20261111-infrared-countermeasures-v276` 为基线，没有修改击穿模拟；模拟数据时间为 11 月 11 日，页面和逻辑沿用当日已发布的版本。

## 数据固定

`Data/shot/rollback-20261111/` 保存旧版的 488 个模拟数据、几何与网格文件，以及目标车辆引用的 1,272 份拆包内构文件。脚本逻辑、数值和界面沿用旧版，仅把资源 URL 改为此目录；`targets.json` 中的内构 URL 也指向该快照。

使用独立目录是因为自动拆包任务会重建普通 `shot/*.json` 并清理旧拆包快照。此次没有修改自动更新任务，也没有回退科技树、地图或其他页面的数据。普通 `Data/shot/*.json` 保持回退前的内容。

## 校验与恢复材料

本次记录位于 `artifacts/penetration-rollback-20261111/`：

- `manifest.json`：历史依赖和原始文件哈希。
- `frozen-manifest.json`：完整固定快照和最终发布文件哈希。
- `local-before/`：本地入口与原始数据备份。
- `stage-browser.json`、`live-browser.json`：桌面和手机交互验证。
- `receipt.json`：线上变更范围与其他文件保留校验。
- `other-pages-live.json`：其余 13 个页面的 HTTPS 返回内容与回退前哈希一致。

线上恢复资料：`/var/backups/wt-page-updates/20261128-penetration-rollback-20261111/`。上线仅替换击穿模拟 HTML 及其压缩副本，增加独立快照和入口脚本；已有的共享资源不覆盖。没有切换整站版本或重启服务。

最终校验：89,924 个其他已有文件保持原样。桌面 1440 像素及手机 390 像素下，快捷开火、模型点击开火、透视和车辆切换均通过，页面无脚本错误或失败资源请求。
