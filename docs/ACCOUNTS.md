# 网站账户

账户页 `/account/` 提供注册、登录、退出、修改密码、管理员权限管理和用户删除。用户名不区分大小写，允许 3–32 位字母、数字和下划线。注册和修改密码时，新密码须为 7–128 个字符，至少包含一个数字，以及大写字母、小写字母或特殊符号中的任意一种。空格不算特殊符号。已有密码仍可用于登录。注册不会授予管理权限，也不会根据注册先后决定管理员。

权限：`member` 普通用户，`editor` 可以直接添加黑名单，`admin` 还可以为其他账号分配或撤销权限、删除其他用户。用户名 `admin` 为固定管理员，网页不提供权限修改或删除按钮，服务端也拒绝所有针对该账户的权限修改和删除请求，包括其本人和其他管理员。其他管理员不能删除当前登录账号，也不能移除最后一位管理员。

删除前显示用户姓名供确认；只有服务端成功删除后才更新列表。删除在事务内重新校验管理员权限及会话，记录 `wt_account_deletion_audit` 后删除用户，会话通过外键全部撤销。已发布的黑名单和历史权限日志保留。权限修改有审计记录；旧会话在下次请求时即读取新权限。密码修改撤销该用户所有登录会话。

## 存储与接口

MySQL 8.4 在 43.167.4.4 本机运行，数据库 `wt_accounts`。注册信息在 `wt_users`，会话在 `wt_sessions`，权限日志在 `wt_role_audit`，删除日志在 `wt_account_deletion_audit`；独立网站新增黑名单在 `blacklist_players`，原 Sites D1 保留迁移前存档。公开名单读取不依赖账号登录。已有数据库使用维护凭据执行 `deletion-schema.sql` 建立删除日志表，运行账号仍保持原有权限。

独立 Node 服务在 `/opt/wt-accounts/app`，仅监听 `127.0.0.1:3107`。Nginx 在 `https://43.167.4.4:9443` 提供 TLS 接口，原有 443 端口服务保持运行。MySQL 的 3306、33060 仅监听本机。生产数据库账号仅具 SELECT、INSERT、UPDATE、DELETE 权限；建表由部署时临时授权执行，之后撤销。

Sites Worker 通过 secret `ACCOUNT_API_URL`、`ACCOUNT_API_KEY` 访问私有服务。浏览器只能访问本站 `/api/accounts/*`，不接触数据库或服务密钥。会话使用 `__Host-wt_session`，HttpOnly、Secure、SameSite=Lax，不保存在 localStorage；MySQL 只存随机会话令牌的 SHA-256 哈希。所有修改请求校验本站 Origin，登录与注册有访问频率限制。

密码采用独立随机盐和 scrypt (N=32768, r=8, p=3)，参数参考 [OWASP Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)。没有保存明文密码，也没有加入未配置的邮件验证或忘记密码流程。

## 运维

服务配置 `/etc/wt-accounts.env` 和数据库维护凭据 `/root/wt-accounts-mysql.cnf` 仅 root 可读。默认 `admin` 由私有一次性 `bootstrap.mjs` 创建，初始密码按维护者要求设置；代码库没有内置默认密码。账户页可以修改密码。

服务：`systemctl status wt-accounts mysqld`；日志：`journalctl -u wt-accounts`。不要把配置、密码或完整会话令牌贴入日志。

MySQL 备份：`mysqldump --defaults-extra-file=/root/wt-accounts-mysql.cnf --single-transaction wt_accounts > /root/wt-accounts-backup.sql`，备份文件也必须限制为 root 可读。结构变更使用维护账号执行经过检查的迁移，不要给运行账号增加长期建表权限。

IP 证书由 Let's Encrypt 签发，证书有效期 6 天。`wt-accounts-cert-renew.timer` 每天检查两次并在更新后重新加载 Nginx；可查看 `systemctl list-timers wt-accounts-cert-renew.timer`。[官方 IP 证书说明](https://letsencrypt.org/2026/03/11/shorter-certs-certbot/)。

本地预览读取忽略文件 `artifacts/accounts/preview.json` 的 `ACCOUNT_API_URL`、`ACCOUNT_API_KEY`。测试用户只用于临时验证，测试完成后删除；不向公开黑名单添加测试记录。

## 验证

`npm test` 验证会话 Cookie、跨站写入拒绝、服务密钥隔离、权限撤销及公开名单独立读取；`npm test --prefix services/accounts` 验证密码和权限规则。服务器上的 `tests/integration.test.mjs` 使用真实 MySQL 验证注册、登录、授权/撤权、最后管理员保护、改密码和退出，并在结束后清理临时账号。

## 绑定游戏昵称

账户页登录后可绑定一个游戏昵称（每个账户一个），可换绑或解绑。接口 `GET/PUT/DELETE /api/binding`（需登录；写操作必须来自本站、JSON 格式，`PUT {"nickname": "完整昵称"}`），由网站服务（wt-site）处理，绑定关系保存在 `/var/lib/wt-site/replay-session.json.bindings.json`，不改数据库结构。

- 战斗回放 `/replays/` 和玩家数据 `/player/` 默认填入绑定的昵称（地址栏中的昵称优先），并提供“使用绑定昵称”按钮。
- 被任一账户绑定的昵称永久参与对局自动同步（不受“30 天内查询过”的限制，也不会被清理），且优先同步；没有账户绑定后恢复普通跟踪规则。
- 绑定不验证账号归属，多个账户可以绑定同一昵称；它只用于默认查询和长期保存数据。
