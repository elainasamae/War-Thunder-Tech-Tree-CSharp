# WTWIKI 接口文档

供机器人等程序调用的接口，地址都在 `https://wtwiki.pw/api/` 下：需要 API 密钥（见 BOT-API.md 的“API 密钥”），只支持 `GET`，返回内容随网站发布和每日拆包更新。

| 接口 | 用途 | 文档 |
| --- | --- | --- |
| `GET /api/vehicles/search` | 按名称搜索载具 | [BOT-API.md](BOT-API.md) 第 1 节 |
| `GET /api/vehicles/info` | 一个载具的完整资料（性能、弹药、主动防护、挂载、改装件） | [BOT-API.md](BOT-API.md) 第 2 节 |
| `GET /api/weapons/search` | 搜索武器 / 弹药（拆包数据） | [BOT-API.md](BOT-API.md) 第 3 节 |
| `GET /api/maps/battle-ratings` | 陆战地图可遇到的对局权重 | [BOT-API.md](BOT-API.md) 第 4 节 |
| `GET /api/stats/nation-winrates` | 陆战、空战历史各系胜率与 12.0 以上主战坦克胜率排行 | [BOT-API.md](BOT-API.md) 第 5 节 |
| `GET /api/tree/image` | 科技树图片（PNG） | [TREE-IMAGE.md](TREE-IMAGE.md) |

- [BOT-API.md](BOT-API.md)：机器人查询接口，含 API 密钥、字段说明、错误码和 Python 示例
- [TREE-IMAGE.md](TREE-IMAGE.md)：科技树图片接口
- [BOT-API-REPLY-20261018.md](BOT-API-REPLY-20261018.md)、[BOT-API-REPLY-20261019.md](BOT-API-REPLY-20261019.md)：对 QQ 机器人数据需求的回复记录

网站页面自己使用的接口（战绩回放、账户、UID 黑名单等）不对外提供，实现说明在上一级 `docs/` 的对应文档里。
