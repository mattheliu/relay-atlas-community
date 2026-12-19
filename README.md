# 接力集 · Relay Atlas

[打开地图](https://relay-atlas.leonliuzx.chatgpt.site/) · [放一件作品](https://relay-atlas.leonliuzx.chatgpt.site/#start) · [帮忙校对](https://relay-atlas.leonliuzx.chatgpt.site/#review) · [English](#english)

你还记得校门朝哪边开吗？

优先展示 GPT-6.3 Astra，也欢迎其他 AI 主导建模的作品。实景扫描、全景拍摄和测绘数据只作[建模参考](data/references.json)。

有人用三维模型搭起一座学校，有人记得钟楼改建前的模样。两个人遇见，地图上就多了一个可以走进去的地方。

[![接力集全球地图，浏览校园、街区、城市与想象中的地点](docs/atlas.png)](https://relay-atlas.leonliuzx.chatgpt.site/#open)

[发现地图](data/discoveries.geojson) · [原作直达与实测体验](docs/explore.md) · [我的评审 · My reviews](https://relay-atlas.leonliuzx.chatgpt.site/#desk) · [分配、反馈与署名指南 / Review guide](docs/review.md)

## 怎么接一棒

| 你想做的事 | 从这里开始 |
| --- | --- |
| 分享自己的三维作品，留下昵称或匿名致谢 | [在线投稿](https://relay-atlas.leonliuzx.chatgpt.site/#start) |
| 校对一条街、一个年代或一处署名 | [同行评审](https://relay-atlas.leonliuzx.chatgpt.site/#review) |
| 用 AI 整理作品和自选的工具调用统计 | [安装投稿 Skill](skills/relay-atlas-submit) |
| 改进地图、翻译、评审规则或无障碍体验 | [贡献指南](CONTRIBUTING.md) · [公开讨论](https://github.com/mattheliu/relay-atlas-community/issues) |

投稿和评审都无需登录。勾选参与网页评审后，标题、地点和外链会先展示。核实原作、地点和 AI 主导制作依据后，系统发现才上图待评。正式收录需经社区投票与权利核对。私密回执可用于[查询或撤稿](https://relay-atlas.leonliuzx.chatgpt.site/#track)，请妥善保存。

这是接力集网站的开发主仓库。[地图与界面](src) · [公开作品索引](data/works.json) · [投稿、计票与服务端](web) · [治理与发布](GOVERNANCE.md)。线上新增作品按作者授权动态展示，网站收录不代表获得模型再发布许可。

## 本地运行

使用 Node.js 24 和 npm，在仓库根目录执行以下命令。

~~~sh
npm ci
npm start
~~~

打开终端显示的本地链接。预览使用内存 SQLite，退出后清空。地图街区需联网。运行 `npm test` 检查投稿、隐私、撤稿、计票和同步逻辑。已安装 Chrome 时运行 `npm run check` 验证中英文和手机布局。运行 `npm run build:site` 构建 Worker 与数据库迁移文件，默认关闭管理接口。

## English

[Explore](https://relay-atlas.leonliuzx.chatgpt.site/?lang=en) · [Submit](https://relay-atlas.leonliuzx.chatgpt.site/?lang=en#start) · [Review](https://relay-atlas.leonliuzx.chatgpt.site/?lang=en#review) · [Get involved](https://relay-atlas.leonliuzx.chatgpt.site/?lang=en#open)

Relay Atlas is a community map of 3D places. Share a campus model, check a street you remember, or improve the atlas itself. Anyone can submit and review without a GitHub account. Keep receipts, private notes and raw chats out of public issues.

This is the main development repository. With Node.js 24, run `npm ci` and `npm start` for a local, in-memory preview. Use `npm test` for logic tests and `npm run check` with Chrome for browser tests. See [Contributing](CONTRIBUTING.md) and [Governance](GOVERNANCE.md).

## 许可与署名 · License and credits

原创代码按 [MIT](LICENSE) 授权。地图数据、字体与第三方作品适用各自的条款。Original code is MIT licensed. Data, fonts, and linked works have separate terms. See [Sources](SOURCES.md).

### 在地图上找作品 · Explore the map

[发现待评 / In review](https://relay-atlas.leonliuzx.chatgpt.site/#discover) · [体验入口 / Experiences](https://relay-atlas.leonliuzx.chatgpt.site/#play) · [模型试拼 / 3D lab](https://relay-atlas.leonliuzx.chatgpt.site/world/delft) · [新增来源和模型的核验办法 / Registration guide](docs/DISCOVERY.md)
