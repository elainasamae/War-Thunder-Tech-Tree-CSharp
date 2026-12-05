# UID Guard 公开展示页

`/` 保持科技树，`/blacklist/` 显示 UID Guard 公开名单和申请表。桌面软件及其同步、管理员上传、签名验证流程不变。这里没有移植桌面监控功能，也不会自动把申请加入黑名单。

## 名单来源

页面读取 `https://raw.githubusercontent.com/elainasamae/WarThunderUIDGuard/main/data/blacklist.json`。公开源不可用时显示 `Data/uid-blacklist.json` 的已注明日期的副本。副本仅从已公开的 GitHub 数据取得，不包含本地软件的私人记录或凭据。

原同步服务器在本次检查中不可连接，且为 HTTP 服务，HTTPS 页面不直接读取它。GitHub 公开源可能与桌面软件的最新服务器数据不同；显示记录更新时间、来源备注及离线副本状态，不宣称名单已经审核或实时与软件一致。原始原因为空时显示“公开记录未填写原因”。

## 管理黑名单

点击页面顶部“管理黑名单”，或打开 `/blacklist/?manage=1#manage`。
入口与管理面板仅在确认账号具有黑名单管理权限后显示；未登录、普通用户、权限查询失败或仍在查询时均隐藏。直接打开管理地址也不会向无权限用户显示面板，公开查询与申请添加仍可使用。
使用本站 `/account/` 注册或登录账号。新注册账号为普通用户；管理员在账户页面把用户设为“黑名单维护者”或“管理员”后，用户可填写 UID、昵称、原因和可选证据链接，点击“保存到黑名单”。
账号及登录会话存于 MySQL，每次写入前服务端重新确认权限，撤权立即生效。匿名用户和普通用户无法直接写入，写入请求还必须来自本站。账号部署及备份见 `docs/ACCOUNTS.md`。

独立入口的新记录保存到 MySQL 的 `blacklist_players`，刷新页面、跨浏览器访问和重新部署后仍然保留。迁移前 Sites D1 的记录保留存档，迁移时导出到 MySQL；旧入口现跳转到独立网站。
与 GitHub 公开名单按 UID 合并显示；相同 UID 保留已有昵称，采用网站记录的原因和证据。
网站中重复 UID 不会覆盖已有记录；完全相同的重复提交返回已有记录，避免重复添加。
网站新增记录不会回写 GitHub，也不会同步到桌面 UID Guard。

管理员在“已有记录”中搜索 UID、昵称或原因，点击“修改”可编辑昵称、其他已知昵称、原因和证据；UID 保持不变。“删除”先显示包含 UID 和昵称的确认提示，确认且后台保存成功后才从公开名单移除。黑名单维护者保持直接添加权限，只有管理员可修改或删除；普通用户只能查询及提交申请。

管理操作保存到 `blacklist_overrides`，包含修改者账号与更新时间。修改完整替换昵称列表，删除保存屏蔽标记；因此 GitHub 公开数据、离线副本及原网站新增记录均不会在刷新后重新显示已删除 UID。原始来源记录保留，本站改动不回写 GitHub。数据库不可用、权限撤销或网络失败时保留输入和原记录，不提前显示成功。

接口：公开 `GET /api/uid/blacklist` 返回 `Players` 与 `DeletedUids`；管理员 `PUT` 保存修改，`DELETE` 提交 UID 屏蔽记录。所有写入检查网站会话、当前角色、Origin、JSON 类型及字段长度，不接受外部页面发起的修改。

原 D1 结构定义在 `db/schema.ts`，历史版本迁移在 `db/migrations/`。独立入口表结构为 `services/accounts/blacklist-schema.sql`，由数据库维护账号执行。
本地预览的 SQLite 数据库保存在被 Git 忽略的 `artifacts/uid/blacklist.sqlite`。
测试使用独立临时数据库和固定浏览器数据，不会向生产公开名单加入测试玩家。新增 SQLite/D1 迁移为 `db/migrations/0001_blacklist_overrides.sql`；MySQL 通过维护账号执行 `services/accounts/blacklist-schema.sql` 建立新表，已有 `blacklist_players` 不变。

## 申请邮件

表单通过 FormSubmit 的 HTTPS AJAX 接口，把 UID、昵称、原因和可选证据链接转发到 `elainasamae@outlook.com`。申请人无需邮箱，也无需自行打开邮件客户端。申请内容不写入本站数据库；由第三方服务转发并遵循其隐私政策。

首次启用需要收件邮箱点击 FormSubmit 的 **Activate Form** 确认邮件。未激活或服务失败时，页面显示明确错误并保留输入，不会显示“申请已提交”。服务确认接收申请后，页面才显示提交完成；这不等同于维护者已审核或邮箱已投递。

黑名单申请与网站反馈共用 `src/shared/form-mail.ts` 中的收件配置。浏览器提交地址使用 FormSubmit 提供的随机标识。

## 本地开发与部署

与科技树共用 `npm ci`、`npm run dev`、`npm run build`。前端生成于 `dist/client`，查询及管理接口生成于 `dist/server/index.js`。`npm test` 包含名单解析、UID 精度、管理员权限、跨源写入拒绝、保存持久性与重复记录处理；浏览器测试检查直接添加、错误保留输入及手机布局。
