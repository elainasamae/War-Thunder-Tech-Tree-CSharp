# 正式站页面管理

正式站运行在单节点 K3s 的 `wt-prod` 命名空间。每个页面有独立的 Deployment、ClusterIP Service 和按内容命名的不可变 ConfigMap。每个 Deployment 正常运行一个只读 Nginx 容器，包含该页面 11 种语言的 HTML。脚本和样式仍从原站的共享资源目录加载。数据库、账号、API、回放处理、模型和下载服务继续由宿主机管理。

## 从项目根目录管理

使用当前电脑已有的 SSH 配置和项目外的密钥。在 PowerShell 中执行以下只读检查。

```powershell
.\tools\k3s\Manage-Pages.ps1 status
.\tools\k3s\Manage-Pages.ps1 history tree
.\tools\k3s\Manage-Pages.ps1 verify
```

页面名为 `home`、`tree`、`replays`、`player`、`winrates`、`market`、`missiles`、`missiles-3d`、`models`、`map`、`gamedata`、`blacklist`、`account`、`feedback`。

单独重启科技树可运行 ` .\tools\k3s\Manage-Pages.ps1 restart tree `。仅在有上一版并确认旧页面引用的资源还存在时，使用 ` .\tools\k3s\Manage-Pages.ps1 rollback tree ` 回退该页。回退只改变 Deployment 的版本，下一次正式发布会重新同步。首次部署尚无上一版。

## 切换与恢复

- 整站前端回到原文件服务并暂停自动同步，运行 ` .\tools\k3s\Manage-Pages.ps1 origin `。这会移除页面代理规则并重载 Nginx，保留集群和数据。
- 从正式站当前版本重新同步、核验并恢复代理，运行 ` .\tools\k3s\Manage-Pages.ps1 on `。
- 继续使用原来的正式站发布流程。发布到新的版本目录并原子切换 current 后，宿主机 Nginx 先提供新版本文件。wt-pages-sync.timer 每分钟检查一次，部署更改的页面并在验证通过后更新代理。不要直接覆盖 current 目录内的文件，同路径修改需要手动运行 on。
- `verify` 核对源站的 154 个页面，每页检查目录和 index.html 两种访问方式。主动回退单页后，该页面与当前发布目录的差异会被报告。容器连接失败或返回指定错误时，Nginx 使用原站文件，响应头 X-WT-Page 以 origin- 开头，走容器时以 k3s- 开头。
- 服务器端可以运行 `journalctl -u wt-pages-sync.service -n 30` 检查发布情况。站点配置由 /usr/local/sbin/wt-pages 生成到 /etc/nginx/wtwiki-main-34/wt-pages-location.conf。

此目录保存部署脚本和服务器配置副本。config.yaml 内的地址和 site-guard.nft 的网卡名称适用于当前服务器。请保留原站发布目录和共享资源。两条访问路径仍依赖同一台机器。
