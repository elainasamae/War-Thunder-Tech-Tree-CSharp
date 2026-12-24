# 静态服务器部署

前端直接提供 `dist/`，服务器只需要 Nginx，无需 Node.js 或 .NET。

## 当前部署

- 访问地址：`http://site.example.invalid/`
- 服务器：Rocky Linux，使用已有 Nginx。
- 发布目录：`/var/www/war-thunder-tech-tree/releases/20261001T095850Z`。
- 上一版保留于：`/var/www/war-thunder-tech-tree/releases/20261001T094548Z`，可用于回退。
- 当前版本链接：`/var/www/war-thunder-tech-tree/current`。
- 生效配置：`/etc/nginx/conf.d/war-thunder-tech-tree.conf`。
- 服务已启用开机启动；主页和数据 JSON 已从公网验证返回 200。
- 发布包 SHA256：`ccea58ec3465446c51bc106810c8167ff6f9638bccb39e2f9bdd25d3a13654ec`，上传后校验一致。

## 生成发布包

在本地项目目录运行：

```powershell
npm run build
New-Item -ItemType Directory -Force artifacts/deployment
tar -czf artifacts/deployment/war-thunder-tech-tree.tar.gz -C dist .
Get-FileHash artifacts/deployment/war-thunder-tech-tree.tar.gz -Algorithm SHA256
```

通过 SSH / SCP 上传发布包。密码在登录提示中输入，不放入命令、配置或项目文件。

## 服务器发布

先检查服务器系统、80 端口、现有 Nginx 虚拟主机和防火墙，再选择安装与配置目录。保留现有网站配置，并备份需要更新的本项目配置。

每次解压到独立目录，例如 `/var/www/war-thunder-tech-tree/releases/20261001-001`。发布包只包含静态构建文件。确认 `index.html`、`assets/` 和数据 JSON 均存在，然后切换 `current` 链接：

```sh
mkdir -p /var/www/war-thunder-tech-tree/releases/20261001-001
tar -xzf /tmp/war-thunder-tech-tree.tar.gz -C /var/www/war-thunder-tech-tree/releases/20261001-001
chmod -R a+rX /var/www/war-thunder-tech-tree/releases/20261001-001
if [ -d /var/lib/wtwiki-model-refs ]; then
  python3 -I /usr/local/libexec/wtwiki-models/publish-models.py publish /var/www/war-thunder-tech-tree/releases/20261001-001 || exit 1
fi
if [ -d /var/lib/wtwiki-vehicle-refs ]; then
  python3 -I /usr/local/libexec/wtwiki-models/publish-vehicle-data.py /var/www/war-thunder-tech-tree/releases/20261001-001 || exit 1
fi
ln -s /var/www/war-thunder-tech-tree/releases/20261001-001 /var/www/war-thunder-tech-tree/current.next
mv -Tf /var/www/war-thunder-tech-tree/current.next /var/www/war-thunder-tech-tree/current
```

WTWIKI 主站上的 `/shot/` 由 34 的 `/srv/model-data/wtwiki-models` 提供。主站通过本地 SSH 隧道转发同源请求。每个发布目录的 `shot/.wtwiki-model-set` 链接选定对应的模型版本，切换 `current` 时模型随页面一起切换。增量发布应从当前发布目录复制这条链接，把更新的文件放到待发布的 `shot/` 中，然后执行上面的发布命令。全量替换时使用含完整模型文件且没有旧版本链接的目录。每日游戏数据备份从 34 的对应版本读取模型，恢复包中的路径仍是 `site/shot/`。

如果 `current` 已存在且不是符号链接，应先检查其用途，不能直接替换。

主站通过 Nginx 的 `Alt-Svc` 响应头公布 HTTP/3 入口 UDP 444。主站从打包团队的 `ppa:vbernat/haproxy-3.2` 安装 HAProxy 3.2 LTS，为 QUIC 使用 BBR 拥塞控制。该软件源仅用于 `haproxy` 包。服务使用 `deploy/haproxy/wtwiki-http3.cfg`，并通过 PROXY v2 把客户端地址传给本机 Nginx 的 HTTPS 监听端口 11443。恢复主站时将该配置放在 `/etc/haproxy/`，将 `wtwiki-service.conf` 放在 `/etc/systemd/system/haproxy.service.d/wtwiki.conf`。`/etc/haproxy/wtwiki-tls/site.pem` 和 `site.pem.key` 分别链接到 `/etc/letsencrypt/live/wtwiki.pw/` 下的 `fullchain.pem` 和 `privkey.pem`。将可执行的 `reload-wtwiki-http3` 放在 `/etc/letsencrypt/renewal-hooks/deploy/50-wtwiki-http3`，证书续期后会自动重载。

挂载、弹药和车辆参数按发布版本保存在 34 的 `/srv/model-data/wtwiki-vehicle-data/snapshots/`。主站通过同源地址提供总表、车辆详情索引和这三类详情分片。发布脚本验证数据后写入 `.wtwiki-vehicle-data` 版本引用。64 上的发布文件供构建、校验和备份使用。

使用 [Nginx 配置](../deploy/nginx/nginx.conf)，将它放入实际生效的 HTTP include 目录。该配置匹配服务器 IP，数据文件使用重新验证缓存，带哈希的构建资源使用长期缓存。检查配置后重载：

```sh
nginx -t
systemctl reload nginx
curl -I http://127.0.0.1/ -H 'Host: site.example.invalid'
```

最后从外部访问 `http://site.example.invalid/`，验证主页、国家切换、搜索、详情、改装件和挂载浮层。发布前记录原 `current` 指向；需要回退时将链接原子切换到该旧版本即可。

## 更新日志（每日自动汇总）

服务器每天 06:30（拆包自动更新之后）和 23:55 由 `wt-changelog.timer` 运行 `/opt/wt-changelog/changelog.mjs build`（源码 `tools/changelog.mjs`），生成 `https://wtwiki.pw/changelog.md`（文件在 `/var/lib/wt-changelog/CHANGELOG.md`，网站上没有入口）。

- 每天一节：当天发布时记录的说明（按栏目分组）+ 服务器自动发布的拆包版本（`<日期>-datamine-<版本>` 的发布）。
- 10 月 18 日及以前的内容在 `/var/lib/wt-changelog/history.md`（与 `docs/CHANGELOG.md` 相同），生成的新日期排在它上面。
- **每次发布玩家能看到的变化，都要在服务器上记一条面向玩家的中文说明**（可在发布脚本末尾执行，每项变化一条）：

```sh
wt-changelog-note "科技树 · 载具性能" "飞机新增最大速度、爬升率等性能数据。" --release 20261016-aircraft-specs-v177
```

  栏目：科技树、科技树 · 载具性能、科技树 · 载具资料、科技树 · 辅助设备与挂载、导弹弹道、三维弹道、载具模型、战斗回放、战场地图、玩家数据、拆包数据（/gamedata/）、机器人接口、其他。记录后立即重新生成 `changelog.md`。纯内部改动（重构、部署修正）不用记。
