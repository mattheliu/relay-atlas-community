# 一起校对 · Contributing

- 可直接在[网页](https://relay-atlas.leonliuzx.chatgpt.site/#review)提交评审。请说明观察依据，标清年代和不确定处，不要填写联系方式。
- 新作品通过[投稿页](https://relay-atlas.leonliuzx.chatgpt.site/#start)送交。作品链接、署名选择和公开预览必须由有权投稿的人确认。公开的代码问题区不接收私密稿件。
- 修改代码时请说明用户可见的变化，提供复现步骤和测试。数据变更须给出来源和使用依据。地图界面和投票流程均需检查中英文及手机布局。

Use the web review form for voting, and the submission form for new works. File public issues for reproducible code problems and non-sensitive sources. Include tests and screenshots when changing the interface. Check both Chinese and English on mobile. Never post a private receipt or another person's review notes.

## 第一次提交 · First pull request

可以从 [中英文文案](data/locales/en.json)、[作品出处](data/works.json)或[地图交互](src/earth.js)选一处小改动。说明原来的问题、改动依据和测试结果。引用原作请保留署名和授权范围，不要把模型或第三方截图随 PR 上传。贡献者的 GitHub 账号和公开提交会形成项目的贡献记录。

Start with a small translation, source correction or interface improvement. Run `npm ci`, `npm test` and `npm run check` with Chrome. Explain the change and list the evidence. Keep private material out of commits. Discuss policy changes in an issue before proposing a patch. See [Governance](GOVERNANCE.md).
