# WTWIKI 备份

34（`worker.example.invalid`）在 `/srv/model-data/wtwiki-backups/` 保存 WTWIKI 的每日功能备份。备份包含当前发布的网站程序、账户等业务服务程序、回放处理程序及其服务配置模板。

| 内容 | 34 上的目录 | 保留方式 |
| --- | --- | --- |
| 每日主站和回放处理功能 | `/srv/model-data/wtwiki-backups/daily/`、`packages/` | 巴黎时间 00:00 采集，保留当天和前六天。按 SHA-256 复用相同的包 |
| 切换前留下的数据库、模型和其他数据备份 | `/srv/model-data/wtwiki-backups/daily/`、`packages/`、`mysql/` | 停止每日采集，现有副本到期后自动清理 |
| 手动发布或清理备份 | `/srv/model-data/wtwiki-backups/maintenance/` | 每次使用单独的任务目录 |

每日记录的 `servers.main` 和 `servers.worker` 分别指向网站和回放处理包，`file` 相对于 `/srv/model-data/wtwiki-backups`。回滚时按日期选取记录，核对包的 SHA-256 后解压到临时目录。`site/` 是前端发布文件，`host/` 是按原路径排列的程序和配置，`templates/` 是部署时使用的配置模板。根据要回滚的服务选取文件，并沿用服务器上的业务数据和密钥。每日功能包不含数据库内容、运行记录、模型和回放原文件。

Windows 上的 `python tools/backup/daily-functions.py` 会触发 34 的任务。同日已有完整功能备份时会复核当天记录。切换前的数据库副本在保留期内仍可通过 `python tools/backup/verify-database-restore.py YYYY-MM-DD` 在本机隔离实例中验证。此前保存在 `E:\bak\WTWIKI-daily` 的历史备份也可按日期恢复。
