# 接力集 · Relay Atlas

[地图 Map](https://relay-atlas.leonliuzx.chatgpt.site/) · [投稿 Submit](https://relay-atlas.leonliuzx.chatgpt.site/#start) · [同行评审 Review](https://relay-atlas.leonliuzx.chatgpt.site/#review)

打开地图，看看有没有人为你熟悉的街口、校园或车站建过模型。你可以写一条勘误，也可以提交自己的作品。

**参与评审**　无需账号。选择新稿或已经收录的作品，查看出处，给出能核实的依据。作者和直接利益相关者请回避。投票后才显示统计。同一浏览器在评审期间可以修改或撤票。投稿人选择是否提前展示作品名、地点和链接。私密说明和投票理由交由维护团队核对。

**参与开发**　欢迎改进地图、无障碍、翻译和审核流程。公开 Issue 和 PR 只用于程序、资料出处和不含隐私的建议。请勿粘贴私密查询码、投稿原文、用户日志或未授权附件。

## 本地预览 / Local preview

使用 Node.js 24 和 npm。运行以下命令，打开终端显示的本机链接。

~~~sh
npm ci
npm start
~~~

运行 `npm test` 检查收件、隐私、撤回和计票，`npm run check` 运行中英文 Chrome 实机测试。本地测试使用内存 SQLite，关闭服务后清空数据。生产发布、GitHub 私有同步、管理凭据、真实投票和收件记录均未打包。

Explore projects, submit a public link, or review a place you know. No account is needed. Reviewers leave evidence before seeing the vote totals. Authors choose whether to share an early preview. A maintainer must verify the evidence and consent before publication.

Use Node.js 24 and run the commands above. The local app starts with an empty in-memory database and does not write to production. Run `npm test` for logic tests and `npm run check` with Chrome for browser tests. Public issues are for code and non-sensitive feedback only. Keep private receipts and review material out of pull requests.

## 来源与许可 / Attribution

原创代码使用 [MIT](LICENSE)。第三方作品的著作权和许可分别归其权利人，收录只指向来源。地理数据和字体单独署名，详见 [Sources](SOURCES.md)。Original code is MIT licensed. Credits for data and fonts are separate. Project links do not grant rights to the original works.
