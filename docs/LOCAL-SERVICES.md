# 在本地运行 WTWIKI

从仓库根目录运行命令。网页需要 Node.js 22.12 或更新版本。两个可选 Python 服务使用标准库，建议 Python 3.11 或更新版本。下文用 PowerShell 和 `python` 演示，按实际环境也可以用 `py -3` 或 `python3`。

## 网页

~~~powershell
npm.cmd ci
npm.cmd run dev
~~~

打开 http://127.0.0.1:5173/ 。初次启动会根据数据表生成载具详情。修改数据表后可执行 `node tools/prepare-vehicle-details.mjs` 重新生成。

开发服务器沿用仓库的在线 API 设置。访问账户、回放等页面时，`/api/` 请求会转到 wtwiki.pw。地图、模型和部分图片也可能需要联网。

## 本地助手

先在第一个终端启动助手。

~~~powershell
python services/chat/build_widget.py
python services/chat/chat_server.py --local-only --widget-file artifacts/chat/wtwiki-chat.js
~~~

然后在第二个终端启动网页。如果网页已经运行，先在对应的终端按 Ctrl+C，再执行以下命令。

~~~powershell
$env:WTWIKI_LOCAL_CHAT = '1'
npm.cmd run dev
~~~

打开科技树。在桌面侧栏或手机悬浮按钮进入助手，试问“豹2A6 的 BR 和最大速度是多少？”。

也可以直接在命令行检查数据查询。

~~~powershell
python services/chat/chat_server.py --local-only --self-test "豹2A6 的研发点和银狮是多少？"
~~~

- `--local-only` 不调用云模型。开放式生成和图片识别需要自行配置云服务。助手回答中的网站链接仍指向公开站点。
- `WTWIKI_DATA_DIR` 默认为仓库的 Data 目录。胜率和市场等实时查询还需要站点 API，服务地址由 `WTWIKI_API_BASE` 指定，默认 http://127.0.0.1:3108/api 。
- 助手仅监听本机 11581 端口。开发环境允许 localhost 和 127.0.0.1 的 5173 端口。自托管时用 `CHAT_ALLOWED_ORIGINS` 配置自己的网页来源，多个来源用逗号分隔。正式构建不会自动注入开发用脚本。
- 如需云服务，设置自己的 `CHAT_PROJECT`、`CHAT_LOCATION`、`CHAT_AGENT` 和 `GOOGLE_APPLICATION_CREDENTIALS`，去掉本地模式参数。核对自己的 Dialogflow CX 语言、Vertex AI 模型和权限。云模式会把相应提问或上传图片发送给配置的服务。将凭据文件保存在仓库外。

## 独立载具 API

这个服务读取本地数据，只提供查询。启动前生成详情文件，并自行在仓库外准备仅当前用户可读的随机密钥文件。服务要求密钥至少 16 个字符。

~~~powershell
node tools/prepare-vehicle-details.mjs
python services/vehicle-api/server.py --api-key-file "$HOME/.wtwiki/vehicle-api.key"
~~~

默认地址为 http://127.0.0.1:11580 。`/healthz` 和 `/openapi.json` 可直接打开。数据查询需要请求头。

~~~powershell
$headers = @{ 'X-API-Key' = (Get-Content -Raw "$HOME/.wtwiki/vehicle-api.key").Trim() }
Invoke-RestMethod 'http://127.0.0.1:11580/v1/search?q=Leopard' -Headers $headers
~~~

默认读取 Data。也可以指定 `--site-current` 读取另一份数据目录。已有版本快照的部署可用 `--data-root` 指向 snapshots 目录的父目录。实时接口默认使用本机站点 API，可通过 `WTWIKI_UPSTREAM_BASES` 提供自己的地址。

## 源码范围

| 目录 | 说明 |
| --- | --- |
| pages、src | 用可维护的 React 和 TypeScript 源码构建多页面工具站。保留仓库原有涂装编辑器。 |
| src/self-host、services/accounts | Node 站点 API、回放服务及账户服务。完整自托管需要自行配置数据库和外部服务。 |
| services/chat、services/vehicle-api | 从 12 月 24 日运行版本整理的助手和载具查询服务。图标直接取自 src/tree。 |
| Data | 版本为 2.63.0.32 的公开科技树、改装、挂载等数据表。不同子目录的资源由独立任务更新，拆包索引、模型和图片可能与在线版本不同。 |
| tools | 数据处理、构建及站点索引生成脚本。`python tools/seo/generate.py` 将独立载具页和站点地图写到 artifacts/seo。 |

前端和 Node 服务按源码重新构建，线上打包后的临时补丁可能存在差异。仓库不提供生产数据库、聊天记录、回放文件、授权 Cookie、代理凭据或完整资源镜像。历史部署文档仅供参考。部署前按自己的环境重设域名、证书、存储目录及服务参数。游戏素材及第三方组件的权属见 [第三方说明](../THIRD_PARTY_NOTICES.md)。

## 验证

~~~powershell
npm.cmd run build
npm.cmd run build:self-host
npm.cmd test
~~~

## Quick start in English

With Node.js 22.12+ run `npm ci` and `npm run dev` from the repository root. Open http://127.0.0.1:5173/ . The dev server forwards /api/ requests to the public website. Some assets also need network access.

For local chat, use Python 3.11+ to run the two commands under 本地助手, then start Vite with WTWIKI_LOCAL_CHAT=1. The local mode uses the bundled tables without a cloud account. Dynamic statistics require your own site API. Run the vehicle API separately with a key file outside the repository and send its contents in X-API-Key. See [the API schema](../services/vehicle-api/openapi.json).
